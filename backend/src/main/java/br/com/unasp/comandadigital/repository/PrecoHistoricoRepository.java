package br.com.unasp.comandadigital.repository;

import br.com.unasp.comandadigital.model.PrecoHistorico;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PrecoHistoricoRepository extends JpaRepository<PrecoHistorico, Long> {

    @EntityGraph(attributePaths = "fornecedor")
    Page<PrecoHistorico> findByIngredienteIdOrderByCreatedAtAsc(Long ingredienteId, Pageable pageable);
}
