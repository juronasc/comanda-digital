import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Categoria, Page, PratoCardapio } from '../models';
import { params } from '../../shared/http-utils';

/** Endpoints públicos do cardápio (não precisam de login). */
@Injectable({ providedIn: 'root' })
export class CardapioService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/cardapio`;

  listar(categoriaId?: number | null) {
    return this.http.get<Page<PratoCardapio>>(this.url, { params: params({ categoriaId, size: 100 }) });
  }

  detalhe(id: number) {
    return this.http.get<PratoCardapio>(`${this.url}/${id}`);
  }

  categorias() {
    return this.http.get<Page<Categoria>>(`${this.url}/categorias`, { params: params({ size: 50 }) }).pipe(map((p) => p.content));
  }
}
