import { Component, EventEmitter, HostListener, Input, Output, Pipe, PipeTransform, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { LoadingService } from '../core/services/loading.service';
import { FaixaFoodCost } from '../core/models';
import { FORMA_PAGAMENTO, MOTIVO_MOV, PERFIL, STATUS_COMPRA, STATUS_PEDIDO, STATUS_PRATO } from './rotulos';

/** Converte enums do backend em texto: {{ p.status | rotulo:'pedido' }} */
@Pipe({ name: 'rotulo' })
export class RotuloPipe implements PipeTransform {
  private mapas: Record<string, Record<string, string>> = {
    pedido: STATUS_PEDIDO, pagamento: FORMA_PAGAMENTO, perfil: PERFIL, prato: STATUS_PRATO, compra: STATUS_COMPRA, motivo: MOTIVO_MOV,
  };
  transform(valor: string | null | undefined, tipo: string): string {
    if (!valor) return '';
    return this.mapas[tipo]?.[valor] ?? valor;
  }
}

/** Formata CNPJ: 11222333000181 -> 11.222.333/0001-81 */
@Pipe({ name: 'cnpj' })
export class CnpjPipe implements PipeTransform {
  transform(v: string | null | undefined): string {
    const d = (v ?? '').replace(/\D/g, '');
    return d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : (v ?? '');
  }
}

/** Selo de food cost com a cor da faixa (RF-013). */
@Component({
  selector: 'app-food-cost',
  template: `
    @if (valor !== null && valor !== undefined) {
      <span class="badge fc-{{ faixa }}" [title]="dica">{{ valor | number: '1.1-1' }}%</span>
    } @else {
      <span class="badge b-gray">sem ficha</span>
    }
  `,
  imports: [DecimalPipe],
})
export class FoodCostComponent {
  @Input() valor: number | null | undefined = null;
  @Input() faixa: FaixaFoodCost | null | undefined = null;
  get dica() {
    return this.faixa === 'VERDE' ? 'Saudável (até 30%)' : this.faixa === 'AMARELO' ? 'Atenção (31% a 35%)' : 'Acima de 35%: revise preço ou ficha';
  }
}

/** Janela modal simples com cabeçalho, corpo e rodapé (conteúdo projetado). */
@Component({
  selector: 'app-modal',
  template: `
    <div class="modal-backdrop" (click)="fechar.emit()">
      <div class="modal" [class.wide]="largo" role="dialog" aria-modal="true" [attr.aria-label]="titulo" (click)="$event.stopPropagation()">
        <div class="modal-head">
          <h2>{{ titulo }}</h2>
          <button type="button" class="btn btn-ghost btn-icon" (click)="fechar.emit()" aria-label="Fechar"><span class="icon">close</span></button>
        </div>
        <div class="modal-body"><ng-content /></div>
        <div class="modal-foot"><ng-content select="[rodape]" /></div>
      </div>
    </div>
  `,
})
export class ModalComponent {
  @Input() titulo = '';
  @Input() largo = false;
  @Output() fechar = new EventEmitter<void>();
  @HostListener('document:keydown.escape') esc() { this.fechar.emit(); }
}

/** Barra fina no topo enquanto houver requisições (RNF10). */
@Component({
  selector: 'app-loading-bar',
  template: `@if (loading.carregando()) { <div class="loading-bar" role="progressbar" aria-label="Carregando"></div> }`,
})
export class LoadingBarComponent {
  loading = inject(LoadingService);
}

// ---------------------------------------------------------------- Confirmação

export interface ConfirmData {
  titulo: string;
  mensagem: string;
  confirmar?: string;
  perigo?: boolean;
  /** Se true, exige um texto (ex.: motivo do cancelamento - RF-018). */
  pedirMotivo?: boolean;
  rotuloMotivo?: string;
}

@Component({
  selector: 'app-confirm-dialog',
  imports: [FormsModule],
  template: `
    <div style="padding: 1.5rem; max-width: 460px">
      <h2 style="font-size: 1.2rem; font-weight: 600; margin-bottom: .5rem">{{ data.titulo }}</h2>
      <p class="muted">{{ data.mensagem }}</p>
      @if (data.pedirMotivo) {
        <div class="field mt-2">
          <label for="motivo">{{ data.rotuloMotivo || 'Motivo' }}</label>
          <textarea id="motivo" class="textarea" [(ngModel)]="motivo" rows="3" maxlength="500" cdkFocusInitial></textarea>
        </div>
      }
      <div class="flex mt-2" style="justify-content: flex-end">
        <button class="btn btn-outline" (click)="ref.close()">Voltar</button>
        <button class="btn" [class.btn-primary]="data.perigo !== false" [class.btn-green]="data.perigo === false"
                [disabled]="data.pedirMotivo && !motivo.trim()" (click)="ref.close(data.pedirMotivo ? motivo.trim() : true)">
          {{ data.confirmar || 'Confirmar' }}
        </button>
      </div>
    </div>
  `,
})
export class ConfirmDialogComponent {
  data = inject<ConfirmData>(MAT_DIALOG_DATA);
  ref = inject(MatDialogRef<ConfirmDialogComponent>);
  motivo = '';
}

/** Abre a confirmação. Retorna true (ou o motivo digitado) se confirmar; undefined se desistir. */
export function confirmar(dialog: MatDialog, data: ConfirmData): Observable<string | true | undefined> {
  return dialog.open(ConfirmDialogComponent, { data, autoFocus: data.pedirMotivo ? 'textarea' : 'dialog' }).afterClosed();
}
