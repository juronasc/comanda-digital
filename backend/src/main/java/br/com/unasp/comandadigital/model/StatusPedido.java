package br.com.unasp.comandadigital.model;

/**
 * Ciclo do pedido (RF-016):
 * RECEBIDO > CONFIRMADO > EM_PREPARO > PRONTO > SAIU_ENTREGA > FINALIZADO, ou CANCELADO.
 */
public enum StatusPedido {
    RECEBIDO, CONFIRMADO, EM_PREPARO, PRONTO, SAIU_ENTREGA, FINALIZADO, CANCELADO;

    /** Próximo status do fluxo normal, ou null se não houver. */
    public StatusPedido proximo() {
        return switch (this) {
            case RECEBIDO -> CONFIRMADO;
            case CONFIRMADO -> EM_PREPARO;
            case EM_PREPARO -> PRONTO;
            case PRONTO -> SAIU_ENTREGA;
            case SAIU_ENTREGA -> FINALIZADO;
            default -> null;
        };
    }

    /** RN04: a partir de EM_PREPARO só GERENTE/ADMIN cancela. */
    public boolean jaEmPreparo() {
        return this == EM_PREPARO || this == PRONTO || this == SAIU_ENTREGA;
    }
}
