package br.com.unasp.comandadigital.dto;

import br.com.unasp.comandadigital.model.Perfil;
import br.com.unasp.comandadigital.model.Status;
import br.com.unasp.comandadigital.model.Usuario;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class UsuarioDTO {
    private UsuarioDTO() {}

    /** RF-041: admin cria/edita usuários internos. Na edição, senha em branco mantém a atual. */
    public record Request(
            @NotBlank(message = "Informe o nome") @Size(max = 120) String nome,
            @NotBlank(message = "Informe o email") @Email(message = "Email inválido") String email,
            @Size(min = 6, message = "A senha deve ter pelo menos 6 caracteres") String senha,
            @NotNull(message = "Informe o perfil") Perfil perfil,
            String telefone,
            String endereco,
            Status status) {}

    /** RNF01: a senha NUNCA aparece no response. */
    public record Response(Long id, String nome, String email, Perfil perfil, String telefone,
                           String endereco, Status status, LocalDateTime createdAt) {
        public static Response de(Usuario u) {
            return new Response(u.getId(), u.getNome(), u.getEmail(), u.getPerfil(), u.getTelefone(),
                    u.getEndereco(), u.getStatus(), u.getCreatedAt());
        }
    }
}
