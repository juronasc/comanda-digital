import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { mensagemErro } from '../../shared/http-utils';
import { LoadingBarComponent } from '../../shared/ui';

/**
 * RF-004 (cadastro), RF-005 (login do cliente) e RF-038 (login de todos os perfis).
 * Depois do login: volta para onde estava (ex.: checkout) ou vai para a tela inicial do perfil.
 */
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, LoadingBarComponent],
  styleUrl: './login.component.scss',
  template: `
    <app-loading-bar />
    <div class="fundo">
      <div class="caixa">
        <div class="card flush">
          <div class="cabecalho">
            <span class="logo"><span class="icon lg">chef_hat</span></span>
            <h1 class="serif">Nonna's Kitchen</h1>
            <p>{{ aba() === 'entrar' ? 'Entre para fazer seu pedido' : 'Crie sua conta em 1 minuto' }}</p>
          </div>
          <div class="corpo">
            <div class="tabs abas">
              <button class="tab" [class.active]="aba() === 'entrar'" (click)="aba.set('entrar'); erro.set('')">Entrar</button>
              <button class="tab" [class.active]="aba() === 'cadastrar'" (click)="aba.set('cadastrar'); erro.set('')">Criar conta</button>
            </div>

            @if (erro()) {
              <div class="banner banner-danger mb-2 small"><span class="icon">error</span><span>{{ erro() }}</span></div>
            }

            @if (aba() === 'entrar') {
              <form [formGroup]="formLogin" (ngSubmit)="entrar()">
                <div class="field">
                  <label for="email">Email</label>
                  <input id="email" class="input" type="email" formControlName="email" placeholder="seu@email.com" autocomplete="email" />
                </div>
                <div class="field">
                  <label for="senha">Senha</label>
                  <input id="senha" class="input" type="password" formControlName="senha" placeholder="Sua senha" autocomplete="current-password" />
                </div>
                <button class="btn btn-primary btn-lg btn-block" [disabled]="enviando()">
                  @if (enviando()) { <span class="spinner white"></span> } Entrar
                </button>
              </form>
            } @else {
              <form [formGroup]="formCadastro" (ngSubmit)="cadastrar()">
                <div class="field">
                  <label for="nome">Nome completo</label>
                  <input id="nome" class="input" formControlName="nome" autocomplete="name" />
                </div>
                <div class="field">
                  <label for="cemail">Email</label>
                  <input id="cemail" class="input" type="email" formControlName="email" autocomplete="email" />
                  @if (formCadastro.controls.email.touched && formCadastro.controls.email.invalid) { <span class="err">Informe um email válido</span> }
                </div>
                <div class="form-row">
                  <div class="field">
                    <label for="csenha">Senha</label>
                    <input id="csenha" class="input" type="password" formControlName="senha" autocomplete="new-password" />
                    <span class="hint">Mínimo de 6 caracteres</span>
                  </div>
                  <div class="field">
                    <label for="tel">Telefone</label>
                    <input id="tel" class="input" formControlName="telefone" placeholder="(11) 99999-9999" autocomplete="tel" />
                  </div>
                </div>
                <div class="field">
                  <label for="end">Endereço de entrega</label>
                  <input id="end" class="input" formControlName="endereco" placeholder="Rua, número, complemento, bairro" autocomplete="street-address" />
                </div>
                <button class="btn btn-primary btn-lg btn-block" [disabled]="enviando()">
                  @if (enviando()) { <span class="spinner white"></span> } Criar conta
                </button>
              </form>
            }
          </div>
        </div>
        <a routerLink="/" class="voltar"><span class="icon sm">arrow_back</span>Voltar para o cardápio</a>
        <div class="dica">
          <strong>Contas de teste</strong> (senha <code>senha123</code>): cliente&#64;email.com, cozinheiro&#64;email.com, gerente&#64;email.com, admin&#64;email.com
        </div>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);

  aba = signal<'entrar' | 'cadastrar'>('entrar');
  enviando = signal(false);
  erro = signal('');

  formLogin = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    senha: ['', Validators.required],
  });

  formCadastro = this.fb.nonNullable.group({
    nome: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    senha: ['', [Validators.required, Validators.minLength(6)]],
    telefone: ['', Validators.required],
    endereco: ['', Validators.required],
  });

  entrar() {
    if (this.formLogin.invalid) { this.formLogin.markAllAsTouched(); this.erro.set('Preencha email e senha'); return; }
    const { email, senha } = this.formLogin.getRawValue();
    this.executar(this.auth.login(email, senha), 'Bem-vindo de volta!');
  }

  cadastrar() {
    if (this.formCadastro.invalid) { this.formCadastro.markAllAsTouched(); this.erro.set('Preencha todos os campos (senha com pelo menos 6 caracteres)'); return; }
    this.executar(this.auth.cadastrar(this.formCadastro.getRawValue()), 'Conta criada!');
  }

  private executar(obs: ReturnType<AuthService['login']>, msg: string) {
    this.enviando.set(true);
    this.erro.set('');
    obs.subscribe({
      next: (r) => {
        this.enviando.set(false);
        this.toast.sucesso(`${msg} Olá, ${r.usuario.nome.split(' ')[0]}.`);
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        const podeVoltar = returnUrl && (r.usuario.perfil === 'CLIENTE' ? !returnUrl.startsWith('/admin') : true);
        this.router.navigateByUrl(podeVoltar ? returnUrl! : this.auth.rotaInicial());
      },
      error: (e) => { this.enviando.set(false); this.erro.set(mensagemErro(e)); },
    });
  }
}
