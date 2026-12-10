import { AbstractControl, ValidationErrors } from '@angular/forms';

/** RN07 no front: mesma validação do backend (dígitos verificadores, módulo 11). */
export function cnpjValido(valor: string): boolean {
  const c = (valor || '').replace(/\D/g, '');
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const calc = (base: string, pesos: number[]) => {
    const soma = pesos.reduce((s, p, i) => s + +base[i] * p, 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = calc(c, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calc(c, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d1 === +c[12] && d2 === +c[13];
}

export function cnpjValidator(ctrl: AbstractControl): ValidationErrors | null {
  return !ctrl.value || cnpjValido(ctrl.value) ? null : { cnpj: true };
}

export function mascararCnpj(v: string): string {
  const d = (v || '').replace(/\D/g, '').slice(0, 14);
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
}
