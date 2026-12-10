import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Perfil } from '../core/models';
import { AuthService } from '../core/services/auth.service';
import { EstoqueService } from '../core/admin/estoque.service';
import { LoadingBarComponent, RotuloPipe } from '../shared/ui';

interface ItemMenu { rota: string; icone: string; rotulo: string; perfis: Perfil[]; alerta?: boolean; }

/** Painel da equipe. O menu mostra só o que o perfil pode acessar (RF-040/RF-043). */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LoadingBarComponent, RotuloPipe],
  styleUrl: './admin-layout.component.scss',
  template: `
    <app-loading-bar />
    <header class="topo">
      <div class="container topo-inner">
        <a routerLink="/admin" class="marca">
          <span class="marca-icone"><span class="icon">chef_hat</span></span>
          <span>
            <span class="marca-nome serif">Nonna's Kitchen</span>
            <span class="marca-sub">Painel da cozinha</span>
          </span>
        </a>
        <div class="flex">
          <a routerLink="/" class="btn btn-ghost btn-sm"><span class="icon sm">storefront</span><span class="esconde-mobile">Ver cardápio</span></a>
          @if (auth.usuario(); as u) {
            <div class="usuario esconde-mobile"><strong>{{ u.nome }}</strong><span>{{ u.perfil | rotulo: 'perfil' }}</span></div>
          }
          <button class="btn btn-ghost btn-icon" (click)="auth.logout()" title="Sair" aria-label="Sair"><span class="icon">logout</span></button>
        </div>
      </div>
      <nav class="container menu" aria-label="Menu do painel">
        @for (item of menu(); track item.rota) {
          <a [routerLink]="item.rota" routerLinkActive="ativo" class="menu-item">
            <span class="icon sm">{{ item.icone }}</span>{{ item.rotulo }}
            @if (item.alerta && alertas() > 0) {
              <span class="alerta" title="Ingredientes abaixo do mínimo">{{ alertas() }}</span>
            }
          </a>
        }
      </nav>
    </header>
    <main class="container page"><router-outlet /></main>
  `,
})
export class AdminLayoutComponent implements OnInit, OnDestroy {
  auth = inject(AuthService);
  private estoque = inject(EstoqueService);
  alertas = signal(0);
  private timer?: ReturnType<typeof setInterval>;

  private todos: ItemMenu[] = [
    { rota: 'dashboard', icone: 'monitoring', rotulo: 'Dashboard', perfis: ['ADMIN', 'GERENTE'] },
    { rota: 'cozinha', icone: 'skillet', rotulo: 'Cozinha', perfis: ['ADMIN', 'GERENTE', 'COZINHEIRO'] },
    { rota: 'pedidos', icone: 'receipt_long', rotulo: 'Pedidos', perfis: ['ADMIN', 'GERENTE', 'COZINHEIRO'] },
    { rota: 'pratos', icone: 'restaurant_menu', rotulo: 'Pratos', perfis: ['ADMIN', 'GERENTE'] },
    { rota: 'categorias', icone: 'category', rotulo: 'Categorias', perfis: ['ADMIN', 'GERENTE'] },
    { rota: 'ingredientes', icone: 'nutrition', rotulo: 'Ingredientes', perfis: ['ADMIN', 'GERENTE'] },
    { rota: 'estoque', icone: 'inventory_2', rotulo: 'Estoque', perfis: ['ADMIN', 'GERENTE'], alerta: true },
    { rota: 'fornecedores', icone: 'local_shipping', rotulo: 'Fornecedores', perfis: ['ADMIN', 'GERENTE'] },
    { rota: 'cotacao', icone: 'compare_arrows', rotulo: 'Cotação', perfis: ['ADMIN', 'GERENTE'] },
    { rota: 'compras', icone: 'shopping_basket', rotulo: 'Compras', perfis: ['ADMIN', 'GERENTE'] },
    { rota: 'usuarios', icone: 'group', rotulo: 'Usuários', perfis: ['ADMIN'] },
  ];
  menu = computed(() => this.todos.filter((i) => this.auth.temPerfil(...i.perfis)));

  ngOnInit() {
    // RF-032: badge vermelho no menu com a quantidade de ingredientes abaixo do mínimo
    if (this.auth.temPerfil('ADMIN', 'GERENTE')) {
      this.carregarAlertas();
      this.timer = setInterval(() => this.carregarAlertas(), 60_000);
    }
  }

  ngOnDestroy() { clearInterval(this.timer); }

  private carregarAlertas() {
    this.estoque.alertas(0, 1, true).subscribe({ next: (p) => this.alertas.set(p.totalElements), error: () => {} });
  }
}
