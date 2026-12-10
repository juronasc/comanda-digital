import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Categoria, PratoCardapio } from '../../core/models';
import { CardapioService } from '../../core/services/cardapio.service';
import { CarrinhoService } from '../../core/services/carrinho.service';
import { ToastService } from '../../core/services/toast.service';
import { FOTO_PADRAO } from '../../shared/http-utils';

/** RF-001: cardápio público com filtro por categoria. Não precisa de login. */
@Component({
  selector: 'app-cardapio',
  imports: [CurrencyPipe, RouterLink],
  styleUrl: './cardapio.component.scss',
  template: `
    <section class="hero">
      <div class="container">
        <h1 class="serif">Autêntica culinária italiana</h1>
        <p>Massas frescas, risotos e sobremesas feitos todos os dias com ingredientes importados e as receitas da Nonna. Peça agora e receba em casa.</p>
      </div>
    </section>

    <div class="container page">
      <div class="chips mb-3" role="tablist" aria-label="Filtrar por categoria">
        <button class="chip" [class.active]="categoriaId() === null" (click)="filtrar(null)">Todos</button>
        @for (c of categorias(); track c.id) {
          <button class="chip" [class.active]="categoriaId() === c.id" (click)="filtrar(c.id)">{{ c.nome }}</button>
        }
      </div>

      <div class="titulo-lista">
        <h2>{{ tituloLista() }}</h2>
        <p class="muted">{{ pratos().length }} {{ pratos().length === 1 ? 'prato disponível' : 'pratos disponíveis' }}</p>
      </div>

      @if (carregando()) {
        <div class="grade">
          @for (i of [1, 2, 3, 4]; track i) { <div class="cartao esqueleto"></div> }
        </div>
      } @else if (erro()) {
        <div class="card empty">
          <span class="icon">cloud_off</span>
          <h3>Não conseguimos carregar o cardápio</h3>
          <p>O servidor pode estar acordando (leva até 1 minuto no plano gratuito).</p>
          <button class="btn btn-primary mt-2" (click)="carregar()">Tentar de novo</button>
        </div>
      } @else {
        <div class="grade">
          @for (p of pratos(); track p.id) {
            <article class="cartao">
              <a [routerLink]="['/prato', p.id]" class="foto" [attr.aria-label]="'Ver detalhes de ' + p.nome">
                <img [src]="p.fotoUrl || fotoPadrao" [alt]="p.nome" loading="lazy" (error)="$any($event.target).src = fotoPadrao" />
                <span class="tag-categoria">{{ p.categoriaNome }}</span>
              </a>
              <div class="conteudo">
                <a [routerLink]="['/prato', p.id]"><h3>{{ p.nome }}</h3></a>
                <p class="descricao">{{ p.descricao }}</p>
                <p class="tempo"><span class="icon sm">schedule</span>{{ p.tempoPreparoMin }} min de preparo</p>
                <div class="rodape-cartao">
                  <span class="preco">{{ p.precoVenda | currency }}</span>
                  <button class="btn btn-primary" (click)="adicionar(p)"><span class="icon sm">add</span>Adicionar</button>
                </div>
              </div>
            </article>
          } @empty {
            <div class="card empty" style="grid-column: 1 / -1">
              <span class="icon">restaurant</span>
              <h3>Nenhum prato nesta categoria hoje</h3>
              <p>Escolha outra categoria para ver o cardápio.</p>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class CardapioComponent implements OnInit {
  private api = inject(CardapioService);
  private carrinho = inject(CarrinhoService);
  private toast = inject(ToastService);

  categorias = signal<Categoria[]>([]);
  pratos = signal<PratoCardapio[]>([]);
  categoriaId = signal<number | null>(null);
  carregando = signal(true);
  erro = signal(false);
  fotoPadrao = FOTO_PADRAO;

  tituloLista = computed(() => this.categorias().find((c) => c.id === this.categoriaId())?.nome ?? 'Nosso cardápio');

  ngOnInit() {
    this.api.categorias().subscribe({ next: (c) => this.categorias.set(c), error: () => {} });
    this.carregar();
  }

  filtrar(id: number | null) {
    if (id === this.categoriaId()) return;
    this.categoriaId.set(id);
    this.carregar();
  }

  carregar() {
    this.carregando.set(true);
    this.erro.set(false);
    this.api.listar(this.categoriaId()).subscribe({
      next: (p) => { this.pratos.set(p.content); this.carregando.set(false); },
      error: () => { this.erro.set(true); this.carregando.set(false); },
    });
  }

  adicionar(p: PratoCardapio) {
    this.carrinho.adicionar(p);
    this.toast.sucesso(`${p.nome} adicionado ao carrinho`);
  }
}
