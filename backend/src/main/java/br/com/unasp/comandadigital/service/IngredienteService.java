package br.com.unasp.comandadigital.service;

import br.com.unasp.comandadigital.dto.IngredienteDTO;
import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.exception.ConflitoException;
import br.com.unasp.comandadigital.exception.RecursoNaoEncontradoException;
import br.com.unasp.comandadigital.model.Ingrediente;
import br.com.unasp.comandadigital.model.Status;
import br.com.unasp.comandadigital.repository.IngredienteRepository;
import br.com.unasp.comandadigital.repository.PrecoHistoricoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

/** RF-027 e RF-026 (histórico de preços). */
@Service
@RequiredArgsConstructor
public class IngredienteService {

    private final IngredienteRepository repository;
    private final PrecoHistoricoRepository precoHistoricoRepository;
    private final EstoqueService estoqueService;

    @Transactional(readOnly = true)
    public PageResponse<IngredienteDTO.Response> listar(Status status, String busca, Pageable pageable) {
        Page<Ingrediente> pagina = repository.buscar(status, EstoqueService.vazioParaNull(busca), pageable);
        Map<Long, java.math.BigDecimal> saldos = estoqueService.saldos(pagina.map(Ingrediente::getId).toList());
        return PageResponse.de(pagina, i -> IngredienteDTO.Response.de(i, saldos.get(i.getId())));
    }

    @Transactional(readOnly = true)
    public IngredienteDTO.Response buscar(Long id) {
        Ingrediente i = buscarEntidade(id);
        return IngredienteDTO.Response.de(i, estoqueService.saldos(List.of(id)).get(id));
    }

    @Transactional
    public IngredienteDTO.Response criar(IngredienteDTO.Request req) {
        if (repository.existsBySkuIgnoreCase(req.sku().trim())) {
            throw new ConflitoException("Já existe um ingrediente com o SKU " + req.sku());
        }
        Ingrediente i = new Ingrediente();
        preencher(i, req);
        return IngredienteDTO.Response.de(repository.save(i), java.math.BigDecimal.ZERO);
    }

    @Transactional
    public IngredienteDTO.Response atualizar(Long id, IngredienteDTO.Request req) {
        Ingrediente i = buscarEntidade(id);
        if (repository.existsBySkuIgnoreCaseAndIdNot(req.sku().trim(), id)) {
            throw new ConflitoException("Já existe um ingrediente com o SKU " + req.sku());
        }
        preencher(i, req);
        repository.save(i);
        return buscar(id);
    }

    /** RN06 */
    @Transactional
    public void desativar(Long id) {
        Ingrediente i = buscarEntidade(id);
        i.setStatus(Status.INATIVO);
        repository.save(i);
    }

    /** RF-026: evolução do preço do ingrediente em todos os fornecedores. */
    @Transactional(readOnly = true)
    public PageResponse<IngredienteDTO.PrecoHistoricoResponse> historicoPrecos(Long id, Pageable pageable) {
        buscarEntidade(id);
        return PageResponse.de(precoHistoricoRepository.findByIngredienteIdOrderByCreatedAtAsc(id, pageable),
                h -> new IngredienteDTO.PrecoHistoricoResponse(h.getId(), h.getFornecedor().getId(),
                        h.getFornecedor().getRazaoSocial(), h.getPreco(), h.getOrigem(), h.getCreatedAt()));
    }

    public Ingrediente buscarEntidade(Long id) {
        return repository.findById(id).orElseThrow(() -> new RecursoNaoEncontradoException("Ingrediente não encontrado"));
    }

    private void preencher(Ingrediente i, IngredienteDTO.Request req) {
        i.setNome(req.nome().trim());
        i.setSku(req.sku().trim().toUpperCase());
        i.setUnidadePadrao(req.unidadePadrao());
        i.setEstoqueMinimo(req.estoqueMinimo());
        i.setCustoUnitario(req.custoUnitario());
        i.setStatus(req.status() != null ? req.status() : Status.ATIVO);
    }
}
