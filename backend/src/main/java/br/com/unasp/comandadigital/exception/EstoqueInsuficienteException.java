package br.com.unasp.comandadigital.exception;

import lombok.Getter;

import java.util.List;

/** RN03: estoque insuficiente para atender o pedido (HTTP 422, com a lista do que falta). */
@Getter
public class EstoqueInsuficienteException extends RuntimeException {

    private final List<String> faltantes;

    public EstoqueInsuficienteException(List<String> faltantes) {
        super("Estoque insuficiente para atender o pedido");
        this.faltantes = faltantes;
    }
}
