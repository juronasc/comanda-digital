package br.com.unasp.comandadigital.repository;

import br.com.unasp.comandadigital.model.Prato;
import br.com.unasp.comandadigital.model.StatusPrato;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface PratoRepository extends JpaRepository<Prato, Long> {

    /** RN09: cardápio público só mostra pratos ATIVOS de categorias ATIVAS. */
    @EntityGraph(attributePaths = "categoria")
    @Query("""
            select p from Prato p
            where p.status = br.com.unasp.comandadigital.model.StatusPrato.ATIVO
              and p.categoria.status = br.com.unasp.comandadigital.model.Status.ATIVO
              and (:categoriaId is null or p.categoria.id = :categoriaId)
            """)
    Page<Prato> buscarCardapio(@Param("categoriaId") Long categoriaId, Pageable pageable);

    @EntityGraph(attributePaths = "categoria")
    @Query("""
            select p from Prato p
            where p.id = :id
              and p.status = br.com.unasp.comandadigital.model.StatusPrato.ATIVO
              and p.categoria.status = br.com.unasp.comandadigital.model.Status.ATIVO
            """)
    Optional<Prato> buscarAtivoNoCardapio(@Param("id") Long id);

    @EntityGraph(attributePaths = "categoria")
    @Query("""
            select p from Prato p
            where (:categoriaId is null or p.categoria.id = :categoriaId)
              and (:status is null or p.status = :status)
              and (:busca is null or lower(p.nome) like lower(concat('%', :busca, '%')))
            """)
    Page<Prato> buscarAdmin(@Param("categoriaId") Long categoriaId, @Param("status") StatusPrato status,
                            @Param("busca") String busca, Pageable pageable);
}
