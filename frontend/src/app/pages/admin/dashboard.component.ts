import { CurrencyPipe, DecimalPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { ResumoDashboard, Saldo, TopPrato, VendaDia } from '../../core/models';
import { DashboardService } from '../../core/admin/dashboard.service';
import { EstoqueService } from '../../core/admin/estoque.service';
import { ToastService } from '../../core/services/toast.service';
import { hojeISO } from '../../shared/http-utils';
import { FichaTecnicaFaixa } from './faixa';

/** RF-034 a RF-037. */
@Component({
  selector: 'app-dashboard',
  imports: [CurrencyPipe, DecimalPipe, DatePipe, RouterLink, BaseChartDirective],
  styleUrl: './dashboard.component.scss',
  template: `
    <div class="page-head">
      <span class="page-icon"><span class="icon">monitoring</span></span>
      <div><h1>Dashboard</h1><p>Como está a cozinha hoje, {{ hoje | date: "EEEE, d 'de' MMMM" }}.</p></div>
    </div>

    <!-- RF-034: KPIs do dia -->
    <div class="grid grid-4 mb-3">
      <div class="card kpi">
        <span class="kpi-icone verde"><span class="icon">payments</span></span>
        <p class="kpi-rotulo">Faturamento hoje</p>
        <p class="kpi-valor">{{ (resumo()?.faturamento ?? 0) | currency }}</p>
      </div>
      <div class="card kpi">
        <span class="kpi-icone azul"><span class="icon">receipt_long</span></span>
        <p class="kpi-rotulo">Pedidos hoje</p>
        <p class="kpi-valor">{{ resumo()?.totalPedidos ?? 0 }}</p>
        <p class="xs muted">{{ resumo()?.pedidosEmAndamento ?? 0 }} em andamento agora</p>
      </div>
      <div class="card kpi">
        <span class="kpi-icone roxo"><span class="icon">sell</span></span>
        <p class="kpi-rotulo">Ticket médio</p>
        <p class="kpi-valor">{{ (resumo()?.ticketMedio ?? 0) | currency }}</p>
      </div>
      <div class="card kpi">
        <span class="kpi-icone laranja"><span class="icon">percent</span></span>
        <p class="kpi-rotulo">Food cost médio</p>
        @if (resumo()?.foodCostMedio != null) {
          <p class="kpi-valor"><span class="badge fc-{{ faixa(resumo()!.foodCostMedio!) }} grande">{{ resumo()!.foodCostMedio | number: '1.1-1' }}%</span></p>
          <p class="xs muted">Ponderado pelas vendas de hoje</p>
        } @else {
          <p class="kpi-valor muted">—</p><p class="xs muted">Sem vendas hoje</p>
        }
      </div>
    </div>

    <div class="grid dash-grid">
      <!-- RF-037: vendas por período -->
      <section class="card">
        <div class="flex flex-wrap mb-2">
          <h2 style="margin:0">Vendas por período</h2>
          <span class="spacer"></span>
          <div class="tabs">
            @for (d of [7, 15, 30]; track d) {
              <button class="tab" [class.active]="diasVendas() === d" (click)="carregarVendas(d)">{{ d }} dias</button>
            }
          </div>
        </div>
        <div class="grafico"><canvas baseChart type="line" [data]="dadosVendas()" [options]="opcoesLinha"></canvas></div>
        <div class="table-wrap mt-2">
          <table class="tbl compacta">
            <thead><tr><th>Período</th><th class="text-right">Pedidos</th><th class="text-right">Faturamento</th><th class="text-right">Ticket médio</th></tr></thead>
            <tbody>
              <tr>
                <td>Últimos {{ diasVendas() }} dias</td>
                <td class="text-right">{{ totalPedidosPeriodo() }}</td>
                <td class="text-right bold">{{ totalVendasPeriodo() | currency }}</td>
                <td class="text-right">{{ (totalPedidosPeriodo() ? totalVendasPeriodo() / totalPedidosPeriodo() : 0) | currency }}</td>
              </tr>
              <tr><td>Melhor dia</td><td class="text-right" colspan="3">@if (melhorDia(); as m) { {{ m.data | date: 'dd/MM (EEE)' }} · {{ m.faturamento | currency }} }</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- RF-036: alertas de estoque -->
      <section class="card">
        <div class="flex mb-2"><h2 style="margin:0">Estoque crítico</h2><span class="spacer"></span><a routerLink="/admin/estoque" class="small">Ver estoque</a></div>
        @for (a of alertas(); track a.ingredienteId) {
          <div class="alerta">
            <span class="icon text-red">warning</span>
            <div style="flex:1; min-width:0">
              <strong>{{ a.nome }}</strong>
              <p class="xs muted">Saldo {{ a.saldo | number: '1.0-1' }} {{ a.unidade }} · mínimo {{ a.estoqueMinimo | number: '1.0-1' }} {{ a.unidade }}</p>
            </div>
            <a class="btn btn-outline btn-sm" [routerLink]="['/admin/cotacao']" [queryParams]="{ ingredienteId: a.ingredienteId }">Cotar</a>
          </div>
        } @empty {
          <div class="empty" style="padding:2rem 0"><span class="icon">verified</span><h3>Tudo abastecido</h3><p class="small">Nenhum ingrediente abaixo do mínimo.</p></div>
        }
      </section>
    </div>

    <!-- RF-035: top 5 -->
    <section class="card mt-3">
      <div class="flex flex-wrap mb-2">
        <h2 style="margin:0">Top 5 pratos mais vendidos</h2>
        <span class="spacer"></span>
        <div class="tabs">
          @for (d of [7, 30, 90]; track d) {
            <button class="tab" [class.active]="diasTop() === d" (click)="carregarTop(d)">{{ d }} dias</button>
          }
        </div>
      </div>
      @if (top().length) {
        <div class="grafico baixo"><canvas baseChart type="bar" [data]="dadosTop()" [options]="opcoesBarra"></canvas></div>
      } @else {
        <div class="empty" style="padding:2rem 0"><span class="icon">bar_chart</span><h3>Sem vendas no período</h3></div>
      }
    </section>
  `,
})
export class DashboardComponent implements OnInit {
  private api = inject(DashboardService);
  private estoque = inject(EstoqueService);
  private toast = inject(ToastService);

  hoje = new Date();
  resumo = signal<ResumoDashboard | null>(null);
  alertas = signal<Saldo[]>([]);
  vendas = signal<VendaDia[]>([]);
  top = signal<TopPrato[]>([]);
  diasVendas = signal(7);
  diasTop = signal(30);

  dadosVendas = signal<ChartConfiguration<'line'>['data']>({ labels: [], datasets: [] });
  dadosTop = signal<ChartConfiguration<'bar'>['data']>({ labels: [], datasets: [] });

  opcoesLinha: ChartConfiguration<'line'>['options'] = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + brl(c.parsed.y ?? 0) } } },
    scales: { y: { beginAtZero: true, ticks: { callback: (v) => brl(+v) } }, x: { grid: { display: false } } },
  };
  opcoesBarra: ChartConfiguration<'bar'>['options'] = {
    indexAxis: 'y', responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.parsed.x} vendidos` } } },
    scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } },
  };

  faixa = FichaTecnicaFaixa;

  ngOnInit() {
    this.api.resumo().subscribe({ next: (r) => this.resumo.set(r), error: (e) => this.toast.erro(e) });
    this.estoque.alertas(0, 6).subscribe({ next: (p) => this.alertas.set(p.content), error: () => {} });
    this.carregarVendas(7);
    this.carregarTop(30);
  }

  carregarVendas(dias: number) {
    this.diasVendas.set(dias);
    this.api.vendas(hojeISO(-(dias - 1)), hojeISO()).subscribe({
      next: (v) => {
        this.vendas.set(v);
        this.dadosVendas.set({
          labels: v.map((d) => d.data.slice(8, 10) + '/' + d.data.slice(5, 7)),
          datasets: [{
            data: v.map((d) => d.faturamento), label: 'Faturamento', borderColor: '#dc2626', backgroundColor: 'rgba(220,38,38,.08)',
            fill: true, tension: .35, pointBackgroundColor: '#dc2626', pointRadius: 4, borderWidth: 3,
          }],
        });
      },
      error: (e) => this.toast.erro(e),
    });
  }

  carregarTop(dias: number) {
    this.diasTop.set(dias);
    this.api.topPratos(hojeISO(-(dias - 1)), hojeISO()).subscribe({
      next: (t) => {
        this.top.set(t);
        this.dadosTop.set({
          labels: t.map((p) => p.nome),
          datasets: [{ data: t.map((p) => p.quantidade), label: 'Vendidos', backgroundColor: ['#dc2626', '#b91c1c', '#15803d', '#16a34a', '#f59e0b'], borderRadius: 6 }],
        });
      },
      error: (e) => this.toast.erro(e),
    });
  }

  totalVendasPeriodo() { return this.vendas().reduce((s, d) => s + d.faturamento, 0); }
  totalPedidosPeriodo() { return this.vendas().reduce((s, d) => s + d.pedidos, 0); }
  melhorDia() { return this.vendas().reduce<VendaDia | null>((m, d) => (!m || d.faturamento > m.faturamento ? d : m), null); }
}

function brl(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}
