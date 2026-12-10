package br.com.unasp.comandadigital.service;

import br.com.unasp.comandadigital.dto.AuthDTO;
import br.com.unasp.comandadigital.dto.UsuarioDTO;
import br.com.unasp.comandadigital.exception.ConflitoException;
import br.com.unasp.comandadigital.exception.RecursoNaoEncontradoException;
import br.com.unasp.comandadigital.model.Perfil;
import br.com.unasp.comandadigital.model.Status;
import br.com.unasp.comandadigital.model.Usuario;
import br.com.unasp.comandadigital.repository.UsuarioRepository;
import br.com.unasp.comandadigital.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Login e cadastro público (RF-004, RF-005, RF-038, RF-039, RN10). */
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Transactional(readOnly = true)
    public AuthDTO.TokenResponse login(AuthDTO.LoginRequest req) {
        Usuario u = usuarioRepository.findByEmail(normalizarEmail(req.email()))
                .orElseThrow(() -> new BadCredentialsException("Email ou senha inválidos"));
        if (!passwordEncoder.matches(req.senha(), u.getSenhaHash())) {
            throw new BadCredentialsException("Email ou senha inválidos");
        }
        if (u.getStatus() != Status.ATIVO) {
            throw new BadCredentialsException("Usuário inativo. Procure o administrador.");
        }
        return token(u);
    }

    /** Qualquer pessoa pode se cadastrar, sempre como CLIENTE (RF-039). Já devolve o token logado. */
    @Transactional
    public AuthDTO.TokenResponse registrar(AuthDTO.RegisterRequest req) {
        String email = normalizarEmail(req.email());
        if (usuarioRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflitoException("Já existe uma conta com este email"); // RN10 -> 409
        }
        Usuario u = new Usuario();
        u.setNome(req.nome().trim());
        u.setEmail(email);
        u.setSenhaHash(passwordEncoder.encode(req.senha())); // RNF01: BCrypt
        u.setTelefone(req.telefone());
        u.setEndereco(req.endereco());
        u.setPerfil(Perfil.CLIENTE);
        u.setStatus(Status.ATIVO);
        return token(usuarioRepository.save(u));
    }

    @Transactional(readOnly = true)
    public UsuarioDTO.Response me(Long id) {
        return usuarioRepository.findById(id).map(UsuarioDTO.Response::de)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));
    }

    private AuthDTO.TokenResponse token(Usuario u) {
        return new AuthDTO.TokenResponse(jwtService.gerarToken(u), "Bearer", jwtService.getExpiracaoMs(),
                UsuarioDTO.Response.de(u));
    }

    static String normalizarEmail(String email) {
        return email == null ? null : email.trim().toLowerCase();
    }
}
