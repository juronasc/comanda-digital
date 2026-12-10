package br.com.unasp.comandadigital.controller;

import br.com.unasp.comandadigital.dto.EstoqueDTO;
import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.model.MotivoMovimentacao;
import br.com.unasp.comandadigital.model.TipoMovimentacao;
import br.com.unasp.comandadigital.security.UsuarioPrincipal;
import br.com.unasp.comandadigital.service.EstoqueService;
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

@Tag(name = "Estoque")
@RestController
@RequestMapping("/api/admin/estoque")
@PreAuthorize("hasAnyRole('ADMIN','GERENTE')")
@RequiredArgsConstructor
public class EstoqueController {

    private final EstoqueService service;

    @Operation(summary = "Saldo atual (entradas - saídas) de cada ingrediente")
    @GetMapping("/saldo")
    public PageResponse<EstoqueDTO.SaldoResponse> saldo(@RequestParam(required = false) String busca,
            @ParameterObject @PageableDefault(size = 20, sort = "nome") Pageable pageable) {
        return service.listarSaldo(busca, pageable);
    }

    @Operation(summary = "Ingredientes abaixo do estoque mínimo")
    @GetMapping("/alertas")
    public PageResponse<EstoqueDTO.SaldoResponse> alertas(@ParameterObject @PageableDefault(size = 20) Pageable pageable) {
        return service.alertas(pageable);
    }

    @Operation(summary = "Registrar movimentação manual: SAIDA (perda) ou ENTRADA (ajuste)")
    @PostMapping("/movimentacao")
    @ResponseStatus(HttpStatus.CREATED)
    public EstoqueDTO.MovimentacaoResponse registrar(@Valid @RequestBody EstoqueDTO.MovimentacaoRequest req,
                                                     @AuthenticationPrincipal UsuarioPrincipal usuario) {
        return service.registrarManual(req, usuario.id());
    }

    @Operation(summary = "Histórico de movimentações")
    @GetMapping("/movimentacoes")
    public PageResponse<EstoqueDTO.MovimentacaoResponse> movimentacoes(
            @RequestParam(required = false) Long ingredienteId,
            @RequestParam(required = false) TipoMovimentacao tipo,
            @RequestParam(required = false) MotivoMovimentacao motivo,
            @ParameterObject @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return service.movimentacoes(ingredienteId, tipo, motivo, pageable);
    }
}
