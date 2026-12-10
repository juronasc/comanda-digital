import { Injectable, computed, effect, signal } from '@angular/core';
import { PratoCardapio } from '../models';

export interface ItemCarrinho {
  pratoId: number;
  nome: string;
  fotoUrl: string;
  precoVenda: number;
  quantidade: number;
  observacoes: string;
}

const CHAVE = 'cd_carrinho';
export const TAXA_ENTREGA = 8.9; // mesma taxa configurada no backend (app.pedido.taxa-entrega)

/**
 * Carrinho de compras (RF-003). Fica só no navegador (localStorage), como sugere o fluxo 8.1.
 * Mesmo prato com observação diferente vira outra linha ("sem cebola" x sem observação).
 */
@Injectable({ providedIn: 'root' })
export class CarrinhoService {
  private _itens = signal<ItemCarrinho[]>(this.carregar());
  readonly itens = this._itens.asReadonly();
  readonly aberto = signal(false);

  /** Dados do checkout, guardados entre a tela de revisão e a de pagamento. */
  readonly enderecoEntrega = signal('');
  readonly observacoesPedido = signal('');

  readonly quantidadeTotal = computed(() => this._itens().reduce((s, i) => s + i.quantidade, 0));
  readonly subtotal = computed(() => this._itens().reduce((s, i) => s + i.precoVenda * i.quantidade, 0));
  readonly total = computed(() => (this._itens().length ? this.subtotal() + TAXA_ENTREGA : 0));

  constructor() {
    effect(() => localStorage.setItem(CHAVE, JSON.stringify(this._itens())));
  }

  adicionar(prato: PratoCardapio, quantidade = 1, observacoes = '') {
    const obs = observacoes.trim();
    this._itens.update((lista) => {
      const existente = lista.find((i) => i.pratoId === prato.id && i.observacoes === obs);
      if (existente) {
        return lista.map((i) => (i === existente ? { ...i, quantidade: i.quantidade + quantidade } : i));
      }
      return [...lista, { pratoId: prato.id, nome: prato.nome, fotoUrl: prato.fotoUrl, precoVenda: prato.precoVenda, quantidade, observacoes: obs }];
    });
  }

  alterarQuantidade(item: ItemCarrinho, quantidade: number) {
    if (quantidade < 1) return this.remover(item);
    this._itens.update((lista) => lista.map((i) => (i === item ? { ...i, quantidade: Math.min(quantidade, 50) } : i)));
  }

  alterarObservacao(item: ItemCarrinho, observacoes: string) {
    this._itens.update((lista) => lista.map((i) => (i === item ? { ...i, observacoes } : i)));
  }

  remover(item: ItemCarrinho) {
    this._itens.update((lista) => lista.filter((i) => i !== item));
  }

  limpar() {
    this._itens.set([]);
  }

  private carregar(): ItemCarrinho[] {
    try {
      return JSON.parse(localStorage.getItem(CHAVE) || '[]');
    } catch {
      return [];
    }
  }
}
