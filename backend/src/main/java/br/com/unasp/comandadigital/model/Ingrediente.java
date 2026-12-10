package br.com.unasp.comandadigital.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "ingrediente")
@Getter
@Setter
@NoArgsConstructor
public class Ingrediente {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String nome;
    private String sku;

    @Enumerated(EnumType.STRING)
    @Column(name = "unidade_padrao")
    private UnidadeMedida unidadePadrao;

    @Column(name = "estoque_minimo")
    private BigDecimal estoqueMinimo = BigDecimal.ZERO;

    /** Custo por unidade padrão (ex.: R$ por grama). Atualizado a cada compra recebida (RN05). */
    @Column(name = "custo_unitario")
    private BigDecimal custoUnitario = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    private Status status = Status.ATIVO;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
