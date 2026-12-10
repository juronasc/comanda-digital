package br.com.unasp.comandadigital.repository;

import br.com.unasp.comandadigital.model.Pedido;
import br.com.unasp.comandadigital.model.StatusPedido;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PedidoRepository extends JpaRepository<Pedido, Long> {

    /** RF-008: histórico do cliente, mais recente primeiro (ordem vem do Pageable). */
    @EntityGraph(attributePaths = "cliente")
    Page<Pedido> findByClienteId(Long clienteId, Pageable pageable);

    Optional<Pedido> findByIdAndClienteId(Long id, Long clienteId);

    /** RF-019: lista do painel. Filtros opcionais de período e canal; o service sempre envia a lista de status. */
    @EntityGraph(attributePaths = "cliente")
    @Query("""
            select p from Pedido p
            where p.status in :status
              and (:inicio is null or p.createdAt >= :inicio)
              and (:fim is null or p.createdAt < :fim)
              and (:canal is null or p.canal = :canal)
            """)
    Page<Pedido> buscar(@Param("status") Collection<StatusPedido> status,
                        @Param("inicio") LocalDateTime inicio,
                        @Param("fim") LocalDateTime fim,
                        @Param("canal") String canal,
                        Pageable pageable);

    // ---------- Dashboard (RF-034) ----------

    @Query("""
            select coalesce(sum(p.valorTotal), 0) from Pedido p
            where p.createdAt >= :inicio and p.createdAt < :fim
              and p.status <> br.com.unasp.comandadigital.model.StatusPedido.CANCELADO
            """)
    BigDecimal faturamento(@Param("inicio") LocalDateTime inicio, @Param("fim") LocalDateTime fim);

    @Query("""
            select count(p) from Pedido p
            where p.createdAt >= :inicio and p.createdAt < :fim
              and p.status <> br.com.unasp.comandadigital.model.StatusPedido.CANCELADO
            """)
    long totalPedidos(@Param("inicio") LocalDateTime inicio, @Param("fim") LocalDateTime fim);

    long countByStatusIn(Collection<StatusPedido> status);

    /** RF-037: pedidos válidos do período, para agrupar por dia. */
    @Query("""
            select p from Pedido p
            where p.createdAt >= :inicio and p.createdAt < :fim
              and p.status <> br.com.unasp.comandadigital.model.StatusPedido.CANCELADO
            """)
    List<Pedido> pedidosValidos(@Param("inicio") LocalDateTime inicio, @Param("fim") LocalDateTime fim);
}
