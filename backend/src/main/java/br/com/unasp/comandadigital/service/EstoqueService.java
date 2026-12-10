package br.com.unasp.comandadigital.service;

import br.com.unasp.comandadigital.dto.EstoqueDTO;
import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.exception.EstoqueInsuficienteException;
import br.com.unasp.comandadigital.exception.RecursoNaoEncontradoException;
import br.com.unasp.comandadigital.exception.RegraNegocioException;
import br.com.unasp.comandadigital.model.*;
import br.com.unasp.comandadigital.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Controle de estoque (RF-027 a RF-033).
 * O saldo nunca é gravado: é sempre calculado a partir das movimentações (entradas - saídas).
 */
@Service
@RequiredArgsConstructor
public class EstoqueService {

    private static final Set<MotivoMovimentacao> MOTIVOS_SAIDA_MANUAL = EnumSet.of(
            MotivoMovimentacao.DESPERDICIO, MotivoMovimentacao.VENCIMENTO,
            MotivoMovimentacao.QUEBRA, MotivoMovimentacao.USO_INTERNO);

    private final EstoqueMovimentacaoRepository movRepository;
    private final IngredienteRepository ingredienteRepository;
    private final UsuarioRepository usuarioRepository;
    private final FichaTecnicaRepository fichaRepository;
    private final FichaTecnicaService fichaTecnicaService;

    // ------------------------------------------------------------------ saldo

    public Map<Long, BigDecimal> saldos(Collection<Long> ingredienteIds) {
        if (ingredienteIds.isEmpty()) return Map.of();
        Map<Long, BigDecimal> mapa = movRepository.saldos(ingredienteIds).stream()
                .collect(Collectors.toMap(EstoqueMovimentacaoRepository.SaldoProjection::getIngredienteId,
                        EstoqueMovimentacaoRepository.SaldoProjection::getSaldo));
        ingredienteIds.forEach(id -> mapa.putIfAbsent(id, BigDecimal.ZERO));
        return mapa;
    }

    /** RF-031: saldo atual de todos os ingredientes ativos. */
    @Transactional(readOnly = true)
    public PageResponse<EstoqueDTO.SaldoResponse> listarSaldo(String busca, Pageable pageable) {
        Page<Ingrediente> pagina = ingredienteRepository.buscar(Status.ATIVO, vazioParaNull(busca), pageable);
        Map<Long, BigDecimal> saldos = saldos(pagina.map(Ingrediente::getId).toList());
        return PageResponse.de(pagina, i -> saldoDe(i, saldos.get(i.getId())));
    }

    /** RF-032: ingredientes abaixo do estoque mínimo, dos mais críticos para os menos. */
    @Transactional(readOnly = true)
    public PageResponse<EstoqueDTO.SaldoResponse> alertas(Pageable pageable) {
        List<EstoqueDTO.SaldoResponse> todos = calcularAlertas();
        int inicio = (int) Math.min(pageable.getOffset(), todos.size());
        int fim = Math.min(inicio + pageable.getPageSize(), todos.size());
        return PageResponse.de(new PageImpl<>(todos.subList(inicio, fim), pageable, todos.size()));
    }

    @Transactional(readOnly = true)
    public long contarAlertas() {
        return calcularAlertas().size();
    }

    private List<EstoqueDTO.SaldoResponse> calcularAlertas() {
        List<Ingrediente> ativos = ingredienteRepository.findByStatusOrderByNomeAsc(Status.ATIVO);
        Map<Long, BigDecimal> saldos = movRepository.todosSaldos().stream()
                .collect(Collectors.toMap(EstoqueMovimentacaoRepository.SaldoProjection::getIngredienteId,
                        EstoqueMovimentacaoRepository.SaldoProjection::getSaldo));
        return ativos.stream()
                .map(i -> saldoDe(i, saldos.getOrDefault(i.getId(), BigDecimal.ZERO)))
                .filter(EstoqueDTO.SaldoResponse::abaixoMinimo)
                .sorted(Comparator.comparing(s -> percentualDoMinimo(s.saldo(), s.estoqueMinimo())))
                .toList();
    }

    private BigDecimal percentualDoMinimo(BigDecimal saldo, BigDecimal minimo) {
        if (minimo.signum() == 0) return BigDecimal.ZERO;
        return saldo.divide(minimo, 4, RoundingMode.HALF_UP);
    }

    private EstoqueDTO.SaldoResponse saldoDe(Ingrediente i, BigDecimal saldo) {
        BigDecimal s = saldo == null ? BigDecimal.ZERO : saldo.setScale(3, RoundingMode.HALF_UP);
        boolean abaixo = s.compareTo(i.getEstoqueMinimo()) < 0;
        BigDecimal valor = s.max(BigDecimal.ZERO).multiply(i.getCustoUnitario()).setScale(2, RoundingMode.HALF_UP);
        return new EstoqueDTO.SaldoResponse(i.getId(), i.getNome(), i.getSku(), i.getUnidadePadrao(), s,
                i.getEstoqueMinimo(), abaixo, i.getCustoUnitario(), valor);
    }

    // ------------------------------------------------------------------ movimentações manuais

    /** RF-028 (entrada manual / ajuste) e RF-030 (saída manual por perda, com motivo obrigatório). */
    @Transactional
    public EstoqueDTO.MovimentacaoResponse registrarManual(EstoqueDTO.MovimentacaoRequest req, Long usuarioId) {
        Ingrediente ing = ingredienteRepository.findById(req.ingredienteId())
                .orElseThrow(() -> new RecursoNaoEncontradoException("Ingrediente não encontrado"));

        if (req.tipo() == TipoMovimentacao.SAIDA) {
            if (!MOTIVOS_SAIDA_MANUAL.contains(req.motivo())) {
                throw new RegraNegocioException("Saída manual exige motivo DESPERDICIO, VENCIMENTO, QUEBRA ou USO_INTERNO");
            }
            BigDecimal saldo = saldos(List.of(ing.getId())).get(ing.getId());
            if (saldo.compareTo(req.quantidade()) < 0) {
                throw new RegraNegocioException("Saldo insuficiente de " + ing.getNome() + ": disponível "
                        + saldo.setScale(3, RoundingMode.HALF_UP) + " " + ing.getUnidadePadrao());
            }
        } else if (req.tipo() == TipoMovimentacao.ENTRADA) {
            if (req.motivo() != MotivoMovimentacao.AJUSTE) {
                throw new RegraNegocioException("Entrada manual deve usar o motivo AJUSTE. Entradas de compra são criadas no recebimento.");
            }
        } else {
            throw new RegraNegocioException("Estornos são gerados automaticamente no cancelamento de pedidos");
        }

        EstoqueMovimentacao m = nova(ing, req.tipo(), req.quantidade(), req.motivo(), usuarioId);
        m.setLote(req.lote());
        m.setValidade(req.validade());
        m.setCustoUnitario(req.custoUnitario() != null ? req.custoUnitario() : ing.getCustoUnitario());
        m.setObservacao(req.observacao());
        return EstoqueDTO.MovimentacaoResponse.de(movRepository.save(m));
    }

    /** RF-033 */
    @Transactional(readOnly = true)
    public PageResponse<EstoqueDTO.MovimentacaoResponse> movimentacoes(Long ingredienteId, TipoMovimentacao tipo,
                                                                     MotivoMovimentacao motivo, Pageable pageable) {
        return PageResponse.de(movRepository.buscar(ingredienteId, tipo, motivo, pageable),
                EstoqueDTO.MovimentacaoResponse::de);
    }

    // ------------------------------------------------------------------ integração com pedidos

    /**
     * Calcula quanto de cada ingrediente o pedido consome: ficha técnica x quantidade (RF-017).
     */
    public Map<Ingrediente, BigDecimal> necessidade(Map<Prato, Integer> pratos) {
        Map<Long, FichaTecnica> fichas = fichaRepository.buscarPorPratos(
                        pratos.keySet().stream().map(Prato::getId).toList()).stream()
                .collect(Collectors.toMap(f -> f.getPrato().getId(), f -> f));

        Map<Ingrediente, BigDecimal> total = new LinkedHashMap<>();
        pratos.forEach((prato, qtd) -> {
            FichaTecnica ficha = fichas.get(prato.getId());
            if (ficha == null || ficha.getItens().isEmpty()) {
                throw new RegraNegocioException("O prato " + prato.getNome() + " não possui ficha técnica");
            }
            fichaTecnicaService.consumoPorPorcao(ficha).forEach((ing, porPorcao) ->
                    total.merge(ing, porPorcao.multiply(BigDecimal.valueOf(qtd)), BigDecimal::add));
        });
        total.replaceAll((ing, q) -> q.setScale(3, RoundingMode.HALF_UP));
        return total;
    }

    /** RN03: se faltar qualquer ingrediente, lança 422 listando o que falta. */
    public void verificarDisponibilidade(Map<Ingrediente, BigDecimal> necessidade) {
        Map<Long, BigDecimal> saldos = saldos(necessidade.keySet().stream().map(Ingrediente::getId).toList());
        List<String> faltantes = new ArrayList<>();
        necessidade.forEach((ing, precisa) -> {
            BigDecimal tem = saldos.getOrDefault(ing.getId(), BigDecimal.ZERO);
            if (tem.compareTo(precisa) < 0) {
                faltantes.add(String.format("%s: necessário %s %s, disponível %s %s", ing.getNome(),
                        precisa.stripTrailingZeros().toPlainString(), ing.getUnidadePadrao(),
                        tem.max(BigDecimal.ZERO).setScale(3, RoundingMode.HALF_UP).stripTrailingZeros().toPlainString(),
                        ing.getUnidadePadrao()));
            }
        });
        if (!faltantes.isEmpty()) throw new EstoqueInsuficienteException(faltantes);
    }

    /**
     * RF-017 / RF-029: baixa automática ao CONFIRMAR o pedido.
     * Roda dentro da transação do PedidoService: se algo falhar, nada é gravado.
     */
    @Transactional
    public void baixarPorPedido(Pedido pedido, Long usuarioId) {
        Map<Prato, Integer> pratos = new LinkedHashMap<>();
        pedido.getItens().forEach(i -> pratos.merge(i.getPrato(), i.getQuantidade(), Integer::sum));

        Map<Ingrediente, BigDecimal> necessidade = necessidade(pratos);
        verificarDisponibilidade(necessidade);

        necessidade.forEach((ing, qtd) -> {
            EstoqueMovimentacao m = nova(ing, TipoMovimentacao.SAIDA, qtd, MotivoMovimentacao.VENDA, usuarioId);
            m.setCustoUnitario(ing.getCustoUnitario());
            m.setPedido(pedido);
            m.setObservacao("Baixa automática do pedido #" + pedido.getId());
            movRepository.save(m);
        });
    }

    /** RF-018: devolve ao estoque tudo que foi baixado pelo pedido (movimentação ESTORNO). */
    @Transactional
    public void estornarPedido(Pedido pedido, Long usuarioId) {
        for (EstoqueMovimentacao venda : movRepository.findByPedidoIdAndMotivo(pedido.getId(), MotivoMovimentacao.VENDA)) {
            EstoqueMovimentacao e = nova(venda.getIngrediente(), TipoMovimentacao.ESTORNO, venda.getQuantidade(),
                    MotivoMovimentacao.ESTORNO, usuarioId);
            e.setCustoUnitario(venda.getCustoUnitario());
            e.setPedido(pedido);
            e.setObservacao("Estorno do cancelamento do pedido #" + pedido.getId());
            movRepository.save(e);
        }
    }

    /** RF-025 / RF-028: entrada automática ao receber uma compra. */
    @Transactional
    public void entradaCompra(PedidoCompraItem item, String lote, java.time.LocalDate validade, Long usuarioId) {
        EstoqueMovimentacao m = nova(item.getIngrediente(), TipoMovimentacao.ENTRADA, item.getQuantidade(),
                MotivoMovimentacao.COMPRA, usuarioId);
        m.setCustoUnitario(item.getPrecoUnitario());
        m.setLote(lote);
        m.setValidade(validade);
        m.setPedidoCompra(item.getPedidoCompra());
        m.setObservacao("Recebimento da compra #" + item.getPedidoCompra().getId());
        movRepository.save(m);
    }

    private EstoqueMovimentacao nova(Ingrediente ing, TipoMovimentacao tipo, BigDecimal qtd,
                                     MotivoMovimentacao motivo, Long usuarioId) {
        EstoqueMovimentacao m = new EstoqueMovimentacao();
        m.setIngrediente(ing);
        m.setTipo(tipo);
        m.setQuantidade(qtd);
        m.setMotivo(motivo);
        if (usuarioId != null) m.setUsuario(usuarioRepository.getReferenceById(usuarioId));
        return m;
    }

    static String vazioParaNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
