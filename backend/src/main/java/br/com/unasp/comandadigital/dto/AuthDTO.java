package br.com.unasp.comandadigital.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthDTO {
    private AuthDTO() {}

    public record LoginRequest(
            @NotBlank(message = "Informe o email") @Email(message = "Email inválido") String email,
            @NotBlank(message = "Informe a senha") String senha) {}

    /** RF-004: cadastro público. Sempre cria perfil CLIENTE. */
    public record RegisterRequest(
            @NotBlank(message = "Informe o nome") @Size(max = 120) String nome,
            @NotBlank(message = "Informe o email") @Email(message = "Email inválido") String email,
            @NotBlank(message = "Informe a senha") @Size(min = 6, message = "A senha deve ter pelo menos 6 caracteres") String senha,
            @NotBlank(message = "Informe o telefone") @Size(max = 20) String telefone,
            @NotBlank(message = "Informe o endereço de entrega") @Size(max = 255) String endereco) {}

    public record TokenResponse(String token, String tipo, long expiraEmMs, UsuarioDTO.Response usuario) {}
}
