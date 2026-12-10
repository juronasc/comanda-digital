package br.com.unasp.comandadigital.repository;

import br.com.unasp.comandadigital.model.PedidoCompra;
import br.com.unasp.comandadigital.model.StatusCompra;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PedidoCompraRepository extends JpaRepository<PedidoCompra, Long> {

    @EntityGraph(attributePaths = {"fornecedor", "usuario"})
    @Query("""
            select c from PedidoCompra c
            where (:status is null or c.status = :status)
              and (:fornecedorId is null or c.fornecedor.id = :fornecedorId)
            """)
    Page<PedidoCompra> buscar(@Param("status") StatusCompra status, @Param("fornecedorId") Long fornecedorId,
                              Pageable pageable);
}
