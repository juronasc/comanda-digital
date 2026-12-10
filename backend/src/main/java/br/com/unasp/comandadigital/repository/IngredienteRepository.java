package br.com.unasp.comandadigital.repository;

import br.com.unasp.comandadigital.model.Ingrediente;
import br.com.unasp.comandadigital.model.Status;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface IngredienteRepository extends JpaRepository<Ingrediente, Long> {

    boolean existsBySkuIgnoreCase(String sku);

    boolean existsBySkuIgnoreCaseAndIdNot(String sku, Long id);

    List<Ingrediente> findByStatusOrderByNomeAsc(Status status);

    @Query("""
            select i from Ingrediente i
            where (:status is null or i.status = :status)
              and (:busca is null or lower(i.nome) like lower(concat('%', :busca, '%'))
                                  or lower(i.sku) like lower(concat('%', :busca, '%')))
            """)
    Page<Ingrediente> buscar(@Param("status") Status status, @Param("busca") String busca, Pageable pageable);
}
