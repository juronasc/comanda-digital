import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { Ingrediente, MotivoMov, Movimentacao, Page, Saldo, TipoMov } from '../../core/models';
import { EstoqueService } from '../../core/admin/estoque.service';
import { IngredienteService } from '../../core/admin/ingrediente.service';
import { ToastService } from '../../core/services/toast.service';
import { MOTIVO_MOV } from '../../shared/rotulos';
import { ModalComponent, RotuloPipe } from '../../shared/ui';

type Aba = 'saldo' | 'alertas' | 'movimentacoes';

/** RF-028 a RF-033: saldo, alertas, movimentações e lançamentos manuais. */
@Component({
  selector: 'app-estoque',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, FormsModule, ReactiveFormsModule, RouterLink, MatPaginatorModule, ModalComponent, RotuloPipe],
  template: `
    <div class="page-head">
      <span class="page-icon"><span class="icon">inventory_2</span></span>
      <div><h1>Estoque</h1><p>Saldo calculado em tempo real: entradas menos saídas.</p></div>
      <div class="actions"><button class="btn btn-primary" (click)="abrirLancamento()"><span class="icon sm">swap_vert</span>Registrar perda ou ajuste</button></div>
    </div>

    <div class="tabs mb-2">
      <button class="tab" [class.active]="aba() === 'saldo'" (click)="trocar('saldo')">Saldo</button>
      <button class="tab" [class.active]="aba() === 'alertas'" (click)="trocar('alertas')">Abaixo do mínimo @if (totalAlertas()) { ({{ totalAlertas() }}) }</button>
      <button class="tab" [class.active]="aba() === 'movimentacoes'" (click)="trocar('movimentacoes')">Movimentações</button>
    </div>

    @if (aba() !== 'movimentacoes') {
      @if (aba() === 'saldo') {
        <div class="search mb-2" style="max-width:320px"><span class="icon sm">search</span><input class="input" placeholder="Buscar ingrediente" [(ngModel)]="busca" (keyup.enter)="carregar(0)" (blur)="carregar(0)" /></div>
      }
      <div class="card flush">
        <div class="table-wrap">
          <table class="tbl">
            <thead><tr><th>Ingrediente</th><th class="text-right">Saldo</th><th class="text-right">Mínimo</th><th style="width:22%">Nível</th><th class="text-right">Valor em estoque</th><th></th></tr></thead>
            <tbody>
              @for (s of saldos()?.content; track s.ingredienteId) {
                <tr>
                  <td><span class="bold">{{ s.nome }}</span> <span class="xs muted">{{ s.sku }}</span></td>
                  <td class="text-right bold nowrap" [class.text-red]="s.abaixoMinimo">{{ s.saldo | number: '1.0-3' }} {{ s.unidade }}</td>
                  <td class="text-right nowrap muted">{{ s.estoqueMinimo | number: '1.0-3' }} {{ s.unidade }}</td>
                  <td><div class="nivel"><div [style.width.%]="nivel(s)" [class.baixo]="s.abaixoMinimo"></div></div></td>
                  <td class="text-right nowrap">{{ s.valorEmEstoque | currency }}</td>
                  <td class="acoes">
                    @if (s.abaixoMinimo) { <a class="btn btn-outline btn-sm" routerLink="/admin/cotacao" [queryParams]="{ ingredienteId: s.ingredienteId }">Cotar</a> }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6"><div class="empty"><span class="icon">verified</span><h3>{{ aba() === 'alertas' ? 'Nenhum ingrediente abaixo do mínimo' : 'Nada encontrado' }}</h3></div></td></tr>
              }
            </tbody>
          </table>
        </div>
        @if (saldos(); as pg) { <mat-paginator [length]="pg.totalElements" [pageIndex]="pg.page" [pageSize]="pg.size" [pageSizeOptions]="[10, 20, 50]" (page)="mudar($event)" /> }
      </div>
    } @else {
      <div class="card mb-2">
        <div class="form-row">
          <div class="field"><label for="fi">Ingrediente</label>
            <select id="fi" class="select" [(ngModel)]="filtroIngrediente" (change)="carregar(0)">
              <option [ngValue]="null">Todos</option>@for (i of ingredientes(); track i.id) { <option [ngValue]="i.id">{{ i.nome }}</option> }
            </select></div>
          <div class="field"><label for="ft">Tipo</label>
            <select id="ft" class="select" [(ngModel)]="filtroTipo" (change)="carregar(0)">
              <option [ngValue]="null">Todos</option><option value="ENTRADA">Entrada</option><option value="SAIDA">Saída</option><option value="ESTORNO">Estorno</option>
            </select></div>
          <div class="field"><label for="fm">Motivo</label>
            <select id="fm" class="select" [(ngModel)]="filtroMotivo" (change)="carregar(0)">
              <option [ngValue]="null">Todos</option>@for (m of motivos; track m) { <option [value]="m">{{ m | rotulo: 'motivo' }}</option> }
            </select></div>
        </div>
      </div>
      <div class="card flush">
        <div class="table-wrap">
          <table class="tbl">
            <thead><tr><th>Data</th><th>Ingrediente</th><th>Tipo</th><th class="text-right">Quantidade</th><th>Motivo</th><th>Lote / validade</th><th>Referência</th><th>Usuário</th></tr></thead>
            <tbody>
              @for (m of movs()?.content; track m.id) {
                <tr>
                  <td class="nowrap small">{{ m.createdAt | date: 'dd/MM/yy HH:mm' }}</td>
                  <td>{{ m.ingredienteNome }}</td>
                  <td><span class="badge" [class.b-green]="m.tipo === 'ENTRADA'" [class.b-red]="m.tipo === 'SAIDA'" [class.b-blue]="m.tipo === 'ESTORNO'">{{ m.tipo === 'SAIDA' ? 'Saída' : m.tipo === 'ENTRADA' ? 'Entrada' : 'Estorno' }}</span></td>
                  <td class="text-right nowrap bold">{{ m.tipo === 'SAIDA' ? '−' : '+' }}{{ m.quantidade | number: '1.0-3' }} {{ m.unidade }}</td>
                  <td>{{ m.motivo | rotulo: 'motivo' }}@if (m.observacao) { <div class="xs muted">{{ m.observacao }}</div> }</td>
                  <td class="small">{{ m.lote || '—' }}@if (m.validade) { <div class="xs muted">val. {{ m.validade | date: 'dd/MM/yy' }}</div> }</td>
                  <td class="small">
                    @if (m.pedidoId) { <a [routerLink]="['/admin/pedidos', m.pedidoId]">Pedido #{{ m.pedidoId }}</a> }
                    @else if (m.pedidoCompraId) { <a [routerLink]="['/admin/compras', m.pedidoCompraId]">Compra #{{ m.pedidoCompraId }}</a> }
                    @else { — }
                  </td>
                  <td class="small">{{ m.usuarioNome }}</td>
                </tr>
              } @empty { <tr><td colspan="8"><div class="empty"><span class="icon">history</span><h3>Nenhuma movimentação</h3></div></td></tr> }
            </tbody>
          </table>
        </div>
        @if (movs(); as pg) { <mat-paginator [length]="pg.totalElements" [pageIndex]="pg.page" [pageSize]="pg.size" [pageSizeOptions]="[20, 50, 100]" (page)="mudar($event)" /> }
      </div>
    }

    @if (lancando()) {
      <app-modal titulo="Registrar movimentação manual" (fechar)="lancando.set(false)">
        <form [formGroup]="form" id="fmov" (ngSubmit)="registrar()">
          <div class="tabs mb-2" style="width:100%; display:grid; grid-template-columns:1fr 1fr">
            <button type="button" class="tab" [class.active]="form.value.tipo === 'SAIDA'" (click)="mudarTipo('SAIDA')">Saída (perda)</button>
            <button type="button" class="tab" [class.active]="form.value.tipo === 'ENTRADA'" (click)="mudarTipo('ENTRADA')">Entrada (ajuste)</button>
          </div>
          <div class="field"><label for="ing">Ingrediente</label>
            <select id="ing" class="select" formControlName="ingredienteId">
              <option [ngValue]="null" disabled>Selecione</option>
              @for (i of ingredientes(); track i.id) { <option [ngValue]="i.id">{{ i.nome }} (saldo {{ i.saldo | number: '1.0-1' }} {{ i.unidadePadrao }})</option> }
            </select></div>
          <div class="form-row">
            <div class="field"><label for="q">Quantidade @if (unidadeSel()) { ({{ unidadeSel() }}) }</label><input id="q" class="input" type="number" step="0.001" min="0.001" formControlName="quantidade" /></div>
            <div class="field"><label for="mo">Motivo</label>
              <select id="mo" class="select" formControlName="motivo">
                @for (m of motivosDoTipo(); track m) { <option [value]="m">{{ m | rotulo: 'motivo' }}</option> }
              </select></div>
          </div>
          @if (form.value.tipo === 'ENTRADA') {
            <div class="form-row">
              <div class="field"><label for="l">Lote</label><input id="l" class="input" formControlName="lote" /></div>
              <div class="field"><label for="v">Validade</label><input id="v" class="input" type="date" formControlName="validade" /></div>
              <div class="field"><label for="cu">Custo unitário</label><input id="cu" class="input" type="number" step="0.0001" min="0" formControlName="custoUnitario" /></div>
            </div>
          }
          <div class="field"><label for="ob">Observação</label><input id="ob" class="input" formControlName="observacao" maxlength="255" placeholder="Ex.: caixa caiu no transporte" /></div>
        </form>
        <ng-container rodape>
          <button class="btn btn-outline" (click)="lancando.set(false)">Cancelar</button>
          <button class="btn btn-primary" type="submit" form="fmov" [disabled]="form.invalid">Registrar</button>
        </ng-container>
      </app-modal>
    }
  `,
  styles: `
    .nivel { height: 8px; background: var(--gray-100); border-radius: 999px; overflow: hidden; }
    .nivel div { height: 100%; background: var(--green-500); border-radius: 999px; }
    .nivel div.baixo { background: var(--red-600); }
  `,
})
export class EstoqueComponent implements OnInit {
  private api = inject(EstoqueService);
  private ingApi = inject(IngredienteService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);

  aba = signal<Aba>('saldo');
  saldos = signal<Page<Saldo> | null>(null);
  movs = signal<Page<Movimentacao> | null>(null);
  ingredientes = signal<Ingrediente[]>([]);
  totalAlertas = signal(0);
  lancando = signal(false);
  busca = '';
  filtroIngrediente: number | null = null;
  filtroTipo: TipoMov | null = null;
  filtroMotivo: MotivoMov | null = null;
  motivos = Object.keys(MOTIVO_MOV) as MotivoMov[];
  private size = 20;

  form = this.fb.group({
    tipo: ['SAIDA' as TipoMov],
    ingredienteId: [null as number | null, Validators.required],
    quantidade: [null as number | null, [Validators.required, Validators.min(0.001)]],
    motivo: ['DESPERDICIO' as MotivoMov, Validators.required],
    lote: [''], validade: [''], custoUnitario: [null as number | null], observacao: [''],
  });

  unidadeSel = signal<string | null>(null);

  ngOnInit() {
    this.carregar(0);
    this.carregarIngredientes();
    this.api.alertas(0, 1, true).subscribe((p) => this.totalAlertas.set(p.totalElements));
    this.form.controls.ingredienteId.valueChanges.subscribe((id) => {
      const ing = this.ingredientes().find((i) => i.id === id);
      this.unidadeSel.set(ing?.unidadePadrao ?? null);
      if (ing && this.form.value.tipo === 'ENTRADA') this.form.patchValue({ custoUnitario: ing.custoUnitario });
    });
  }

  carregarIngredientes() { this.ingApi.ativos().subscribe((p) => this.ingredientes.set(p.content)); }

  trocar(a: Aba) { this.aba.set(a); this.carregar(0); }
  mudar(e: PageEvent) { this.size = e.pageSize; this.carregar(e.pageIndex); }

  carregar(page: number) {
    const aba = this.aba();
    if (aba === 'movimentacoes') {
      this.api.movimentacoes({ page, size: this.size, ingredienteId: this.filtroIngrediente, tipo: this.filtroTipo, motivo: this.filtroMotivo })
        .subscribe({ next: (p) => this.movs.set(p), error: (e) => this.toast.erro(e) });
    } else {
      const req = aba === 'saldo' ? this.api.saldo(page, this.size, this.busca) : this.api.alertas(page, this.size);
      req.subscribe({ next: (p) => { this.saldos.set(p); if (aba === 'alertas') this.totalAlertas.set(p.totalElements); }, error: (e) => this.toast.erro(e) });
    }
  }

  nivel(s: Saldo) {
    const ref = Math.max(s.estoqueMinimo * 2, 1);
    return Math.min(100, Math.max(2, (s.saldo / ref) * 100));
  }

  motivosDoTipo(): MotivoMov[] {
    return this.form.value.tipo === 'SAIDA' ? ['DESPERDICIO', 'VENCIMENTO', 'QUEBRA', 'USO_INTERNO'] : ['AJUSTE'];
  }

  mudarTipo(t: TipoMov) {
    this.form.patchValue({ tipo: t, motivo: t === 'SAIDA' ? 'DESPERDICIO' : 'AJUSTE' });
  }

  abrirLancamento() {
    this.form.reset({ tipo: 'SAIDA', motivo: 'DESPERDICIO', ingredienteId: null, quantidade: null, lote: '', validade: '', custoUnitario: null, observacao: '' });
    this.lancando.set(true);
  }

  registrar() {
    const v = this.form.getRawValue();
    this.api.registrar({
      ingredienteId: v.ingredienteId!, tipo: v.tipo!, quantidade: v.quantidade!, motivo: v.motivo!,
      lote: v.lote || null, validade: v.validade || null, custoUnitario: v.custoUnitario, observacao: v.observacao || null,
    }).subscribe({
      next: () => {
        this.toast.sucesso(v.tipo === 'SAIDA' ? 'Saída registrada' : 'Entrada registrada');
        this.lancando.set(false);
        this.carregar(0);
        this.carregarIngredientes();
        this.api.alertas(0, 1, true).subscribe((p) => this.totalAlertas.set(p.totalElements));
      },
      error: (e) => this.toast.erro(e),
    });
  }
}
