import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { Pedido } from '../../core/models';
import { PedidoAdminService } from '../../core/admin/pedido-admin.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ACAO_PARA, proximoStatus } from '../../shared/rotulos';
import { TimelineComponent } from '../../shared/timeline.component';
import { RotuloPipe, confirmar } from '../../shared/ui';

/** RF-020: itens, observações, dados do cliente, valores e timeline. */
@Component({
  selector: 'app-pedido-detalhe',
  imports: [CurrencyPipe, DatePipe, RouterLink, TimelineComponent, RotuloPipe],
  template: `
    <a routerLink="/admin/pedidos" class="btn btn-ghost btn-sm mb-2"><span class="icon sm">arrow_back</span>Pedidos</a>
    @if (pedido(); as p) {
      <div class="page-head">
        <span class="page-icon"><span class="icon">receipt</span></span>
        <div><h1>Pedido #{{ p.id }}</h1><p>{{ p.createdAt | date: "dd/MM/yyyy 'às' HH:mm" }} · canal {{ p.canal }}</p></div>
        <div class="actions">
          <span class="badge st-{{ p.status }}" style="font-size:.85rem">{{ p.status | rotulo: 'pedido' }}</span>
          @if (proximo(p); as prox) {
            <button class="btn btn-primary" (click)="avancar(p)">{{ acoes[prox] }}<span class="icon sm">arrow_forward</span></button>
          }
          @if (podeCancelar(p)) {
            <button class="btn btn-outline" (click)="cancelar(p)"><span class="icon sm">cancel</span>Cancelar</button>
          }
        </div>
      </div>

      <div class="grid" style="grid-template-columns: minmax(0, 3fr) minmax(0, 2fr)">
        <div class="stack">
          <section class="card">
            <h2>Itens</h2>
            <table class="tbl">
              <thead><tr><th>Prato</th><th class="text-right">Qtd</th><th class="text-right">Preço</th><th class="text-right">Subtotal</th></tr></thead>
              <tbody>
                @for (i of p.itens; track i.id) {
                  <tr>
                    <td>{{ i.pratoNome }}@if (i.observacoes) { <div class="xs" style="color:var(--amber-700)">“{{ i.observacoes }}”</div> }</td>
                    <td class="text-right">{{ i.quantidade }}</td>
                    <td class="text-right">{{ i.precoUnitario | currency }}</td>
                    <td class="text-right">{{ i.subtotal | currency }}</td>
                  </tr>
                }
                <tr><td colspan="3" class="text-right muted">Subtotal</td><td class="text-right">{{ p.subtotal | currency }}</td></tr>
                <tr><td colspan="3" class="text-right muted">Taxa de entrega</td><td class="text-right">{{ p.taxaEntrega | currency }}</td></tr>
                <tr><td colspan="3" class="text-right bold">Total</td><td class="text-right bold">{{ p.valorTotal | currency }}</td></tr>
              </tbody>
            </table>
            @if (p.observacoes) { <p class="mt-2 small"><strong>Observações do pedido:</strong> {{ p.observacoes }}</p> }
          </section>
          <section class="card">
            <h2>Cliente e entrega</h2>
            <p class="bold">{{ p.clienteNome }}</p>
            <p class="small muted">{{ p.clienteEmail }} · {{ p.clienteTelefone }}</p>
            <p class="mt-1"><span class="icon sm text-red">location_on</span> {{ p.enderecoEntrega }}</p>
            <p class="mt-1 small">Pagamento: <strong>{{ p.formaPagamento | rotulo: 'pagamento' }}</strong> ·
              <span class="badge" [class.b-green]="p.statusPagamento === 'PAGO'" [class.b-amber]="p.statusPagamento !== 'PAGO'">{{ p.statusPagamento === 'PAGO' ? 'Pago' : 'Receber na entrega' }}</span></p>
          </section>
        </div>
        <section class="card">
          <h2>Linha do tempo</h2>
          <app-timeline [status]="p.status" [historico]="p.historico" [motivo]="p.motivoCancelamento" />
        </section>
      </div>
    } @else {
      <div class="loading-box"><span class="spinner"></span></div>
    }
  `,
  styles: `@media (max-width: 900px) { .grid { grid-template-columns: 1fr !important; } }`,
})
export class PedidoDetalheComponent implements OnInit {
  @Input() id!: string;
  private api = inject(PedidoAdminService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private dialog = inject(MatDialog);
  pedido = signal<Pedido | null>(null);
  acoes = ACAO_PARA;

  ngOnInit() {
    this.api.detalhe(+this.id).subscribe({ next: (p) => this.pedido.set(p), error: (e) => this.toast.erro(e) });
  }

  proximo(p: Pedido) {
    const prox = proximoStatus(p.status);
    if (!prox) return null;
    if (this.auth.perfil() === 'COZINHEIRO' && prox !== 'EM_PREPARO' && prox !== 'PRONTO') return null;
    return prox;
  }

  podeCancelar(p: Pedido) {
    if (p.status === 'CANCELADO' || p.status === 'FINALIZADO') return false;
    return !['EM_PREPARO', 'PRONTO', 'SAIU_ENTREGA'].includes(p.status) || this.auth.temPerfil('ADMIN', 'GERENTE');
  }

  avancar(p: Pedido) {
    this.api.alterarStatus(p.id, proximoStatus(p.status)!).subscribe({
      next: (atual) => { this.pedido.set(atual); this.toast.sucesso('Status atualizado'); },
      error: (e) => this.toast.erro(e),
    });
  }

  cancelar(p: Pedido) {
    confirmar(this.dialog, { titulo: `Cancelar pedido #${p.id}?`, mensagem: 'Se o estoque já foi baixado, os ingredientes voltam (estorno).', pedirMotivo: true, confirmar: 'Cancelar pedido' })
      .subscribe((motivo) => {
        if (typeof motivo !== 'string') return;
        this.api.cancelar(p.id, motivo).subscribe({ next: (a) => { this.pedido.set(a); this.toast.sucesso('Pedido cancelado'); }, error: (e) => this.toast.erro(e) });
      });
  }
}
