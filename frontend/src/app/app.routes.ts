import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards';
import { AuthService } from './core/services/auth.service';
import { PublicLayoutComponent } from './layout/public-layout.component';
import { AdminLayoutComponent } from './layout/admin-layout.component';

const EQUIPE = ['ADMIN', 'GERENTE', 'COZINHEIRO'];
const GESTAO = ['ADMIN', 'GERENTE'];

/**
 * Rotas (RF-043). As telas são carregadas sob demanda (loadComponent).
 * data.perfis = quem pode entrar; o roleGuard confere.
 */
export const routes: Routes = [
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      { path: '', title: "Nonna's Kitchen", loadComponent: () => import('./pages/public/cardapio.component').then((m) => m.CardapioComponent) },
      { path: 'prato/:id', loadComponent: () => import('./pages/public/prato-detalhe.component').then((m) => m.PratoDetalheComponent) },
      {
        path: '',
        canActivate: [authGuard, roleGuard],
        data: { perfis: ['CLIENTE'] },
        children: [
          { path: 'checkout', title: 'Revisar pedido', loadComponent: () => import('./pages/public/checkout.component').then((m) => m.CheckoutComponent) },
          { path: 'pagamento', title: 'Pagamento', loadComponent: () => import('./pages/public/pagamento.component').then((m) => m.PagamentoComponent) },
          { path: 'meus-pedidos', title: 'Meus pedidos', loadComponent: () => import('./pages/public/meus-pedidos.component').then((m) => m.MeusPedidosComponent) },
          { path: 'pedidos/:id', title: 'Acompanhar pedido', loadComponent: () => import('./pages/public/acompanhar.component').then((m) => m.AcompanharComponent) },
        ],
      },
    ],
  },
  { path: 'login', title: 'Entrar', loadComponent: () => import('./pages/public/login.component').then((m) => m.LoginComponent) },
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [authGuard, roleGuard],
    data: { perfis: EQUIPE },
    children: [
      { path: '', pathMatch: 'full', redirectTo: () => (inject(AuthService).perfil() === 'COZINHEIRO' ? 'cozinha' : 'dashboard') },
      { path: 'dashboard', title: 'Dashboard', canActivate: [roleGuard], data: { perfis: GESTAO }, loadComponent: () => import('./pages/admin/dashboard.component').then((m) => m.DashboardComponent) },
      { path: 'cozinha', title: 'Cozinha', loadComponent: () => import('./pages/admin/cozinha.component').then((m) => m.CozinhaComponent) },
      { path: 'pedidos', title: 'Pedidos', loadComponent: () => import('./pages/admin/pedidos.component').then((m) => m.PedidosComponent) },
      { path: 'pedidos/:id', title: 'Pedido', loadComponent: () => import('./pages/admin/pedido-detalhe.component').then((m) => m.PedidoDetalheComponent) },
      {
        path: '',
        canActivate: [roleGuard],
        data: { perfis: GESTAO },
        children: [
          { path: 'categorias', title: 'Categorias', loadComponent: () => import('./pages/admin/categorias.component').then((m) => m.CategoriasComponent) },
          { path: 'pratos', title: 'Pratos', loadComponent: () => import('./pages/admin/pratos.component').then((m) => m.PratosComponent) },
          { path: 'pratos/:id/ficha', title: 'Ficha técnica', loadComponent: () => import('./pages/admin/ficha.component').then((m) => m.FichaComponent) },
          { path: 'ingredientes', title: 'Ingredientes', loadComponent: () => import('./pages/admin/ingredientes.component').then((m) => m.IngredientesComponent) },
          { path: 'estoque', title: 'Estoque', loadComponent: () => import('./pages/admin/estoque.component').then((m) => m.EstoqueComponent) },
          { path: 'fornecedores', title: 'Fornecedores', loadComponent: () => import('./pages/admin/fornecedores.component').then((m) => m.FornecedoresComponent) },
          { path: 'fornecedores/:id', title: 'Fornecedor', loadComponent: () => import('./pages/admin/fornecedor-detalhe.component').then((m) => m.FornecedorDetalheComponent) },
          { path: 'cotacao', title: 'Cotação', loadComponent: () => import('./pages/admin/cotacao.component').then((m) => m.CotacaoComponent) },
          { path: 'compras', title: 'Compras', loadComponent: () => import('./pages/admin/compras.component').then((m) => m.ComprasComponent) },
          { path: 'compras/:id', title: 'Pedido de compra', loadComponent: () => import('./pages/admin/compra-form.component').then((m) => m.CompraFormComponent) },
        ],
      },
      { path: 'usuarios', title: 'Usuários', canActivate: [roleGuard], data: { perfis: ['ADMIN'] }, loadComponent: () => import('./pages/admin/usuarios.component').then((m) => m.UsuariosComponent) },
    ],
  },
  { path: '**', redirectTo: '' },
];
