import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { Page, Pedido } from '../../core/models';
import { PedidoService } from '../../core/services/pedido.service';
import { ToastService } from '../../core/services/toast.service';
import { RotuloPipe } from '../../shared/ui';

/** RF-008: histórico de pedidos do cliente, mais recente primeiro. */
@Component({
  selector: 'app-meus-pedidos',
  imports: [CurrencyPipe, DatePipe, RouterLink, MatPaginatorModule, RotuloPipe],
  template: `
    <div class="container page" style="max-width: 900px">
      <div class="page-head">
        <span class="page-icon"><span class="icon">receipt_long</span></span>
        <div><h1>Meus pedidos</h1><p>Acompanhe os pedidos em andamento e veja o histórico.</p></div>
      </div>
      @if (pagina(); as pg) {
        @for (p of pg.content; track p.id) {
          <a class="card pedido" [routerLink]="['/pedidos', p.id]">
            <div class="flex flex-wrap">
              <strong>Pedido #{{ p.id }}</strong>
              <span class="badge st-{{ p.status }}">{{ p.status | rotulo: 'pedido' }}</span>
              <span class="spacer"></span>
              <span class="muted small">{{ p.createdAt | date: 'dd/MM/yyyy HH:mm' }}</span>
            </div>
            <p class="small muted mt-1">{{ resumoItens(p) }}</p>
            <div class="flex mt-1">
              <strong class="text-red">{{ p.valorTotal | currency }}</strong>
              <span class="spacer"></span>
              <span class="small">Ver detalhes<span class="icon sm">chevron_right</span></span>
            </div>
          </a>
        } @empty {
          <div class="card empty">
            <span class="icon">receipt_long</span>
            <h3>Você ainda não fez nenhum pedido</h3>
            <a routerLink="/" class="btn btn-primary mt-2">Ver cardápio</a>
          </div>
        }
        @if (pg.totalElements > pg.size) {
          <mat-paginator [length]="pg.totalElements" [pageIndex]="pg.page" [pageSize]="pg.size" [hidePageSize]="true" (page)="mudarPagina($event)" />
        }
      } @else {
        <div class="loading-box"><span class="spinner"></span></div>
      }
    </div>
  `,
  styles: `
    .pedido { display: block; color: inherit; margin-bottom: 1rem; transition: box-shadow .2s, border-color .2s; }
    .pedido:hover { box-shadow: var(--shadow); border-color: var(--gray-200); color: inherit; }
  `,
})
export class MeusPedidosComponent implements OnInit {
  private api = inject(PedidoService);
  private toast = inject(ToastService);
  pagina = signal<Page<Pedido> | null>(null);

  ngOnInit() { this.carregar(0); }

  carregar(page: number) {
    this.api.meus(page).subscribe({ next: (p) => this.pagina.set(p), error: (e) => this.toast.erro(e) });
  }

  mudarPagina(e: PageEvent) { this.carregar(e.pageIndex); }

  resumoItens(p: Pedido) {
    return p.itens.map((i) => `${i.quantidade}x ${i.pratoNome}`).join(', ');
  }
}
