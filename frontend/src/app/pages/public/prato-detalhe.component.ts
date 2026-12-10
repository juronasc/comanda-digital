import { CurrencyPipe } from '@angular/common';
import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PratoCardapio } from '../../core/models';
import { CardapioService } from '../../core/services/cardapio.service';
import { CarrinhoService } from '../../core/services/carrinho.service';
import { ToastService } from '../../core/services/toast.service';
import { FOTO_PADRAO } from '../../shared/http-utils';

/** RF-002: detalhe do prato com quantidade, observações e "Adicionar ao carrinho". */
@Component({
  selector: 'app-prato-detalhe',
  imports: [CurrencyPipe, FormsModule, RouterLink],
  template: `
    <div class="container narrow page">
      <a routerLink="/" class="btn btn-ghost btn-sm mb-2"><span class="icon sm">arrow_back</span>Voltar ao cardápio</a>
      @if (prato(); as p) {
        <div class="card flush detalhe">
          <img [src]="p.fotoUrl || fotoPadrao" [alt]="p.nome" (error)="$any($event.target).src = fotoPadrao" />
          <div class="info">
            <span class="badge b-green">{{ p.categoriaNome }}</span>
            <h1 class="serif">{{ p.nome }}</h1>
            <p class="desc">{{ p.descricao }}</p>
            <p class="muted flex"><span class="icon sm">schedule</span>Tempo de preparo: {{ p.tempoPreparoMin }} minutos</p>
            <p class="preco">{{ p.precoVenda | currency }}</p>

            <div class="field">
              <label for="obs">Observações</label>
              <textarea id="obs" class="textarea" rows="2" maxlength="255" placeholder="Ex.: sem cebola, molho à parte" [(ngModel)]="observacoes"></textarea>
            </div>
            <div class="flex flex-wrap">
              <div class="qtd" aria-label="Quantidade">
                <button (click)="quantidade.set(quantidade() > 1 ? quantidade() - 1 : 1)" aria-label="Diminuir"><span class="icon">remove</span></button>
                <span>{{ quantidade() }}</span>
                <button (click)="quantidade.set(quantidade() + 1)" aria-label="Aumentar"><span class="icon">add</span></button>
              </div>
              <button class="btn btn-primary btn-lg" style="flex:1" (click)="adicionar(p)">
                <span class="icon">add_shopping_cart</span>Adicionar ao carrinho · {{ p.precoVenda * quantidade() | currency }}
              </button>
            </div>
          </div>
        </div>
      } @else if (naoEncontrado()) {
        <div class="card empty"><span class="icon">no_meals</span><h3>Prato indisponível</h3><p>Ele pode ter saído do cardápio.</p></div>
      } @else {
        <div class="loading-box"><span class="spinner"></span></div>
      }
    </div>
  `,
  styles: `
    .detalhe { display: grid; grid-template-columns: 1fr 1fr; }
    .detalhe img { width: 100%; height: 100%; min-height: 320px; object-fit: cover; }
    .info { padding: 2rem; display: flex; flex-direction: column; gap: .9rem; }
    .info h1 { font-size: 2rem; }
    .desc { color: var(--gray-600); line-height: 1.65; }
    .preco { font-size: 1.9rem; font-weight: 700; color: var(--red-600); }
    .qtd { display: inline-flex; align-items: center; border: 1px solid var(--gray-300); border-radius: var(--radius-sm); }
    .qtd button { border: 0; background: transparent; width: 44px; height: 46px; cursor: pointer; display: grid; place-items: center; }
    .qtd button:hover { background: var(--gray-100); }
    .qtd span { min-width: 32px; text-align: center; font-weight: 600; font-size: 1.1rem; }
    @media (max-width: 760px) { .detalhe { grid-template-columns: 1fr; } .detalhe img { min-height: 220px; max-height: 300px; } }
  `,
})
export class PratoDetalheComponent implements OnInit {
  @Input() id!: string; // vem da rota /prato/:id (withComponentInputBinding)
  private api = inject(CardapioService);
  private carrinho = inject(CarrinhoService);
  private toast = inject(ToastService);

  prato = signal<PratoCardapio | null>(null);
  naoEncontrado = signal(false);
  quantidade = signal(1);
  observacoes = '';
  fotoPadrao = FOTO_PADRAO;

  ngOnInit() {
    this.api.detalhe(+this.id).subscribe({ next: (p) => this.prato.set(p), error: () => this.naoEncontrado.set(true) });
  }

  adicionar(p: PratoCardapio) {
    this.carrinho.adicionar(p, this.quantidade(), this.observacoes);
    this.toast.sucesso(`${this.quantidade()}x ${p.nome} no carrinho`);
    this.carrinho.aberto.set(true);
    this.quantidade.set(1);
    this.observacoes = '';
  }
}
