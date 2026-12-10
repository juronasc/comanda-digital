import { FaixaFoodCost } from '../../core/models';

/** Mesma regra do backend (RF-013): verde <= 30%, amarelo até 35%, vermelho acima. Usada só para colorir. */
export function FichaTecnicaFaixa(fc: number): FaixaFoodCost {
  return fc <= 30 ? 'VERDE' : fc <= 35 ? 'AMARELO' : 'VERMELHO';
}
