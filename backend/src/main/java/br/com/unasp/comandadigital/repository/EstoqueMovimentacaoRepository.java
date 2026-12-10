package br.com.unasp.comandadigital.repository;

import br.com.unasp.comandadigital.model.EstoqueMovimentacao;
import br.com.unasp.comandadigital.model.MotivoMovimentacao;
import br.com.unasp.comandadigital.model.TipoMovimentacao;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;

public interface EstoqueMovimentacaoRepository extends JpaRepository<EstoqueMovimentacao, Long> {

    interface SaldoProjection {
        Long getIngredienteId();
        BigDecimal getSaldo();
    }

    /**
     * RF-031: saldo = soma das entradas (ENTRADA + ESTORNO) - soma das saídas (SAIDA).
     * Calculado direto no banco, agrupado por ingrediente.
     */
    @Query("""
            select m.ingrediente.id as ingredienteId,
                   sum(case when m.tipo = br.com.unasp.comandadigital.model.TipoMovimentacao.SAIDA
                            then -m.quantidade else m.quantidade end) as saldo
            from EstoqueMovimentacao m
            where m.ingrediente.id in :ids
            group by m.ingrediente.id
            """)
    List<SaldoProjection> saldos(@Param("ids") Collection<Long> ids);

    @Query("""
            select m.ingrediente.id as ingredienteId,
                   sum(case when m.tipo = br.com.unasp.comandadigital.model.TipoMovimentacao.SAIDA
                            then -m.quantidade else m.quantidade end) as saldo
            from EstoqueMovimentacao m
            group by m.ingrediente.id
            """)
    List<SaldoProjection> todosSaldos();

    @EntityGraph(attributePaths = "ingrediente")
    List<EstoqueMovimentacao> findByPedidoIdAndMotivo(Long pedidoId, MotivoMovimentacao motivo);

    /** RF-033: histórico de movimentações com filtros opcionais. */
    @EntityGraph(attributePaths = {"ingrediente", "usuario", "pedido", "pedidoCompra"})
    @Query("""
            select m from EstoqueMovimentacao m
            where (:ingredienteId is null or m.ingrediente.id = :ingredienteId)
              and (:tipo is null or m.tipo = :tipo)
              and (:motivo is null or m.motivo = :motivo)
            """)
    Page<EstoqueMovimentacao> buscar(@Param("ingredienteId") Long ingredienteId,
                                     @Param("tipo") TipoMovimentacao tipo,
                                     @Param("motivo") MotivoMovimentacao motivo,
                                     Pageable pageable);
}
