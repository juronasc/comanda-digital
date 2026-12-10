package br.com.unasp.comandadigital.controller;

import br.com.unasp.comandadigital.dto.IngredienteDTO;
import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.model.Status;
import br.com.unasp.comandadigital.service.IngredienteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Ingredientes")
@RestController
@RequestMapping("/api/admin/ingredientes")
@PreAuthorize("hasAnyRole('ADMIN','GERENTE')")
@RequiredArgsConstructor
public class IngredienteController {

    private final IngredienteService service;

    @GetMapping
    public PageResponse<IngredienteDTO.Response> listar(@RequestParam(required = false) Status status,
                                                        @RequestParam(required = false) String busca,
            @ParameterObject @PageableDefault(size = 20, sort = "nome") Pageable pageable) {
        return service.listar(status, busca, pageable);
    }

    @GetMapping("/{id}")
    public IngredienteDTO.Response buscar(@PathVariable Long id) {
        return service.buscar(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public IngredienteDTO.Response criar(@Valid @RequestBody IngredienteDTO.Request req) {
        return service.criar(req);
    }

    @PutMapping("/{id}")
    public IngredienteDTO.Response atualizar(@PathVariable Long id, @Valid @RequestBody IngredienteDTO.Request req) {
        return service.atualizar(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desativar(@PathVariable Long id) {
        service.desativar(id);
    }

    @Operation(summary = "Histórico de preços do ingrediente (gráfico RF-026)")
    @GetMapping("/{id}/historico-precos")
    public PageResponse<IngredienteDTO.PrecoHistoricoResponse> historico(@PathVariable Long id,
            @ParameterObject @PageableDefault(size = 200) Pageable pageable) {
        return service.historicoPrecos(id, pageable);
    }
}
