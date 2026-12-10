package br.com.unasp.comandadigital.controller;

import br.com.unasp.comandadigital.dto.CompraDTO;
import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.model.StatusCompra;
import br.com.unasp.comandadigital.security.UsuarioPrincipal;
import br.com.unasp.comandadigital.service.CompraService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Compras")
@RestController
@RequestMapping("/api/admin/compras")
@PreAuthorize("hasAnyRole('ADMIN','GERENTE')")
@RequiredArgsConstructor
public class CompraController {

    private final CompraService service;

    @GetMapping
    public PageResponse<CompraDTO.Response> listar(@RequestParam(required = false) StatusCompra status,
                                                   @RequestParam(required = false) Long fornecedorId,
            @ParameterObject @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return service.listar(status, fornecedorId, pageable);
    }

    @GetMapping("/{id}")
    public CompraDTO.Response buscar(@PathVariable Long id) {
        return service.buscar(id);
    }

    @Operation(summary = "Criar pedido de compra (RASCUNHO)")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CompraDTO.Response criar(@Valid @RequestBody CompraDTO.Request req,
                                    @AuthenticationPrincipal UsuarioPrincipal usuario) {
        return service.criar(req, usuario.id());
    }

    @PutMapping("/{id}")
    public CompraDTO.Response atualizar(@PathVariable Long id, @Valid @RequestBody CompraDTO.Request req) {
        return service.atualizar(id, req);
    }

    @Operation(summary = "RASCUNHO > ENVIADO")
    @PatchMapping("/{id}/enviar")
    public CompraDTO.Response enviar(@PathVariable Long id) {
        return service.enviar(id);
    }

    @Operation(summary = "Registrar recebimento: entrada no estoque + atualiza custo do ingrediente")
    @PostMapping("/{id}/receber")
    public CompraDTO.Response receber(@PathVariable Long id, @Valid @RequestBody(required = false) CompraDTO.RecebimentoRequest req,
                                      @AuthenticationPrincipal UsuarioPrincipal usuario) {
        return service.receber(id, req, usuario.id());
    }

    @Operation(summary = "Cancelar pedido de compra (exclusão lógica)")
    @DeleteMapping("/{id}")
    public CompraDTO.Response cancelar(@PathVariable Long id) {
        return service.cancelar(id);
    }
}
