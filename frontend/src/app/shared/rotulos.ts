import { FormaPagamento, MotivoMov, Perfil, StatusCompra, StatusPedido, StatusPrato } from '../core/models';

/** Textos amigáveis para os enums do backend. */
export const STATUS_PEDIDO: Record<StatusPedido, string> = {
  RECEBIDO: 'Recebido',
  CONFIRMADO: 'Confirmado',
  EM_PREPARO: 'Em preparo',
  PRONTO: 'Pronto',
  SAIU_ENTREGA: 'Saiu para entrega',
  FINALIZADO: 'Entregue',
  CANCELADO: 'Cancelado',
};

export const ICONE_STATUS: Record<StatusPedido, string> = {
  RECEBIDO: 'receipt_long',
  CONFIRMADO: 'task_alt',
  EM_PREPARO: 'skillet',
  PRONTO: 'room_service',
  SAIU_ENTREGA: 'two_wheeler',
  FINALIZADO: 'home',
  CANCELADO: 'cancel',
};

/** Ordem da timeline (RF-007). */
export const FLUXO_PEDIDO: StatusPedido[] = ['RECEBIDO', 'CONFIRMADO', 'EM_PREPARO', 'PRONTO', 'SAIU_ENTREGA', 'FINALIZADO'];

export function proximoStatus(s: StatusPedido): StatusPedido | null {
  const i = FLUXO_PEDIDO.indexOf(s);
  return i >= 0 && i < FLUXO_PEDIDO.length - 1 ? FLUXO_PEDIDO[i + 1] : null;
}

/** Texto do botão que leva o pedido ao próximo status. */
export const ACAO_PARA: Partial<Record<StatusPedido, string>> = {
  CONFIRMADO: 'Confirmar pedido',
  EM_PREPARO: 'Iniciar preparo',
  PRONTO: 'Marcar como pronto',
  SAIU_ENTREGA: 'Saiu para entrega',
  FINALIZADO: 'Confirmar entrega',
};

export const FORMA_PAGAMENTO: Record<FormaPagamento, string> = {
  PIX: 'Pix',
  CARTAO_CREDITO: 'Cartão de crédito',
  CARTAO_DEBITO: 'Cartão de débito',
  DINHEIRO: 'Dinheiro',
};

export const PERFIL: Record<Perfil, string> = {
  ADMIN: 'Administrador',
  GERENTE: 'Gerente',
  COZINHEIRO: 'Cozinheiro',
  CLIENTE: 'Cliente',
};

export const STATUS_PRATO: Record<StatusPrato, string> = { ATIVO: 'No cardápio', PAUSADO: 'Pausado', INATIVO: 'Inativo' };

export const STATUS_COMPRA: Record<StatusCompra, string> = {
  RASCUNHO: 'Rascunho', ENVIADO: 'Enviado', RECEBIDO: 'Recebido', CANCELADO: 'Cancelado',
};

export const MOTIVO_MOV: Record<MotivoMov, string> = {
  COMPRA: 'Compra', VENDA: 'Venda', DESPERDICIO: 'Desperdício', VENCIMENTO: 'Vencimento',
  QUEBRA: 'Quebra', USO_INTERNO: 'Uso interno', AJUSTE: 'Ajuste', ESTORNO: 'Estorno',
};
