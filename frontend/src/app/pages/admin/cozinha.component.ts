import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { interval } from 'rxjs';
import { Pedido, StatusPedido } from '../../core/models';
import { PedidoAdminService } from '../../core/admin/pedido-admin.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { mensagemErro } from '../../shared/http-utils';
import { ACAO_PARA, STATUS_PEDIDO, proximoStatus } from '../../shared/rotulos';
import { RotuloPipe, confirmar } from '../../shared/ui';

const COLUNAS: StatusPedido[] = ['RECEBIDO', 'CONFIRMADO', 'EM_PREPARO', 'PRONTO', 'SAIU_ENTREGA'];

/**
 * Painel da cozinha em Kanban (RF-015, RF-016, fluxo 8.2).
 * Atualiza a cada 15 s. Confirmar o pedido dá baixa automática no estoque (RF-017).
 */
@Component({
  selector: 'app-cozinha',
  imports: [CurrencyPipe, DatePipe, RouterLink, RotuloPipe],
  styleUrl: './cozinha.component.scss',
  template: `
    <div class="page-head">
      <span class="page-icon"><span class="icon">skillet</span></span>
      <div><h1>Cozinha</h1><p>{{ pedidos().length }} pedidos ativos · atualiza sozinho a cada 15 segundos</p></div>
      <div class="actions"><button class="btn btn-outline btn-sm" (click)="carregar()"><span class="icon sm">refresh</span>Atualizar</button></div>
    </div>

    <div class="kanban">
      @for (col of colunas; track col) {
        <section class="coluna">
          <header class="coluna-topo st-{{ col }}">
            <h2>{{ rotulos[col] }}</h2>
            <span>{{ porStatus()[col].length }}</span>
          </header>
          <div class="coluna-corpo">
            @for (p of porStatus()[col]; track p.id) {
              <article class="pedido" [class.novo]="col === 'RECEBIDO'">
                <div class="flex">
                  <a [routerLink]="['/admin/pedidos', p.id]" class="bold">#{{ p.id }}</a>
                  <span class="spacer"></span>
                  <span class="xs muted" [title]="(p.createdAt | date: 'dd/MM HH:mm') ?? ''"><span class="icon sm">schedule</span> {{ minutosDesde(p.createdAt) }}</span>
                </div>
                <p class="small"><span class="icon sm muted">person</span> {{ p.clienteNome }}</p>
                <ul class="itens">
                  @for (i of p.itens; track i.id) {
                    <li><strong>{{ i.quantidade }}x</strong> {{ i.pratoNome }}@if (i.observacoes) { <em>{{ i.observacoes }}</em> }</li>
                  }
                </ul>
                @if (p.observacoes) { <p class="xs obs">“{{ p.observacoes }}”</p> }
                <div class="flex small total"><span>Total</span><span class="spacer"></span><strong>{{ p.valorTotal | currency }}</strong></div>
                <span class="badge" [class.b-green]="p.statusPagamento === 'PAGO'" [class.b-amber]="p.statusPagamento !== 'PAGO'">
                  {{ p.statusPagamento === 'PAGO' ? 'Pago' : 'Receber na entrega' }} · {{ p.formaPagamento | rotulo: 'pagamento' }}
                </span>
                <div class="acoes">
                  @if (podeAvancar(p)) {
                    <button class="btn btn-primary btn-sm" style="flex:1" [disabled]="ocupado() === p.id" (click)="avancar(p)">
                      {{ acao(p) }}<span class="icon sm">arrow_forward</span>
                    </button>
                  }
                  @if (podeCancelar(p)) {
                    <button class="btn btn-outline btn-sm btn-icon" title="Cancelar pedido" (click)="cancelar(p)"><span class="icon sm">close</span></button>
                  }
                </div>
              </article>
            } @empty {
              <p class="vazio">Nenhum pedido</p>
            }
          </div>
        </section>
      }
    </div>
  `,
})
export class CozinhaComponent implements OnInit {
  private api = inject(PedidoAdminService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);

  colunas = COLUNAS;
  rotulos = STATUS_PEDIDO;
  pedidos = signal<Pedido[]>([]);
  ocupado = signal<number | null>(null);
  agora = signal(Date.now());

  porStatus = computed(() => {
    const mapa = Object.fromEntries(COLUNAS.map((c) => [c, [] as Pedido[]])) as Record<StatusPedido, Pedido[]>;
    // mais antigos primeiro: a cozinha atende por ordem de chegada
    [...this.pedidos()].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).forEach((p) => mapa[p.status]?.push(p));
    return mapa;
  });

  ngOnInit() {
    this.carregar();
    interval(15_000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.carregar(true));
  }

  carregar(silencioso = false) {
    this.api.listar({ status: COLUNAS, size: 100 }, silencioso).subscribe({
      next: (p) => { this.pedidos.set(p.content); this.agora.set(Date.now()); },
      error: (e) => { if (!silencioso) this.toast.erro(e); },
    });
  }

  /** O cozinheiro só move CONFIRMADO > EM_PREPARO > PRONTO (o backend também confere). */
  podeAvancar(p: Pedido) {
    const prox = proximoStatus(p.status);
    if (!prox) return false;
    if (this.auth.perfil() === 'COZINHEIRO') return prox === 'EM_PREPARO' || prox === 'PRONTO';
    return true;
  }

  /** RN04: depois de EM_PREPARO, só gerente/admin cancela. */
  podeCancelar(p: Pedido) {
    const emPreparo = ['EM_PREPARO', 'PRONTO', 'SAIU_ENTREGA'].includes(p.status);
    return !emPreparo || this.auth.temPerfil('ADMIN', 'GERENTE');
  }

  acao(p: Pedido) { return ACAO_PARA[proximoStatus(p.status)!] ?? 'Avançar'; }

  avancar(p: Pedido) {
    const prox = proximoStatus(p.status)!;
    this.ocupado.set(p.id);
    this.api.alterarStatus(p.id, prox).subscribe({
      next: (atual) => {
        this.ocupado.set(null);
        this.pedidos.update((lista) => (atual.status === 'FINALIZADO' ? lista.filter((x) => x.id !== p.id) : lista.map((x) => (x.id === p.id ? atual : x))));
        this.toast.sucesso(prox === 'CONFIRMADO' ? `Pedido #${p.id} confirmado. Estoque baixado.` : `Pedido #${p.id}: ${STATUS_PEDIDO[prox]}`);
      },
      error: (e) => { this.ocupado.set(null); this.toast.erro(mensagemErro(e)); this.carregar(true); },
    });
  }

  cancelar(p: Pedido) {
    confirmar(this.dialog, {
      titulo: `Cancelar pedido #${p.id}?`,
      mensagem: p.status === 'RECEBIDO' ? 'O cliente será avisado no acompanhamento.' : 'Os ingredientes já baixados voltam para o estoque (estorno).',
      pedirMotivo: true, rotuloMotivo: 'Motivo do cancelamento', confirmar: 'Cancelar pedido',
    }).subscribe((motivo) => {
      if (typeof motivo !== 'string') return;
      this.api.cancelar(p.id, motivo).subscribe({
        next: () => { this.pedidos.update((l) => l.filter((x) => x.id !== p.id)); this.toast.sucesso(`Pedido #${p.id} cancelado`); },
        error: (e) => this.toast.erro(e),
      });
    });
  }

  minutosDesde(data: string) {
    const min = Math.max(0, Math.round((this.agora() - new Date(data).getTime()) / 60000));
    return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
  }
}
