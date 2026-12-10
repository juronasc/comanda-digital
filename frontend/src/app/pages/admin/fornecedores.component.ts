import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginatorModule } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { Fornecedor, Page, Status } from '../../core/models';
import { FornecedorService } from '../../core/admin/fornecedor.service';
import { ToastService } from '../../core/services/toast.service';
import { cnpjValidator, mascararCnpj } from '../../shared/cnpj';
import { CnpjPipe, ModalComponent, confirmar } from '../../shared/ui';

/** RF-021: CRUD de fornecedores com CNPJ validado (RN07). */
@Component({
  selector: 'app-fornecedores',
  imports: [FormsModule, ReactiveFormsModule, RouterLink, MatPaginatorModule, ModalComponent, CnpjPipe],
  template: `
    <div class="page-head">
      <span class="page-icon"><span class="icon">local_shipping</span></span>
      <div><h1>Fornecedores</h1><p>Quem vende para a cozinha e o catálogo de preços de cada um.</p></div>
      <div class="actions"><button class="btn btn-primary" (click)="abrir()"><span class="icon sm">add</span>Novo fornecedor</button></div>
    </div>
    <div class="flex flex-wrap mb-2">
      <div class="tabs">
        <button class="tab" [class.active]="status === 'ATIVO'" (click)="status = 'ATIVO'; carregar(0)">Ativos</button>
        <button class="tab" [class.active]="status === 'INATIVO'" (click)="status = 'INATIVO'; carregar(0)">Inativos</button>
      </div>
      <span class="spacer"></span>
      <div class="search" style="min-width:260px"><span class="icon sm">search</span><input class="input" placeholder="Razão social ou CNPJ" [(ngModel)]="busca" (keyup.enter)="carregar(0)" (blur)="carregar(0)" /></div>
    </div>
    <div class="card flush">
      <div class="table-wrap">
        <table class="tbl">
          <thead><tr><th>Razão social</th><th>CNPJ</th><th>Contato</th><th>Categorias</th><th></th></tr></thead>
          <tbody>
            @for (f of pagina()?.content; track f.id) {
              <tr [class.inativo]="f.status === 'INATIVO'">
                <td class="bold"><a [routerLink]="[f.id]">{{ f.razaoSocial }}</a></td>
                <td class="nowrap small">{{ f.cnpj | cnpj }}</td>
                <td class="small">{{ f.telefone }}<div class="muted">{{ f.email }}</div></td>
                <td class="small muted">{{ f.categorias }}</td>
                <td class="acoes">
                  <a class="btn btn-outline btn-sm" [routerLink]="[f.id]"><span class="icon sm">menu_book</span>Catálogo</a>
                  <button class="btn btn-ghost btn-sm" (click)="abrir(f)" title="Editar"><span class="icon sm">edit</span></button>
                  @if (f.status === 'ATIVO') { <button class="btn btn-danger-ghost btn-sm" (click)="desativar(f)" title="Desativar"><span class="icon sm">delete</span></button> }
                </td>
              </tr>
            } @empty { <tr><td colspan="5"><div class="empty"><span class="icon">local_shipping</span><h3>Nenhum fornecedor</h3></div></td></tr> }
          </tbody>
        </table>
      </div>
      @if (pagina(); as pg) { <mat-paginator [length]="pg.totalElements" [pageIndex]="pg.page" [pageSize]="pg.size" [hidePageSize]="true" (page)="carregar($event.pageIndex)" /> }
    </div>

    @if (editando() !== undefined) {
      <app-modal [titulo]="editando() ? 'Editar fornecedor' : 'Novo fornecedor'" (fechar)="editando.set(undefined)">
        <form [formGroup]="form" id="fforn" (ngSubmit)="salvar()">
          <div class="field"><label for="rs">Razão social</label><input id="rs" class="input" formControlName="razaoSocial" /></div>
          <div class="form-row">
            <div class="field"><label for="cnpj">CNPJ</label>
              <input id="cnpj" class="input" formControlName="cnpj" placeholder="00.000.000/0000-00" (input)="mascarar()" />
              @if (form.controls.cnpj.touched && form.controls.cnpj.errors?.['cnpj']) { <span class="err">CNPJ inválido (confira os dígitos)</span> }
            </div>
            <div class="field"><label for="tel">Telefone</label><input id="tel" class="input" formControlName="telefone" /></div>
          </div>
          <div class="field"><label for="em">Email</label><input id="em" class="input" type="email" formControlName="email" /></div>
          <div class="field"><label for="cat">Categorias de produtos</label><input id="cat" class="input" formControlName="categorias" placeholder="Ex.: Laticínios, Frios" /></div>
          <div class="field"><label for="st">Status</label><select id="st" class="select" formControlName="status"><option value="ATIVO">Ativo</option><option value="INATIVO">Inativo</option></select></div>
        </form>
        <ng-container rodape>
          <button class="btn btn-outline" (click)="editando.set(undefined)">Cancelar</button>
          <button class="btn btn-primary" type="submit" form="fforn" [disabled]="form.invalid">Salvar</button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class FornecedoresComponent implements OnInit {
  private api = inject(FornecedorService);
  private toast = inject(ToastService);
  private dialog = inject(MatDialog);
  private fb = inject(FormBuilder);

  pagina = signal<Page<Fornecedor> | null>(null);
  editando = signal<Fornecedor | null | undefined>(undefined);
  status: Status = 'ATIVO';
  busca = '';

  form = this.fb.nonNullable.group({
    razaoSocial: ['', Validators.required], cnpj: ['', [Validators.required, cnpjValidator]], telefone: [''],
    email: ['', Validators.email], categorias: [''], status: ['ATIVO' as Status],
  });

  ngOnInit() { this.carregar(0); }
  carregar(page: number) { this.api.listar({ page, size: 20, status: this.status, busca: this.busca }).subscribe({ next: (p) => this.pagina.set(p), error: (e) => this.toast.erro(e) }); }
  mascarar() { this.form.controls.cnpj.setValue(mascararCnpj(this.form.controls.cnpj.value), { emitEvent: false }); }

  abrir(f?: Fornecedor) {
    this.form.reset(f ? { ...f, cnpj: mascararCnpj(f.cnpj) } : undefined);
    this.editando.set(f ?? null);
  }

  salvar() {
    const f = this.editando();
    (f ? this.api.atualizar(f.id, this.form.getRawValue()) : this.api.criar(this.form.getRawValue())).subscribe({
      next: () => { this.toast.sucesso('Fornecedor salvo'); this.editando.set(undefined); this.carregar(0); },
      error: (e) => this.toast.erro(e),
    });
  }

  desativar(f: Fornecedor) {
    confirmar(this.dialog, { titulo: `Desativar ${f.razaoSocial}?`, mensagem: 'Ele sai das cotações e não recebe novos pedidos de compra.', confirmar: 'Desativar' })
      .subscribe((ok) => ok && this.api.desativar(f.id).subscribe({ next: () => { this.toast.sucesso('Fornecedor desativado'); this.carregar(0); }, error: (e) => this.toast.erro(e) }));
  }
}
