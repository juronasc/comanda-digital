package br.com.unasp.comandadigital.service;

import br.com.unasp.comandadigital.dto.CategoriaDTO;
import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.exception.RecursoNaoEncontradoException;
import br.com.unasp.comandadigital.model.Categoria;
import br.com.unasp.comandadigital.model.Status;
import br.com.unasp.comandadigital.repository.CategoriaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** RF-009 */
@Service
@RequiredArgsConstructor
public class CategoriaService {

    private final CategoriaRepository repository;

    @Transactional(readOnly = true)
    public PageResponse<CategoriaDTO.Response> listar(Status status, Pageable pageable) {
        return PageResponse.de(repository.buscar(status, pageable), CategoriaDTO.Response::de);
    }

    @Transactional(readOnly = true)
    public CategoriaDTO.Response buscar(Long id) {
        return CategoriaDTO.Response.de(buscarEntidade(id));
    }

    @Transactional
    public CategoriaDTO.Response criar(CategoriaDTO.Request req) {
        Categoria c = new Categoria();
        preencher(c, req);
        return CategoriaDTO.Response.de(repository.save(c));
    }

    @Transactional
    public CategoriaDTO.Response atualizar(Long id, CategoriaDTO.Request req) {
        Categoria c = buscarEntidade(id);
        preencher(c, req);
        return CategoriaDTO.Response.de(repository.save(c));
    }

    /** RN06: desativa em vez de apagar. Os pratos dela somem do cardápio público (RN09). */
    @Transactional
    public void desativar(Long id) {
        Categoria c = buscarEntidade(id);
        c.setStatus(Status.INATIVO);
        repository.save(c);
    }

    public Categoria buscarEntidade(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Categoria não encontrada"));
    }

    private void preencher(Categoria c, CategoriaDTO.Request req) {
        c.setNome(req.nome().trim());
        c.setDescricao(req.descricao());
        c.setOrdem(req.ordem() != null ? req.ordem() : 0);
        c.setStatus(req.status() != null ? req.status() : Status.ATIVO);
    }
}
