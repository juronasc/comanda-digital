package br.com.unasp.comandadigital.repository;

import br.com.unasp.comandadigital.model.Perfil;
import br.com.unasp.comandadigital.model.Usuario;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    Optional<Usuario> findByEmail(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);

    /** Lista usuários internos (sem clientes), com filtro opcional por nome/email. */
    @Query("""
            select u from Usuario u
            where u.perfil <> br.com.unasp.comandadigital.model.Perfil.CLIENTE
              and (:perfil is null or u.perfil = :perfil)
              and (:busca is null or lower(u.nome) like lower(concat('%', :busca, '%'))
                                  or lower(u.email) like lower(concat('%', :busca, '%')))
            """)
    Page<Usuario> buscarInternos(@Param("perfil") Perfil perfil, @Param("busca") String busca, Pageable pageable);
}
