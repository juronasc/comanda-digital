import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { Page, Pedido, StatusPedido } from '../../core/models';
import { PedidoAdminService } from '../../core/admin/pedido-admin.service';
import { ToastService } from '../../core/services/toast.service';
import { STATUS_PEDIDO } from '../../shared/rotulos';
import { RotuloPipe } from '../../shared/ui';

/** RF-019: lista de pedidos com filtros (data, status, canal) e paginação. */
@Component({
  selector: 'app-pedidos',
  imports: [CurrencyPipe, DatePipe, FormsModule, RouterLink, MatPaginatorModule, RotuloPipe],
  template: `
    <div class="page-head">
      <span class="page-icon"><span class="icon">receipt_long</span></span>
      <div><h1>Pedidos</h1><p>Todos os pedidos, dos mais recentes para os mais antigos.</p></div>
    </div>

    <div class="card mb-3">
      <div class="form-row">
        <div class="field"><label for="st">Status</label>
          <select id="st" class="select" [(ngModel)]="status" (change)="buscar()">
            <option [ngValue]="null">Todos</option>
            @for (s of statusLista; track s) { <option [ngValue]="s">{{ rotulos[s] }}</option> }
          </select>
        </div>
        <div class="field"><label for="di">De</label><input id="di" type="date" class="input" [(ngModel)]="dataInicio" (change)="buscar()" /></div>
        <div class="field"><label for="df">Até</label><input id="df" type="date" class="input" [(ngModel)]="dataFim" (change)="buscar()" /></div>
        <div class="field"><label for="cn">Canal</label>
          <select id="cn" class="select" [(ngModel)]="canal" (change)="buscar()">
            <option value="">Todos</option><option value="SITE">Site</option>
          </select>
        </div>
      </div>
      <button class="btn btn-ghost btn-sm" (click)="limpar()"><span class="icon sm">filter_alt_off</span>Limpar filtros</button>
    </div>

    <div class="card flush">
      <div class="table-wrap">
        <table class="tbl">
          <thead><tr><th>#</th><th>Data</th><th>Cliente</th><th>Itens</th><th>Pagamento</th><th class="text-right">Total</th><th>Status</th><th></th></tr></thead>
          <tbody>
            @for (p of pagina()?.content; track p.id) {
              <tr>
                <td class="bold">#{{ p.id }}</td>
                <td class="nowrap">{{ p.createdAt | date: 'dd/MM/yy HH:mm' }}</td>
                <td>{{ p.clienteNome }}</td>
                <td class="small muted">{{ resumo(p) }}</td>
                <td class="small">{{ p.formaPagamento | rotulo: 'pagamento' }}</td>
                <td class="text-right bold nowrap">{{ p.valorTotal | currency }}</td>
                <td><span class="badge st-{{ p.status }}">{{ p.status | rotulo: 'pedido' }}</span></td>
                <td class="acoes"><a class="btn btn-ghost btn-sm" [routerLink]="[p.id]">Detalhes</a></td>
              </tr>
            } @empty {
              <tr><td colspan="8"><div class="empty"><span class="icon">search_off</span><h3>Nenhum pedido com esses filtros</h3></div></td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (pagina(); as pg) {
        <mat-paginator [length]="pg.totalElements" [pageIndex]="pg.page" [pageSize]="pg.size" [pageSizeOptions]="[10, 20, 50]" (page)="mudarPagina($event)" />
      }
    </div>
  `,
})
export class PedidosComponent implements OnInit {
  private api = inject(PedidoAdminService);
  private toast = inject(ToastService);

  statusLista = Object.keys(STATUS_PEDIDO) as StatusPedido[];
  rotulos = STATUS_PEDIDO;
  pagina = signal<Page<Pedido> | null>(null);
  status: StatusPedido | null = null;
  dataInicio = '';
  dataFim = '';
  canal = '';
  private size = 20;

  ngOnInit() { this.carregar(0); }

  buscar() { this.carregar(0); }
  limpar() { this.status = null; this.dataInicio = ''; this.dataFim = ''; this.canal = ''; this.carregar(0); }
  mudarPagina(e: PageEvent) { this.size = e.pageSize; this.carregar(e.pageIndex); }

  carregar(page: number) {
    this.api.listar({ page, size: this.size, status: this.status ? [this.status] : null, dataInicio: this.dataInicio, dataFim: this.dataFim, canal: this.canal })
      .subscribe({ next: (p) => this.pagina.set(p), error: (e) => this.toast.erro(e) });
  }

  resumo(p: Pedido) {
    const txt = p.itens.map((i) => `${i.quantidade}x ${i.pratoNome}`).join(', ');
    return txt.length > 60 ? txt.slice(0, 57) + '...' : txt;
  }
}
