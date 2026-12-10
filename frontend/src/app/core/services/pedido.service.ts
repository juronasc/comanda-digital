import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { CriarPedidoRequest, Page, Pedido } from '../models';
import { params, SILENCIOSO } from '../../shared/http-utils';

/** Pedidos do cliente logado (RF-006 a RF-008). */
@Injectable({ providedIn: 'root' })
export class PedidoService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/pedidos`;

  criar(req: CriarPedidoRequest) {
    return this.http.post<Pedido>(this.url, req);
  }

  meus(page = 0, size = 10) {
    return this.http.get<Page<Pedido>>(`${this.url}/meus`, { params: params({ page, size, sort: 'createdAt,desc' }) });
  }

  detalhe(id: number, silencioso = false) {
    return this.http.get<Pedido>(`${this.url}/${id}`, { context: new HttpContext().set(SILENCIOSO, silencioso) });
  }

  cancelar(id: number, motivo: string) {
    return this.http.patch<Pedido>(`${this.url}/${id}/cancelar`, { motivo });
  }
}
