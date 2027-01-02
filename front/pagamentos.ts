import type { Account, Mapa, Tx } from './tipos';
import { strip } from './conversa';

const EMISSORES: Array<[string, RegExp]> = [
  ['itau', /\bita(?:u|ucard)\w*\b/], ['nubank', /\bnubank\b|\bnu pagamentos\b/], ['bradesco', /\bbradesc\w*\b/], ['santander', /\bsantander\b/], ['banco do brasil', /\bbanco do brasil\b|\bbb\b/], ['caixa', /\bcaixa\b/],
  ['inter', /\binter\b/], ['c6 bank', /\bc6\b/], ['mercado pago', /\bmercado ?pago\b/], ['picpay', /\bpicpay\b/], ['pagbank', /\bpagbank\b|\bpagseguro\b/], ['sicredi', /\bsicredi\b/], ['sicoob', /\bsicoob\b/]
];
const DE_PAGAR = /\b(?:pagamentos?|pagto|pgto|pag|pago|boletos?|bol|debito|deb|credito|cred|cartao|cartoes|card|automatico|aut|eletron\w*|cobranca|titulo|tit|fatura|conta|banco|unibanco|holding|multiplo|visa|master\w*|elo|amex|gold|black|platinum|click|uniclass|personnalite|internacional|int|agendad\w*|s\.?\/?a\.?|de|do|da)\b|[\d*./-]+/g;
const NAO_E = /emprest|financ|segur|tarifa|\btar\b|juros|\biof\b|consorc|capitaliz|previd|invest|anuidade|\bpix\b/;
const dias = (a: string, b: string): number => Math.abs(Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 86400000;
const pertoDoVencimento = (data: string, vence: number): boolean => { const d = Math.abs(Number(data.slice(8)) - vence); return Math.min(d, 31 - d) <= 4; };

/**
 * Ids das saídas da conta que só pagam a fatura de um cartão conectado. As compras do cartão já contam uma a uma, então somar o pagamento contaria tudo duas vezes.
 * Vale quando o cartão registra a entrada do mesmo valor, quando o texto é só o nome do banco ou quando o banco do cartão cobra perto do vencimento.
 */
export function pagamentosDeFatura(txs: Tx[], contas: Account[], marcadas: Mapa<boolean> = {}): Set<string> {
  const cartoes = contas.filter((c) => c.kind === 'card'), temCartao = cartoes.length > 0 || txs.some((t) => t.account === 'card');
  const nomes = cartoes.map((c) => strip(c.bank || '')).filter(Boolean), conhecidos = EMISSORES.filter(([n]) => !nomes.length || nomes.includes(n)), emissores = (conhecidos.length ? conhecidos : EMISSORES).map(([, re]) => re);
  const vencimentos = cartoes.map((c) => Number(c.credit?.dueDate?.slice(8))).filter(Boolean), recebidos = txs.filter((t) => t.account === 'card' && t.dir === 'in' && t.kind === 'internal');
  return new Set(txs.filter((t) => {
    if (t.account !== 'bank' || t.kind !== 'expense') return false;
    if (marcadas[t.key] !== undefined) return marcadas[t.key];
    if (!temCartao) return false;
    if (recebidos.some((r) => Math.abs(r.amount - t.amount) < 0.005 && dias(r.date, t.date) <= 5)) return true;
    const d = strip(t.desc), banco = emissores.find((re) => re.test(d));
    if (!banco || NAO_E.test(d)) return false;
    return !d.replace(banco, ' ').replace(DE_PAGAR, ' ').trim() || (t.amount >= 50 && vencimentos.some((v) => pertoDoVencimento(t.date, v)));
  }).map((t) => t.id));
}
