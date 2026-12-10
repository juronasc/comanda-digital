import { HttpContextToken, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { ErroApi } from '../core/models';

/** Requisições marcadas com SILENCIOSO não acendem a barra de carregamento (ex.: atualização automática). */
export const SILENCIOSO = new HttpContextToken<boolean>(() => false);

/** Monta HttpParams ignorando valores vazios. Arrays viram parâmetros repetidos (?status=A&status=B). */
export function params(obj: Record<string, unknown>): HttpParams {
  let p = new HttpParams();
  for (const [k, v] of Object.entries(obj)) {
    if (v === null || v === undefined || v === '') continue;
    if (Array.isArray(v)) v.forEach((item) => (p = p.append(k, String(item))));
    else p = p.set(k, String(v));
  }
  return p;
}

/** Extrai uma mensagem legível do ErroResponse padronizado do backend (RNF06). */
export function mensagemErro(err: unknown, padrao = 'Não foi possível concluir a operação'): string {
  if (!(err instanceof HttpErrorResponse)) return padrao;
  if (err.status === 0) return 'Sem conexão com o servidor. Se o backend estava parado, ele pode levar até 1 minuto para acordar.';
  const corpo = err.error as Partial<ErroApi> | null;
  if (corpo?.detalhes?.length) return `${corpo.mensagem}: ${corpo.detalhes.join('; ')}`;
  if (corpo?.campos) {
    const primeiro = Object.values(corpo.campos)[0];
    if (primeiro) return primeiro;
  }
  return corpo?.mensagem || padrao;
}

/** Data de hoje em yyyy-MM-dd (fuso local). */
export function hojeISO(deslocamentoDias = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + deslocamentoDias);
  const z = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export const FOTO_PADRAO = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#f3f4f6"/><g fill="none" stroke="#d1d5db" stroke-width="10" stroke-linecap="round"><circle cx="200" cy="150" r="60"/><path d="M110 90v120M330 90v120"/></g></svg>`);
