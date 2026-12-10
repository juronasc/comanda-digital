package br.com.unasp.comandadigital.dto;

import br.com.unasp.comandadigital.model.Fornecedor;
import br.com.unasp.comandadigital.model.FornecedorProduto;
import br.com.unasp.comandadigital.model.Status;
import br.com.unasp.comandadigital.model.UnidadeMedida;
import br.com.unasp.comandadigital.validation.CNPJ;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public final class FornecedorDTO {
    private FornecedorDTO() {}

    public record Request(
            @NotBlank(message = "Informe a razão social") @Size(max = 150) String razaoSocial,
            @NotBlank(message = "Informe o CNPJ") @CNPJ String cnpj,
            @Size(max = 20) String telefone,
            @Email(message = "Email inválido") @Size(max = 150) String email,
            @Size(max = 255) String categorias,
            Status status) {}

    public record Response(Long id, String razaoSocial, String cnpj, String telefone, String email,
                           String categorias, Status status) {
        public static Response de(Fornecedor f) {
            return new Response(f.getId(), f.getRazaoSocial(), f.getCnpj(), f.getTelefone(), f.getEmail(),
                    f.getCategorias(), f.getStatus());
        }
    }

    /** RF-022: item do catálogo do fornecedor. Preço por unidade padrão do ingrediente. */
    public record ProdutoRequest(
            @NotNull(message = "Informe o ingrediente") Long ingredienteId,
            @NotNull(message = "Informe o preço") @DecimalMin(value = "0.0001", message = "Preço deve ser maior que zero") BigDecimal preco,
            @Size(max = 30) String unidadeVenda) {}

    public record ProdutoResponse(Long id, Long fornecedorId, String fornecedorNome, Long ingredienteId,
                                  String ingredienteNome, UnidadeMedida unidadePadrao, BigDecimal preco,
                                  String unidadeVenda, Status status) {
        public static ProdutoResponse de(FornecedorProduto p) {
            return new ProdutoResponse(p.getId(), p.getFornecedor().getId(), p.getFornecedor().getRazaoSocial(),
                    p.getIngrediente().getId(), p.getIngrediente().getNome(), p.getIngrediente().getUnidadePadrao(),
                    p.getPreco(), p.getUnidadeVenda(), p.getStatus());
        }
    }

    /** RF-023: linha da cotação comparativa. */
    public record CotacaoResponse(Long fornecedorId, String fornecedorNome, String cnpj, String telefone,
                                  String email, BigDecimal preco, String unidadeVenda, boolean maisBarato,
                                  BigDecimal diferencaPercentual) {}
}
