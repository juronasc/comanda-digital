package br.com.unasp.comandadigital.security;

import br.com.unasp.comandadigital.model.Perfil;
import br.com.unasp.comandadigital.model.Usuario;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;

/**
 * Usuário logado, disponível nos controllers via @AuthenticationPrincipal.
 * A authority "ROLE_<PERFIL>" é o que o @PreAuthorize("hasRole('ADMIN')") verifica.
 */
public record UsuarioPrincipal(Long id, String nome, String email, Perfil perfil) implements UserDetails {

    public static UsuarioPrincipal de(Usuario u) {
        return new UsuarioPrincipal(u.getId(), u.getNome(), u.getEmail(), u.getPerfil());
    }

    public boolean isGerenteOuAdmin() {
        return perfil == Perfil.ADMIN || perfil == Perfil.GERENTE;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + perfil.name()));
    }

    @Override
    public String getPassword() {
        return null; // a senha nunca fica em memória depois do login
    }

    @Override
    public String getUsername() {
        return email;
    }
}
