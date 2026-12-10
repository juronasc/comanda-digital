package br.com.unasp.comandadigital.dto;

import br.com.unasp.comandadigital.model.EstoqueMovimentacao;
import br.com.unasp.comandadigital.model.MotivoMovimentacao;
import br.com.unasp.comandadigital.model.TipoMovimentacao;
import br.com.unasp.comandadigital.model.UnidadeMedida;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public final class EstoqueDTO {
    private EstoqueDTO() {}

    /** RF-031: saldo = soma das entradas - soma das saídas. */
    public record SaldoResponse(Long ingredienteId, String nome, String sku, UnidadeMedida unidade, BigDecimal saldo,
                                BigDecimal estoqueMinimo, boolean abaixoMinimo, BigDecimal custoUnitario,
                                BigDecimal valorEmEstoque) {}

    /**
     * Movimentação manual.
     * SAIDA (RF-030): motivo obrigatório entre DESPERDICIO, VENCIMENTO, QUEBRA, USO_INTERNO.
     * ENTRADA (RF-028, ajuste): motivo AJUSTE, com lote/validade/custo opcionais.
     */
    public record MovimentacaoRequest(
            @NotNull(message = "Informe o ingrediente") Long ingredienteId,
            @NotNull(message = "Informe o tipo (ENTRADA ou SAIDA)") TipoMovimentacao tipo,
            @NotNull(message = "Informe a quantidade") @DecimalMin(value = "0.001", message = "Quantidade deve ser maior que zero") BigDecimal quantidade,
            @NotNull(message = "Informe o motivo") MotivoMovimentacao motivo,
            @Size(max = 40) String lote,
            LocalDate validade,
            @DecimalMin(value = "0") BigDecimal custoUnitario,
            @Size(max = 255) String observacao) {}

    /** RF-033: data, tipo, quantidade, motivo, usuário e referência (pedido ou compra). */
    public record MovimentacaoResponse(Long id, Long ingredienteId, String ingredienteNome, UnidadeMedida unidade,
                                       TipoMovimentacao tipo, BigDecimal quantidade, MotivoMovimentacao motivo,
                                       String lote, LocalDate validade, BigDecimal custoUnitario, String observacao,
                                       Long pedidoId, Long pedidoCompraId, String usuarioNome, LocalDateTime createdAt) {
        public static MovimentacaoResponse de(EstoqueMovimentacao m) {
            return new MovimentacaoResponse(m.getId(), m.getIngrediente().getId(), m.getIngrediente().getNome(),
                    m.getIngrediente().getUnidadePadrao(), m.getTipo(), m.getQuantidade(), m.getMotivo(), m.getLote(),
                    m.getValidade(), m.getCustoUnitario(), m.getObservacao(),
                    m.getPedido() != null ? m.getPedido().getId() : null,
                    m.getPedidoCompra() != null ? m.getPedidoCompra().getId() : null,
                    m.getUsuario() != null ? m.getUsuario().getNome() : "Sistema",
                    m.getCreatedAt());
        }
    }
}
