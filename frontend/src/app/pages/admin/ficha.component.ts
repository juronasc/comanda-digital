import { CurrencyPipe } from '@angular/common';
import { Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { debounceTime, filter, switchMap, catchError, of } from 'rxjs';
import { Ficha, FichaRequest, Ingrediente, Prato, Unidade } from '../../core/models';
import { IngredienteService } from '../../core/admin/ingrediente.service';
import { PratoService } from '../../core/admin/prato.service';
import { ToastService } from '../../core/services/toast.service';
import { FoodCostComponent } from '../../shared/ui';

const UNIDADES_COMPATIVEIS: Record<Unidade, Unidade[]> = { G: ['G', 'KG'], KG: ['G', 'KG'], ML: ['ML', 'L'], L: ['ML', 'L'], UN: ['UN'] };

/**
 * Ficha técnica (RF-011 a RF-014) com FormArray de ingredientes.
 * A cada alteração, o formulário é enviado para /ficha/simular e o Service do Spring
 * devolve o custo calculado: custo = SUM(qtd x fator_correcao x custo_unitario) / rendimento.
 */
@Component({
  selector: 'app-ficha',
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink, FoodCostComponent],
  styleUrl: './ficha.component.scss',
  template: `
    <a routerLink="/admin/pratos" class="btn btn-ghost btn-sm mb-2"><span class="icon sm">arrow_back</span>Pratos</a>
    <div class="page-head">
      <span class="page-icon"><span class="icon">list_alt</span></span>
      <div><h1>Ficha técnica · {{ prato()?.nome }}</h1><p>Preço de venda {{ (prato()?.precoVenda ?? 0) | currency }}. O custo é recalculado enquanto você edita.</p></div>
    </div>

    <form [formGroup]="form" (ngSubmit)="salvar()" class="layout">
      <div class="stack">
        <section class="card flush">
          <div class="cab">
            <h2>Ingredientes</h2>
            <button type="button" class="btn btn-outline btn-sm" (click)="adicionarItem()"><span class="icon sm">add</span>Adicionar ingrediente</button>
          </div>
          <div class="table-wrap">
            <table class="tbl">
              <thead><tr><th>Ingrediente</th><th style="width:110px">Qtd</th><th style="width:90px">Un.</th><th style="width:100px" title="Fator de correção: perda no preparo (mínimo 1,00)">FC</th><th class="text-right">Custo un.</th><th class="text-right">Custo</th><th></th></tr></thead>
              <tbody formArrayName="itens">
                @for (g of itens.controls; track g; let i = $index) {
                  <tr [formGroupName]="i">
                    <td>
                      <select class="select" formControlName="ingredienteId" (change)="ajustarUnidade(i)" [attr.aria-label]="'Ingrediente da linha ' + (i + 1)">
                        <option [ngValue]="null" disabled>Selecione</option>
                        @for (ing of ingredientes(); track ing.id) { <option [ngValue]="ing.id">{{ ing.nome }}</option> }
                      </select>
                    </td>
                    <td><input class="input" type="number" step="0.001" min="0.001" formControlName="quantidade" aria-label="Quantidade" /></td>
                    <td>
                      <select class="select" formControlName="unidade" aria-label="Unidade">
                        @for (u of unidadesDa(i); track u) { <option [value]="u">{{ u }}</option> }
                      </select>
                    </td>
                    <td>
                      <input class="input" type="number" step="0.01" min="1" formControlName="fatorCorrecao" aria-label="Fator de correção" />
                      @if (g.get('fatorCorrecao')?.invalid) { <span class="err xs">mín. 1,00</span> }
                    </td>
                    <td class="text-right small muted nowrap">
                      @if (linha(i); as l) { {{ l.custoUnitario | currency: 'BRL' : 'symbol' : '1.2-4' }}/{{ l.unidadePadrao }} }
                    </td>
                    <td class="text-right bold nowrap">@if (linha(i); as l) { {{ l.custo | currency }} }</td>
                    <td><button type="button" class="btn btn-danger-ghost btn-icon btn-sm" (click)="removerItem(i)" aria-label="Remover"><span class="icon sm">delete</span></button></td>
                  </tr>
                } @empty {
                  <tr><td colspan="7"><div class="empty" style="padding:2rem 0"><span class="icon">nutrition</span><h3>Nenhum ingrediente</h3><p>Adicione os ingredientes de uma receita.</p></div></td></tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        <section class="card">
          <div class="form-row">
            <div class="field"><label for="rend">Rendimento (porções)</label><input id="rend" class="input" type="number" min="1" formControlName="rendimento" />
              <span class="hint">Ex.: uma lasanha de forma rende 6 porções.</span></div>
          </div>
          <div class="field"><label for="modo">Modo de preparo (RF-014)</label><textarea id="modo" class="textarea" rows="7" formControlName="modoPreparo" placeholder="1. ...&#10;2. ..."></textarea></div>
        </section>
      </div>

      <aside class="card resumo">
        <h2>Custo do prato</h2>
        @if (calculo(); as c) {
          <div class="linha"><span>Custo total da receita</span><strong>{{ c.custoTotal | currency }}</strong></div>
          <div class="linha"><span>÷ Rendimento</span><strong>{{ c.rendimento }} {{ c.rendimento === 1 ? 'porção' : 'porções' }}</strong></div>
          <div class="linha destaque"><span>Custo por porção</span><strong>{{ c.custoPorcao | currency }}</strong></div>
          <div class="linha"><span>Preço de venda</span><strong>{{ c.precoVenda | currency }}</strong></div>
          <div class="linha"><span>Margem bruta</span><strong>{{ c.precoVenda - c.custoPorcao | currency }}</strong></div>
          <div class="fc">
            <span class="small muted">Food cost</span>
            <app-food-cost [valor]="c.foodCost" [faixa]="c.faixa" />
          </div>
          <div class="legenda xs muted">Verde até 30% · amarelo 31–35% · vermelho acima de 35%</div>
          @if (c.alerta) { <div class="banner banner-warn small mt-2"><span class="icon">warning</span><span>{{ c.alerta }}</span></div> }
        } @else {
          <p class="muted small">Adicione ingredientes para ver o custo.</p>
        }
        @if (calculando()) { <p class="xs muted mt-1 flex"><span class="spinner" style="width:14px;height:14px;border-width:2px"></span>Recalculando...</p> }
        <button class="btn btn-primary btn-lg btn-block mt-2" type="submit" [disabled]="form.invalid || salvando()">Salvar ficha técnica</button>
      </aside>
    </form>
  `,
})
export class FichaComponent implements OnInit {
  @Input() id!: string;
  private fb = inject(FormBuilder);
  private api = inject(PratoService);
  private ingApi = inject(IngredienteService);
  private toast = inject(ToastService);
  private destroyRef = inject(DestroyRef);

  prato = signal<Prato | null>(null);
  ingredientes = signal<Ingrediente[]>([]);
  calculo = signal<Ficha | null>(null);
  calculando = signal(false);
  salvando = signal(false);
  private existe = false;

  form = this.fb.group({
    rendimento: [1, [Validators.required, Validators.min(1)]],
    modoPreparo: [''],
    itens: this.fb.array<FormGroup>([]),
  });

  get itens() { return this.form.get('itens') as FormArray<FormGroup>; }

  ngOnInit() {
    const id = +this.id;
    this.api.buscar(id).subscribe((p) => this.prato.set(p));
    this.ingApi.ativos().subscribe((p) => this.ingredientes.set(p.content));
    this.api.ficha(id).subscribe({
      next: (f) => {
        this.existe = true;
        this.form.patchValue({ rendimento: f.rendimento, modoPreparo: f.modoPreparo ?? '' }, { emitEvent: false });
        f.itens.forEach((i) => this.itens.push(this.novoItem(i.ingredienteId, i.quantidade, i.unidade, i.fatorCorrecao), { emitEvent: false }));
        this.calculo.set(f);
      },
      error: () => { this.existe = false; this.adicionarItem(); },
    });

    // Custo "em tempo real", calculado pelo backend (RF-012)
    this.form.valueChanges.pipe(
      debounceTime(450),
      filter(() => this.form.valid && this.itens.length > 0),
      switchMap(() => { this.calculando.set(true); return this.api.simularFicha(id, this.requisicao()).pipe(catchError(() => of(null))); }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((r) => { this.calculando.set(false); if (r) this.calculo.set(r); });
  }

  novoItem(ingredienteId: number | null = null, quantidade: number | null = null, unidade: Unidade = 'G', fc = 1) {
    return this.fb.group({
      ingredienteId: [ingredienteId, Validators.required],
      quantidade: [quantidade, [Validators.required, Validators.min(0.001)]],
      unidade: [unidade, Validators.required],
      fatorCorrecao: [fc, [Validators.required, Validators.min(1)]], // RN08
    });
  }

  adicionarItem() { this.itens.push(this.novoItem()); }
  removerItem(i: number) { this.itens.removeAt(i); if (!this.itens.length) this.calculo.set(null); }

  ajustarUnidade(i: number) {
    const ing = this.ingredientes().find((x) => x.id === this.itens.at(i).value.ingredienteId);
    if (ing) this.itens.at(i).patchValue({ unidade: ing.unidadePadrao });
  }

  unidadesDa(i: number): Unidade[] {
    const ing = this.ingredientes().find((x) => x.id === this.itens.at(i).value.ingredienteId);
    return ing ? UNIDADES_COMPATIVEIS[ing.unidadePadrao] : ['G', 'KG', 'ML', 'L', 'UN'];
  }

  /** Linha do cálculo do backend correspondente à linha i do formulário. */
  linha(i: number) {
    const ingId = this.itens.at(i).value.ingredienteId;
    return this.calculo()?.itens.find((l) => l.ingredienteId === ingId) ?? null;
  }

  private requisicao(): FichaRequest {
    const v = this.form.getRawValue();
    return { rendimento: v.rendimento!, modoPreparo: v.modoPreparo ?? '', itens: v.itens as FichaRequest['itens'] };
  }

  salvar() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.salvando.set(true);
    this.api.salvarFicha(+this.id, this.requisicao(), this.existe).subscribe({
      next: (f) => {
        this.existe = true;
        this.salvando.set(false);
        this.calculo.set(f);
        this.toast.sucesso(f.alerta ? 'Ficha salva. Atenção: food cost acima de 35%.' : 'Ficha técnica salva');
      },
      error: (e) => { this.salvando.set(false); this.toast.erro(e); },
    });
  }
}
