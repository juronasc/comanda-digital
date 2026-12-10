package br.com.unasp.comandadigital.model;

/** Pagamento é simulado (RF-006): não há integração com gateway. */
public enum FormaPagamento {
    PIX, CARTAO_CREDITO, CARTAO_DEBITO, DINHEIRO
}
