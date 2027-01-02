import { spawn } from 'child_process';

const PORT = 3791;
const BASE = 'http://localhost:' + PORT;
const HOJE = '2026-12-23T15:00:00';

async function waitUp(): Promise<void> {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(BASE)).ok) return; } catch (e) {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('servidor não subiu');
}
function check(ok: boolean, msg: string): void {
  console.log((ok ? 'ok   ' : 'FALHA ') + msg);
  if (!ok) process.exitCode = 1;
}

async function main(): Promise<void> {
  const srv = spawn(process.execPath, ['--import', 'tsx', 'scripts/dev-server.ts'], { env: { ...process.env, PORT: String(PORT), DEMO: '1', DEMO_HOJE: HOJE, APP_PASSWORD: 'demo-1234' }, stdio: 'ignore' });
  try {
    await waitUp();
    const browser = await (await import('playwright'))[process.env.NAVEGADOR === 'webkit' ? 'webkit' : 'chromium'].launch();
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, serviceWorkers: process.env.NAVEGADOR === 'webkit' ? 'block' : 'allow' })).newPage();
    await page.clock.setFixedTime(new Date(HOJE));
    const erros: string[] = [];
    page.on('pageerror', (e: Error) => erros.push(e.message));

    await page.goto(BASE);
    await page.fill('#pw', 'wrong-password');
    await page.click('#loginBtn');
    await page.waitForTimeout(500);
    check(await page.locator('.dash').count() === 0, 'senha errada não entra');

    await page.fill('#pw', 'demo-1234');
    await page.click('#loginBtn');
    await page.waitForSelector('.dash');
    const inicio = await page.locator('.dash').innerText();
    check(/pode gastar/i.test(inicio), 'Início mostra quanto pode gastar');
    await page.click('.h-bell'); await page.waitForSelector('#sheetB:not([hidden])');
    check(/subiu \d+%/.test(await page.locator('#sheetB').innerText()), 'Avisos mostram o reajuste da assinatura');
    await page.keyboard.press('Escape');

    await page.click('.dock [data-tab=calendario]'); await page.click('.cal-top [data-act=all-tx]');
    await page.waitForSelector('button.tx');
    await page.locator('button.tx').filter({ hasText: /Mercado|Uber|Ração/ }).first().click();
    const sw = page.locator('button.sw[data-act=toggle-fixed]');
    await sw.waitFor();
    await sw.click();
    check(await sw.getAttribute('aria-checked') === 'true', 'marcar compra como gasto fixo');
    await page.keyboard.press('Escape');

    await page.click('.dock [data-tab=inicio]');
    await page.click('.h-bell'); await page.click('#sheetB [data-act=goto-uncat]');
    await page.waitForSelector('.tx');
    check(await page.locator('.tx .amber').count() > 0, 'botão Classificar abre as compras sem categoria');

    await page.click('.dock [data-tab=calendario]');
    await page.waitForSelector('.fcal .cd');
    await page.click('[data-act=cal-next]');
    await page.waitForSelector('.fl-p', { state: 'detached' });
    check(/conta/.test(await page.locator('.fcal .ftot').innerText()), 'calendário avança o mês e mostra o que vence');
    await page.click('.fcal .cd.has');
    await page.waitForSelector('.cpop.on');
    check(/R\$/.test(await page.locator('.cp-l').innerText()), 'calendário abre o balão do dia tocado');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.cpop', { state: 'detached' });
    await page.click('[data-act=cal-prev]');
    await page.waitForSelector('.fl-p', { state: 'detached' });
    check(/compra/.test(await page.locator('.fcal .ftot').innerText()), 'calendário volta ao mês atual com os gastos');
    const rola = await page.evaluate(() => { const l = document.querySelector('.cup-l') as HTMLElement, s = document.querySelector('#scroll') as HTMLElement; l.scrollTop = 200; s.scrollTop = 200; return [l.scrollTop, s.scrollTop]; });
    check(rola[0]! > 0 && rola[1] === 0, 'só a lista de compras rola, a página fica parada');

    await page.waitForSelector('body.dock-off');
    await page.waitForTimeout(500);
    check(!(await page.locator('.dock').isVisible()), 'a barra de baixo some ao descer o histórico');
    await page.evaluate(() => { document.querySelector('.cup-l')!.scrollTop = 150; });
    await page.waitForSelector('body:not(.dock-off)');
    check(true, 'a barra volta ao subir um pouco a lista');
    const intacto = await page.evaluate(() => { const a = document.querySelector('.fcal .sheet'); (document.querySelector('[data-act=cal-sort]') as HTMLElement).click(); return a === document.querySelector('.fcal .sheet'); });
    check(intacto && /Por valor/.test(await page.locator('[data-act=cal-sort]').innerText()), 'trocar a ordem mexe só na lista, sem recriar o calendário');

    await page.click('.dock [data-tab=penny]');
    await page.fill('#pnq', 'quanto gastei com os gatos?');
    await page.press('#pnq', 'Enter');
    await page.waitForSelector('.pt-r');
    check(await page.locator('.pt-r').count() > 1 && await page.locator('.pt-d').count() === 0, 'Penny mostra a tabela das compras da categoria, só deste mês');
    await page.fill('#pnq', 'quanto gastei com os gatos nos últimos 3 meses?');
    await page.press('#pnq', 'Enter');
    await page.waitForSelector('.pt-d');
    check(await page.locator('.pt-d').count() === 3, 'com o período escrito, a tabela separa por mês');
    await page.fill('#pnq', 'gastei 89 na shein');
    await page.press('#pnq', 'Enter');
    await page.waitForSelector('[data-act=undo-entry]');
    const resposta = await page.locator('.pn-msgs').innerText();
    check(/Shein/.test(resposta) && /Compras/.test(resposta), 'Penny registra um gasto escrito em texto livre');
    await page.click('[data-act=undo-entry]');
    check(/Lançamento desfeito/.test(await page.locator('.pn-msgs').innerText()), 'lançamento da Penny pode ser desfeito');

    const cupom = await page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 620; c.height = 560;
      const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, 620, 560); g.fillStyle = '#111'; g.font = '30px monospace';
      ['PADARIA PAO QUENTE', 'CNPJ 12.345.678/0001-90', 'CUPOM FISCAL', 'CAFE COM LEITE       6,50', 'PAO NA CHAPA         7,50', 'TOTAL R$            14,00', 'CARTAO DE DEBITO    14,00'].forEach((l, i) => g.fillText(l, 40, 70 + i * 66));
      return c.toDataURL('image/png').split(',')[1]!;
    });
    await page.setInputFiles('#receiptFile', { name: 'cupom.png', mimeType: 'image/png', buffer: Buffer.from(cupom, 'base64') });
    await page.waitForSelector('[data-act=rc-yes]', { timeout: 60000 });
    const lido = await page.locator('.pn-msgs').innerText();
    check(/Padaria/i.test(lido) && /14,00/.test(lido), 'foto do cupom é lida no aparelho');
    await page.click('[data-act=rc-yes]');
    check(await page.locator('[data-act=undo-entry]').count() === 1, 'cupom confirmado vira lançamento');
    await page.click('[data-act=undo-entry]');

    const pergunta = async (id: string): Promise<void> => { await page.click('.chip-t'); await page.click('.pm [data-id=' + id + ']'); };
    check(await page.locator('.chip-r .chip-q').count() <= 3, 'a Penny sugere no máximo três perguntas por vez');
    for (const [id, abre] of [['fixed', '[data-tab=fixos]'], ['saved', '[data-tab=invest]'], ['cats', '[data-act=manage-cats]']] as const) {
      await pergunta(id);
      await page.waitForSelector('.pn-msgs .pill-b' + abre);
    }
    check(true, 'Penny traz fixos, guardado e categorias');
    await pergunta('reg');
    await page.fill('#pnq', 'padaria'); await page.press('#pnq', 'Enter');
    await page.waitForFunction(() => /Faltou o valor/.test(document.querySelector('.pn-msgs')!.textContent!));
    await page.fill('#pnq', '30 na padaria, no Pix'); await page.press('#pnq', 'Enter');
    await page.waitForFunction(() => /Anotado\./.test(Array.from(document.querySelectorAll('.bp')).pop()!.textContent!));
    check(/Padaria.*30,00.*Pix/s.test(await page.locator('.pn-msgs .pc').last().innerText()), 'Penny registra um gasto sem precisar dizer "gastei"');
    await page.locator('[data-act=undo-entry]').last().click();
    const fala = async (frase: string, resposta: RegExp): Promise<boolean> => {
      await page.fill('#pnq', frase); await page.press('#pnq', 'Enter');
      await page.waitForTimeout(150);
      return resposta.test(await page.locator('.pn-msgs .bp').last().innerText());
    };
    check(await fala('quanto tenho na conta?', /fim do mês/), 'Penny responde o saldo');
    check(await fala('quanto vem na fatura?', /fatura/i) && await fala('quanto já gastei do mês que vem?', /já têm dono/) && await fala('retrospectiva', /Este foi o seu 2026/), 'Penny traz a fatura, os próximos meses e o ano');
    check(await fala('limite de 600 para alimentação', /limite de Alimentação agora é/), 'Penny define um limite por categoria');
    check(await fala('gastei 30 na padaria e 20 no uber', /Anotei 2 gastos/), 'dois gastos na mesma frase viram dois lançamentos');
    check(await fala('muda o uber para lazer', /Uber agora é Lazer/), 'Penny troca a categoria');
    check(await fala('dividi a padaria', /15,00, a sua parte de R\$\s30,00/), 'Penny divide uma compra');
    check(await fala('apaga a padaria', /Apaguei Padaria/), 'Penny apaga o que foi lançado');
    check(await fala('recebi 500 do meu pai', /Anotei a entrada/), 'Penny anota uma entrada');
    check(await fala('por que gastei mais esse mês?', /normal/) && await fala('onde posso economizar?', /Comece por|Nada fora/) && await fala('que dia da semana gasto mais?', /dia mais caro/), 'Penny compara, sugere cortes e acha o dia mais caro');
    check(await fala('quanto gastei com uber?', /compra/) && await fala('e em novembro?', /em novembro/), 'Penny entende a continuação da pergunta');
    await fala('dividi o jantar de 90 com a Bia', /Bia te deve/); await fala('quem me deve?', /Pix/);
    check(/Bia/.test(await page.locator('.pn-msgs .pc').last().innerText()), 'Penny guarda quem deve');
    await page.locator('[data-act=recebi]').last().click();
    check(await fala('quem me deve?', /Ninguém te deve/), 'dívida recebida sai da lista');
    check(await fala('dividi a pizza de 60 com a Bia e o Leo', /Bia e Leo te devem R\$\s20,00 cada/) && await fala('muda o valor da pizza para 90', /agora é R\$\s90,00/) && await fala('a Bia me pagou 10', /Ainda faltam R\$\s20,00/), 'divide entre várias pessoas, corrige o valor e abate pagamento parcial');
    check(await fala('compara dezembro com novembro', /que novembro/) && await fala('qual meu limite de alimentação?', /Ainda cabem|Já passou/) && await fala('gastos acima de 100', /compras? em dezembro/), 'Penny compara meses, responde o limite e filtra por valor');
    check(await fala('todo mês pago 90 de academia dia 10', /Anotei: Academia/) && await fala('desfaz', /voltei a última mudança/) && await fala('desfaz', /nada recente/), 'desfaz volta a última mudança, e só ela');
    check(await fala('a clínica veterinária vence dia 15', /vence todo dia 15/) && await fala('quando vence a clínica veterinária?', /dia 15/), 'o vencimento que a pessoa informa vale mais que o do pagamento');
    check(await fala('quanto gastei no cartão?', /compras/) && await fala('quanto recebi em novembro?', /entrada/) && await fala('média de gastos com mercado', /meses completos/), 'Penny soma por forma de pagamento, entradas e média');
    await fala('apaga a pizza', /Apaguei/);
    await fala('muda a netflix para lazer', /agora é Lazer/); await page.locator('[data-act=desfazer-fala]').click();
    check(/Desfeito/.test(await page.locator('.pn-msgs .bp').last().innerText()), 'dá para desfazer o que a Penny mudou');
    await pergunta('sim');
    await page.fill('[data-pv]', '2000');
    check(await page.locator('.pv-o .pt-r').count() === 4 && /12x R\$/.test(await page.locator('.pv-o').innerText()), 'Penny simula uma compra na conversa');
    await page.locator('[data-act=goto-sim]').last().click();
    check(await page.inputValue('#s-valor') === '2000', 'o valor segue para o simulador completo');
    await page.click('.dock [data-tab=inicio]');
    await page.click('.hh-v');
    check(!/\d,\d\d/.test(await page.locator('.dash').innerText()), 'um toque esconde todos os valores do Início');
    await page.click('.hh-v');
    await page.click('.h-av');
    await page.click('[data-act=set-lang][data-id=en]');
    check(/Security/.test(await page.locator('#view').innerText()), 'app troca para inglês');
    await page.click('[data-act=set-lang][data-id=pt]');
    check(/Segurança/.test(await page.locator('#view').innerText()), 'e volta para português');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=export-csv]')]);
    check(/\.csv$/.test(dl.suggestedFilename()), 'exporta CSV');
    const [rel] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=report-pdf]')]);
    check(/^cora-\d{4}-\d{2}\.pdf$/.test(rel.suggestedFilename()) && require('fs').readFileSync(await rel.path(), 'latin1').startsWith('%PDF-1.4'), 'faz o relatório do mês em PDF');

    const [bk] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('[data-act=backup]'); await page.click('#fSenha [type=submit]'); })()]);
    check(/^cora-backup-.*\.json$/.test(bk.suggestedFilename()), 'faz backup em JSON');
    const bkPath = await bk.path();
    const bkTxt = require('fs').readFileSync(bkPath, 'utf8');
    check(JSON.parse(bkTxt).app === 'cora', 'o backup é da Cora');

    await page.click('.dock [data-tab=inicio]');
    await page.click('.dock [data-tab=penny]'); await pergunta('saved'); await page.locator('.pn-msgs .pill-b[data-tab=invest]').last().click();
    await page.click('[data-act=goal]');
    await page.fill('#g-name', 'Viagem');
    await page.fill('#g-target', '3000');
    await page.fill('#g-saved', '600');
    await page.fill('#g-until', '2099-12');
    await page.click('#fGoal button[type=submit]');
    await page.waitForFunction(() => /guarde R\$/.test(document.body.innerText));
    check(/guarde R\$/.test(await page.locator('body').innerText()), 'meta com prazo mostra quanto guardar por mês');
    await page.click('.dock [data-tab=inicio]'); await page.click('.h-av');

    await page.route('**/api/aparelhos', (r) => r.fulfill({ json: r.request().method() === 'POST' ? { ok: true } : { aparelhos: [{ id: 'a'.repeat(22), nome: 'Mac · Chrome', visto: Date.now(), este: true, faceId: false }, { id: 'b'.repeat(22), nome: 'iPhone · Safari', visto: Date.now() - 864e5, este: false, faceId: true }] } }));
    await page.click('[data-act=aparelhos]');
    await page.waitForSelector('[data-act=encerrar-aparelho]');
    check(await page.locator('[data-act=encerrar-aparelho]').count() === 1, 'lista de aparelhos não deixa encerrar o próprio');
    await page.click('[data-act=encerrar-aparelho]');
    await page.waitForFunction(() => /Aparelho desconectado/.test(document.body.innerText));
    await page.keyboard.press('Escape');

    await page.unroute('**/api/aparelhos');
    let guardado: unknown = {};
    await page.route('**/api/store', (r) => { if (r.request().method() === 'PUT') guardado = r.request().postDataJSON().store; return r.fulfill({ json: r.request().method() === 'PUT' ? { ok: true, rev: '2' } : { store: guardado, rev: '1' } }); });
    await page.route('**/api/data', async (r) => { const x = await (await r.fetch()).json(); x.meta.demo = false; await r.fulfill({ json: x }); });
    await page.reload(); await page.waitForSelector('.dash');
    await page.waitForFunction(() => new Promise((ok) => { const a = indexedDB.open('cora', 1); a.onupgradeneeded = () => { a.transaction!.abort(); ok(false); }; a.onsuccess = () => { const g = a.result.transaction('abrir').objectStore('abrir').get('leitura'); g.onsuccess = () => { a.result.close(); ok(!!g.result); }; }; }));
    await page.click('.dock [data-tab=penny]');
    await page.clock.setFixedTime(new Date(new Date(HOJE).getTime() + 864e5));
    await Promise.all([page.waitForEvent('load'), page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); })]);
    await page.waitForSelector('.dash');
    check(/dia 24 de/.test(await page.locator('.dash').innerText()), 'aberto de um dia para o outro, o app passa para o dia certo');
    await page.route('**/api/**', (r) => r.abort());
    await page.reload(); await page.waitForSelector('.dash');
    await page.waitForFunction(() => /Sem internet/.test(document.querySelector('#banner')?.textContent || ''));
    check(true, 'sem internet, o app abre na última leitura');
    await page.unroute('**/api/**');
    await page.route('**/api/data', (r) => r.fulfill({ status: 401, json: { error: 'auth' } }));
    await page.reload(); await page.waitForSelector('#login:not([hidden])');
    await page.reload(); await page.waitForSelector('#login:not([hidden])');
    check(await page.locator('.dash').count() === 0, 'sessão encerrada apaga a última leitura');

    check(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
    await browser.close();
  } finally {
    srv.kill();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
