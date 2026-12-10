package br.com.unasp.comandadigital.dto;

import br.com.unasp.comandadigital.model.UnidadeMedida;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.List;

public final class FichaTecnicaDTO {
    private FichaTecnicaDTO() {}

    public record ItemRequest(
            @NotNull(message = "Informe o ingrediente") Long ingredienteId,
            @NotNull(message = "Informe a quantidade") @DecimalMin(value = "0.001", message = "Quantidade deve ser maior que zero") BigDecimal quantidade,
            @NotNull(message = "Informe a unidade") UnidadeMedida unidade,
            // RN08: fator de correção >= 1.0. Usamos @DecimalMin porque @Min não aceita casas decimais.
            @NotNull(message = "Informe o fator de correção") @DecimalMin(value = "1.0", message = "O fator de correção não pode ser menor que 1.0") BigDecimal fatorCorrecao) {}

    public record Request(
            @NotNull(message = "Informe o rendimento") @Min(value = 1, message = "Rendimento mínimo é 1 porção") Integer rendimento,
            String modoPreparo,
            @NotNull @Valid List<ItemRequest> itens) {}

    public record ItemResponse(Long id, Long ingredienteId, String ingredienteNome, BigDecimal quantidade,
                               UnidadeMedida unidade, BigDecimal fatorCorrecao, UnidadeMedida unidadePadrao,
                               BigDecimal custoUnitario, BigDecimal custo) {}

    /**
     * custoPorcao = SUM(qtd x fator_correcao x custo_unitario) / rendimento (RF-012).
     * alerta preenchido quando food cost > 35% (RN02) - apenas aviso, não bloqueia.
     */
    public record Response(Long id, Long pratoId, String pratoNome, BigDecimal precoVenda, Integer rendimento,
                           String modoPreparo, List<ItemResponse> itens, BigDecimal custoTotal,
                           BigDecimal custoPorcao, BigDecimal foodCost, String faixa, String alerta) {}
}
