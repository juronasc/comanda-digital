import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { Ingrediente, Page, Status, Unidade } from '../../core/models';
import { IngredienteService } from '../../core/admin/ingrediente.service';
import { ToastService } from '../../core/services/toast.service';
import { ModalComponent, confirmar } from '../../shared/ui';

/** RF-027: CRUD de ingredientes, com saldo atual. */
@Component({
  selector: 'app-ingredientes',
  imports: [CurrencyPipe, DecimalPipe, FormsModule, ReactiveFormsModule, RouterLink, MatPaginatorModule, ModalComponent],
  template: `
    <div class="page-head">
      <span class="page-icon"><span class="icon">nutrition</span></span>
      <div><h1>Ingredientes</h1><p>Custo unitário, estoque mínimo e saldo de cada insumo.</p></div>
      <div class="actions"><button class="btn btn-primary" (click)="abrir()"><span class="icon sm">add</span>Novo ingrediente</button></div>
    </div>
    <div class="flex flex-wrap mb-2">
      <div class="tabs">
        <button class="tab" [class.active]="status === 'ATIVO'" (click)="status = 'ATIVO'; carregar(0)">Ativos</button>
        <button class="tab" [class.active]="status === 'INATIVO'" (click)="status = 'INATIVO'; carregar(0)">Inativos</button>
      </div>
      <span class="spacer"></span>
      <div class="search" style="min-width:260px"><span class="icon sm">search</span><input class="input" placeholder="Buscar por nome ou SKU" [(ngModel)]="busca" (keyup.enter)="carregar(0)" (blur)="carregar(0)" /></div>
    </div>
    <div class="card flush">
      <div class="table-wrap">
        <table class="tbl">
          <thead><tr><th>Ingrediente</th><th>SKU</th><th class="text-right">Custo unitário</th><th class="text-right">Mínimo</th><th class="text-right">Saldo</th><th>Situação</th><th></th></tr></thead>
          <tbody>
            @for (i of pagina()?.content; track i.id) {
              <tr [class.inativo]="i.status === 'INATIVO'">
                <td class="bold">{{ i.nome }}</td>
                <td class="small muted">{{ i.sku }}</td>
                <td class="text-right nowrap">{{ i.custoUnitario | currency: 'BRL' : 'symbol' : '1.2-4' }}/{{ i.unidadePadrao }}</td>
                <td class="text-right nowrap">{{ i.estoqueMinimo | number: '1.0-3' }} {{ i.unidadePadrao }}</td>
                <td class="text-right nowrap bold">{{ i.saldo | number: '1.0-3' }} {{ i.unidadePadrao }}</td>
                <td>
                  @if (i.saldo < i.estoqueMinimo) { <span class="badge b-red"><span class="icon sm">warning</span>Abaixo do mínimo</span> }
                  @else { <span class="badge b-green">Normal</span> }
                </td>
                <td class="acoes">
                  <a class="btn btn-ghost btn-sm" routerLink="/admin/cotacao" [queryParams]="{ ingredienteId: i.id }" title="Cotação e histórico de preços"><span class="icon sm">compare_arrows</span></a>
                  <button class="btn btn-ghost btn-sm" (click)="abrir(i)" title="Editar"><span class="icon sm">edit</span></button>
                  @if (i.status === 'ATIVO') { <button class="btn btn-danger-ghost btn-sm" (click)="desativar(i)" title="Desativar"><span class="icon sm">delete</span></button> }
                </td>
              </tr>
            } @empty { <tr><td colspan="7"><div class="empty"><span class="icon">nutrition</span><h3>Nenhum ingrediente</h3></div></td></tr> }
          </tbody>
        </table>
      </div>
      @if (pagina(); as pg) { <mat-paginator [length]="pg.totalElements" [pageIndex]="pg.page" [pageSize]="pg.size" [pageSizeOptions]="[10, 20, 50]" (page)="mudar($event)" /> }
    </div>

    @if (editando() !== undefined) {
      <app-modal [titulo]="editando() ? 'Editar ingrediente' : 'Novo ingrediente'" (fechar)="editando.set(undefined)">
        <form [formGroup]="form" id="fing" (ngSubmit)="salvar()">
          <div class="form-row">
            <div class="field"><label for="n">Nome</label><input id="n" class="input" formControlName="nome" /></div>
            <div class="field"><label for="s">SKU</label><input id="s" class="input" formControlName="sku" placeholder="Ex.: LAT-009" /></div>
          </div>
          <div class="form-row">
            <div class="field"><label for="u">Unidade padrão</label>
              <select id="u" class="select" formControlName="unidadePadrao">@for (u of unidades; track u) { <option [value]="u">{{ u }}</option> }</select>
              <span class="hint">Custo e estoque são controlados nesta unidade.</span></div>
            <div class="field"><label for="c">Custo por {{ form.value.unidadePadrao }} (R$)</label><input id="c" class="input" type="number" step="0.0001" min="0" formControlName="custoUnitario" />
              <span class="hint">Ex.: alface a R$ 12,00/kg = 0,012 por G</span></div>
          </div>
          <div class="form-row">
            <div class="field"><label for="m">Estoque mínimo ({{ form.value.unidadePadrao }})</label><input id="m" class="input" type="number" min="0" formControlName="estoqueMinimo" /></div>
            <div class="field"><label for="st">Status</label><select id="st" class="select" formControlName="status"><option value="ATIVO">Ativo</option><option value="INATIVO">Inativo</option></select></div>
          </div>
          @if (!editando()) { <p class="small muted">O saldo começa em zero. Lance a entrada pelo recebimento de uma compra ou por um ajuste em Estoque.</p> }
        </form>
        <ng-container rodape>
          <button class="btn btn-outline" (click)="editando.set(undefined)">Cancelar</button>
          <button class="btn btn-primary" type="submit" form="fing" [disabled]="form.invalid">Salvar</button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class IngredientesComponent implements OnInit {
  private api = inject(IngredienteService);
  private toast = inject(ToastService);
  private dialog = inject(MatDialog);
  private fb = inject(FormBuilder);

  unidades: Unidade[] = ['G', 'ML', 'UN', 'KG', 'L'];
  pagina = signal<Page<Ingrediente> | null>(null);
  editando = signal<Ingrediente | null | undefined>(undefined);
  status: Status = 'ATIVO';
  busca = '';
  private size = 20;

  form = this.fb.nonNullable.group({
    nome: ['', Validators.required], sku: ['', Validators.required], unidadePadrao: ['G' as Unidade, Validators.required],
    custoUnitario: [0, [Validators.required, Validators.min(0)]], estoqueMinimo: [0, [Validators.required, Validators.min(0)]], status: ['ATIVO' as Status],
  });

  ngOnInit() { this.carregar(0); }
  mudar(e: PageEvent) { this.size = e.pageSize; this.carregar(e.pageIndex); }
  carregar(page: number) {
    this.api.listar({ page, size: this.size, status: this.status, busca: this.busca }).subscribe({ next: (p) => this.pagina.set(p), error: (e) => this.toast.erro(e) });
  }

  abrir(i?: Ingrediente) {
    this.form.reset(i ? { nome: i.nome, sku: i.sku, unidadePadrao: i.unidadePadrao, custoUnitario: i.custoUnitario, estoqueMinimo: i.estoqueMinimo, status: i.status } : undefined);
    this.editando.set(i ?? null);
  }

  salvar() {
    const i = this.editando();
    (i ? this.api.atualizar(i.id, this.form.getRawValue()) : this.api.criar(this.form.getRawValue())).subscribe({
      next: () => { this.toast.sucesso('Ingrediente salvo'); this.editando.set(undefined); this.carregar(this.pagina()?.page ?? 0); },
      error: (e) => this.toast.erro(e),
    });
  }

  desativar(i: Ingrediente) {
    confirmar(this.dialog, { titulo: `Desativar ${i.nome}?`, mensagem: 'Ele deixa de aparecer para novas fichas técnicas e compras.', confirmar: 'Desativar' })
      .subscribe((ok) => ok && this.api.desativar(i.id).subscribe({ next: () => { this.toast.sucesso('Ingrediente desativado'); this.carregar(0); }, error: (e) => this.toast.erro(e) }));
  }
}
