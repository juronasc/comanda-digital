import { Injectable, computed, signal } from '@angular/core';

/** Contador de requisições em andamento. Alimenta a barra de carregamento global. */
@Injectable({ providedIn: 'root' })
export class LoadingService {
  private pendentes = signal(0);
  readonly carregando = computed(() => this.pendentes() > 0);

  inicio() { this.pendentes.update((n) => n + 1); }
  fim() { this.pendentes.update((n) => Math.max(0, n - 1)); }
}
