import type { Destaque } from '../tipos';
import * as idioma from '../idioma';
import { ACCENTS, lookNow } from '../aparencia';
import { logosOn } from '../blocos';
import { agoText, offlineOn, syncing } from '../dados';
import { budgetValue, catsList, DATA, invCfg, investTotals, plannedMonthly, savedTotal, STORE } from '../estado';
import { codigoOn, codigoPode } from '../codigo';
import { faceBusy, faceOn, faceSupported } from '../faceid';
import { pct2 } from './invest';
import { BRL, CHV, esc } from '../util';

export const UP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
export const DOWN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

const CFG = {
  lang: ['#0A84FF', '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.500 2.600 3.800 5.600 3.800 9s-1.300 6.400-3.800 9c-2.500-2.600-3.800-5.600-3.800-9S9.500 5.600 12 3z"/>'],
  theme: ['#5E5CE6', '<path d="M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z"/>'],
  color: ['#FF375F', '<path d="M12 3s6.500 6.800 6.500 11.200a6.500 6.500 0 0 1-13 0C5.500 9.800 12 3 12 3z"/>'],
  logos: ['#FF9F0A', '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'],
  face: ['#30B15A', '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 10v1.500M15 10v1.500M9 15.500c1.800 1.500 4.200 1.500 6 0"/>'],
  codigo: ['#5E5CE6', '<rect x="3" y="7" width="18" height="10" rx="3"/><path d="M7.500 12h.01M12 12h.01M16.500 12h.01"/>'],
  aparelhos: ['#0A84FF', '<rect x="3" y="5" width="13" height="10" rx="2"/><path d="M2 19h11"/><rect x="16" y="9" width="6" height="11" rx="1.500"/>'],
  offline: ['#8E8E93', '<path d="M4 4l16 16M8.500 8.200A6 6 0 0 0 6.500 18H17M11 6.200a6 6 0 0 1 6.600 4.800A4 4 0 0 1 20 17"/>'],
  budget: ['#0A84FF', '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 14.500h1.500"/>'],
  pig: ['#FF6482', '<path d="M12 5v14M8 8.500c0-1.800 1.800-2.500 4-2.500s4 1 4 2.700C16 12.500 8 11 8 15c0 1.800 1.800 3 4 3s4-1 4-2.800"/>'],
  rate: ['#30B15A', '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>'],
  save: ['#32ADE6', '<path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M5 20h14"/>'],
  cats: ['#8F7BE0', '<path d="M4 6h16M4 12h10M4 18h6"/>'],
  sync: ['#0A84FF', '<path d="M20 11a8 8 0 0 0-14.500-4.500M4 4v4h4M4 13a8 8 0 0 0 14.500 4.500M20 20v-4h-4"/>'],
  csv: ['#30B15A', '<path d="M12 15V4M7.500 8.500 12 4l4.500 4.500M5 15v4h14v-4"/>'],
  backup: ['#5E5CE6', '<path d="M5 8h14v11H5zM4 4h16v4H4zM10 12h4"/>'],
  restore: ['#FF9F0A', '<path d="M4 12a8 8 0 1 0 2.500-5.800L4 8.500M4 4v4.500h4.500M12 8v4.500l3 1.800"/>'],
  trash: ['#8E8E93', '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13"/>']
};
type Icone = keyof typeof CFG;

const cfgIcon = (k: Icone): string => '<i class="cf-i" style="background:' + CFG[k][0] + '"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + CFG[k][1] + '</svg></i>';
const cfgRow = (k: Icone, label: string, right: string): string => '<div class="cf-r">' + cfgIcon(k) + '<span class="cf-l">' + label + '</span>' + right + '</div>';
const cfgLink = (k: Icone, act: string, label: string, value = ''): string => '<button type="button" class="cf-r" data-act="' + act + '">' + cfgIcon(k) + '<span class="cf-l">' + label + '</span>' + (value ? '<span class="cf-v num">' + value + '</span>' : '') + CHV + '</button>';
const cfgSwitch = (k: Icone, act: string, label: string, on: boolean, off = false): string => cfgRow(k, label, '<button type="button" class="sw" role="switch" aria-label="' + label + '" aria-checked="' + !!on + '" data-act="' + act + '"' + (off ? ' disabled' : '') + '><i></i></button>');
const cfgSeg = (act: string, label: string, opts: Array<[string, string]>, cur: string): string => '<div class="seg" role="group" aria-label="' + label + '">' + opts.map(([id, l]) => '<button type="button" data-act="' + act + '" data-id="' + id + '" aria-pressed="' + (id === cur) + '">' + l + '</button>').join('') + '</div>';
const removedCount = (): number => Object.keys(STORE.hidden || {}).length + Object.keys(STORE.hideKeys || {}).length + Object.keys(STORE.fixedHidden || {}).length;
export function viewConfig(): string {
  const meta = DATA.meta || {}, dark = document.documentElement.dataset.theme === 'dark', accent = lookNow().accent;
  const group = (title: string, rows: string[]): string => '<section class="cf-g"><h3>' + title + '</h3><div class="cf-c">' + rows.join('') + '</div></section>';
  const dots = '<div class="cf-dots" role="group" aria-label="Cor de destaque">' + (Object.keys(ACCENTS) as Destaque[]).map((k) => '<button type="button" data-act="set-accent" data-id="' + k + '" aria-label="' + ACCENTS[k].n + '" aria-pressed="' + (accent === k) + '" style="--c:' + ACCENTS[k].c + '"></button>').join('') + '</div>';
  const cof = investTotals().cofrinho, n = removedCount();
  return '<div class="page-h"><h2>Configurações</h2></div><div class="cfg">' +
    group('Preferências', [
      cfgRow('lang', 'Idioma', '<div translate="no">' + cfgSeg('set-lang', 'Idioma', [['pt', 'PT'], ['en', 'EN']], idioma.get()) + '</div>'),
      cfgRow('theme', 'Tema', cfgSeg('set-theme', 'Tema', [['light', 'Claro'], ['dark', 'Escuro']], dark ? 'dark' : 'light')),
      cfgRow('color', 'Cor de destaque', dots),
      cfgSwitch('logos', 'toggle-logos', 'Logos dos serviços', logosOn())
    ]) +
    group('Orçamento', [
      cfgLink('budget', 'budget', 'Orçamento mensal', BRL(budgetValue())),
      cof != null ? cfgRow('pig', 'Cofrinho', '<span class="cf-v num end">' + BRL(cof) + '</span>') : cfgLink('pig', 'cofrinho', 'Cofrinho', BRL(savedTotal())),
      cfgLink('save', 'aporte', 'Guardar por mês', BRL(plannedMonthly().v)),
      cfgLink('rate', 'rate', 'Rendimento ao ano', pct2(invCfg().rate)),
      cfgLink('cats', 'manage-cats', 'Categorias', String(catsList().length))
    ]) +
    group('Acesso', [
      cfgSwitch('face', faceOn ? 'face-disable' : 'face-enable', 'Face ID', faceOn, faceBusy || !faceSupported()),
      cfgSwitch('codigo', 'codigo', 'Código ao entrar', codigoOn, !codigoPode),
      cfgSwitch('offline', 'toggle-offline', 'Ver sem internet', offlineOn()),
      cfgLink('aparelhos', 'aparelhos', 'Aparelhos conectados')
    ]) +
    group('Dados', [
      cfgLink('sync', 'refresh', syncing ? 'Atualizando…' : 'Atualizar agora'),
      cfgLink('csv', 'export-csv', 'Exportar CSV'),
      cfgLink('backup', 'backup', 'Fazer backup'),
      cfgLink('restore', 'restore-backup', 'Restaurar backup')
    ].concat(n ? [cfgLink('trash', 'removed', 'Transações removidas', String(n))] : [])) +
    '<input type="file" id="backupFile" accept="application/json,.json" hidden><button type="button" class="cf-out" data-act="logout">Sair</button>' +
    '<p class="cf-f"><span>' + esc(agoText()) + '</span>' + (meta.consentExpiresAt ? '<span>Autorização do banco até ' + esc(meta.consentExpiresAt.split('-').reverse().join('/')) + '</span>' : '') + '</p></div>';
}
