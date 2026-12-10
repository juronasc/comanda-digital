import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { mensagemErro } from '../../shared/http-utils';

/** Feedback visual de sucesso/erro (RNF10). */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private snack = inject(MatSnackBar);

  sucesso(msg: string) {
    this.snack.open(msg, 'OK', { duration: 3500, panelClass: 'toast-ok', verticalPosition: 'bottom', horizontalPosition: 'center' });
  }

  erro(errOuMsg: unknown) {
    const msg = typeof errOuMsg === 'string' ? errOuMsg : mensagemErro(errOuMsg);
    this.snack.open(msg, 'Fechar', { duration: 7000, panelClass: 'toast-erro', verticalPosition: 'bottom', horizontalPosition: 'center' });
  }

  info(msg: string) {
    this.snack.open(msg, 'OK', { duration: 4000, panelClass: 'toast-info' });
  }
}
