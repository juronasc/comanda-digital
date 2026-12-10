import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { params, SILENCIOSO } from '../../shared/http-utils';
import { Cotacao, Fornecedor, FornecedorRequest, Page, ProdutoFornecedor, Status } from '../models';

@Injectable({ providedIn: 'root' })
export class FornecedorService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/admin`;

  listar(f: { page?: number; size?: number; status?: Status | null; busca?: string }) {
    return this.http.get<Page<Fornecedor>>(`${this.url}/fornecedores`, { params: params({ sort: 'razaoSocial', ...f }) });
  }
  ativos() { return this.listar({ size: 200, status: 'ATIVO' }); }
  buscar(id: number) { return this.http.get<Fornecedor>(`${this.url}/fornecedores/${id}`); }
  criar(f: FornecedorRequest) { return this.http.post<Fornecedor>(`${this.url}/fornecedores`, f); }
  atualizar(id: number, f: FornecedorRequest) { return this.http.put<Fornecedor>(`${this.url}/fornecedores/${id}`, f); }
  desativar(id: number) { return this.http.delete<void>(`${this.url}/fornecedores/${id}`); }

  // Catálogo (RF-022)
  produtos(id: number) { return this.http.get<Page<ProdutoFornecedor>>(`${this.url}/fornecedores/${id}/produtos`, { params: params({ size: 200 }) }); }
  adicionarProduto(id: number, p: { ingredienteId: number; preco: number; unidadeVenda: string }) {
    return this.http.post<ProdutoFornecedor>(`${this.url}/fornecedores/${id}/produtos`, p);
  }
  atualizarProduto(id: number, produtoId: number, p: { ingredienteId: number; preco: number; unidadeVenda: string }) {
    return this.http.put<ProdutoFornecedor>(`${this.url}/fornecedores/${id}/produtos/${produtoId}`, p);
  }
  removerProduto(id: number, produtoId: number) { return this.http.delete<void>(`${this.url}/fornecedores/${id}/produtos/${produtoId}`); }

  // Cotação (RF-023)
  cotacao(ingredienteId: number) { return this.http.get<Page<Cotacao>>(`${this.url}/cotacao/${ingredienteId}`, { params: params({ size: 50 }) }); }
}
