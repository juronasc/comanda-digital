package br.com.unasp.comandadigital.dto;

import br.com.unasp.comandadigital.model.Prato;
import br.com.unasp.comandadigital.model.StatusPrato;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public final class PratoDTO {
    private PratoDTO() {}

    public record Request(
            @NotNull(message = "Informe a categoria") Long categoriaId,
            @NotBlank(message = "Informe o nome") @Size(max = 120) String nome,
            String descricao,
            @Size(max = 500) String fotoUrl,
            @NotNull(message = "Informe o preço") @DecimalMin(value = "0.01", message = "Preço deve ser maior que zero") BigDecimal precoVenda,
            @NotNull(message = "Informe o tempo de preparo") @Min(value = 0) Integer tempoPreparoMin,
            StatusPrato status) {}

    /** Visão do admin, já com custo e food cost calculados. */
    public record Response(Long id, Long categoriaId, String categoriaNome, String nome, String descricao,
                           String fotoUrl, BigDecimal precoVenda, Integer tempoPreparoMin, StatusPrato status,
                           boolean possuiFicha, BigDecimal custo, BigDecimal foodCost, String faixaFoodCost) {
        public static Response de(Prato p, boolean possuiFicha, CustoResponse custo) {
            return new Response(p.getId(), p.getCategoria().getId(), p.getCategoria().getNome(), p.getNome(),
                    p.getDescricao(), p.getFotoUrl(), p.getPrecoVenda(), p.getTempoPreparoMin(), p.getStatus(),
                    possuiFicha,
                    custo != null ? custo.custo() : null,
                    custo != null ? custo.foodCost() : null,
                    custo != null ? custo.faixa() : null);
        }
    }

    /** Visão pública do cardápio (RF-001/RF-002): sem custo, sem dados internos. */
    public record CardapioResponse(Long id, String nome, String descricao, String fotoUrl, BigDecimal precoVenda,
                                   Integer tempoPreparoMin, Long categoriaId, String categoriaNome) {
        public static CardapioResponse de(Prato p) {
            return new CardapioResponse(p.getId(), p.getNome(), p.getDescricao(), p.getFotoUrl(), p.getPrecoVenda(),
                    p.getTempoPreparoMin(), p.getCategoria().getId(), p.getCategoria().getNome());
        }
    }

    /** RF-012/RF-013: custo do prato + food cost com faixa de cor. */
    public record CustoResponse(Long pratoId, BigDecimal precoVenda, BigDecimal custo, BigDecimal foodCost,
                                String faixa, String alerta) {}
}
