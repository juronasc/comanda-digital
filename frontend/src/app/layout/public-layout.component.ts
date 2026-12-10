import { CurrencyPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { CarrinhoService, TAXA_ENTREGA } from '../core/services/carrinho.service';
import { LoadingBarComponent } from '../shared/ui';
import { FOTO_PADRAO } from '../shared/http-utils';

/** Área do cliente: cabeçalho, carrinho lateral (RF-003) e rodapé. */
@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CurrencyPipe, FormsModule, LoadingBarComponent],
  styleUrl: './public-layout.component.scss',
  template: `
    <app-loading-bar />
    <header class="topo">
      <div class="container topo-inner">
        <a routerLink="/" class="marca" aria-label="Nonna's Kitchen - início">
          <span class="marca-icone"><span class="icon">chef_hat</span></span>
          <span>
            <span class="marca-nome serif">Nonna's Kitchen</span>
            <span class="marca-sub">Cucina italiana · delivery</span>
          </span>
        </a>

        <nav class="nav">
          <a routerLink="/" routerLinkActive="ativo" [routerLinkActiveOptions]="{ exact: true }" class="btn btn-ghost btn-sm">
            <span class="icon sm">restaurant_menu</span><span class="esconde-mobile">Cardápio</span>
          </a>
          @if (auth.isCliente()) {
            <a routerLink="/meus-pedidos" routerLinkActive="ativo" class="btn btn-ghost btn-sm">
              <span class="icon sm">receipt_long</span><span class="esconde-mobile">Meus pedidos</span>
            </a>
          }
          @if (auth.isEquipe()) {
            <a routerLink="/admin" class="btn btn-outline btn-sm"><span class="icon sm">space_dashboard</span><span class="esconde-mobile">Painel</span></a>
          }
          <button class="btn btn-ghost btn-icon carrinho-btn" (click)="carrinho.aberto.set(true)" aria-label="Abrir carrinho">
            <span class="icon">shopping_cart</span>
            @if (carrinho.quantidadeTotal() > 0) { <span class="contador">{{ carrinho.quantidadeTotal() }}</span> }
          </button>

          @if (auth.usuario(); as u) {
            <div class="usuario esconde-mobile">
              <strong>{{ u.nome }}</strong>
              <span>{{ u.email }}</span>
            </div>
            <button class="btn btn-ghost btn-icon" (click)="auth.logout()" aria-label="Sair" title="Sair"><span class="icon">logout</span></button>
          } @else {
            <a routerLink="/login" class="btn btn-primary btn-sm"><span class="icon sm">person</span>Entrar</a>
          }
        </nav>
      </div>
    </header>

    <main><router-outlet /></main>

    <footer class="rodape">
      <div class="container">
        <span class="serif">Nonna's Kitchen</span> — cozinha italiana só por delivery. Pedidos todos os dias, das 11h às 23h.
      </div>
    </footer>

    <!-- Carrinho lateral -->
    @if (carrinho.aberto()) {
      <div class="gaveta-fundo" (click)="carrinho.aberto.set(false)"></div>
      <aside class="gaveta" role="dialog" aria-label="Seu carrinho">
        <div class="gaveta-topo">
          <span class="gaveta-icone"><span class="icon">shopping_bag</span></span>
          <div>
            <h2>Seu carrinho</h2>
            <p class="muted small">{{ carrinho.itens().length }} {{ carrinho.itens().length === 1 ? 'item' : 'itens' }}</p>
          </div>
          <button class="btn btn-ghost btn-icon" style="margin-left:auto" (click)="carrinho.aberto.set(false)" aria-label="Fechar carrinho"><span class="icon">close</span></button>
        </div>

        <div class="gaveta-itens">
          @for (item of carrinho.itens(); track $index) {
            <div class="item">
              <div class="flex" style="align-items:flex-start">
                <img [src]="item.fotoUrl || fotoPadrao" [alt]="item.nome" (error)="$any($event.target).src = fotoPadrao" />
                <div style="flex:1; min-width:0">
                  <h3>{{ item.nome }}</h3>
                  <p class="small muted">{{ item.precoVenda | currency }} cada</p>
                </div>
                <button class="btn btn-ghost btn-icon" (click)="carrinho.remover(item)" [attr.aria-label]="'Remover ' + item.nome"><span class="icon sm">delete</span></button>
              </div>
              <input class="input obs" placeholder="Observação (ex.: sem cebola)" maxlength="255"
                     [ngModel]="item.observacoes" (ngModelChange)="carrinho.alterarObservacao(item, $event)" />
              <div class="flex">
                <div class="qtd">
                  <button (click)="carrinho.alterarQuantidade(item, item.quantidade - 1)" aria-label="Diminuir"><span class="icon sm">remove</span></button>
                  <span>{{ item.quantidade }}</span>
                  <button (click)="carrinho.alterarQuantidade(item, item.quantidade + 1)" aria-label="Aumentar"><span class="icon sm">add</span></button>
                </div>
                <span class="spacer"></span>
                <strong>{{ item.precoVenda * item.quantidade | currency }}</strong>
              </div>
            </div>
          } @empty {
            <div class="empty">
              <span class="icon">shopping_bag</span>
              <h3>Seu carrinho está vazio</h3>
              <p>Escolha um prato no cardápio para começar.</p>
            </div>
          }
        </div>

        @if (carrinho.itens().length) {
          <div class="gaveta-rodape">
            <div class="linha"><span>Subtotal</span><span>{{ carrinho.subtotal() | currency }}</span></div>
            <div class="linha"><span>Taxa de entrega</span><span>{{ taxa | currency }}</span></div>
            <div class="linha total"><span>Total</span><span>{{ carrinho.total() | currency }}</span></div>
            @if (!auth.logado()) {
              <p class="aviso">Você vai entrar ou criar sua conta antes de confirmar o pedido.</p>
            } @else if (auth.isEquipe()) {
              <p class="aviso">Você está logado como equipe. Para pedir, entre com uma conta de cliente.</p>
            }
            <button class="btn btn-primary btn-lg btn-block" (click)="finalizar()">Finalizar pedido</button>
          </div>
        }
      </aside>
    }
  `,
})
export class PublicLayoutComponent {
  auth = inject(AuthService);
  carrinho = inject(CarrinhoService);
  private router = inject(Router);
  taxa = TAXA_ENTREGA;
  fotoPadrao = FOTO_PADRAO;

  /** RF-005: se não estiver logado, vai para o login e volta direto para o checkout. */
  finalizar() {
    this.carrinho.aberto.set(false);
    this.router.navigate(['/checkout']);
  }
}
