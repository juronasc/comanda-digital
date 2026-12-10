import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { interval, switchMap } from 'rxjs';
import { Pedido } from '../../core/models';
import { PedidoService } from '../../core/services/pedido.service';
import { ToastService } from '../../core/services/toast.service';
import { FOTO_PADRAO } from '../../shared/http-utils';
import { TimelineComponent } from '../../shared/timeline.component';
import { RotuloPipe, confirmar } from '../../shared/ui';

/** RF-007: acompanha o status do pedido. Atualiza sozinho a cada 10 segundos. */
@Component({
  selector: 'app-acompanhar',
  imports: [CurrencyPipe, DatePipe, RouterLink, TimelineComponent, RotuloPipe],
  template: `
    <div class="container page" style="max-width: 860px">
      @if (pedido(); as p) {
        @if (novo) {
          <div class="banner banner-info mb-3">
            <span class="banner-icon"><span class="icon">celebration</span></span>
            <div><h3>Pedido enviado para a cozinha!</h3><p class="small">Esta página atualiza sozinha conforme a cozinha avança.</p></div>
          </div>
        }
        <section class="card mb-3">
          <div class="flex flex-wrap" style="align-items:flex-start">
            <div>
              <h1 style="font-size:1.6rem; font-weight:600">Pedido #{{ p.id }}</h1>
              <p class="muted">{{ p.createdAt | date: "dd/MM/yyyy 'às' HH:mm" }}</p>
              <span class="badge mt-1" [class.b-green]="p.statusPagamento === 'PAGO'" [class.b-blue]="p.statusPagamento !== 'PAGO'">
                <span class="icon sm">{{ p.statusPagamento === 'PAGO' ? 'check_circle' : 'payments' }}</span>
                {{ p.statusPagamento === 'PAGO' ? 'Pago' : 'Pagar na entrega' }} · {{ p.formaPagamento | rotulo: 'pagamento' }}
              </span>
            </div>
            <span class="spacer"></span>
            <div class="text-right">
              <p class="muted small">Total</p>
              <p style="font-size:1.6rem; font-weight:700">{{ p.valorTotal | currency }}</p>
            </div>
          </div>
        </section>

        <section class="card mb-3">
          <h2>Status do pedido</h2>
          <app-timeline [status]="p.status" [historico]="p.historico" [motivo]="p.motivoCancelamento" />
          @if (p.status === 'RECEBIDO' || p.status === 'CONFIRMADO') {
            <button class="btn btn-danger-ghost btn-sm mt-2" (click)="cancelar(p)"><span class="icon sm">cancel</span>Cancelar pedido</button>
          }
        </section>

        <section class="card">
          <h2>Itens</h2>
          @for (i of p.itens; track i.id) {
            <div class="flex" style="padding:.6rem 0; border-bottom:1px solid var(--gray-100)">
              <img [src]="i.fotoUrl || foto" [alt]="i.pratoNome" style="width:60px;height:60px;border-radius:8px;object-fit:cover" (error)="$any($event.target).src = foto" />
              <div style="flex:1">
                <strong style="font-weight:500">{{ i.pratoNome }}</strong>
                <p class="small muted">Qtd: {{ i.quantidade }}@if (i.observacoes) { · “{{ i.observacoes }}” }</p>
              </div>
              <strong>{{ i.subtotal | currency }}</strong>
            </div>
          }
          <div class="flex mt-2 small muted"><span>Entrega em: {{ p.enderecoEntrega }}</span><span class="spacer"></span><span>Taxa {{ p.taxaEntrega | currency }}</span></div>
        </section>
        <a routerLink="/meus-pedidos" class="btn btn-ghost mt-2"><span class="icon sm">arrow_back</span>Ver todos os meus pedidos</a>
      } @else if (naoEncontrado()) {
        <div class="card empty"><span class="icon">search_off</span><h3>Pedido não encontrado</h3><a routerLink="/meus-pedidos">Ver meus pedidos</a></div>
      } @else {
        <div class="loading-box"><span class="spinner"></span></div>
      }
    </div>
  `,
})
export class AcompanharComponent implements OnInit {
  @Input() id!: string;
  /** ?novo=1 quando acabou de fazer o pedido. */
  @Input() novo?: string;

  private api = inject(PedidoService);
  private toast = inject(ToastService);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);

  pedido = signal<Pedido | null>(null);
  naoEncontrado = signal(false);
  foto = FOTO_PADRAO;

  ngOnInit() {
    this.api.detalhe(+this.id).subscribe({ next: (p) => this.pedido.set(p), error: () => this.naoEncontrado.set(true) });
    interval(10_000)
      .pipe(switchMap(() => this.api.detalhe(+this.id, true)), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (p) => {
          const antes = this.pedido()?.status;
          this.pedido.set(p);
          if (antes && antes !== p.status) this.toast.info(`Seu pedido agora está: ${p.status.replace('_', ' ').toLowerCase()}`);
        },
        error: () => {},
      });
  }

  cancelar(p: Pedido) {
    confirmar(this.dialog, { titulo: `Cancelar pedido #${p.id}?`, mensagem: 'Conte para a cozinha o motivo do cancelamento.', pedirMotivo: true, confirmar: 'Cancelar pedido' })
      .subscribe((motivo) => {
        if (typeof motivo !== 'string') return;
        this.api.cancelar(p.id, motivo).subscribe({
          next: (atual) => { this.pedido.set(atual); this.toast.sucesso('Pedido cancelado'); },
          error: (e) => this.toast.erro(e),
        });
      });
  }
}
