const DISCORD = /^https:\/\/(?:discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/;

/** Avisa no Discord sobre acessos. Não manda saldo, gasto nem IP, e uma falha aqui nunca impede o login. */
export async function avisar(texto: string): Promise<void> {
  const url = process.env.AVISO_WEBHOOK || '';
  if (!DISCORD.test(url)) return;
  const hora = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
  try {
    await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(3000), redirect: 'error',
      body: JSON.stringify({ content: '**Cora** · ' + texto + ' · ' + hora, allowed_mentions: { parse: [] } })
    });
  } catch (e) { return; }
}
