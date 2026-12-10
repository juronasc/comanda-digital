package br.com.unasp.comandadigital.dto;

import br.com.unasp.comandadigital.model.Ingrediente;
import br.com.unasp.comandadigital.model.Status;
import br.com.unasp.comandadigital.model.UnidadeMedida;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class IngredienteDTO {
    private IngredienteDTO() {}

    public record Request(
            @NotBlank(message = "Informe o nome") @Size(max = 120) String nome,
            @NotBlank(message = "Informe o SKU") @Size(max = 40) String sku,
            @NotNull(message = "Informe a unidade padrão") UnidadeMedida unidadePadrao,
            @NotNull(message = "Informe o estoque mínimo") @DecimalMin(value = "0") BigDecimal estoqueMinimo,
            @NotNull(message = "Informe o custo unitário") @DecimalMin(value = "0") BigDecimal custoUnitario,
            Status status) {}

    public record Response(Long id, String nome, String sku, UnidadeMedida unidadePadrao, BigDecimal estoqueMinimo,
                           BigDecimal custoUnitario, Status status, BigDecimal saldo) {
        public static Response de(Ingrediente i, BigDecimal saldo) {
            return new Response(i.getId(), i.getNome(), i.getSku(), i.getUnidadePadrao(), i.getEstoqueMinimo(),
                    i.getCustoUnitario(), i.getStatus(), saldo);
        }
    }

    /** RF-026: ponto do gráfico de evolução de preço. */
    public record PrecoHistoricoResponse(Long id, Long fornecedorId, String fornecedorNome, BigDecimal preco,
                                         String origem, LocalDateTime data) {}
}
