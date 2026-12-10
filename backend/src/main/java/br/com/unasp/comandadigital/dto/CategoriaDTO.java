package br.com.unasp.comandadigital.dto;

import br.com.unasp.comandadigital.model.Categoria;
import br.com.unasp.comandadigital.model.Status;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class CategoriaDTO {
    private CategoriaDTO() {}

    public record Request(
            @NotBlank(message = "Informe o nome") @Size(max = 80) String nome,
            @Size(max = 255) String descricao,
            @Min(value = 0, message = "A ordem não pode ser negativa") Integer ordem,
            Status status) {}

    public record Response(Long id, String nome, String descricao, Integer ordem, Status status) {
        public static Response de(Categoria c) {
            return new Response(c.getId(), c.getNome(), c.getDescricao(), c.getOrdem(), c.getStatus());
        }
    }
}
