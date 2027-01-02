import * as idioma from '../idioma';
import { codigoOn, codigoPode } from '../codigo';
import { atalhoOn, atalhoPode } from '../atalho';
import { avisosOn, avisosPode } from '../notificar';
import { state, STORE } from '../estado';
import { faceBusy, faceOn, faceSupported } from '../faceid';
import { CHV, CUR, esc, oculto, mTitulo } from '../util';

export const UP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
export const DOWN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

const ICONES = {
  tema: '<circle cx="12" cy="12" r="4"/><path d="M12 3v1.800M12 19.200V21M3 12h1.800M19.200 12H21M5.700 5.700l1.200 1.200M17.100 17.100l1.200 1.200M18.300 5.700l-1.200 1.200M6.900 17.100l-1.200 1.200"/>',
  idioma: '<circle cx="12" cy="12" r="8.800"/><path d="M3.200 12h17.600M12 3.200c5 5.500 5 12.100 0 17.600-5-5.500-5-12.100 0-17.600"/>',
  avisos: '<path d="M6 10a6 6 0 0 1 12 0c0 4.800 1.800 6.300 1.800 6.300H4.200S6 14.800 6 10M10 19.700a2.200 2.200 0 0 0 4 0"/>',
  rosto: '<path d="M4 8.500V6.500A2.500 2.500 0 0 1 6.500 4h2M15.500 4h2A2.500 2.500 0 0 1 20 6.500v2M20 15.500v2a2.500 2.500 0 0 1-2.500 2.500h-2M8.500 20h-2A2.500 2.500 0 0 1 4 17.500v-2M9 9.500V11M15 9.500V11M12.200 9.500v3.200h-.9M9.300 15.200c1.700 1.200 3.700 1.200 5.400 0"/>',
  codigo: '<circle cx="8" cy="15.500" r="4.500"/><path d="M11.300 12.200 20 3.500M16.500 7l3 3"/>',
  aparelhos: '<rect x="7" y="3" width="10" height="18" rx="2.800"/><path d="M11 18h2"/>',
  csv: '<rect x="4" y="3.500" width="16" height="17" rx="3"/><path d="M4 9h16M4 14.700h16M10.500 9v11.500"/>',
  pdf: '<path d="M13.500 3.500H7A2.500 2.500 0 0 0 4.500 6v12A2.500 2.500 0 0 0 7 20.500h10a2.500 2.500 0 0 0 2.500-2.500V9.500zM13.500 3.500v6h6M8.500 13.500h7M8.500 16.700h4.500"/>',
  backup: '<path d="M7.200 18.500a4.300 4.300 0 0 1-.5-8.600 5.700 5.700 0 0 1 11-.4 4.500 4.500 0 0 1-.4 9M12 20.500v-8M9 15.200l3-3 3 3"/>',
  restaurar: '<path d="M4 5v4.500h4.500M4.300 9.500A8.300 8.300 0 1 1 3.700 13M12 8v4.300l2.800 1.700"/>',
  removidas: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.9 11.300a2 2 0 0 0 2 1.900h5.200a2 2 0 0 0 2-1.900L17.500 7M10.200 11v5M13.800 11v5"/>',
  siri: '<path d="M12 3.500a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3M6 11.500a6 6 0 0 0 12 0M12 17.500v3M9 20.500h6"/>',
  olho: '<path d="M3 12s3.300-6 9-6 9 6 9 6-3.300 6-9 6-9-6-9-6"/><circle cx="12" cy="12" r="2.800"/>',
  sair: '<path d="M14 4.500H7A2.500 2.500 0 0 0 4.500 7v10A2.500 2.500 0 0 0 7 19.500h7M10.500 12h10M17 8.500l3.500 3.500-3.500 3.500"/>'
};
type Icone = keyof typeof ICONES;
const icone = (k: Icone): string => '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONES[k] + '</svg>';
const linha = (ic: Icone, label: string, right: string): string => '<div class="cf-r">' + icone(ic) + '<span class="cf-l">' + label + '</span>' + right + '</div>';
const link = (ic: Icone, act: string, label: string, value = ''): string => '<button type="button" class="cf-r" data-act="' + act + '">' + icone(ic) + '<span class="cf-l">' + label + '</span>' + (value ? '<span class="cf-v num">' + value + '</span>' : '') + CHV + '</button>';
const chave = (ic: Icone, act: string, label: string, on: boolean, off = false): string => linha(ic, label, '<button type="button" class="sw" role="switch" aria-label="' + label + '" aria-checked="' + on + '" data-act="' + act + '"' + (off ? ' disabled' : '') + '><i></i></button>');
const escolha = (act: string, label: string, ops: Array<[string, string]>, atual: string, fixo = false): string => '<div class="seg" role="group" aria-label="' + label + '"' + (fixo ? ' translate="no"' : '') + '>' + ops.map(([id, nome]) => '<button type="button" data-act="' + act + '" data-id="' + id + '" aria-pressed="' + (id === atual) + '">' + nome + '</button>').join('') + '</div>';
const grupo = (nome: string, linhas: string[]): string => '<section class="cf-g"><h3>' + nome + '</h3>' + linhas.join('') + '</section>';
const removidas = (): number => Object.keys(STORE.hidden || {}).length + Object.keys(STORE.hideKeys || {}).length + Object.keys(STORE.fixedHidden || {}).length;

export function viewConfig(): string {
  const tema = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light', n = removidas();
  return '<div class="cfg"><h2 class="cf-h">Configurações</h2>' +
    grupo('Geral', [
      linha('tema', 'Tema', escolha('set-theme', 'Tema', [['light', 'Claro'], ['dark', 'Escuro']], tema)),
      linha('idioma', 'Idioma', escolha('set-lang', 'Idioma', [['pt', 'PT'], ['en', 'EN']], idioma.get(), true)),
      ...(avisosPode ? [chave('avisos', 'avisos', 'Notificações', avisosOn)] : []),
      ...(atalhoPode ? [link('siri', 'atalho', 'Siri e Apple Pay', atalhoOn ? 'Ligado' : '')] : [])
    ]) +
    grupo('Segurança', [
      chave('olho', 'ocultar', 'Esconder valores', oculto),
      chave('rosto', faceOn ? 'face-disable' : 'face-enable', 'Face ID', faceOn, faceBusy || !faceSupported()),
      chave('codigo', 'codigo', 'Código ao entrar', codigoOn, !codigoPode),
      link('aparelhos', 'aparelhos', 'Aparelhos conectados')
    ]) +
    grupo('Seus dados', [
      link('pdf', 'report-pdf', 'Relatório em PDF', esc(mTitulo(state.month > CUR ? CUR : state.month))),
      link('csv', 'export-csv', 'Exportar CSV'),
      link('backup', 'backup', 'Fazer backup'),
      link('restaurar', 'restore-backup', 'Restaurar backup'),
      ...(n ? [link('removidas', 'removed', 'Transações removidas', String(n))] : [])
    ]) +
    '<section class="cf-g"><button type="button" class="cf-r cf-out" data-act="logout">' + icone('sair') + '<span class="cf-l">Sair</span></button></section>' +
    '<input type="file" id="backupFile" accept="application/json,.json" hidden></div>';
}
