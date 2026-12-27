import * as idioma from '../idioma';
import { codigoOn, codigoPode } from '../codigo';
import { offlineOn } from '../dados';
import { avisosOn, avisosPode } from '../notificar';
import { STORE } from '../estado';
import { faceBusy, faceOn, faceSupported } from '../faceid';
import { CHV } from '../util';

export const UP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
export const DOWN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

export type Secao = '' | 'seguranca' | 'dados';
export let secao: Secao = '';
export const abrirSecao = (s: Secao): void => { secao = s; };
export const tituloConfig = (): string => ({ '': 'Configurações', seguranca: 'Segurança', dados: 'Dados' })[secao];

const ICONES = {
  idioma: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c2.400 2.400 3.600 5.300 3.600 8.500s-1.200 6.100-3.600 8.500c-2.400-2.400-3.600-5.300-3.600-8.500s1.200-6.100 3.600-8.500z"/>',
  seguranca: '<path d="M12 3l7.500 3v5.500c0 4.500-3 7.700-7.500 9.500-4.500-1.800-7.500-5-7.500-9.500V6z"/>',
  avisos: '<path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4S6 15 6 10zM10 20a2.200 2.200 0 0 0 4 0"/>',
  dados: '<ellipse cx="12" cy="6" rx="7.500" ry="3"/><path d="M4.500 6v12c0 1.700 3.400 3 7.500 3s7.500-1.300 7.500-3V6M4.500 12c0 1.700 3.400 3 7.500 3s7.500-1.300 7.500-3"/>'
};
const icone = (k: keyof typeof ICONES): string => '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONES[k] + '</svg>';
const linha = (label: string, right: string, ic = ''): string => '<div class="cf-r">' + ic + '<span class="cf-l">' + label + '</span>' + right + '</div>';
const link = (attr: string, label: string, value = '', ic = ''): string => '<button type="button" class="cf-r" ' + attr + '>' + ic + '<span class="cf-l">' + label + '</span>' + (value ? '<span class="cf-v num">' + value + '</span>' : '') + CHV + '</button>';
const chave = (act: string, label: string, on: boolean, off = false, ic = ''): string => linha(label, '<button type="button" class="sw" role="switch" aria-label="' + label + '" aria-checked="' + on + '" data-act="' + act + '"' + (off ? ' disabled' : '') + '><i></i></button>', ic);
const cartao = (rows: string[]): string => '<div class="cf-c">' + rows.join('') + '</div>';
const removidas = (): number => Object.keys(STORE.hidden || {}).length + Object.keys(STORE.hideKeys || {}).length + Object.keys(STORE.fixedHidden || {}).length;

function inicio(): string {
  const escuro = document.documentElement.dataset.theme === 'dark', lingua = idioma.get();
  const tema = (id: string, label: string, on: boolean): string => '<button type="button" class="cf-t ' + id + '" data-act="set-theme" data-id="' + id + '" aria-pressed="' + on + '"><i></i><i></i><span>' + label + '</span></button>';
  const linguas = '<div class="seg" role="group" aria-label="Idioma" translate="no">' + ['pt', 'en'].map((id) => '<button type="button" data-act="set-lang" data-id="' + id + '" aria-pressed="' + (id === lingua) + '">' + id.toUpperCase() + '</button>').join('') + '</div>';
  return '<div class="cf-ts" role="group" aria-label="Tema">' + tema('light', 'Claro', !escuro) + tema('dark', 'Escuro', escuro) + '</div>' +
    cartao([linha('Idioma', linguas, icone('idioma')), ...(avisosPode ? [chave('avisos', 'Notificações', avisosOn, false, icone('avisos'))] : []), link('data-act="cfg" data-id="seguranca"', 'Segurança', '', icone('seguranca')), link('data-act="cfg" data-id="dados"', 'Dados', '', icone('dados'))]) +
    '<button type="button" class="cf-out" data-act="logout">Sair</button>';
}
function seguranca(): string {
  return cartao([
    chave(faceOn ? 'face-disable' : 'face-enable', 'Face ID', faceOn, faceBusy || !faceSupported()),
    chave('codigo', 'Código ao entrar', codigoOn, !codigoPode),
    chave('toggle-offline', 'Ver sem internet', offlineOn()),
    link('data-act="aparelhos"', 'Aparelhos conectados')
  ]);
}
function dados(): string {
  const n = removidas();
  return cartao([
    link('data-act="export-csv"', 'Exportar CSV'),
    link('data-act="backup"', 'Fazer backup'),
    link('data-act="restore-backup"', 'Restaurar backup')
  ].concat(n ? [link('data-act="removed"', 'Transações removidas', String(n))] : [])) + '<input type="file" id="backupFile" accept="application/json,.json" hidden>';
}
export const viewConfig = (): string => '<div class="cfg">' + { '': inicio, seguranca, dados }[secao]() + '</div>';
