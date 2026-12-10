package br.com.unasp.comandadigital.model;

import java.math.BigDecimal;

/** Unidades aceitas. KG e L são convertidas para G e ML nos cálculos. */
public enum UnidadeMedida {
    G, ML, UN, KG, L;

    private static final BigDecimal MIL = new BigDecimal("1000");

    /**
     * Converte uma quantidade desta unidade para a unidade de destino.
     * Ex.: 0,5 KG -> 500 G. Unidades incompatíveis (G -> ML) geram erro.
     */
    public BigDecimal converterPara(BigDecimal quantidade, UnidadeMedida destino) {
        if (this == destino) return quantidade;
        if (this == KG && destino == G) return quantidade.multiply(MIL);
        if (this == G && destino == KG) return quantidade.divide(MIL);
        if (this == L && destino == ML) return quantidade.multiply(MIL);
        if (this == ML && destino == L) return quantidade.divide(MIL);
        throw new IllegalArgumentException("Não é possível converter " + this + " para " + destino);
    }
}
