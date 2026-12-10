package br.com.unasp.comandadigital.dto;

import br.com.unasp.comandadigital.model.PedidoCompra;
import br.com.unasp.comandadigital.model.StatusCompra;
import br.com.unasp.comandadigital.model.UnidadeMedida;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class CompraDTO {
    private CompraDTO() {}

    /** precoUnitario opcional: se vier vazio, usa o preço do catálogo do fornecedor. */
    public record ItemRequest(
            @NotNull(message = "Informe o ingrediente") Long ingredienteId,
            @NotNull(message = "Informe a quantidade") @DecimalMin(value = "0.001", message = "Quantidade deve ser maior que zero") BigDecimal quantidade,
            @DecimalMin(value = "0.0001", message = "Preço deve ser maior que zero") BigDecimal precoUnitario) {}

    public record Request(
            @NotNull(message = "Informe o fornecedor") Long fornecedorId,
            @Size(max = 500) String observacoes,
            @NotEmpty(message = "Adicione pelo menos um item") @Valid List<ItemRequest> itens) {}

    /** RF-025: lote e validade de cada item recebido (opcionais). */
    public record RecebimentoItem(@NotNull Long itemId, @Size(max = 40) String lote, LocalDate validade) {}

    public record RecebimentoRequest(@Valid List<RecebimentoItem> itens) {}

    public record ItemResponse(Long id, Long ingredienteId, String ingredienteNome, UnidadeMedida unidade,
                               BigDecimal quantidade, BigDecimal precoUnitario, BigDecimal subtotal) {}

    public record Response(Long id, Long fornecedorId, String fornecedorNome, StatusCompra status,
                           BigDecimal valorTotal, String observacoes, String usuarioNome,
                           LocalDateTime createdAt, LocalDateTime updatedAt, List<ItemResponse> itens) {
        public static Response de(PedidoCompra c) {
            List<ItemResponse> itens = c.getItens().stream().map(i -> new ItemResponse(i.getId(),
                    i.getIngrediente().getId(), i.getIngrediente().getNome(), i.getIngrediente().getUnidadePadrao(),
                    i.getQuantidade(), i.getPrecoUnitario(), i.getSubtotal())).toList();
            return new Response(c.getId(), c.getFornecedor().getId(), c.getFornecedor().getRazaoSocial(),
                    c.getStatus(), c.getValorTotal(), c.getObservacoes(), c.getUsuario().getNome(),
                    c.getCreatedAt(), c.getUpdatedAt(), itens);
        }
    }
}
