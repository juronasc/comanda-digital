import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Categoria, Page, Status } from '../../core/models';
import { CategoriaService } from '../../core/admin/categoria.service';
import { ToastService } from '../../core/services/toast.service';
import { ModalComponent, confirmar } from '../../shared/ui';

/** RF-009: criar, editar, listar e desativar categorias. */
@Component({
  selector: 'app-categorias',
  imports: [ReactiveFormsModule, MatPaginatorModule, ModalComponent],
  template: `
    <div class="page-head">
      <span class="page-icon"><span class="icon">category</span></span>
      <div><h1>Categorias</h1><p>Organizam o cardápio. A ordem define a sequência no site.</p></div>
      <div class="actions"><button class="btn btn-primary" (click)="abrir()"><span class="icon sm">add</span>Nova categoria</button></div>
    </div>
    <div class="tabs mb-2">
      <button class="tab" [class.active]="filtro() === 'ATIVO'" (click)="filtrar('ATIVO')">Ativas</button>
      <button class="tab" [class.active]="filtro() === 'INATIVO'" (click)="filtrar('INATIVO')">Inativas</button>
      <button class="tab" [class.active]="filtro() === null" (click)="filtrar(null)">Todas</button>
    </div>
    <div class="card flush">
      <div class="table-wrap">
        <table class="tbl">
          <thead><tr><th>Ordem</th><th>Nome</th><th>Descrição</th><th>Status</th><th></th></tr></thead>
          <tbody>
            @for (c of pagina()?.content; track c.id) {
              <tr [class.inativo]="c.status === 'INATIVO'">
                <td>{{ c.ordem }}</td><td class="bold">{{ c.nome }}</td><td class="muted">{{ c.descricao }}</td>
                <td><span class="badge" [class.b-green]="c.status === 'ATIVO'">{{ c.status === 'ATIVO' ? 'Ativa' : 'Inativa' }}</span></td>
                <td class="acoes">
                  <button class="btn btn-ghost btn-sm" (click)="abrir(c)"><span class="icon sm">edit</span>Editar</button>
                  @if (c.status === 'ATIVO') { <button class="btn btn-danger-ghost btn-sm" (click)="desativar(c)">Desativar</button> }
                </td>
              </tr>
            } @empty { <tr><td colspan="5"><div class="empty"><span class="icon">category</span><h3>Nenhuma categoria</h3></div></td></tr> }
          </tbody>
        </table>
      </div>
      @if (pagina(); as pg) { <mat-paginator [length]="pg.totalElements" [pageIndex]="pg.page" [pageSize]="pg.size" [hidePageSize]="true" (page)="carregar($event.pageIndex)" /> }
    </div>

    @if (editando() !== undefined) {
      <app-modal [titulo]="editando() ? 'Editar categoria' : 'Nova categoria'" (fechar)="editando.set(undefined)">
        <form [formGroup]="form" (ngSubmit)="salvar()" id="fcat">
          <div class="field"><label for="n">Nome</label><input id="n" class="input" formControlName="nome" placeholder="Ex.: Massas" /></div>
          <div class="field"><label for="d">Descrição</label><input id="d" class="input" formControlName="descricao" /></div>
          <div class="form-row">
            <div class="field"><label for="o">Ordem</label><input id="o" type="number" min="0" class="input" formControlName="ordem" /></div>
            <div class="field"><label for="s">Status</label><select id="s" class="select" formControlName="status"><option value="ATIVO">Ativa</option><option value="INATIVO">Inativa</option></select></div>
          </div>
        </form>
        <ng-container rodape>
          <button class="btn btn-outline" (click)="editando.set(undefined)">Cancelar</button>
          <button class="btn btn-primary" type="submit" form="fcat" [disabled]="form.invalid">Salvar</button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class CategoriasComponent implements OnInit {
  private api = inject(CategoriaService);
  private toast = inject(ToastService);
  private dialog = inject(MatDialog);
  private fb = inject(FormBuilder);

  pagina = signal<Page<Categoria> | null>(null);
  filtro = signal<Status | null>('ATIVO');
  /** undefined = modal fechado; null = nova; objeto = edição */
  editando = signal<Categoria | null | undefined>(undefined);
  form = this.fb.nonNullable.group({ nome: ['', Validators.required], descricao: [''], ordem: [0, Validators.min(0)], status: ['ATIVO' as Status] });

  ngOnInit() { this.carregar(0); }
  filtrar(s: Status | null) { this.filtro.set(s); this.carregar(0); }
  carregar(page: number) { this.api.listar(page, 20, this.filtro()).subscribe({ next: (p) => this.pagina.set(p), error: (e) => this.toast.erro(e) }); }

  abrir(c?: Categoria) {
    this.form.reset({ nome: c?.nome ?? '', descricao: c?.descricao ?? '', ordem: c?.ordem ?? (this.pagina()?.totalElements ?? 0) + 1, status: c?.status ?? 'ATIVO' });
    this.editando.set(c ?? null);
  }

  salvar() {
    const c = this.editando();
    const req = c ? this.api.atualizar(c.id, this.form.getRawValue()) : this.api.criar(this.form.getRawValue());
    req.subscribe({ next: () => { this.toast.sucesso('Categoria salva'); this.editando.set(undefined); this.carregar(this.pagina()?.page ?? 0); }, error: (e) => this.toast.erro(e) });
  }

  desativar(c: Categoria) {
    confirmar(this.dialog, { titulo: `Desativar ${c.nome}?`, mensagem: 'Os pratos desta categoria deixam de aparecer no cardápio público.', confirmar: 'Desativar' })
      .subscribe((ok) => ok && this.api.desativar(c.id).subscribe({ next: () => { this.toast.sucesso('Categoria desativada'); this.carregar(0); }, error: (e) => this.toast.erro(e) }));
  }
}
