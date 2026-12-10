import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormaPagamento } from '../../core/models';
import { CarrinhoService, TAXA_ENTREGA } from '../../core/services/carrinho.service';
import { PedidoService } from '../../core/services/pedido.service';
import { ToastService } from '../../core/services/toast.service';
import { mensagemErro } from '../../shared/http-utils';

/**
 * RF-006 (parte 2): pagamento SIMULADO e confirmação do pedido.
 * Não existe gateway: "pagar agora" só marca o pedido como PAGO no backend.
 */
@Component({
  selector: 'app-pagamento',
  imports: [CurrencyPipe, RouterLink],
  styleUrl: './pagamento.component.scss',
  template: `
    <div class="container page" style="max-width: 760px">
      <a routerLink="/checkout" class="btn btn-ghost btn-sm mb-2"><span class="icon sm">arrow_back</span>Voltar</a>
      <h1 class="titulo">Pagamento</h1>
      <p class="muted mb-3">Escolha como quer pagar. Este é um pagamento de demonstração: nenhum valor é cobrado.</p>

      @if (erroEstoque().length) {
        <div class="banner banner-danger mb-3">
          <span class="banner-icon"><span class="icon">inventory_2</span></span>
          <div>
            <h3>Alguns ingredientes acabaram</h3>
            <p class="small">Não conseguimos preparar seu pedido agora. Remova ou reduza estes itens e tente de novo:</p>
            <ul class="small">@for (f of erroEstoque(); track f) { <li>{{ f }}</li> }</ul>
          </div>
        </div>
      }

      <section class="card mb-3">
        <h2>Forma de pagamento</h2>
        <div class="opcoes">
          @for (m of metodos; track m.id) {
            <button class="opcao" [class.sel]="forma() === m.id" (click)="escolherForma(m.id)" [attr.aria-pressed]="forma() === m.id">
              <span class="opcao-icone"><span class="icon">{{ m.icone }}</span></span>
              <span><strong>{{ m.nome }}</strong><span class="small muted">{{ m.desc }}</span></span>
              @if (forma() === m.id) { <span class="icon fill check">check_circle</span> }
            </button>
          }
        </div>
      </section>

      @if (forma() && forma() !== 'DINHEIRO') {
        <section class="card mb-3">
          <h2>Quando pagar?</h2>
          <div class="opcoes uma-coluna">
            <button class="opcao" [class.sel]="pagarAgora() === true" (click)="pagarAgora.set(true)">
              <span><strong>Pagar pelo site agora</strong><span class="small muted">Pedido já sai pago</span></span>
              @if (pagarAgora() === true) { <span class="icon fill check">check_circle</span> }
            </button>
            <button class="opcao" [class.sel]="pagarAgora() === false" (click)="pagarAgora.set(false)">
              <span><strong>Pagar na entrega</strong><span class="small muted">O entregador leva a maquininha</span></span>
              @if (pagarAgora() === false) { <span class="icon fill check">check_circle</span> }
            </button>
          </div>
        </section>
      }

      <section class="card mb-3">
        <h2>Resumo</h2>
        <div class="linha"><span>Subtotal</span><span>{{ carrinho.subtotal() | currency }}</span></div>
        <div class="linha"><span>Taxa de entrega</span><span>{{ taxa | currency }}</span></div>
        <div class="linha total"><span>Total</span><span>{{ carrinho.total() | currency }}</span></div>
        <p class="small muted mt-1">Entregar em: {{ carrinho.enderecoEntrega() }}</p>
      </section>

      <button class="btn btn-primary btn-lg btn-block" [disabled]="!podeConfirmar() || enviando()" (click)="confirmar()">
        @if (enviando()) { <span class="spinner white"></span> Enviando pedido... }
        @else { {{ pagarAgora() ? 'Pagar e confirmar pedido' : 'Confirmar pedido' }} }
      </button>
    </div>
  `,
})
export class PagamentoComponent implements OnInit {
  carrinho = inject(CarrinhoService);
  private pedidos = inject(PedidoService);
  private router = inject(Router);
  private toast = inject(ToastService);

  taxa = TAXA_ENTREGA;
  forma = signal<FormaPagamento | null>(null);
  pagarAgora = signal<boolean | null>(null);
  enviando = signal(false);
  erroEstoque = signal<string[]>([]);

  metodos: { id: FormaPagamento; nome: string; desc: string; icone: string }[] = [
    { id: 'PIX', nome: 'Pix', desc: 'Aprovação instantânea', icone: 'qr_code_2' },
    { id: 'CARTAO_CREDITO', nome: 'Cartão de crédito', desc: 'Em até 3x sem juros', icone: 'credit_card' },
    { id: 'CARTAO_DEBITO', nome: 'Cartão de débito', desc: 'Débito na conta', icone: 'account_balance_wallet' },
    { id: 'DINHEIRO', nome: 'Dinheiro', desc: 'Pague ao receber', icone: 'payments' },
  ];

  ngOnInit() {
    if (!this.carrinho.itens().length) this.router.navigateByUrl('/');
  }

  escolherForma(f: FormaPagamento) {
    this.forma.set(f);
    if (f === 'DINHEIRO') this.pagarAgora.set(false);
  }

  podeConfirmar() {
    return this.forma() !== null && this.pagarAgora() !== null;
  }

  confirmar() {
    this.enviando.set(true);
    this.erroEstoque.set([]);
    this.pedidos.criar({
      itens: this.carrinho.itens().map((i) => ({ pratoId: i.pratoId, quantidade: i.quantidade, observacoes: i.observacoes || null })),
      enderecoEntrega: this.carrinho.enderecoEntrega(),
      observacoes: this.carrinho.observacoesPedido() || null,
      formaPagamento: this.forma()!,
      pagarAgora: this.pagarAgora()!,
    }).subscribe({
      next: (p) => {
        this.carrinho.limpar();
        this.carrinho.observacoesPedido.set('');
        this.toast.sucesso(this.pagarAgora() ? 'Pagamento aprovado! Pedido enviado para a cozinha.' : 'Pedido confirmado! Pague na entrega.');
        this.router.navigate(['/pedidos', p.id], { queryParams: { novo: 1 } });
      },
      error: (e) => {
        this.enviando.set(false);
        // RN03: o backend devolve 422 com a lista do que falta no estoque
        if (e.status === 422 && e.error?.detalhes?.length) this.erroEstoque.set(e.error.detalhes);
        else this.toast.erro(mensagemErro(e));
      },
    });
  }
}
