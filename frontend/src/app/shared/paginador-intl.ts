import { MatPaginatorIntl } from '@angular/material/paginator';

/** Textos do paginador em português. */
export function paginadorPtBr(): MatPaginatorIntl {
  const intl = new MatPaginatorIntl();
  intl.itemsPerPageLabel = 'Por página';
  intl.nextPageLabel = 'Próxima página';
  intl.previousPageLabel = 'Página anterior';
  intl.firstPageLabel = 'Primeira página';
  intl.lastPageLabel = 'Última página';
  intl.getRangeLabel = (page, size, total) => {
    if (total === 0) return '0 de 0';
    const inicio = page * size + 1;
    return `${inicio}–${Math.min(inicio + size - 1, total)} de ${total}`;
  };
  return intl;
}
