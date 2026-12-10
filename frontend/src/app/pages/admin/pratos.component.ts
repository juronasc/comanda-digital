import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginatorModule } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { Categoria, Page, Prato, StatusPrato } from '../../core/models';
import { CategoriaService } from '../../core/admin/categoria.service';
import { PratoService } from '../../core/admin/prato.service';
import { ToastService } from '../../core/services/toast.service';
import { FOTO_PADRAO } from '../../shared/http-utils';
import { FoodCostComponent, ModalComponent, RotuloPipe, confirmar } from '../../shared/ui';

/** RF-010: CRUD de pratos. O interruptor liga/desliga o prato no cardápio (RN01 e RN09). */
@Component({
  selector: 'app-pratos',
  imports: [CurrencyPipe, FormsModule, ReactiveFormsModule, RouterLink, MatPaginatorModule, ModalComponent, FoodCostComponent, RotuloPipe],
  styleUrl: './pratos.component.scss',
  template: `
    <div class="page-head">
      <span class="page-icon"><span class="icon">restaurant_menu</span></span>
      <div><h1>Pratos</h1><p>Cardápio, preços, custo e food cost de cada prato.</p></div>
      <div class="actions"><button class="btn btn-primary" (click)="abrir()"><span class="icon sm">add</span>Novo prato</button></div>
    </div>

    <div class="flex flex-wrap mb-3">
      <div class="tabs">
        @for (s of filtros; track s.rotulo) {
          <button class="tab" [class.active]="status === s.valor" (click)="status = s.valor; carregar(0)">{{ s.rotulo }}</button>
        }
      </div>
      <select class="select" style="width:auto" [(ngModel)]="categoriaId" (change)="carregar(0)" aria-label="Categoria">
        <option [ngValue]="null">Todas as categorias</option>
        @for (c of categorias(); track c.id) { <option [ngValue]="c.id">{{ c.nome }}</option> }
      </select>
      <span class="spacer"></span>
      <div class="search" style="min-width:240px"><span class="icon sm">search</span><input class="input" placeholder="Buscar prato" [(ngModel)]="busca" (keyup.enter)="carregar(0)" (blur)="carregar(0)" /></div>
    </div>

    <div class="grade">
      @for (p of pagina()?.content; track p.id) {
        <article class="card flush prato" [class.fora]="p.status !== 'ATIVO'">
          <div class="foto">
            <img [src]="p.fotoUrl || foto" [alt]="p.nome" (error)="$any($event.target).src = foto" />
            @if (p.status !== 'ATIVO') { <span class="selo">{{ p.status | rotulo: 'prato' }}</span> }
          </div>
          <div class="corpo">
            <div class="flex" style="align-items:flex-start">
              <div style="flex:1; min-width:0"><h3>{{ p.nome }}</h3><p class="xs muted">{{ p.categoriaNome }} · {{ p.tempoPreparoMin }} min</p></div>
              @if (p.status !== 'INATIVO') {
                <label class="switch" [title]="p.status === 'ATIVO' ? 'Pausar (tirar do cardápio)' : 'Colocar no cardápio'">
                  <input type="checkbox" [checked]="p.status === 'ATIVO'" (change)="alternar(p, $any($event.target))" />
                  <span></span>
                </label>
              }
            </div>
            <div class="numeros">
              <div><span class="xs muted">Preço</span><strong class="text-red">{{ p.precoVenda | currency }}</strong></div>
              <div><span class="xs muted">Custo</span><strong>{{ p.custo != null ? (p.custo | currency) : '—' }}</strong></div>
              <div><span class="xs muted">Food cost</span><app-food-cost [valor]="p.foodCost" [faixa]="p.faixaFoodCost" /></div>
            </div>
            <div class="flex">
              <a class="btn btn-outline btn-sm" style="flex:1" [routerLink]="[p.id, 'ficha']"><span class="icon sm">list_alt</span>Ficha técnica</a>
              <button class="btn btn-outline btn-sm btn-icon" title="Editar" (click)="abrir(p)"><span class="icon sm">edit</span></button>
              @if (p.status !== 'INATIVO') { <button class="btn btn-danger-ghost btn-sm btn-icon" title="Desativar" (click)="desativar(p)"><span class="icon sm">delete</span></button> }
            </div>
          </div>
        </article>
      } @empty {
        <div class="card empty" style="grid-column:1/-1"><span class="icon">restaurant</span><h3>Nenhum prato encontrado</h3></div>
      }
    </div>
    @if (pagina(); as pg) { <mat-paginator [length]="pg.totalElements" [pageIndex]="pg.page" [pageSize]="pg.size" [hidePageSize]="true" (page)="carregar($event.pageIndex)" /> }

    @if (editando() !== undefined) {
      <app-modal [titulo]="editando() ? 'Editar prato' : 'Novo prato'" [largo]="true" (fechar)="editando.set(undefined)">
        <form [formGroup]="form" id="fprato" (ngSubmit)="salvar()">
          <div class="form-row">
            <div class="field"><label for="nome">Nome</label><input id="nome" class="input" formControlName="nome" placeholder="Ex.: Spaghetti alla Carbonara" /></div>
            <div class="field"><label for="cat">Categoria</label>
              <select id="cat" class="select" formControlName="categoriaId">
                @for (c of categorias(); track c.id) { <option [ngValue]="c.id">{{ c.nome }}</option> }
              </select>
            </div>
          </div>
          <div class="field"><label for="desc">Descrição</label><textarea id="desc" class="textarea" rows="3" formControlName="descricao"></textarea></div>
          <div class="field"><label for="foto">URL da foto</label><input id="foto" class="input" formControlName="fotoUrl" placeholder="https://..." /></div>
          <div class="form-row">
            <div class="field"><label for="preco">Preço de venda (R$)</label><input id="preco" type="number" step="0.01" min="0.01" class="input" formControlName="precoVenda" /></div>
            <div class="field"><label for="tempo">Tempo de preparo (min)</label><input id="tempo" type="number" min="0" class="input" formControlName="tempoPreparoMin" /></div>
            <div class="field"><label for="st">Status</label>
              <select id="st" class="select" formControlName="status">
                <option value="ATIVO" [disabled]="!editando()?.possuiFicha">No cardápio</option>
                <option value="PAUSADO">Pausado</option>
                <option value="INATIVO">Inativo</option>
              </select>
            </div>
          </div>
          @if (!editando()?.possuiFicha) {
            <p class="banner banner-info small"><span class="icon">info</span>Depois de salvar, monte a ficha técnica. O prato só entra no cardápio quando tiver pelo menos 1 ingrediente (RN01).</p>
          }
        </form>
        <ng-container rodape>
          <button class="btn btn-outline" (click)="editando.set(undefined)">Cancelar</button>
          <button class="btn btn-primary" type="submit" form="fprato" [disabled]="form.invalid">Salvar prato</button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class PratosComponent implements OnInit {
  private api = inject(PratoService);
  private catApi = inject(CategoriaService);
  private toast = inject(ToastService);
  private dialog = inject(MatDialog);
  private fb = inject(FormBuilder);

  foto = FOTO_PADRAO;
  pagina = signal<Page<Prato> | null>(null);
  categorias = signal<Categoria[]>([]);
  editando = signal<Prato | null | undefined>(undefined);
  status: StatusPrato | null = null;
  categoriaId: number | null = null;
  busca = '';
  filtros: { rotulo: string; valor: StatusPrato | null }[] = [
    { rotulo: 'Todos', valor: null }, { rotulo: 'No cardápio', valor: 'ATIVO' }, { rotulo: 'Pausados', valor: 'PAUSADO' }, { rotulo: 'Inativos', valor: 'INATIVO' },
  ];

  form = this.fb.group({
    nome: ['', Validators.required],
    categoriaId: [null as number | null, Validators.required],
    descricao: [''],
    fotoUrl: [''],
    precoVenda: [null as number | null, [Validators.required, Validators.min(0.01)]],
    tempoPreparoMin: [20, [Validators.required, Validators.min(0)]],
    status: ['INATIVO' as StatusPrato],
  });

  ngOnInit() {
    this.catApi.listar(0, 100, 'ATIVO').subscribe((p) => this.categorias.set(p.content));
    this.carregar(0);
  }

  carregar(page: number) {
    this.api.listar({ page, size: 12, status: this.status, categoriaId: this.categoriaId, busca: this.busca })
      .subscribe({ next: (p) => this.pagina.set(p), error: (e) => this.toast.erro(e) });
  }

  abrir(p?: Prato) {
    this.form.reset({
      nome: p?.nome ?? '', categoriaId: p?.categoriaId ?? this.categorias()[0]?.id ?? null, descricao: p?.descricao ?? '',
      fotoUrl: p?.fotoUrl ?? '', precoVenda: p?.precoVenda ?? null, tempoPreparoMin: p?.tempoPreparoMin ?? 20, status: p?.status ?? 'INATIVO',
    });
    this.editando.set(p ?? null);
  }

  salvar() {
    const p = this.editando();
    const dados = this.form.getRawValue() as any;
    (p ? this.api.atualizar(p.id, dados) : this.api.criar(dados)).subscribe({
      next: (salvo) => {
        this.editando.set(undefined);
        this.toast.sucesso(p ? 'Prato atualizado' : 'Prato criado. Agora monte a ficha técnica.');
        this.carregar(this.pagina()?.page ?? 0);
        if (!p) this.editando.set(undefined);
        void salvo;
      },
      error: (e) => this.toast.erro(e),
    });
  }

  /** ATIVO <-> PAUSADO. Ativar sem ficha é bloqueado pelo backend (RN01). */
  alternar(p: Prato, input: HTMLInputElement) {
    const novo: StatusPrato = input.checked ? 'ATIVO' : 'PAUSADO';
    this.api.alterarStatus(p.id, novo).subscribe({
      next: (atual) => {
        this.pagina.update((pg) => pg && { ...pg, content: pg.content.map((x) => (x.id === p.id ? atual : x)) });
        this.toast.sucesso(novo === 'ATIVO' ? `${p.nome} voltou ao cardápio` : `${p.nome} pausado`);
      },
      error: (e) => { input.checked = !input.checked; this.toast.erro(e); },
    });
  }

  desativar(p: Prato) {
    confirmar(this.dialog, { titulo: `Desativar ${p.nome}?`, mensagem: 'O prato sai do cardápio. O histórico de vendas é mantido.', confirmar: 'Desativar' })
      .subscribe((ok) => ok && this.api.desativar(p.id).subscribe({ next: () => { this.toast.sucesso('Prato desativado'); this.carregar(0); }, error: (e) => this.toast.erro(e) }));
  }
}
