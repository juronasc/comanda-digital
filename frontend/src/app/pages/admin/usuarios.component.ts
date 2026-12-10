import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginatorModule } from '@angular/material/paginator';
import { Page, Perfil, Status, Usuario } from '../../core/models';
import { UsuarioService } from '../../core/admin/usuario.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ModalComponent, RotuloPipe, confirmar } from '../../shared/ui';

/** RF-041: o ADMIN cria, edita e desativa gerentes e cozinheiros. */
@Component({
  selector: 'app-usuarios',
  imports: [DatePipe, FormsModule, ReactiveFormsModule, MatPaginatorModule, ModalComponent, RotuloPipe],
  template: `
    <div class="page-head">
      <span class="page-icon"><span class="icon">group</span></span>
      <div><h1>Usuários da equipe</h1><p>Clientes se cadastram sozinhos pelo site. Aqui ficam só gerentes, cozinheiros e administradores.</p></div>
      <div class="actions"><button class="btn btn-primary" (click)="abrir()"><span class="icon sm">person_add</span>Novo usuário</button></div>
    </div>
    <div class="tabs mb-2">
      <button class="tab" [class.active]="perfil === null" (click)="perfil = null; carregar(0)">Todos</button>
      @for (p of perfis; track p) { <button class="tab" [class.active]="perfil === p" (click)="perfil = p; carregar(0)">{{ p | rotulo: 'perfil' }}</button> }
    </div>
    <div class="card flush">
      <div class="table-wrap">
        <table class="tbl">
          <thead><tr><th>Nome</th><th>Email</th><th>Perfil</th><th>Telefone</th><th>Status</th><th>Desde</th><th></th></tr></thead>
          <tbody>
            @for (u of pagina()?.content; track u.id) {
              <tr [class.inativo]="u.status === 'INATIVO'">
                <td class="bold">{{ u.nome }}@if (u.id === meuId) { <span class="badge b-blue" style="margin-left:.4rem">você</span> }</td>
                <td class="small">{{ u.email }}</td>
                <td><span class="badge" [class.b-red]="u.perfil === 'ADMIN'" [class.b-amber]="u.perfil === 'GERENTE'" [class.b-green]="u.perfil === 'COZINHEIRO'">{{ u.perfil | rotulo: 'perfil' }}</span></td>
                <td class="small">{{ u.telefone }}</td>
                <td>{{ u.status === 'ATIVO' ? 'Ativo' : 'Inativo' }}</td>
                <td class="small muted">{{ u.createdAt | date: 'dd/MM/yyyy' }}</td>
                <td class="acoes">
                  <button class="btn btn-ghost btn-sm" (click)="abrir(u)"><span class="icon sm">edit</span>Editar</button>
                  @if (u.status === 'ATIVO' && u.id !== meuId) { <button class="btn btn-danger-ghost btn-sm" (click)="desativar(u)">Desativar</button> }
                </td>
              </tr>
            } @empty { <tr><td colspan="7"><div class="empty"><span class="icon">group</span><h3>Nenhum usuário</h3></div></td></tr> }
          </tbody>
        </table>
      </div>
      @if (pagina(); as pg) { <mat-paginator [length]="pg.totalElements" [pageIndex]="pg.page" [pageSize]="pg.size" [hidePageSize]="true" (page)="carregar($event.pageIndex)" /> }
    </div>

    @if (editando() !== undefined) {
      <app-modal [titulo]="editando() ? 'Editar usuário' : 'Novo usuário'" (fechar)="editando.set(undefined)">
        <form [formGroup]="form" id="fusr" (ngSubmit)="salvar()">
          <div class="field"><label for="n">Nome</label><input id="n" class="input" formControlName="nome" /></div>
          <div class="form-row">
            <div class="field"><label for="e">Email</label><input id="e" class="input" type="email" formControlName="email" /></div>
            <div class="field"><label for="s">{{ editando() ? 'Nova senha (opcional)' : 'Senha' }}</label><input id="s" class="input" type="password" formControlName="senha" autocomplete="new-password" />
              <span class="hint">Mínimo de 6 caracteres. Fica guardada com BCrypt.</span></div>
          </div>
          <div class="form-row">
            <div class="field"><label for="p">Perfil</label><select id="p" class="select" formControlName="perfil">@for (p of perfis; track p) { <option [value]="p">{{ p | rotulo: 'perfil' }}</option> }</select></div>
            <div class="field"><label for="t">Telefone</label><input id="t" class="input" formControlName="telefone" /></div>
            <div class="field"><label for="st">Status</label><select id="st" class="select" formControlName="status"><option value="ATIVO">Ativo</option><option value="INATIVO">Inativo</option></select></div>
          </div>
        </form>
        <ng-container rodape>
          <button class="btn btn-outline" (click)="editando.set(undefined)">Cancelar</button>
          <button class="btn btn-primary" type="submit" form="fusr" [disabled]="form.invalid">Salvar</button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class UsuariosComponent implements OnInit {
  private api = inject(UsuarioService);
  private toast = inject(ToastService);
  private dialog = inject(MatDialog);
  private fb = inject(FormBuilder);

  meuId = inject(AuthService).usuario()?.id;
  perfis: Perfil[] = ['ADMIN', 'GERENTE', 'COZINHEIRO'];
  perfil: Perfil | null = null;
  pagina = signal<Page<Usuario> | null>(null);
  editando = signal<Usuario | null | undefined>(undefined);

  form = this.fb.nonNullable.group({
    nome: ['', Validators.required], email: ['', [Validators.required, Validators.email]], senha: [''],
    perfil: ['COZINHEIRO' as Perfil, Validators.required], telefone: [''], status: ['ATIVO' as Status],
  });

  ngOnInit() { this.carregar(0); }
  carregar(page: number) { this.api.listar({ page, size: 20, perfil: this.perfil }).subscribe({ next: (p) => this.pagina.set(p), error: (e) => this.toast.erro(e) }); }

  abrir(u?: Usuario) {
    this.form.reset(u ? { nome: u.nome, email: u.email, senha: '', perfil: u.perfil, telefone: u.telefone ?? '', status: u.status } : undefined);
    // senha obrigatória só na criação
    this.form.controls.senha.setValidators(u ? [Validators.minLength(6)] : [Validators.required, Validators.minLength(6)]);
    this.form.controls.senha.updateValueAndValidity();
    this.editando.set(u ?? null);
  }

  salvar() {
    const u = this.editando();
    const v = this.form.getRawValue();
    const req = { ...v, senha: v.senha || null };
    (u ? this.api.atualizar(u.id, req) : this.api.criar(req)).subscribe({
      next: () => { this.toast.sucesso('Usuário salvo'); this.editando.set(undefined); this.carregar(0); },
      error: (e) => this.toast.erro(e),
    });
  }

  desativar(u: Usuario) {
    confirmar(this.dialog, { titulo: `Desativar ${u.nome}?`, mensagem: 'A pessoa perde o acesso ao painel imediatamente.', confirmar: 'Desativar' })
      .subscribe((ok) => ok && this.api.desativar(u.id).subscribe({ next: () => { this.toast.sucesso('Usuário desativado'); this.carregar(0); }, error: (e) => this.toast.erro(e) }));
  }
}
