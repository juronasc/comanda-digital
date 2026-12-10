package br.com.unasp.comandadigital.controller;

import br.com.unasp.comandadigital.dto.CategoriaDTO;
import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.model.Status;
import br.com.unasp.comandadigital.service.CategoriaService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Categorias")
@RestController
@RequestMapping("/api/admin/categorias")
@PreAuthorize("hasAnyRole('ADMIN','GERENTE')")
@RequiredArgsConstructor
public class CategoriaController {

    private final CategoriaService service;

    @GetMapping
    public PageResponse<CategoriaDTO.Response> listar(@RequestParam(required = false) Status status,
            @ParameterObject @PageableDefault(size = 20, sort = "ordem") Pageable pageable) {
        return service.listar(status, pageable);
    }

    @GetMapping("/{id}")
    public CategoriaDTO.Response buscar(@PathVariable Long id) {
        return service.buscar(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CategoriaDTO.Response criar(@Valid @RequestBody CategoriaDTO.Request req) {
        return service.criar(req);
    }

    @PutMapping("/{id}")
    public CategoriaDTO.Response atualizar(@PathVariable Long id, @Valid @RequestBody CategoriaDTO.Request req) {
        return service.atualizar(id, req);
    }

    /** Exclusão lógica: status = INATIVO (RN06). */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desativar(@PathVariable Long id) {
        service.desativar(id);
    }
}
