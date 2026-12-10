import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CarrinhoService, TAXA_ENTREGA } from '../../core/services/carrinho.service';
import { ToastService } from '../../core/services/toast.service';
import { FOTO_PADRAO } from '../../shared/http-utils';

/** RF-006 (parte 1): revisão do carrinho e do endereço de entrega. */
@Component({
  selector: 'app-checkout',
  imports: [CurrencyPipe, FormsModule, RouterLink],
  styleUrl: './checkout.component.scss',
  template: `
    <div class="container narrow page">
      <h1 class="titulo">Revisar pedido</h1>
      <div class="layout">
        <div class="stack">
          <section class="card">
            <h2 class="flex"><span class="icon text-red">location_on</span>Endereço de entrega</h2>
            <p class="bold">{{ auth.usuario()?.nome }}</p>
            <textarea class="textarea mt-1" rows="2" maxlength="255" [ngModel]="carrinho.enderecoEntrega()" (ngModelChange)="carrinho.enderecoEntrega.set($event)"></textarea>
            <p class="hint muted xs mt-1">Alterar aqui vale só para este pedido.</p>
          </section>

          <section class="card">
            <h2 class="flex"><span class="icon text-red">schedule</span>Tempo estimado</h2>
            <p class="estimativa">{{ tempoEstimado() }}</p>
            <p class="muted small">Preparo do prato mais demorado + entrega.</p>
          </section>

          <section class="card">
            <h2>Itens do pedido</h2>
            @for (item of carrinho.itens(); track $index) {
              <div class="item">
                <img [src]="item.fotoUrl || foto" [alt]="item.nome" (error)="$any($event.target).src = foto" />
                <div style="flex:1">
                  <h3>{{ item.nome }}</h3>
                  <p class="small muted">Quantidade: {{ item.quantidade }}</p>
                  @if (item.observacoes) { <p class="small obs">“{{ item.observacoes }}”</p> }
                </div>
                <strong>{{ item.precoVenda * item.quantidade | currency }}</strong>
              </div>
            }
            <div class="field mt-2">
              <label for="obsped">Observações para a cozinha (opcional)</label>
              <input id="obsped" class="input" maxlength="500" placeholder="Ex.: interfone quebrado, ligar ao chegar"
                     [ngModel]="carrinho.observacoesPedido()" (ngModelChange)="carrinho.observacoesPedido.set($event)" />
            </div>
          </section>
        </div>

        <aside class="card resumo">
          <h2>Resumo</h2>
          <div class="linha"><span>Subtotal</span><span>{{ carrinho.subtotal() | currency }}</span></div>
          <div class="linha"><span>Taxa de entrega</span><span>{{ taxa | currency }}</span></div>
          <div class="linha total"><span>Total</span><span>{{ carrinho.total() | currency }}</span></div>
          <button class="btn btn-primary btn-lg btn-block mt-2" (click)="continuar()">
            Escolher pagamento<span class="icon">arrow_forward</span>
          </button>
          <a routerLink="/" class="btn btn-ghost btn-block btn-sm mt-1">Adicionar mais itens</a>
        </aside>
      </div>
    </div>
  `,
})
export class CheckoutComponent implements OnInit {
  auth = inject(AuthService);
  carrinho = inject(CarrinhoService);
  private router = inject(Router);
  private toast = inject(ToastService);
  taxa = TAXA_ENTREGA;
  foto = FOTO_PADRAO;

  ngOnInit() {
    if (!this.carrinho.itens().length) {
      this.toast.info('Seu carrinho está vazio');
      this.router.navigateByUrl('/');
      return;
    }
    if (!this.carrinho.enderecoEntrega()) this.carrinho.enderecoEntrega.set(this.auth.usuario()?.endereco ?? '');
  }

  tempoEstimado() {
    return '35 a 50 min';
  }

  continuar() {
    if (!this.carrinho.enderecoEntrega().trim()) {
      this.toast.erro('Informe o endereço de entrega');
      return;
    }
    this.router.navigateByUrl('/pagamento');
  }
}
