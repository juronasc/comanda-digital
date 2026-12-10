package br.com.unasp.comandadigital.controller;

import br.com.unasp.comandadigital.dto.AuthDTO;
import br.com.unasp.comandadigital.dto.UsuarioDTO;
import br.com.unasp.comandadigital.security.UsuarioPrincipal;
import br.com.unasp.comandadigital.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Autenticação")
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService service;

    @Operation(summary = "Login (todos os perfis). Retorna JWT com o perfil no payload")
    @PostMapping("/login")
    public AuthDTO.TokenResponse login(@Valid @RequestBody AuthDTO.LoginRequest req) {
        return service.login(req);
    }

    @Operation(summary = "Cadastro público de cliente")
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthDTO.TokenResponse register(@Valid @RequestBody AuthDTO.RegisterRequest req) {
        return service.registrar(req);
    }

    @Operation(summary = "Dados do usuário logado")
    @GetMapping("/me")
    public UsuarioDTO.Response me(@AuthenticationPrincipal UsuarioPrincipal usuario) {
        return service.me(usuario.id());
    }
}
