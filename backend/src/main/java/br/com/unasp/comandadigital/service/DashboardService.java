package br.com.unasp.comandadigital.service;

import br.com.unasp.comandadigital.dto.DashboardDTO;
import br.com.unasp.comandadigital.dto.PratoDTO;
import br.com.unasp.comandadigital.model.Pedido;
import br.com.unasp.comandadigital.model.Prato;
import br.com.unasp.comandadigital.repository.PedidoItemRepository;
import br.com.unasp.comandadigital.repository.PedidoRepository;
import br.com.unasp.comandadigital.repository.PratoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/** RF-034 a RF-037. */
@Service
@RequiredArgsConstructor
public class DashboardService {

    private final PedidoRepository pedidoRepository;
    private final PedidoItemRepository pedidoItemRepository;
    private final PratoRepository pratoRepository;
    private final FichaTecnicaService fichaTecnicaService;
    private final EstoqueService estoqueService;
    private final PedidoService pedidoService;

    /** RF-034: faturamento, nº de pedidos, ticket médio e food cost médio do dia. */
    @Transactional(readOnly = true)
    public DashboardDTO.ResumoResponse resumo(LocalDate data) {
        LocalDate dia = data != null ? data : LocalDate.now();
        LocalDateTime inicio = dia.atStartOfDay();
        LocalDateTime fim = dia.plusDays(1).atStartOfDay();

        BigDecimal faturamento = pedidoRepository.faturamento(inicio, fim);
        long total = pedidoRepository.totalPedidos(inicio, fim);
        BigDecimal ticket = total == 0 ? BigDecimal.ZERO
                : faturamento.divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP);

        return new DashboardDTO.ResumoResponse(dia, faturamento, total, ticket, foodCostMedio(inicio, fim),
                pedidoService.contarEmAndamento(), estoqueService.contarAlertas());
    }

    /**
     * Food cost médio ponderado pelas vendas do período:
     * soma(custo da porção x qtd vendida) / soma(valor vendido dos pratos) x 100.
     */
    private BigDecimal foodCostMedio(LocalDateTime inicio, LocalDateTime fim) {
        List<PedidoItemRepository.VendaPratoProjection> vendas = pedidoItemRepository.vendasPorPrato(inicio, fim);
        if (vendas.isEmpty()) return null;
        List<Prato> pratos = pratoRepository.findAllById(vendas.stream().map(PedidoItemRepository.VendaPratoProjection::getPratoId).toList());
        Map<Long, PratoDTO.CustoResponse> custos = fichaTecnicaService.custos(pratos);

        BigDecimal custoTotal = BigDecimal.ZERO;
        BigDecimal vendido = BigDecimal.ZERO;
        for (var v : vendas) {
            PratoDTO.CustoResponse c = custos.get(v.getPratoId());
            if (c == null) continue;
            custoTotal = custoTotal.add(c.custo().multiply(BigDecimal.valueOf(v.getQuantidade())));
            vendido = vendido.add(v.getFaturamento());
        }
        if (vendido.signum() == 0) return null;
        return custoTotal.multiply(new BigDecimal("100")).divide(vendido, 1, RoundingMode.HALF_UP);
    }

    /** RF-035: top 5 pratos mais vendidos no período (padrão: últimos 30 dias). */
    @Transactional(readOnly = true)
    public List<DashboardDTO.TopPratoResponse> topPratos(LocalDate inicio, LocalDate fim) {
        LocalDate f = fim != null ? fim : LocalDate.now();
        LocalDate i = inicio != null ? inicio : f.minusDays(29);
        return pedidoItemRepository.topPratos(i.atStartOfDay(), f.plusDays(1).atStartOfDay(), PageRequest.of(0, 5))
                .stream()
                .map(t -> new DashboardDTO.TopPratoResponse(t.getPratoId(), t.getNome(), t.getQuantidade(), t.getFaturamento()))
                .toList();
    }

    /** RF-037: faturamento por dia (padrão: últimos 7 dias). Dias sem venda aparecem com zero. */
    @Transactional(readOnly = true)
    public List<DashboardDTO.VendaDiaResponse> vendasPorPeriodo(LocalDate inicio, LocalDate fim) {
        LocalDate f = fim != null ? fim : LocalDate.now();
        LocalDate i = inicio != null ? inicio : f.minusDays(6);
        if (ChronoUnit.DAYS.between(i, f) > 366) {
            throw new IllegalArgumentException("Período máximo de 1 ano");
        }
        Map<LocalDate, List<Pedido>> porDia = pedidoRepository.pedidosValidos(i.atStartOfDay(), f.plusDays(1).atStartOfDay())
                .stream().collect(Collectors.groupingBy(p -> p.getCreatedAt().toLocalDate()));

        List<DashboardDTO.VendaDiaResponse> serie = new ArrayList<>();
        for (LocalDate d = i; !d.isAfter(f); d = d.plusDays(1)) {
            List<Pedido> pedidos = porDia.getOrDefault(d, List.of());
            BigDecimal fat = pedidos.stream().map(Pedido::getValorTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal ticket = pedidos.isEmpty() ? BigDecimal.ZERO
                    : fat.divide(BigDecimal.valueOf(pedidos.size()), 2, RoundingMode.HALF_UP);
            serie.add(new DashboardDTO.VendaDiaResponse(d, fat, pedidos.size(), ticket));
        }
        return serie;
    }
}
