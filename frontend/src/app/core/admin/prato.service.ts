import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { params, SILENCIOSO } from '../../shared/http-utils';
import { Ficha, FichaRequest, Page, Prato, PratoRequest, StatusPrato } from '../models';

@Injectable({ providedIn: 'root' })
export class PratoService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/admin/pratos`;

  listar(f: { page?: number; size?: number; categoriaId?: number | null; status?: StatusPrato | null; busca?: string }) {
    return this.http.get<Page<Prato>>(this.url, { params: params({ sort: 'nome', ...f }) });
  }
  buscar(id: number) { return this.http.get<Prato>(`${this.url}/${id}`); }
  criar(p: PratoRequest) { return this.http.post<Prato>(this.url, p); }
  atualizar(id: number, p: PratoRequest) { return this.http.put<Prato>(`${this.url}/${id}`, p); }
  alterarStatus(id: number, status: StatusPrato) { return this.http.patch<Prato>(`${this.url}/${id}/status`, null, { params: params({ status }) }); }
  desativar(id: number) { return this.http.delete<void>(`${this.url}/${id}`); }

  // Ficha técnica (RF-011 a RF-014)
  ficha(id: number) { return this.http.get<Ficha>(`${this.url}/${id}/ficha`); }
  salvarFicha(id: number, f: FichaRequest, existe: boolean) {
    return existe ? this.http.put<Ficha>(`${this.url}/${id}/ficha`, f) : this.http.post<Ficha>(`${this.url}/${id}/ficha`, f);
  }
  /** Custo em tempo real: o cálculo roda no Service do Spring, sem salvar. */
  simularFicha(id: number, f: FichaRequest) {
    return this.http.post<Ficha>(`${this.url}/${id}/ficha/simular`, f, { context: new HttpContext().set(SILENCIOSO, true) });
  }
}
