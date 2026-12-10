package br.com.unasp.comandadigital.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public final class DashboardDTO {
    private DashboardDTO() {}

    /** RF-034: KPIs do dia. */
    public record ResumoResponse(LocalDate data, BigDecimal faturamento, long totalPedidos, BigDecimal ticketMedio,
                                 BigDecimal foodCostMedio, long pedidosEmAndamento, long ingredientesEmAlerta) {}

    /** RF-035 */
    public record TopPratoResponse(Long pratoId, String nome, long quantidade, BigDecimal faturamento) {}

    /** RF-037 */
    public record VendaDiaResponse(LocalDate data, BigDecimal faturamento, long pedidos, BigDecimal ticketMedio) {}
}
