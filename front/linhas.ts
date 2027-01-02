import { esc } from './util';

/** A linha comum das listas: ícone, nome, uma informação curta e o valor. */
export const linha = (icone: string, nome: string, info: string, valor: string, ato = '', classe = ''): string => {
  const dentro = icone + '<span class="ln-t"><b translate="no">' + esc(nome) + '</b><small>' + info + '</small></span><b class="ln-v num">' + valor + '</b>';
  return ato ? '<button type="button" class="ln' + classe + '" ' + ato + '>' + dentro + '</button>' : '<div class="ln' + classe + '">' + dentro + '</div>';
};
/** Um anel que enche até `p` por cento, com o número no meio. */
export const anel = (p: number, cor: string): string => '<span class="an" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20.5"/><circle cx="24" cy="24" r="20.5" pathLength="100" stroke-dasharray="' + Math.min(100, Math.max(0, p)).toFixed(1) + ' 100" style="stroke:' + cor + '"/></svg><em>' + Math.round(Math.min(100, p)) + '%</em></span>';
