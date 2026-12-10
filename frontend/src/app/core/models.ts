// Tipos que espelham os DTOs do backend (pacote dto/ do Spring Boot).

export type Perfil = 'ADMIN' | 'GERENTE' | 'COZINHEIRO' | 'CLIENTE';
export type Status = 'ATIVO' | 'INATIVO';
export type StatusPrato = 'ATIVO' | 'INATIVO' | 'PAUSADO';
export type Unidade = 'G' | 'ML' | 'UN' | 'KG' | 'L';
export type StatusPedido = 'RECEBIDO' | 'CONFIRMADO' | 'EM_PREPARO' | 'PRONTO' | 'SAIU_ENTREGA' | 'FINALIZADO' | 'CANCELADO';
export type FormaPagamento = 'PIX' | 'CARTAO_CREDITO' | 'CARTAO_DEBITO' | 'DINHEIRO';
export type StatusPagamento = 'PAGO' | 'PAGAR_NA_ENTREGA';
export type StatusCompra = 'RASCUNHO' | 'ENVIADO' | 'RECEBIDO' | 'CANCELADO';
export type TipoMov = 'ENTRADA' | 'SAIDA' | 'ESTORNO';
export type MotivoMov = 'COMPRA' | 'VENDA' | 'DESPERDICIO' | 'VENCIMENTO' | 'QUEBRA' | 'USO_INTERNO' | 'AJUSTE' | 'ESTORNO';
export type FaixaFoodCost = 'VERDE' | 'AMARELO' | 'VERMELHO';

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface ErroApi {
  status: number;
  mensagem: string;
  campos?: Record<string, string>;
  detalhes?: string[];
}

// ---------- Auth / usuários
export interface Usuario {
  id: number;
  nome: string;
  email: string;
  perfil: Perfil;
  telefone?: string;
  endereco?: string;
  status: Status;
  createdAt?: string;
}
export interface TokenResponse { token: string; tipo: string; expiraEmMs: number; usuario: Usuario; }
export interface UsuarioRequest { nome: string; email: string; senha?: string | null; perfil: Perfil; telefone?: string; endereco?: string; status: Status; }

// ---------- Cardápio
export interface Categoria { id: number; nome: string; descricao?: string; ordem: number; status: Status; }
export interface PratoCardapio {
  id: number; nome: string; descricao: string; fotoUrl: string; precoVenda: number;
  tempoPreparoMin: number; categoriaId: number; categoriaNome: string;
}
export interface Prato {
  id: number; categoriaId: number; categoriaNome: string; nome: string; descricao: string; fotoUrl: string;
  precoVenda: number; tempoPreparoMin: number; status: StatusPrato; possuiFicha: boolean;
  custo: number | null; foodCost: number | null; faixaFoodCost: FaixaFoodCost | null;
}
export interface PratoRequest {
  categoriaId: number; nome: string; descricao: string; fotoUrl: string; precoVenda: number;
  tempoPreparoMin: number; status: StatusPrato;
}

// ---------- Ficha técnica
export interface FichaItemRequest { ingredienteId: number; quantidade: number; unidade: Unidade; fatorCorrecao: number; }
export interface FichaRequest { rendimento: number; modoPreparo: string; itens: FichaItemRequest[]; }
export interface FichaItem extends FichaItemRequest {
  id: number | null; ingredienteNome: string; unidadePadrao: Unidade; custoUnitario: number; custo: number;
}
export interface Ficha {
  id: number | null; pratoId: number; pratoNome: string; precoVenda: number; rendimento: number;
  modoPreparo: string; itens: FichaItem[]; custoTotal: number; custoPorcao: number; foodCost: number;
  faixa: FaixaFoodCost; alerta: string | null;
}

// ---------- Estoque
export interface Ingrediente {
  id: number; nome: string; sku: string; unidadePadrao: Unidade; estoqueMinimo: number;
  custoUnitario: number; status: Status; saldo: number;
}
export interface IngredienteRequest { nome: string; sku: string; unidadePadrao: Unidade; estoqueMinimo: number; custoUnitario: number; status: Status; }
export interface Saldo {
  ingredienteId: number; nome: string; sku: string; unidade: Unidade; saldo: number; estoqueMinimo: number;
  abaixoMinimo: boolean; custoUnitario: number; valorEmEstoque: number;
}
export interface MovimentacaoRequest {
  ingredienteId: number; tipo: TipoMov; quantidade: number; motivo: MotivoMov;
  lote?: string | null; validade?: string | null; custoUnitario?: number | null; observacao?: string | null;
}
export interface Movimentacao {
  id: number; ingredienteId: number; ingredienteNome: string; unidade: Unidade; tipo: TipoMov; quantidade: number;
  motivo: MotivoMov; lote: string | null; validade: string | null; custoUnitario: number | null; observacao: string | null;
  pedidoId: number | null; pedidoCompraId: number | null; usuarioNome: string; createdAt: string;
}
export interface PrecoHistorico { id: number; fornecedorId: number; fornecedorNome: string; preco: number; origem: string; data: string; }

// ---------- Fornecedores e compras
export interface Fornecedor { id: number; razaoSocial: string; cnpj: string; telefone: string; email: string; categorias: string; status: Status; }
export interface FornecedorRequest { razaoSocial: string; cnpj: string; telefone: string; email: string; categorias: string; status: Status; }
export interface ProdutoFornecedor {
  id: number; fornecedorId: number; fornecedorNome: string; ingredienteId: number; ingredienteNome: string;
  unidadePadrao: Unidade; preco: number; unidadeVenda: string; status: Status;
}
export interface Cotacao {
  fornecedorId: number; fornecedorNome: string; cnpj: string; telefone: string; email: string; preco: number;
  unidadeVenda: string; maisBarato: boolean; diferencaPercentual: number;
}
export interface CompraItem { id: number; ingredienteId: number; ingredienteNome: string; unidade: Unidade; quantidade: number; precoUnitario: number; subtotal: number; }
export interface Compra {
  id: number; fornecedorId: number; fornecedorNome: string; status: StatusCompra; valorTotal: number;
  observacoes: string | null; usuarioNome: string; createdAt: string; updatedAt: string; itens: CompraItem[];
}
export interface CompraRequest { fornecedorId: number; observacoes: string; itens: { ingredienteId: number; quantidade: number; precoUnitario: number | null }[]; }
export interface RecebimentoRequest { itens: { itemId: number; lote: string | null; validade: string | null }[]; }

// ---------- Pedidos
export interface PedidoItem { id: number; pratoId: number; pratoNome: string; fotoUrl: string; quantidade: number; precoUnitario: number; subtotal: number; observacoes: string | null; }
export interface HistoricoStatus { status: StatusPedido; data: string; usuarioNome: string | null; }
export interface Pedido {
  id: number; status: StatusPedido; subtotal: number; taxaEntrega: number; valorTotal: number; enderecoEntrega: string;
  observacoes: string | null; motivoCancelamento: string | null; formaPagamento: FormaPagamento;
  statusPagamento: StatusPagamento; canal: string; clienteId: number; clienteNome: string; clienteEmail: string;
  clienteTelefone: string; createdAt: string; updatedAt: string; itens: PedidoItem[]; historico: HistoricoStatus[];
}
export interface CriarPedidoRequest {
  itens: { pratoId: number; quantidade: number; observacoes: string | null }[];
  enderecoEntrega: string; observacoes: string | null; formaPagamento: FormaPagamento; pagarAgora: boolean;
}

// ---------- Dashboard
export interface ResumoDashboard {
  data: string; faturamento: number; totalPedidos: number; ticketMedio: number; foodCostMedio: number | null;
  pedidosEmAndamento: number; ingredientesEmAlerta: number;
}
export interface TopPrato { pratoId: number; nome: string; quantidade: number; faturamento: number; }
export interface VendaDia { data: string; faturamento: number; pedidos: number; ticketMedio: number; }
