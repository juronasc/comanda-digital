package br.com.unasp.comandadigital.repository;

import br.com.unasp.comandadigital.model.PedidoItem;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public interface PedidoItemRepository extends JpaRepository<PedidoItem, Long> {

    interface TopPratoProjection {
        Long getPratoId();
        String getNome();
        Long getQuantidade();
        BigDecimal getFaturamento();
    }

    /** RF-035: pratos mais vendidos no período. */
    @Query("""
            select i.prato.id as pratoId, i.prato.nome as nome, sum(i.quantidade) as quantidade,
                   sum(i.precoUnitario * i.quantidade) as faturamento
            from PedidoItem i
            where i.pedido.createdAt >= :inicio and i.pedido.createdAt < :fim
              and i.pedido.status <> br.com.unasp.comandadigital.model.StatusPedido.CANCELADO
            group by i.prato.id, i.prato.nome
            order by sum(i.quantidade) desc
            """)
    List<TopPratoProjection> topPratos(@Param("inicio") LocalDateTime inicio, @Param("fim") LocalDateTime fim,
                                       Pageable pageable);

    interface VendaPratoProjection {
        Long getPratoId();
        Long getQuantidade();
        BigDecimal getFaturamento();
    }

    /** Vendas por prato no período: base para o food cost médio do dashboard. */
    @Query("""
            select i.prato.id as pratoId, sum(i.quantidade) as quantidade,
                   sum(i.precoUnitario * i.quantidade) as faturamento
            from PedidoItem i
            where i.pedido.createdAt >= :inicio and i.pedido.createdAt < :fim
              and i.pedido.status <> br.com.unasp.comandadigital.model.StatusPedido.CANCELADO
            group by i.prato.id
            """)
    List<VendaPratoProjection> vendasPorPrato(@Param("inicio") LocalDateTime inicio, @Param("fim") LocalDateTime fim);
}
