package br.com.unasp.comandadigital.repository;

import br.com.unasp.comandadigital.model.FornecedorProduto;
import br.com.unasp.comandadigital.model.Status;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface FornecedorProdutoRepository extends JpaRepository<FornecedorProduto, Long> {

    @EntityGraph(attributePaths = {"fornecedor", "ingrediente"})
    Page<FornecedorProduto> findByFornecedorIdAndStatus(Long fornecedorId, Status status, Pageable pageable);

    Optional<FornecedorProduto> findByFornecedorIdAndIngredienteId(Long fornecedorId, Long ingredienteId);

    /** RF-023: todos os fornecedores ativos que vendem o ingrediente, do mais barato ao mais caro. */
    @EntityGraph(attributePaths = {"fornecedor", "ingrediente"})
    @Query("""
            select fp from FornecedorProduto fp
            where fp.ingrediente.id = :ingredienteId
              and fp.status = br.com.unasp.comandadigital.model.Status.ATIVO
              and fp.fornecedor.status = br.com.unasp.comandadigital.model.Status.ATIVO
            order by fp.preco asc
            """)
    Page<FornecedorProduto> cotacao(@Param("ingredienteId") Long ingredienteId, Pageable pageable);
}
