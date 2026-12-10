import { CurrencyPipe } from '@angular/common';
import { Component, Input, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { Fornecedor, Ingrediente, ProdutoFornecedor } from '../../core/models';
import { FornecedorService } from '../../core/admin/fornecedor.service';
import { IngredienteService } from '../../core/admin/ingrediente.service';
import { ToastService } from '../../core/services/toast.service';
import { CnpjPipe, ModalComponent, confirmar } from '../../shared/ui';

/** RF-022: catálogo do fornecedor ("este fornecedor vende alface a R$ 0,012/g"). */
@Component({
  selector: 'app-fornecedor-detalhe',
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink, ModalComponent, CnpjPipe],
  template: `
    <a routerLink="/admin/fornecedores" class="btn btn-ghost btn-sm mb-2"><span class="icon sm">arrow_back</span>Fornecedores</a>
    @if (fornecedor(); as f) {
      <div class="page-head">
        <span class="page-icon"><span class="icon">storefront</span></span>
        <div><h1>{{ f.razaoSocial }}</h1><p>CNPJ {{ f.cnpj | cnpj }} · {{ f.telefone }} · {{ f.email }}</p></div>
        <div class="actions">
          <a class="btn btn-outline" routerLink="/admin/compras/nova" [queryParams]="{ fornecedorId: f.id }"><span class="icon sm">shopping_basket</span>Novo pedido de compra</a>
          <button class="btn btn-primary" (click)="abrir()"><span class="icon sm">add</span>Adicionar produto</button>
        </div>
      </div>
    }
    <div class="card flush">
      <div class="table-wrap">
        <table class="tbl">
          <thead><tr><th>Ingrediente</th><th class="text-right">Preço</th><th>Vende por</th><th class="text-right">Ex.: preço por kg/L</th><th></th></tr></thead>
          <tbody>
            @for (p of produtos(); track p.id) {
              <tr>
                <td class="bold">{{ p.ingredienteNome }}</td>
                <td class="text-right nowrap">{{ p.preco | currency: 'BRL' : 'symbol' : '1.2-4' }}/{{ p.unidadePadrao }}</td>
                <td class="small muted">{{ p.unidadeVenda || '—' }}</td>
                <td class="text-right small muted nowrap">@if (p.unidadePadrao !== 'UN') { {{ p.preco * 1000 | currency }}/{{ p.unidadePadrao === 'G' ? 'kg' : 'L' }} }</td>
                <td class="acoes">
                  <a class="btn btn-ghost btn-sm" routerLink="/admin/cotacao" [queryParams]="{ ingredienteId: p.ingredienteId }" title="Comparar com outros fornecedores"><span class="icon sm">compare_arrows</span></a>
                  <button class="btn btn-ghost btn-sm" (click)="abrir(p)" title="Editar preço"><span class="icon sm">edit</span></button>
                  <button class="btn btn-danger-ghost btn-sm" (click)="remover(p)" title="Remover do catálogo"><span class="icon sm">delete</span></button>
                </td>
              </tr>
            } @empty { <tr><td colspan="5"><div class="empty"><span class="icon">menu_book</span><h3>Catálogo vazio</h3><p>Adicione os ingredientes que este fornecedor vende.</p></div></td></tr> }
          </tbody>
        </table>
      </div>
    </div>

    @if (editando() !== undefined) {
      <app-modal [titulo]="editando() ? 'Editar preço' : 'Adicionar produto ao catálogo'" (fechar)="editando.set(undefined)">
        <form [formGroup]="form" id="fprod" (ngSubmit)="salvar()">
          <div class="field"><label for="ing">Ingrediente</label>
            <select id="ing" class="select" formControlName="ingredienteId">
              <option [ngValue]="null" disabled>Selecione</option>
              @for (i of disponiveis(); track i.id) { <option [ngValue]="i.id">{{ i.nome }} ({{ i.unidadePadrao }})</option> }
            </select></div>
          <div class="form-row">
            <div class="field"><label for="pr">Preço por {{ unidade() }} (R$)</label><input id="pr" class="input" type="number" step="0.0001" min="0.0001" formControlName="preco" />
              <span class="hint">Use a unidade padrão do ingrediente. R$ 45,00/kg = 0,045 por G.</span></div>
            <div class="field"><label for="uv">Vende por</label><input id="uv" class="input" formControlName="unidadeVenda" placeholder="Ex.: caixa 10 kg" /></div>
          </div>
        </form>
        <ng-container rodape>
          <button class="btn btn-outline" (click)="editando.set(undefined)">Cancelar</button>
          <button class="btn btn-primary" type="submit" form="fprod" [disabled]="form.invalid">Salvar</button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class FornecedorDetalheComponent implements OnInit {
  @Input() id!: string;
  private api = inject(FornecedorService);
  private ingApi = inject(IngredienteService);
  private toast = inject(ToastService);
  private dialog = inject(MatDialog);
  private fb = inject(FormBuilder);

  fornecedor = signal<Fornecedor | null>(null);
  produtos = signal<ProdutoFornecedor[]>([]);
  ingredientes = signal<Ingrediente[]>([]);
  editando = signal<ProdutoFornecedor | null | undefined>(undefined);

  form = this.fb.group({ ingredienteId: [null as number | null, Validators.required], preco: [null as number | null, [Validators.required, Validators.min(0.0001)]], unidadeVenda: [''] });

  /** Na inclusão, esconde o que já está no catálogo. */
  disponiveis = computed(() => {
    const ed = this.editando();
    const usados = new Set(this.produtos().map((p) => p.ingredienteId));
    return this.ingredientes().filter((i) => (ed ? i.id === ed.ingredienteId : !usados.has(i.id)));
  });

  ngOnInit() {
    this.api.buscar(+this.id).subscribe({ next: (f) => this.fornecedor.set(f), error: (e) => this.toast.erro(e) });
    this.ingApi.ativos().subscribe((p) => this.ingredientes.set(p.content));
    this.carregar();
  }

  carregar() { this.api.produtos(+this.id).subscribe({ next: (p) => this.produtos.set(p.content), error: (e) => this.toast.erro(e) }); }

  unidade() {
    return this.ingredientes().find((i) => i.id === this.form.value.ingredienteId)?.unidadePadrao ?? 'unidade';
  }

  abrir(p?: ProdutoFornecedor) {
    this.form.reset({ ingredienteId: p?.ingredienteId ?? null, preco: p?.preco ?? null, unidadeVenda: p?.unidadeVenda ?? '' });
    if (p) this.form.controls.ingredienteId.disable(); else this.form.controls.ingredienteId.enable();
    this.editando.set(p ?? null);
  }

  salvar() {
    const p = this.editando();
    const v = this.form.getRawValue() as { ingredienteId: number; preco: number; unidadeVenda: string };
    (p ? this.api.atualizarProduto(+this.id, p.id, v) : this.api.adicionarProduto(+this.id, v)).subscribe({
      next: () => { this.toast.sucesso(p ? 'Preço atualizado (registrado no histórico)' : 'Produto adicionado'); this.editando.set(undefined); this.carregar(); },
      error: (e) => this.toast.erro(e),
    });
  }

  remover(p: ProdutoFornecedor) {
    confirmar(this.dialog, { titulo: `Remover ${p.ingredienteNome}?`, mensagem: 'O produto sai do catálogo e das cotações deste fornecedor.', confirmar: 'Remover' })
      .subscribe((ok) => ok && this.api.removerProduto(+this.id, p.id).subscribe({ next: () => { this.toast.sucesso('Removido do catálogo'); this.carregar(); }, error: (e) => this.toast.erro(e) }));
  }
}
