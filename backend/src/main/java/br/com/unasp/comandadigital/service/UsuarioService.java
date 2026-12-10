package br.com.unasp.comandadigital.service;

import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.dto.UsuarioDTO;
import br.com.unasp.comandadigital.exception.ConflitoException;
import br.com.unasp.comandadigital.exception.RecursoNaoEncontradoException;
import br.com.unasp.comandadigital.exception.RegraNegocioException;
import br.com.unasp.comandadigital.model.Perfil;
import br.com.unasp.comandadigital.model.Status;
import br.com.unasp.comandadigital.model.Usuario;
import br.com.unasp.comandadigital.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** RF-041: gestão de usuários internos (ADMIN, GERENTE, COZINHEIRO). */
@Service
@RequiredArgsConstructor
public class UsuarioService {

    private final UsuarioRepository repository;
    private final PasswordEncoder passwordEncoder;

    @Transactional(readOnly = true)
    public PageResponse<UsuarioDTO.Response> listar(Perfil perfil, String busca, Pageable pageable) {
        return PageResponse.de(repository.buscarInternos(perfil, EstoqueService.vazioParaNull(busca), pageable),
                UsuarioDTO.Response::de);
    }

    @Transactional(readOnly = true)
    public UsuarioDTO.Response buscar(Long id) {
        return UsuarioDTO.Response.de(buscarInterno(id));
    }

    @Transactional
    public UsuarioDTO.Response criar(UsuarioDTO.Request req) {
        validarPerfilInterno(req.perfil());
        if (req.senha() == null || req.senha().isBlank()) {
            throw new RegraNegocioException("Informe uma senha para o novo usuário");
        }
        String email = AuthService.normalizarEmail(req.email());
        if (repository.existsByEmailIgnoreCase(email)) {
            throw new ConflitoException("Já existe um usuário com este email"); // RN10
        }
        Usuario u = new Usuario();
        preencher(u, req, email);
        u.setSenhaHash(passwordEncoder.encode(req.senha()));
        return UsuarioDTO.Response.de(repository.save(u));
    }

    @Transactional
    public UsuarioDTO.Response atualizar(Long id, UsuarioDTO.Request req, Long usuarioLogadoId) {
        validarPerfilInterno(req.perfil());
        Usuario u = buscarInterno(id);
        String email = AuthService.normalizarEmail(req.email());
        if (repository.existsByEmailIgnoreCaseAndIdNot(email, id)) {
            throw new ConflitoException("Já existe um usuário com este email");
        }
        if (id.equals(usuarioLogadoId) && (req.status() == Status.INATIVO || req.perfil() != Perfil.ADMIN)) {
            throw new RegraNegocioException("Você não pode desativar nem rebaixar o próprio usuário");
        }
        preencher(u, req, email);
        if (req.senha() != null && !req.senha().isBlank()) {
            u.setSenhaHash(passwordEncoder.encode(req.senha()));
        }
        return UsuarioDTO.Response.de(repository.save(u));
    }

    /** RN06: exclusão lógica. */
    @Transactional
    public void desativar(Long id, Long usuarioLogadoId) {
        if (id.equals(usuarioLogadoId)) {
            throw new RegraNegocioException("Você não pode desativar o próprio usuário");
        }
        Usuario u = buscarInterno(id);
        u.setStatus(Status.INATIVO);
        repository.save(u);
    }

    private void preencher(Usuario u, UsuarioDTO.Request req, String email) {
        u.setNome(req.nome().trim());
        u.setEmail(email);
        u.setPerfil(req.perfil());
        u.setTelefone(req.telefone());
        u.setEndereco(req.endereco());
        u.setStatus(req.status() != null ? req.status() : Status.ATIVO);
    }

    private void validarPerfilInterno(Perfil perfil) {
        if (perfil == Perfil.CLIENTE) {
            throw new RegraNegocioException("Clientes se cadastram pela tela pública. Aqui só usuários internos.");
        }
    }

    private Usuario buscarInterno(Long id) {
        Usuario u = repository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));
        if (u.getPerfil() == Perfil.CLIENTE) {
            throw new RecursoNaoEncontradoException("Usuário interno não encontrado");
        }
        return u;
    }
}
