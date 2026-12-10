package br.com.unasp.comandadigital.controller;

import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.dto.PedidoDTO;
import br.com.unasp.comandadigital.security.UsuarioPrincipal;
import br.com.unasp.comandadigital.service.PedidoService;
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

@Tag(name = "Pedidos do cliente")
@RestController
@RequestMapping("/api/pedidos")
@PreAuthorize("hasRole('CLIENTE')")
@RequiredArgsConstructor
public class PedidoClienteController {

    private final PedidoService service;

    @Operation(summary = "Criar pedido a partir do carrinho (checkout)")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PedidoDTO.Response criar(@Valid @RequestBody PedidoDTO.CriarRequest req,
                                    @AuthenticationPrincipal UsuarioPrincipal usuario) {
        return service.criar(req, usuario.id());
    }

    @Operation(summary = "Meus pedidos (mais recentes primeiro)")
    @GetMapping("/meus")
    public PageResponse<PedidoDTO.Response> meus(@AuthenticationPrincipal UsuarioPrincipal usuario,
            @ParameterObject @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return service.meusPedidos(usuario.id(), pageable);
    }

    @Operation(summary = "Detalhe de um pedido meu")
    @GetMapping("/{id}")
    public PedidoDTO.Response detalhe(@PathVariable Long id, @AuthenticationPrincipal UsuarioPrincipal usuario) {
        return service.detalheDoCliente(id, usuario.id());
    }

    @Operation(summary = "Status atual + timeline do pedido")
    @GetMapping("/{id}/status")
    public PedidoDTO.StatusResponse status(@PathVariable Long id, @AuthenticationPrincipal UsuarioPrincipal usuario) {
        return service.statusDoCliente(id, usuario.id());
    }

    @Operation(summary = "Cancelar meu pedido (só antes de entrar em preparo)")
    @PatchMapping("/{id}/cancelar")
    public PedidoDTO.Response cancelar(@PathVariable Long id, @Valid @RequestBody PedidoDTO.CancelarRequest req,
                                       @AuthenticationPrincipal UsuarioPrincipal usuario) {
        return service.cancelarPeloCliente(id, req.motivo(), usuario.id());
    }
}
