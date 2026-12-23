'use strict';
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TsumiServices = api;
})(typeof self !== 'undefined' ? self : this, () => {
  const TABLE = [
    [/netflix/i, 'netflix.com', 'Netflix'], [/spotify/i, 'spotify.com', 'Spotify'], [/disney/i, 'disneyplus.com', 'Disney+'],
    [/\bhbo\b|\bmax\b/i, 'max.com', 'Max'], [/prime ?video|amazon ?prime|amzn/i, 'primevideo.com', 'Prime Video'],
    [/youtube/i, 'youtube.com', 'YouTube'], [/google ?(one|storage)/i, 'one.google.com', 'Google One'],
    [/icloud/i, 'icloud.com', 'iCloud'], [/apple/i, 'apple.com', 'Apple'], [/figma/i, 'figma.com', 'Figma'],
    [/dropbox/i, 'dropbox.com', 'Dropbox'], [/notion/i, 'notion.so', 'Notion'], [/github/i, 'github.com', 'GitHub'],
    [/openai|chatgpt/i, 'openai.com', 'ChatGPT'], [/anthropic|claude/i, 'claude.ai', 'Claude'], [/adobe/i, 'adobe.com', 'Adobe'],
    [/microsoft|office ?365|xbox/i, 'microsoft.com', 'Microsoft'], [/canva/i, 'canva.com', 'Canva'],
    [/duolingo/i, 'duolingo.com', 'Duolingo'], [/steam/i, 'steampowered.com', 'Steam'], [/playstation|psn/i, 'playstation.com', 'PlayStation'],
    [/nintendo/i, 'nintendo.com', 'Nintendo'], [/uber/i, 'uber.com', 'Uber'], [/ifood/i, 'ifood.com.br', 'iFood'],
    [/rappi/i, 'rappi.com.br', 'Rappi'], [/\b99\b|99 ?pop/i, '99app.com', '99'], [/ita[uú]/i, 'itau.com.br', 'Itaú'],
    [/nubank/i, 'nubank.com.br', 'Nubank'], [/\binter\b/i, 'bancointer.com.br', 'Inter'], [/claro/i, 'claro.com.br', 'Claro'],
    [/vivo|telef[oô]nica/i, 'vivo.com.br', 'Vivo'], [/linq/i, 'linq.net.br', 'Linq'], [/\btim\b/i, 'tim.com.br', 'TIM'], [/\boi\b/i, 'oi.com.br', 'Oi'],
    [/cinemark/i, 'cinemark.com.br', 'Cinemark'], [/petz/i, 'petz.com.br', 'Petz'], [/petlove/i, 'petlove.com.br', 'Petlove'],
    [/cobasi/i, 'cobasi.com.br', 'Cobasi'], [/smart ?fit/i, 'smartfit.com.br', 'Smart Fit'], [/gympass|wellhub/i, 'wellhub.com', 'Wellhub'],
    [/tidal/i, 'tidal.com', 'Tidal'], [/deezer/i, 'deezer.com', 'Deezer'], [/mercado ?livre|mercadolivre/i, 'mercadolivre.com.br', 'Mercado Livre'],
    [/mercado ?pago/i, 'mercadopago.com.br', 'Mercado Pago'], [/shopee/i, 'shopee.com.br', 'Shopee'], [/aliexpress/i, 'aliexpress.com', 'AliExpress'],
    [/magalu|magazine ?luiza/i, 'magazineluiza.com.br', 'Magalu'], [/americanas/i, 'americanas.com.br', 'Americanas'],
    [/amazon/i, 'amazon.com.br', 'Amazon'], [/shein/i, 'shein.com', 'Shein'], [/renner/i, 'lojasrenner.com.br', 'Renner'],
    [/riachuelo/i, 'riachuelo.com.br', 'Riachuelo'], [/netshoes/i, 'netshoes.com.br', 'Netshoes'], [/droga ?sil|drogasil/i, 'drogasil.com.br', 'Drogasil'],
    [/raia/i, 'drogaraia.com.br', 'Droga Raia'], [/pague ?menos/i, 'paguemenos.com.br', 'Pague Menos'], [/carrefour/i, 'carrefour.com.br', 'Carrefour'],
    [/atacad[aã]o/i, 'atacadao.com.br', 'Atacadão'], [/enel/i, 'enel.com.br', 'Enel'], [/saneago/i, 'saneago.com.br', 'Saneago'],
    [/equatorial/i, 'equatorialenergia.com.br', 'Equatorial']
  ];
  function lookup(desc) {
    const d = String(desc || '');
    for (const row of TABLE) if (row[0].test(d)) return row;
    return null;
  }
  function domainFor(desc) { const r = lookup(desc); return r ? r[1] : null; }
  function nameFor(desc) {
    const r = lookup(desc);
    if (r) return r[2];
    let d = String(desc || '').trim().replace(/^[A-Za-z]{2,4}\s?\*\s?/, '');
    if (d && d === d.toUpperCase()) d = d.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
    return d || String(desc || '');
  }

  const ICON_HOST = 'https://t3.gstatic.com/faviconV2';
  function iconUrl(domain) {
    if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) return null;
    return ICON_HOST + '?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=128&url=' + encodeURIComponent('https://' + domain);
  }
  return { domainFor, nameFor, iconUrl, ICON_HOST };
});
