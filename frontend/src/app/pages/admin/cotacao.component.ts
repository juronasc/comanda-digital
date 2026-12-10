import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { Cotacao, Ingrediente } from '../../core/models';
import { FornecedorService } from '../../core/admin/fornecedor.service';
import { IngredienteService } from '../../core/admin/ingrediente.service';
import { ToastService } from '../../core/services/toast.service';
import { CnpjPipe } from '../../shared/ui';

const CORES = ['#dc2626', '#15803d', '#2563eb', '#f59e0b', '#9333ea', '#0891b2'];

/** RF-023 (cotação comparativa) + RF-026 (gráfico de evolução de preços). */
@Component({
  selector: 'app-cotacao',
  imports: [CurrencyPipe, DecimalPipe, FormsModule, RouterLink, BaseChartDirective, CnpjPipe],
  template: `
    <div class="page-head">
      <span class="page-icon"><span class="icon">compare_arrows</span></span>
      <div><h1>Cotação</h1><p>Compare quanto cada fornecedor cobra pelo mesmo ingrediente.</p></div>
    </div>

    <div class="card mb-3">
      <div class="field" style="max-width:420px; margin:0">
        <label for="ing">Ingrediente</label>
        <select id="ing" class="select" [ngModel]="ingredienteId()" (ngModelChange)="selecionar($event)">
          <option [ngValue]="null" disabled>Escolha um ingrediente</option>
          @for (i of ingredientes(); track i.id) { <option [ngValue]="i.id">{{ i.nome }}</option> }
        </select>
      </div>
      @if (selecionado(); as i) {
        <p class="small muted mt-1">Custo atual usado nas fichas técnicas: <strong>{{ i.custoUnitario | currency: 'BRL' : 'symbol' : '1.2-4' }}/{{ i.unidadePadrao }}</strong> · saldo {{ i.saldo | number: '1.0-1' }} {{ i.unidadePadrao }}</p>
      }
    </div>

    @if (ingredienteId()) {
      <div class="card flush mb-3">
        <div class="table-wrap">
          <table class="tbl">
            <thead><tr><th>Fornecedor</th><th>Contato</th><th class="text-right">Preço</th><th class="text-right">Diferença</th><th></th></tr></thead>
            <tbody>
              @for (c of cotacoes(); track c.fornecedorId) {
                <tr>
                  <td><a class="bold" [routerLink]="['/admin/fornecedores', c.fornecedorId]">{{ c.fornecedorNome }}</a><div class="xs muted">{{ c.cnpj | cnpj }}</div></td>
                  <td class="small">{{ c.telefone }}<div class="muted">{{ c.email }}</div></td>
                  <td class="text-right nowrap bold">{{ c.preco | currency: 'BRL' : 'symbol' : '1.2-4' }}/{{ selecionado()?.unidadePadrao }}
                    @if (c.unidadeVenda) { <div class="xs muted">vende por {{ c.unidadeVenda }}</div> }</td>
                  <td class="text-right">
                    @if (c.maisBarato) { <span class="badge b-green"><span class="icon sm">savings</span>Mais barato</span> }
                    @else { <span class="badge b-red">+{{ c.diferencaPercentual | number: '1.1-1' }}%</span> }
                  </td>
                  <td class="acoes"><button class="btn btn-outline btn-sm" (click)="comprar(c)"><span class="icon sm">shopping_basket</span>Comprar</button></td>
                </tr>
              } @empty {
                <tr><td colspan="5"><div class="empty"><span class="icon">storefront</span><h3>Nenhum fornecedor vende este ingrediente</h3><p>Adicione-o ao catálogo de um fornecedor.</p></div></td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <section class="card">
        <h2>Evolução de preço</h2>
        @if (temHistorico()) {
          <div style="position:relative; height:300px"><canvas baseChart type="line" [data]="grafico()" [options]="opcoes"></canvas></div>
        } @else {
          <div class="empty" style="padding:2rem 0"><span class="icon">show_chart</span><h3>Sem histórico de preços ainda</h3></div>
        }
      </section>
    }
  `,
})
export class CotacaoComponent implements OnInit {
  @Input('ingredienteId') set inicial(v: string | undefined) { if (v) this.ingredienteId.set(+v); }

  private forn = inject(FornecedorService);
  private ingApi = inject(IngredienteService);
  private toast = inject(ToastService);
  private router = inject(Router);

  ingredientes = signal<Ingrediente[]>([]);
  ingredienteId = signal<number | null>(null);
  selecionado = signal<Ingrediente | null>(null);
  cotacoes = signal<Cotacao[]>([]);
  temHistorico = signal(false);
  grafico = signal<ChartConfiguration<'line'>['data']>({ labels: [], datasets: [] });
  opcoes: ChartConfiguration<'line'>['options'] = {
    responsive: true, maintainAspectRatio: false, spanGaps: true,
    plugins: { tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: R$ ${(c.parsed.y ?? 0).toFixed(4)}` } } },
    scales: { y: { ticks: { callback: (v) => 'R$ ' + (+v).toFixed(3) } }, x: { grid: { display: false } } },
  };

  ngOnInit() {
    this.ingApi.ativos().subscribe((p) => {
      this.ingredientes.set(p.content);
      if (this.ingredienteId()) this.selecionar(this.ingredienteId()!);
    });
  }

  selecionar(id: number) {
    this.ingredienteId.set(id);
    this.selecionado.set(this.ingredientes().find((i) => i.id === id) ?? null);
    this.router.navigate([], { queryParams: { ingredienteId: id }, replaceUrl: true });
    this.forn.cotacao(id).subscribe({ next: (p) => this.cotacoes.set(p.content), error: (e) => this.toast.erro(e) });
    this.ingApi.historicoPrecos(id).subscribe({
      next: (p) => {
        const hist = p.content;
        this.temHistorico.set(hist.length > 0);
        const dias = [...new Set(hist.map((h) => h.data.slice(0, 10)))].sort();
        const fornecedores = [...new Map(hist.map((h) => [h.fornecedorId, h.fornecedorNome])).entries()];
        this.grafico.set({
          labels: dias.map((d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`),
          datasets: fornecedores.map(([fid, nome], i) => ({
            label: nome,
            data: dias.map((d) => hist.filter((h) => h.fornecedorId === fid && h.data.startsWith(d)).at(-1)?.preco ?? null) as number[],
            borderColor: CORES[i % CORES.length], backgroundColor: CORES[i % CORES.length], tension: .3, pointRadius: 4, borderWidth: 2.5,
          })),
        });
      },
      error: () => this.temHistorico.set(false),
    });
  }

  comprar(c: Cotacao) {
    this.router.navigate(['/admin/compras/nova'], { queryParams: { fornecedorId: c.fornecedorId, ingredienteId: this.ingredienteId() } });
  }
}
