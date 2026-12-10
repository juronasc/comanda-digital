package br.com.unasp.comandadigital.exception;

/** Conflito com dado existente, ex.: email ou CNPJ duplicado (HTTP 409). */
public class ConflitoException extends RuntimeException {
    public ConflitoException(String mensagem) {
        super(mensagem);
    }
}
