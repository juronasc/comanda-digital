package br.com.unasp.comandadigital.service;

import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.dto.PratoDTO;
import br.com.unasp.comandadigital.exception.RecursoNaoEncontradoException;
import br.com.unasp.comandadigital.exception.RegraNegocioException;
import br.com.unasp.comandadigital.model.Categoria;
import br.com.unasp.comandadigital.model.Prato;
import br.com.unasp.comandadigital.model.Status;
import br.com.unasp.comandadigital.model.StatusPrato;
import br.com.unasp.comandadigital.repository.FichaTecnicaRepository;
import br.com.unasp.comandadigital.repository.PratoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

/** RF-001, RF-002, RF-010, RN01, RN09. */
@Service
@RequiredArgsConstructor
public class PratoService {

    private final PratoRepository repository;
    private final FichaTecnicaRepository fichaRepository;
    private final CategoriaService categoriaService;
    private final FichaTecnicaService fichaTecnicaService;

    // ------------------------------------------------------------------ cardápio público

    /** RF-001 + RN09: só pratos ATIVOS, com filtro opcional por categoria. */
    @Transactional(readOnly = true)
    public PageResponse<PratoDTO.CardapioResponse> cardapio(Long categoriaId, Pageable pageable) {
        return PageResponse.de(repository.buscarCardapio(categoriaId, pageable), PratoDTO.CardapioResponse::de);
    }

    /** RF-002 */
    @Transactional(readOnly = true)
    public PratoDTO.CardapioResponse detalheCardapio(Long id) {
        return repository.buscarAtivoNoCardapio(id).map(PratoDTO.CardapioResponse::de)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Prato não encontrado ou indisponível"));
    }

    // ------------------------------------------------------------------ admin

    @Transactional(readOnly = true)
    public PageResponse<PratoDTO.Response> listar(Long categoriaId, StatusPrato status, String busca, Pageable pageable) {
        Page<Prato> pagina = repository.buscarAdmin(categoriaId, status, EstoqueService.vazioParaNull(busca), pageable);
        Map<Long, PratoDTO.CustoResponse> custos = fichaTecnicaService.custos(pagina.getContent());
        return PageResponse.de(pagina, p -> PratoDTO.Response.de(p, custos.containsKey(p.getId()), custos.get(p.getId())));
    }

    @Transactional(readOnly = true)
    public PratoDTO.Response buscar(Long id) {
        Prato p = buscarEntidade(id);
        Map<Long, PratoDTO.CustoResponse> custos = fichaTecnicaService.custos(java.util.List.of(p));
        return PratoDTO.Response.de(p, custos.containsKey(id), custos.get(id));
    }

    @Transactional
    public PratoDTO.Response criar(PratoDTO.Request req) {
        Prato p = new Prato();
        preencher(p, req);
        // RN01: um prato novo ainda não tem ficha, então não pode nascer ATIVO
        if (p.getStatus() == StatusPrato.ATIVO) {
            throw new RegraNegocioException("Cadastre a ficha técnica (com pelo menos 1 ingrediente) antes de ativar o prato (RN01). "
                    + "Salve o prato como INATIVO ou PAUSADO.");
        }
        return buscarSalvo(repository.save(p));
    }

    @Transactional
    public PratoDTO.Response atualizar(Long id, PratoDTO.Request req) {
        Prato p = buscarEntidade(id);
        preencher(p, req);
        validarAtivacao(p);
        return buscarSalvo(repository.save(p));
    }

    /** Liga/desliga o prato no cardápio sem reenviar todos os campos. */
    @Transactional
    public PratoDTO.Response alterarStatus(Long id, StatusPrato status) {
        Prato p = buscarEntidade(id);
        p.setStatus(status);
        validarAtivacao(p);
        return buscarSalvo(repository.save(p));
    }

    /** RN06: exclusão lógica. */
    @Transactional
    public void desativar(Long id) {
        Prato p = buscarEntidade(id);
        p.setStatus(StatusPrato.INATIVO);
        repository.save(p);
    }

    /** RN01: prato só fica ATIVO com ficha técnica de pelo menos 1 ingrediente. */
    private void validarAtivacao(Prato p) {
        if (p.getStatus() == StatusPrato.ATIVO && fichaRepository.contarItens(p.getId()) == 0) {
            throw new RegraNegocioException("O prato só pode ficar ATIVO depois de ter ficha técnica com pelo menos 1 ingrediente (RN01)");
        }
    }

    private void preencher(Prato p, PratoDTO.Request req) {
        Categoria c = categoriaService.buscarEntidade(req.categoriaId());
        if (c.getStatus() != Status.ATIVO) {
            throw new RegraNegocioException("A categoria " + c.getNome() + " está inativa");
        }
        p.setCategoria(c);
        p.setNome(req.nome().trim());
        p.setDescricao(req.descricao());
        p.setFotoUrl(req.fotoUrl());
        p.setPrecoVenda(req.precoVenda());
        p.setTempoPreparoMin(req.tempoPreparoMin());
        p.setStatus(req.status() != null ? req.status() : StatusPrato.INATIVO);
    }

    private PratoDTO.Response buscarSalvo(Prato p) {
        Map<Long, PratoDTO.CustoResponse> custos = fichaTecnicaService.custos(java.util.List.of(p));
        return PratoDTO.Response.de(p, custos.containsKey(p.getId()), custos.get(p.getId()));
    }

    public Prato buscarEntidade(Long id) {
        return repository.findById(id).orElseThrow(() -> new RecursoNaoEncontradoException("Prato não encontrado"));
    }
}
