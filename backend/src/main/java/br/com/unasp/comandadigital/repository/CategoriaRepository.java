package br.com.unasp.comandadigital.repository;

import br.com.unasp.comandadigital.model.Categoria;
import br.com.unasp.comandadigital.model.Status;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CategoriaRepository extends JpaRepository<Categoria, Long> {

    @Query("select c from Categoria c where (:status is null or c.status = :status)")
    Page<Categoria> buscar(@Param("status") Status status, Pageable pageable);
}
