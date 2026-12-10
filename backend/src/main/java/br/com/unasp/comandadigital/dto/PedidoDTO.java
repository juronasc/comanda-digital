package br.com.unasp.comandadigital.dto;

import br.com.unasp.comandadigital.model.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class PedidoDTO {
    private PedidoDTO() {}

    public record ItemRequest(
            @NotNull(message = "Informe o prato") Long pratoId,
            @NotNull @Min(value = 1, message = "Quantidade mínima é 1") @Max(value = 50) Integer quantidade,
            @Size(max = 255) String observacoes) {}

    /**
     * RF-006: checkout. Pagamento simulado: pagarAgora=true marca como PAGO;
     * false marca como PAGAR_NA_ENTREGA. enderecoEntrega vazio usa o endereço do cadastro.
     */
    public record CriarRequest(
            @NotEmpty(message = "O carrinho está vazio") @Valid List<ItemRequest> itens,
            @Size(max = 255) String enderecoEntrega,
            @Size(max = 500) String observacoes,
            @NotNull(message = "Escolha a forma de pagamento") FormaPagamento formaPagamento,
            boolean pagarAgora) {}

    public record StatusRequest(@NotNull(message = "Informe o novo status") StatusPedido status) {}

    /** RF-018: cancelamento exige motivo. */
    public record CancelarRequest(@NotBlank(message = "Informe o motivo do cancelamento") @Size(max = 500) String motivo) {}

    public record ItemResponse(Long id, Long pratoId, String pratoNome, String fotoUrl, Integer quantidade,
                               BigDecimal precoUnitario, BigDecimal subtotal, String observacoes) {}

    public record HistoricoResponse(StatusPedido status, LocalDateTime data, String usuarioNome) {}

    public record Response(Long id, StatusPedido status, BigDecimal subtotal, BigDecimal taxaEntrega,
                           BigDecimal valorTotal, String enderecoEntrega, String observacoes,
                           String motivoCancelamento, FormaPagamento formaPagamento,
                           StatusPagamento statusPagamento, String canal, Long clienteId, String clienteNome,
                           String clienteEmail, String clienteTelefone, LocalDateTime createdAt,
                           LocalDateTime updatedAt, List<ItemResponse> itens, List<HistoricoResponse> historico) {
        public static Response de(Pedido p) {
            List<ItemResponse> itens = p.getItens().stream().map(i -> new ItemResponse(i.getId(),
                    i.getPrato().getId(), i.getPrato().getNome(), i.getPrato().getFotoUrl(), i.getQuantidade(),
                    i.getPrecoUnitario(), i.getPrecoUnitario().multiply(BigDecimal.valueOf(i.getQuantidade())),
                    i.getObservacoes())).toList();
            List<HistoricoResponse> historico = p.getHistorico().stream().map(h -> new HistoricoResponse(
                    h.getStatus(), h.getCreatedAt(), h.getUsuario() != null ? h.getUsuario().getNome() : null)).toList();
            Usuario c = p.getCliente();
            return new Response(p.getId(), p.getStatus(), p.getValorTotal().subtract(p.getTaxaEntrega()),
                    p.getTaxaEntrega(), p.getValorTotal(), p.getEnderecoEntrega(), p.getObservacoes(),
                    p.getMotivoCancelamento(), p.getFormaPagamento(), p.getStatusPagamento(), p.getCanal(),
                    c.getId(), c.getNome(), c.getEmail(), c.getTelefone(), p.getCreatedAt(), p.getUpdatedAt(),
                    itens, historico);
        }
    }

    /** RF-007: status atual + timeline. */
    public record StatusResponse(Long id, StatusPedido status, LocalDateTime atualizadoEm,
                                 List<HistoricoResponse> historico) {}
}
