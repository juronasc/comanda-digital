import { DatePipe } from '@angular/common';
import { Component, Input, computed, signal } from '@angular/core';
import { HistoricoStatus, StatusPedido } from '../core/models';
import { FLUXO_PEDIDO, ICONE_STATUS, STATUS_PEDIDO } from './rotulos';

/**
 * Timeline visual do pedido (RF-007 e RF-020):
 * RECEBIDO > CONFIRMADO > EM_PREPARO > PRONTO > SAIU_ENTREGA > FINALIZADO.
 */
@Component({
  selector: 'app-timeline',
  imports: [DatePipe],
  template: `
    @if (cancelado()) {
      <div class="banner banner-danger mb-2">
        <span class="banner-icon"><span class="icon">cancel</span></span>
        <div><h3>Pedido cancelado</h3><p class="small">{{ motivo || 'Sem motivo informado' }}</p></div>
      </div>
    }
    <div class="barra" aria-hidden="true"><div class="progresso" [style.width.%]="progresso()"></div></div>
    <ol class="linha-tempo">
      @for (s of fluxo; track s; let i = $index) {
        <li [class.feito]="i <= indiceAtual()" [class.atual]="i === indiceAtual() && !cancelado()">
          <span class="bolinha"><span class="icon">{{ icones[s] }}</span></span>
          <div>
            <strong>{{ rotulos[s] }}</strong>
            @if (dataDe(s); as d) { <span class="small muted">{{ d | date: 'dd/MM HH:mm' }}{{ quemFez(s) }}</span> }
            @else if (i === indiceAtual() + 1 && !cancelado()) { <span class="small muted">Próxima etapa</span> }
          </div>
        </li>
      }
    </ol>
  `,
  styles: `
    .barra { height: 8px; background: var(--gray-200); border-radius: 999px; overflow: hidden; margin-bottom: 1.75rem; }
    .progresso { height: 100%; background: linear-gradient(90deg, var(--red-600), var(--green-600)); transition: width .6s ease; }
    .linha-tempo { list-style: none; margin: 0; padding: 0; }
    li { display: flex; gap: 1rem; align-items: flex-start; position: relative; padding-bottom: 1.6rem; color: var(--gray-400); }
    li:last-child { padding-bottom: 0; }
    li:not(:last-child)::after { content: ''; position: absolute; left: 23px; top: 48px; bottom: 0; width: 2px; background: var(--gray-200); }
    li.feito:not(:last-child)::after { background: linear-gradient(var(--red-600), var(--green-600)); }
    .bolinha { width: 48px; height: 48px; border-radius: 50%; background: var(--gray-200); display: grid; place-items: center; flex-shrink: 0; transition: all .3s; }
    li.feito { color: var(--gray-900); }
    li.feito .bolinha { background: linear-gradient(135deg, var(--red-600), var(--green-600)); color: #fff; box-shadow: var(--shadow); }
    li.atual .bolinha { animation: pulso 2s ease-in-out infinite; }
    strong { display: block; font-size: 1.05rem; font-weight: 600; padding-top: .2rem; }
    @keyframes pulso { 50% { box-shadow: 0 0 0 8px rgb(220 38 38 / .15); } }
  `,
})
export class TimelineComponent {
  @Input({ required: true }) set status(v: StatusPedido) { this._status.set(v); }
  @Input() set historico(v: HistoricoStatus[] | null | undefined) { this._historico.set(v ?? []); }
  @Input() motivo: string | null = null;

  private _status = signal<StatusPedido>('RECEBIDO');
  private _historico = signal<HistoricoStatus[]>([]);
  fluxo = FLUXO_PEDIDO;
  rotulos = STATUS_PEDIDO;
  icones = ICONE_STATUS;

  cancelado = computed(() => this._status() === 'CANCELADO');
  /** Para pedido cancelado, mostra até onde ele chegou antes do cancelamento. */
  indiceAtual = computed(() => {
    if (!this.cancelado()) return FLUXO_PEDIDO.indexOf(this._status());
    const feitos = this._historico().map((h) => FLUXO_PEDIDO.indexOf(h.status)).filter((i) => i >= 0);
    return feitos.length ? Math.max(...feitos) : 0;
  });
  progresso = computed(() => ((this.indiceAtual() + 1) / FLUXO_PEDIDO.length) * 100);

  dataDe(s: StatusPedido) {
    return this._historico().find((h) => h.status === s)?.data ?? null;
  }
  quemFez(s: StatusPedido) {
    const nome = this._historico().find((h) => h.status === s)?.usuarioNome;
    return nome ? ` · ${nome}` : '';
  }
}
