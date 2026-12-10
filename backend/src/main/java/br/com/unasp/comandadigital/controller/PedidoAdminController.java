package br.com.unasp.comandadigital.controller;

import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.dto.PedidoDTO;
import br.com.unasp.comandadigital.model.StatusPedido;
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
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@Tag(name = "Pedidos (cozinha / gerência)")
@RestController
@RequestMapping("/api/admin/pedidos")
@PreAuthorize("hasAnyRole('ADMIN','GERENTE','COZINHEIRO')")
@RequiredArgsConstructor
public class PedidoAdminController {

    private final PedidoService service;

    @Operation(summary = "Listar pedidos com filtros (status pode repetir: ?status=RECEBIDO&status=CONFIRMADO)")
    @GetMapping
    public PageResponse<PedidoDTO.Response> listar(
            @RequestParam(required = false) List<StatusPedido> status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @RequestParam(required = false) String canal,
            @ParameterObject @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return service.listar(status, dataInicio, dataFim, canal, pageable);
    }

    @Operation(summary = "Detalhe do pedido")
    @GetMapping("/{id}")
    public PedidoDTO.Response detalhe(@PathVariable Long id) {
        return service.detalhe(id);
    }

    @Operation(summary = "Avançar status. CONFIRMADO dá baixa automática no estoque")
    @PatchMapping("/{id}/status")
    public PedidoDTO.Response alterarStatus(@PathVariable Long id, @Valid @RequestBody PedidoDTO.StatusRequest req,
                                            @AuthenticationPrincipal UsuarioPrincipal usuario) {
        return service.alterarStatus(id, req.status(), usuario);
    }

    /** RN04: depois de EM_PREPARO, o service só permite GERENTE/ADMIN. */
    @Operation(summary = "Cancelar com motivo (estorna o estoque)")
    @PatchMapping("/{id}/cancelar")
    public PedidoDTO.Response cancelar(@PathVariable Long id, @Valid @RequestBody PedidoDTO.CancelarRequest req,
                                       @AuthenticationPrincipal UsuarioPrincipal usuario) {
        return service.cancelarPeloPainel(id, req.motivo(), usuario);
    }
}
