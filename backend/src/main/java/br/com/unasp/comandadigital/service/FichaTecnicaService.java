package br.com.unasp.comandadigital.service;

import br.com.unasp.comandadigital.dto.FichaTecnicaDTO;
import br.com.unasp.comandadigital.dto.PratoDTO;
import br.com.unasp.comandadigital.exception.RecursoNaoEncontradoException;
import br.com.unasp.comandadigital.exception.RegraNegocioException;
import br.com.unasp.comandadigital.model.*;
import br.com.unasp.comandadigital.repository.FichaTecnicaRepository;
import br.com.unasp.comandadigital.repository.IngredienteRepository;
import br.com.unasp.comandadigital.repository.PratoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Ficha técnica e cálculo de custo (RF-011, RF-012, RF-013, RN01, RN02, RN08).
 *
 * Fórmula (RF-012):
 *   custo do item   = quantidade (convertida p/ unidade padrão) x fator_correcao x custo_unitario
 *   custo da porção = SOMA(custo dos itens) / rendimento
 *   food cost (%)   = custo da porção / preço de venda x 100
 */
@Service
@RequiredArgsConstructor
public class FichaTecnicaService {

    public static final BigDecimal LIMITE_VERDE = new BigDecimal("30");
    public static final BigDecimal LIMITE_AMARELO = new BigDecimal("35");
    private static final BigDecimal CEM = new BigDecimal("100");

    private final FichaTecnicaRepository fichaRepository;
    private final PratoRepository pratoRepository;
    private final IngredienteRepository ingredienteRepository;

    @Transactional(readOnly = true)
    public FichaTecnicaDTO.Response buscar(Long pratoId) {
        Prato prato = buscarPrato(pratoId);
        FichaTecnica ficha = fichaRepository.buscarPorPrato(pratoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Este prato ainda não possui ficha técnica"));
        List<LinhaCalculo> linhas = ficha.getItens().stream()
                .map(i -> new LinhaCalculo(i.getId(), i.getIngrediente(), i.getQuantidade(), i.getUnidade(), i.getFatorCorrecao()))
                .toList();
        return montarResposta(ficha.getId(), prato, ficha.getRendimento(), ficha.getModoPreparo(), linhas);
    }

    /** Cria ou substitui a ficha técnica do prato (POST e PUT usam o mesmo fluxo). */
    @Transactional
    public FichaTecnicaDTO.Response salvar(Long pratoId, FichaTecnicaDTO.Request req) {
        Prato prato = buscarPrato(pratoId);

        // RN01: um prato ATIVO não pode ficar sem ingredientes
        if (req.itens().isEmpty() && prato.getStatus() == StatusPrato.ATIVO) {
            throw new RegraNegocioException("Um prato ativo precisa ter pelo menos 1 ingrediente na ficha técnica (RN01). "
                    + "Desative o prato antes de esvaziar a ficha.");
        }
        validarIngredientesRepetidos(req.itens());

        FichaTecnica ficha = fichaRepository.buscarPorPrato(pratoId).orElseGet(() -> {
            FichaTecnica nova = new FichaTecnica();
            nova.setPrato(prato);
            return nova;
        });
        ficha.setRendimento(req.rendimento());
        ficha.setModoPreparo(req.modoPreparo());
        ficha.getItens().clear();

        for (FichaTecnicaDTO.ItemRequest ir : req.itens()) {
            Ingrediente ing = buscarIngredienteAtivo(ir.ingredienteId());
            validarUnidade(ir.unidade(), ing);
            FichaTecnicaItem item = new FichaTecnicaItem();
            item.setFichaTecnica(ficha);
            item.setIngrediente(ing);
            item.setQuantidade(ir.quantidade());
            item.setUnidade(ir.unidade());
            item.setFatorCorrecao(ir.fatorCorrecao());
            ficha.getItens().add(item);
        }
        FichaTecnica salva = fichaRepository.save(ficha);
        return buscar(salva.getPrato().getId());
    }

    /**
     * Calcula o custo sem salvar. O front chama enquanto o usuário edita a ficha,
     * para exibir o custo "em tempo real" - mas o cálculo continua no Service (RF-012).
     */
    @Transactional(readOnly = true)
    public FichaTecnicaDTO.Response simular(Long pratoId, FichaTecnicaDTO.Request req) {
        Prato prato = buscarPrato(pratoId);
        List<LinhaCalculo> linhas = new ArrayList<>();
        for (FichaTecnicaDTO.ItemRequest ir : req.itens()) {
            Ingrediente ing = ingredienteRepository.findById(ir.ingredienteId())
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Ingrediente não encontrado: " + ir.ingredienteId()));
            validarUnidade(ir.unidade(), ing);
            linhas.add(new LinhaCalculo(null, ing, ir.quantidade(), ir.unidade(), ir.fatorCorrecao()));
        }
        return montarResposta(null, prato, req.rendimento(), req.modoPreparo(), linhas);
    }

    /** RF-012 + RF-013: custo e food cost do prato (GET /api/admin/pratos/{id}/custo). */
    @Transactional(readOnly = true)
    public PratoDTO.CustoResponse custo(Long pratoId) {
        Prato prato = buscarPrato(pratoId);
        FichaTecnica ficha = fichaRepository.buscarPorPrato(pratoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Este prato ainda não possui ficha técnica"));
        return custoDe(prato, ficha);
    }

    /** Custos de vários pratos de uma vez (lista do admin e dashboard). Pratos sem ficha ficam de fora. */
    @Transactional(readOnly = true)
    public Map<Long, PratoDTO.CustoResponse> custos(Collection<Prato> pratos) {
        if (pratos.isEmpty()) return Map.of();
        Map<Long, Prato> porId = pratos.stream().collect(Collectors.toMap(Prato::getId, p -> p, (a, b) -> a));
        Map<Long, PratoDTO.CustoResponse> resultado = new HashMap<>();
        for (FichaTecnica f : fichaRepository.buscarPorPratos(porId.keySet())) {
            Prato p = porId.get(f.getPrato().getId());
            resultado.put(p.getId(), custoDe(p, f));
        }
        return resultado;
    }

    /**
     * Quanto de cada ingrediente (na unidade padrão dele) é consumido para produzir 1 porção.
     * consumo = quantidade x fator_correcao / rendimento. Base da baixa automática (RF-017).
     */
    public Map<Ingrediente, BigDecimal> consumoPorPorcao(FichaTecnica ficha) {
        Map<Ingrediente, BigDecimal> consumo = new LinkedHashMap<>();
        BigDecimal rendimento = BigDecimal.valueOf(ficha.getRendimento());
        for (FichaTecnicaItem item : ficha.getItens()) {
            Ingrediente ing = item.getIngrediente();
            BigDecimal qtd = item.getUnidade().converterPara(item.getQuantidade(), ing.getUnidadePadrao())
                    .multiply(item.getFatorCorrecao())
                    .divide(rendimento, 6, RoundingMode.HALF_UP);
            consumo.merge(ing, qtd, BigDecimal::add);
        }
        return consumo;
    }

    // ------------------------------------------------------------------ cálculo

    private record LinhaCalculo(Long id, Ingrediente ingrediente, BigDecimal quantidade, UnidadeMedida unidade,
                                BigDecimal fatorCorrecao) {
        BigDecimal custo() {
            return unidade.converterPara(quantidade, ingrediente.getUnidadePadrao())
                    .multiply(fatorCorrecao)
                    .multiply(ingrediente.getCustoUnitario());
        }
    }

    private PratoDTO.CustoResponse custoDe(Prato prato, FichaTecnica ficha) {
        BigDecimal total = ficha.getItens().stream()
                .map(i -> new LinhaCalculo(i.getId(), i.getIngrediente(), i.getQuantidade(), i.getUnidade(), i.getFatorCorrecao()).custo())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal porcao = total.divide(BigDecimal.valueOf(ficha.getRendimento()), 2, RoundingMode.HALF_UP);
        BigDecimal foodCost = foodCost(porcao, prato.getPrecoVenda());
        return new PratoDTO.CustoResponse(prato.getId(), prato.getPrecoVenda(), porcao, foodCost, faixa(foodCost), alerta(foodCost));
    }

    private FichaTecnicaDTO.Response montarResposta(Long fichaId, Prato prato, Integer rendimento, String modoPreparo,
                                                    List<LinhaCalculo> linhas) {
        List<FichaTecnicaDTO.ItemResponse> itens = linhas.stream().map(l -> new FichaTecnicaDTO.ItemResponse(
                l.id(), l.ingrediente().getId(), l.ingrediente().getNome(), l.quantidade(), l.unidade(),
                l.fatorCorrecao(), l.ingrediente().getUnidadePadrao(), l.ingrediente().getCustoUnitario(),
                l.custo().setScale(2, RoundingMode.HALF_UP))).toList();

        BigDecimal total = linhas.stream().map(LinhaCalculo::custo).reduce(BigDecimal.ZERO, BigDecimal::add);
        int rend = rendimento == null || rendimento < 1 ? 1 : rendimento;
        BigDecimal porcao = total.divide(BigDecimal.valueOf(rend), 2, RoundingMode.HALF_UP);
        BigDecimal foodCost = foodCost(porcao, prato.getPrecoVenda());

        return new FichaTecnicaDTO.Response(fichaId, prato.getId(), prato.getNome(), prato.getPrecoVenda(), rend,
                modoPreparo, itens, total.setScale(2, RoundingMode.HALF_UP), porcao, foodCost, faixa(foodCost),
                alerta(foodCost));
    }

    private BigDecimal foodCost(BigDecimal custoPorcao, BigDecimal precoVenda) {
        if (precoVenda == null || precoVenda.signum() == 0) return BigDecimal.ZERO;
        return custoPorcao.multiply(CEM).divide(precoVenda, 1, RoundingMode.HALF_UP);
    }

    /** RF-013: verde (<= 30%), amarelo (31-35%), vermelho (> 35%). */
    public static String faixa(BigDecimal foodCost) {
        if (foodCost.compareTo(LIMITE_VERDE) <= 0) return "VERDE";
        if (foodCost.compareTo(LIMITE_AMARELO) <= 0) return "AMARELO";
        return "VERMELHO";
    }

    /** RN02: acima de 35% retorna um aviso (não bloqueia). */
    private String alerta(BigDecimal foodCost) {
        return foodCost.compareTo(LIMITE_AMARELO) > 0
                ? "Food cost de " + foodCost + "% está acima de 35%. Revise a ficha técnica ou o preço de venda."
                : null;
    }

    // ------------------------------------------------------------------ apoio

    private void validarUnidade(UnidadeMedida unidade, Ingrediente ing) {
        try {
            unidade.converterPara(BigDecimal.ONE, ing.getUnidadePadrao());
        } catch (IllegalArgumentException e) {
            throw new RegraNegocioException("Unidade " + unidade + " é incompatível com o ingrediente "
                    + ing.getNome() + " (unidade padrão " + ing.getUnidadePadrao() + ")");
        }
    }

    private void validarIngredientesRepetidos(List<FichaTecnicaDTO.ItemRequest> itens) {
        Set<Long> vistos = new HashSet<>();
        for (FichaTecnicaDTO.ItemRequest i : itens) {
            if (!vistos.add(i.ingredienteId())) {
                throw new RegraNegocioException("O mesmo ingrediente aparece mais de uma vez na ficha");
            }
        }
    }

    private Prato buscarPrato(Long id) {
        return pratoRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Prato não encontrado"));
    }

    private Ingrediente buscarIngredienteAtivo(Long id) {
        Ingrediente ing = ingredienteRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Ingrediente não encontrado: " + id));
        if (ing.getStatus() != Status.ATIVO) {
            throw new RegraNegocioException("O ingrediente " + ing.getNome() + " está inativo");
        }
        return ing;
    }
}
