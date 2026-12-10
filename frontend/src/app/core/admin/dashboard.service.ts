import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { params, SILENCIOSO } from '../../shared/http-utils';
import { ResumoDashboard, TopPrato, VendaDia } from '../models';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/admin/dashboard`;

  resumo() { return this.http.get<ResumoDashboard>(`${this.url}/resumo`); }
  topPratos(inicio: string, fim: string) { return this.http.get<TopPrato[]>(`${this.url}/top-pratos`, { params: params({ inicio, fim }) }); }
  vendas(inicio: string, fim: string) { return this.http.get<VendaDia[]>(`${this.url}/vendas-periodo`, { params: params({ inicio, fim }) }); }
}
