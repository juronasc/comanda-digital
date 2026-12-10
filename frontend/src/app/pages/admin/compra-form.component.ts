import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Router, RouterLink } from '@angular/router';
import { Compra, Fornecedor, Ingrediente, ProdutoFornecedor } from '../../core/models';
import { CompraService } from '../../core/admin/compra.service';
import { FornecedorService } from '../../core/admin/fornecedor.service';
import { IngredienteService } from '../../core/admin/ingrediente.service';
import { ToastService } from '../../core/services/toast.service';
import { ModalComponent, RotuloPipe, confirmar } from '../../shared/ui';

/**
 * RF-024 e RF-025. Rota /admin/compras/nova cria; /admin/compras/:id edita (RASCUNHO)
 * ou mostra o pedido com as ações Enviar / Receber / Cancelar.
 */
@Component({
  selector: 'app-compra-form',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, FormsModule, ReactiveFormsModule, RouterLink, ModalComponent, RotuloPipe],
  template: `
    <a routerLink="/admin/compras" class="btn btn-ghost btn-sm mb-2"><span class="icon sm">arrow_back</span>Compras</a>
    <div class="page-head">
      <span class="page-icon"><span class="icon">shopping_basket</span></span>
      <div>
        <h1>{{ compra() ? 'Pedido de compra #' + compra()!.id : 'Novo pedido de compra' }}</h1>
        @if (compra(); as c) { <p>{{ c.fornecedorNome }} · criado em {{ c.createdAt | date: 'dd/MM/yyyy HH:mm' }} por {{ c.usuarioNome }}</p> }
        @else { <p>Os preços vêm do catálogo do fornecedor e podem ser ajustados.</p> }
      </div>
      @if (compra(); as c) {
        <div class="actions">
          <span class="badge" style="font-size:.85rem" [class.b-blue]="c.status === 'ENVIADO'" [class.b-green]="c.status === 'RECEBIDO'" [class.b-red]="c.status === 'CANCELADO'">{{ c.status | rotulo: 'compra' }}</span>
          @if (c.status === 'RASCUNHO') { <button class="btn btn-primary" (click)="enviar(c)"><span class="icon sm">send</span>Enviar ao fornecedor</button> }
          @if (c.status === 'ENVIADO') { <button class="btn btn-green" (click)="abrirRecebimento(c)"><span class="icon sm">inventory</span>Registrar recebimento</button> }
          @if (c.status === 'RASCUNHO' || c.status === 'ENVIADO') { <button class="btn btn-outline" (click)="cancelar(c)">Cancelar</button> }
        </div>
      }
    </div>

    @if (editavel()) {
      <form [formGroup]="form" (ngSubmit)="salvar()">
        <section class="card mb-3">
          <div class="form-row">
            <div class="field"><label for="f">Fornecedor</label>
              <select id="f" class="select" formControlName="fornecedorId" (change)="trocarFornecedor()">
                <option [ngValue]="null" disabled>Selecione</option>
                @for (f of fornecedores(); track f.id) { <option [ngValue]="f.id">{{ f.razaoSocial }}</option> }
              </select></div>
            <div class="field"><label for="o">Observações</label><input id="o" class="input" formControlName="observacoes" placeholder="Ex.: entregar até sexta de manhã" /></div>
          </div>
        </section>
        <section class="card flush mb-3">
          <div class="flex" style="padding:1.25rem 1.5rem .75rem"><h2 style="margin:0">Itens</h2><span class="spacer"></span>
            <button type="button" class="btn btn-outline btn-sm" (click)="adicionar()" [disabled]="!form.value.fornecedorId"><span class="icon sm">add</span>Adicionar item</button></div>
          <div class="table-wrap">
            <table class="tbl">
              <thead><tr><th>Ingrediente</th><th style="width:140px">Quantidade</th><th style="width:170px">Preço unitário</th><th class="text-right">Subtotal</th><th></th></tr></thead>
              <tbody formArrayName="itens">
                @for (g of itens.controls; track g; let i = $index) {
                  <tr [formGroupName]="i">
                    <td><select class="select" formControlName="ingredienteId" (change)="precoDoCatalogo(i)" aria-label="Ingrediente">
                      <option [ngValue]="null" disabled>Selecione</option>
                      @for (ing of ingredientes(); track ing.id) { <option [ngValue]="ing.id">{{ ing.nome }}{{ noCatalogo(ing.id) ? '' : ' (fora do catálogo)' }}</option> }
                    </select></td>
                    <td><div class="flex" style="gap:.3rem"><input class="input" type="number" step="0.001" min="0.001" formControlName="quantidade" aria-label="Quantidade" /><span class="xs muted">{{ unidade(i) }}</span></div></td>
                    <td><input class="input" type="number" step="0.0001" min="0.0001" formControlName="precoUnitario" aria-label="Preço unitário" /></td>
                    <td class="text-right bold nowrap">{{ subtotal(i) | currency }}</td>
                    <td><button type="button" class="btn btn-danger-ghost btn-sm btn-icon" (click)="itens.removeAt(i)" aria-label="Remover"><span class="icon sm">delete</span></button></td>
                  </tr>
                } @empty { <tr><td colspan="5"><div class="empty" style="padding:2rem 0"><span class="icon">add_shopping_cart</span><h3>Escolha o fornecedor e adicione itens</h3></div></td></tr> }
              </tbody>
            </table>
          </div>
          <div class="flex" style="padding:1rem 1.5rem; border-top:1px solid var(--gray-100)"><span class="spacer"></span><span class="muted">Total</span><strong style="font-size:1.3rem">{{ total() | currency }}</strong></div>
        </section>
        <div class="flex" style="justify-content:flex-end">
          <a routerLink="/admin/compras" class="btn btn-outline">Cancelar</a>
          <button class="btn btn-primary" type="submit" [disabled]="form.invalid || !itens.length">Salvar rascunho</button>
        </div>
      </form>
    } @else {
      @if (compra(); as c) {
      <section class="card flush">
        <div class="table-wrap">
          <table class="tbl">
            <thead><tr><th>Ingrediente</th><th class="text-right">Quantidade</th><th class="text-right">Preço unitário</th><th class="text-right">Subtotal</th></tr></thead>
            <tbody>
              @for (i of c.itens; track i.id) {
                <tr><td>{{ i.ingredienteNome }}</td><td class="text-right">{{ i.quantidade | number: '1.0-3' }} {{ i.unidade }}</td>
                  <td class="text-right">{{ i.precoUnitario | currency: 'BRL' : 'symbol' : '1.2-4' }}/{{ i.unidade }}</td><td class="text-right">{{ i.subtotal | currency }}</td></tr>
              }
              <tr><td colspan="3" class="text-right bold">Total</td><td class="text-right bold">{{ c.valorTotal | currency }}</td></tr>
            </tbody>
          </table>
        </div>
        @if (c.observacoes) { <p class="small" style="padding:1rem 1.5rem">Observações: {{ c.observacoes }}</p> }
      </section>
      @if (c.status === 'RECEBIDO') {
        <div class="banner banner-info mt-3"><span class="banner-icon"><span class="icon">check</span></span>
          <div><h3>Mercadoria recebida</h3><p class="small">As entradas foram lançadas no estoque e o custo unitário dos ingredientes foi atualizado para os preços desta compra. O food cost dos pratos já reflete os novos custos.</p></div></div>
      }
      }
    }

    @if (recebendo()) {
      <app-modal titulo="Registrar recebimento" [largo]="true" (fechar)="recebendo.set(false)">
        <p class="small muted mb-2">Confira os itens e informe lote e validade (opcionais). Ao confirmar, cada item entra no estoque e o custo do ingrediente passa a ser o preço desta compra (RN05).</p>
        <table class="tbl">
          <thead><tr><th>Ingrediente</th><th class="text-right">Qtd</th><th>Lote</th><th>Validade</th></tr></thead>
          <tbody>
            @for (r of recebimento; track r.itemId) {
              <tr><td>{{ r.nome }}</td><td class="text-right nowrap">{{ r.qtd }}</td>
                <td><input class="input" [(ngModel)]="r.lote" placeholder="Ex.: L2026-10" [attr.aria-label]="'Lote de ' + r.nome" /></td>
                <td><input class="input" type="date" [(ngModel)]="r.validade" [attr.aria-label]="'Validade de ' + r.nome" /></td></tr>
            }
          </tbody>
        </table>
        <ng-container rodape>
          <button class="btn btn-outline" (click)="recebendo.set(false)">Voltar</button>
          <button class="btn btn-green" (click)="receber()"><span class="icon sm">inventory</span>Confirmar recebimento</button>
        </ng-container>
      </app-modal>
    }
  `,
})
export class CompraFormComponent implements OnInit {
  @Input() id!: string;
  @Input() fornecedorId?: string;
  @Input() ingredienteId?: string;

  private api = inject(CompraService);
  private fornApi = inject(FornecedorService);
  private ingApi = inject(IngredienteService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private fb = inject(FormBuilder);

  compra = signal<Compra | null>(null);
  editavel = signal(false);
  fornecedores = signal<Fornecedor[]>([]);
  ingredientes = signal<Ingrediente[]>([]);
  catalogo = signal<ProdutoFornecedor[]>([]);
  recebendo = signal(false);
  recebimento: { itemId: number; nome: string; qtd: string; lote: string; validade: string }[] = [];

  form = this.fb.group({
    fornecedorId: [null as number | null, Validators.required],
    observacoes: [''],
    itens: this.fb.array<FormGroup>([]),
  });
  get itens() { return this.form.get('itens') as FormArray<FormGroup>; }

  ngOnInit() {
    this.fornApi.ativos().subscribe((p) => this.fornecedores.set(p.content));
    this.ingApi.ativos().subscribe((p) => this.ingredientes.set(p.content));
    if (this.id === 'nova') {
      this.editavel.set(true);
      if (this.fornecedorId) {
        this.form.patchValue({ fornecedorId: +this.fornecedorId });
        this.carregarCatalogo(+this.fornecedorId, () => { if (this.ingredienteId) this.adicionar(+this.ingredienteId); });
      }
    } else {
      this.carregar();
    }
  }

  carregar() {
    this.api.buscar(+this.id).subscribe({
      next: (c) => {
        this.compra.set(c);
        this.editavel.set(c.status === 'RASCUNHO');
        if (c.status === 'RASCUNHO') {
          this.form.patchValue({ fornecedorId: c.fornecedorId, observacoes: c.observacoes ?? '' });
          this.itens.clear();
          c.itens.forEach((i) => this.itens.push(this.linha(i.ingredienteId, i.quantidade, i.precoUnitario)));
          this.carregarCatalogo(c.fornecedorId);
        }
      },
      error: (e) => this.toast.erro(e),
    });
  }

  carregarCatalogo(fornecedorId: number, depois?: () => void) {
    this.fornApi.produtos(fornecedorId).subscribe((p) => { this.catalogo.set(p.content); depois?.(); });
  }

  trocarFornecedor() { this.itens.clear(); this.carregarCatalogo(this.form.value.fornecedorId!); }

  linha(ingredienteId: number | null = null, quantidade: number | null = null, preco: number | null = null) {
    return this.fb.group({
      ingredienteId: [ingredienteId, Validators.required],
      quantidade: [quantidade, [Validators.required, Validators.min(0.001)]],
      precoUnitario: [preco, [Validators.required, Validators.min(0.0001)]],
    });
  }

  adicionar(ingredienteId: number | null = null) {
    const preco = ingredienteId ? this.catalogo().find((p) => p.ingredienteId === ingredienteId)?.preco ?? null : null;
    this.itens.push(this.linha(ingredienteId, null, preco));
  }

  precoDoCatalogo(i: number) {
    const ingId = this.itens.at(i).value.ingredienteId;
    const preco = this.catalogo().find((p) => p.ingredienteId === ingId)?.preco;
    if (preco) this.itens.at(i).patchValue({ precoUnitario: preco });
  }

  noCatalogo(ingId: number) { return this.catalogo().some((p) => p.ingredienteId === ingId); }
  unidade(i: number) { return this.ingredientes().find((x) => x.id === this.itens.at(i).value.ingredienteId)?.unidadePadrao ?? ''; }
  subtotal(i: number) { const v = this.itens.at(i).value; return (v.quantidade || 0) * (v.precoUnitario || 0); }
  total() { return this.itens.controls.reduce((s, _, i) => s + this.subtotal(i), 0); }

  salvar() {
    const v = this.form.getRawValue();
    const req = { fornecedorId: v.fornecedorId!, observacoes: v.observacoes ?? '', itens: v.itens as { ingredienteId: number; quantidade: number; precoUnitario: number }[] };
    const c = this.compra();
    (c ? this.api.atualizar(c.id, req) : this.api.criar(req)).subscribe({
      next: (salva) => { this.toast.sucesso('Rascunho salvo. Envie ao fornecedor quando estiver pronto.'); this.router.navigate(['/admin/compras', salva.id]).then(() => { this.id = String(salva.id); this.carregar(); }); },
      error: (e) => this.toast.erro(e),
    });
  }

  enviar(c: Compra) {
    if (this.form.dirty) { this.toast.info('Salve as alterações antes de enviar'); return; }
    this.api.enviar(c.id).subscribe({ next: (a) => { this.compra.set(a); this.editavel.set(false); this.toast.sucesso('Pedido enviado ao fornecedor'); }, error: (e) => this.toast.erro(e) });
  }

  abrirRecebimento(c: Compra) {
    this.recebimento = c.itens.map((i) => ({ itemId: i.id, nome: i.ingredienteNome, qtd: `${i.quantidade} ${i.unidade}`, lote: '', validade: '' }));
    this.recebendo.set(true);
  }

  receber() {
    const c = this.compra()!;
    this.api.receber(c.id, { itens: this.recebimento.map((r) => ({ itemId: r.itemId, lote: r.lote || null, validade: r.validade || null })) }).subscribe({
      next: (a) => { this.compra.set(a); this.recebendo.set(false); this.toast.sucesso('Recebimento registrado. Estoque e custos atualizados.'); },
      error: (e) => this.toast.erro(e),
    });
  }

  cancelar(c: Compra) {
    confirmar(this.dialog, { titulo: `Cancelar a compra #${c.id}?`, mensagem: 'O pedido fica registrado como cancelado.', confirmar: 'Cancelar compra' })
      .subscribe((ok) => ok && this.api.cancelar(c.id).subscribe({ next: (a) => { this.compra.set(a); this.editavel.set(false); this.toast.sucesso('Compra cancelada'); }, error: (e) => this.toast.erro(e) }));
  }
}
