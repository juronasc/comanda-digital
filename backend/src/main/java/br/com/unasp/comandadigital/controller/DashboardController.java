package br.com.unasp.comandadigital.controller;

import br.com.unasp.comandadigital.dto.DashboardDTO;
import br.com.unasp.comandadigital.dto.EstoqueDTO;
import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.service.DashboardService;
import br.com.unasp.comandadigital.service.EstoqueService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@Tag(name = "Dashboard")
@RestController
@RequestMapping("/api/admin/dashboard")
@PreAuthorize("hasAnyRole('ADMIN','GERENTE')")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService service;
    private final EstoqueService estoqueService;

    @Operation(summary = "KPIs do dia: faturamento, pedidos, ticket médio, food cost médio")
    @GetMapping("/resumo")
    public DashboardDTO.ResumoResponse resumo(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data) {
        return service.resumo(data);
    }

    @Operation(summary = "Top 5 pratos mais vendidos no período (padrão: últimos 30 dias)")
    @GetMapping("/top-pratos")
    public List<DashboardDTO.TopPratoResponse> topPratos(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim) {
        return service.topPratos(inicio, fim);
    }

    @Operation(summary = "Faturamento por dia (padrão: últimos 7 dias)")
    @GetMapping("/vendas-periodo")
    public List<DashboardDTO.VendaDiaResponse> vendas(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim) {
        return service.vendasPorPeriodo(inicio, fim);
    }

    @Operation(summary = "Ingredientes críticos (mesmo dado de /estoque/alertas)")
    @GetMapping("/alertas")
    public PageResponse<EstoqueDTO.SaldoResponse> alertas(@ParameterObject @PageableDefault(size = 10) Pageable pageable) {
        return estoqueService.alertas(pageable);
    }
}
