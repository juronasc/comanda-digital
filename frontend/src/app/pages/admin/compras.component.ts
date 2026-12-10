import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { MatPaginatorModule } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { Compra, Page, StatusCompra } from '../../core/models';
import { CompraService } from '../../core/admin/compra.service';
import { ToastService } from '../../core/services/toast.service';
import { RotuloPipe } from '../../shared/ui';

/** RF-024: pedidos de compra (RASCUNHO > ENVIADO > RECEBIDO). */
@Component({
  selector: 'app-compras',
  imports: [CurrencyPipe, DatePipe, RouterLink, MatPaginatorModule, RotuloPipe],
  template: `
    <div class="page-head">
      <span class="page-icon"><span class="icon">shopping_basket</span></span>
      <div><h1>Compras</h1><p>Pedidos aos fornecedores. Ao receber, o estoque e o custo dos ingredientes são atualizados.</p></div>
      <div class="actions"><a class="btn btn-primary" routerLink="nova"><span class="icon sm">add</span>Novo pedido de compra</a></div>
    </div>
    <div class="tabs mb-2">
      @for (f of filtros; track f.rotulo) { <button class="tab" [class.active]="status === f.valor" (click)="status = f.valor; carregar(0)">{{ f.rotulo }}</button> }
    </div>
    <div class="card flush">
      <div class="table-wrap">
        <table class="tbl">
          <thead><tr><th>#</th><th>Data</th><th>Fornecedor</th><th>Itens</th><th class="text-right">Total</th><th>Status</th><th></th></tr></thead>
          <tbody>
            @for (c of pagina()?.content; track c.id) {
              <tr>
                <td class="bold">#{{ c.id }}</td>
                <td class="nowrap small">{{ c.createdAt | date: 'dd/MM/yy HH:mm' }}</td>
                <td>{{ c.fornecedorNome }}<div class="xs muted">por {{ c.usuarioNome }}</div></td>
                <td class="small muted">{{ c.itens.length }} {{ c.itens.length === 1 ? 'item' : 'itens' }}</td>
                <td class="text-right bold nowrap">{{ c.valorTotal | currency }}</td>
                <td><span class="badge" [class.b-gray]="c.status === 'RASCUNHO'" [class.b-blue]="c.status === 'ENVIADO'" [class.b-green]="c.status === 'RECEBIDO'" [class.b-red]="c.status === 'CANCELADO'">{{ c.status | rotulo: 'compra' }}</span></td>
                <td class="acoes"><a class="btn btn-ghost btn-sm" [routerLink]="[c.id]">{{ c.status === 'RASCUNHO' ? 'Editar' : c.status === 'ENVIADO' ? 'Receber' : 'Ver' }}</a></td>
              </tr>
            } @empty { <tr><td colspan="7"><div class="empty"><span class="icon">shopping_basket</span><h3>Nenhum pedido de compra</h3><p>Veja os alertas de estoque e use a cotação para escolher o fornecedor.</p></div></td></tr> }
          </tbody>
        </table>
      </div>
      @if (pagina(); as pg) { <mat-paginator [length]="pg.totalElements" [pageIndex]="pg.page" [pageSize]="pg.size" [hidePageSize]="true" (page)="carregar($event.pageIndex)" /> }
    </div>
  `,
})
export class ComprasComponent implements OnInit {
  private api = inject(CompraService);
  private toast = inject(ToastService);
  pagina = signal<Page<Compra> | null>(null);
  status: StatusCompra | null = null;
  filtros: { rotulo: string; valor: StatusCompra | null }[] = [
    { rotulo: 'Todos', valor: null }, { rotulo: 'Rascunhos', valor: 'RASCUNHO' }, { rotulo: 'Enviados', valor: 'ENVIADO' },
    { rotulo: 'Recebidos', valor: 'RECEBIDO' }, { rotulo: 'Cancelados', valor: 'CANCELADO' },
  ];

  ngOnInit() { this.carregar(0); }
  carregar(page: number) { this.api.listar({ page, size: 20, status: this.status }).subscribe({ next: (p) => this.pagina.set(p), error: (e) => this.toast.erro(e) }); }
}
