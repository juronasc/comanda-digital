import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { params, SILENCIOSO } from '../../shared/http-utils';
import { Page, Pedido, StatusPedido } from '../models';

/** Pedidos vistos pela cozinha e gerência (RF-015 a RF-020). */
@Injectable({ providedIn: 'root' })
export class PedidoAdminService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/admin/pedidos`;

  listar(f: { page?: number; size?: number; status?: StatusPedido[] | null; dataInicio?: string; dataFim?: string; canal?: string }, silencioso = false) {
    return this.http.get<Page<Pedido>>(this.url, {
      params: params({ sort: 'createdAt,desc', ...f }),
      context: new HttpContext().set(SILENCIOSO, silencioso),
    });
  }
  detalhe(id: number) { return this.http.get<Pedido>(`${this.url}/${id}`); }
  alterarStatus(id: number, status: StatusPedido) { return this.http.patch<Pedido>(`${this.url}/${id}/status`, { status }); }
  cancelar(id: number, motivo: string) { return this.http.patch<Pedido>(`${this.url}/${id}/cancelar`, { motivo }); }
}
