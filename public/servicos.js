'use strict';
// Liga a descrição de um gasto fixo ao site do serviço (ex.: "NETFLIX.COM" -> netflix.com) e monta o endereço
// do ícone oficial. Só o domínio sai do aparelho, nunca valores nem datas. Separado do app.js para ser testado.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TsumiServices = api;
})(typeof self !== 'undefined' ? self : this, () => {
  const TABLE = [
    [/netflix/i, 'netflix.com'], [/spotify/i, 'spotify.com'], [/disney/i, 'disneyplus.com'],
    [/\bhbo\b|\bmax\b/i, 'max.com'], [/prime ?video|amazon ?prime|amzn/i, 'primevideo.com'], [/youtube/i, 'youtube.com'],
    [/google ?(one|storage)/i, 'one.google.com'], [/icloud/i, 'icloud.com'], [/apple/i, 'apple.com'],
    [/figma/i, 'figma.com'], [/dropbox/i, 'dropbox.com'], [/notion/i, 'notion.so'], [/github/i, 'github.com'],
    [/openai|chatgpt/i, 'openai.com'], [/anthropic|claude/i, 'claude.ai'], [/adobe/i, 'adobe.com'],
    [/microsoft|office ?365|xbox/i, 'microsoft.com'], [/canva/i, 'canva.com'], [/duolingo/i, 'duolingo.com'],
    [/steam/i, 'steampowered.com'], [/playstation|psn/i, 'playstation.com'], [/nintendo/i, 'nintendo.com'],
    [/uber/i, 'uber.com'], [/ifood/i, 'ifood.com.br'], [/rappi/i, 'rappi.com.br'], [/\b99\b|99 ?pop/i, '99app.com'],
    [/ita[uú]/i, 'itau.com.br'], [/nubank/i, 'nubank.com.br'], [/\binter\b/i, 'bancointer.com.br'],
    [/claro/i, 'claro.com.br'], [/\bvivo\b/i, 'vivo.com.br'], [/\btim\b/i, 'tim.com.br'], [/\boi\b/i, 'oi.com.br'],
    [/cinemark/i, 'cinemark.com.br'], [/petz/i, 'petz.com.br'], [/cobasi/i, 'cobasi.com.br'],
    [/smart ?fit/i, 'smartfit.com.br'], [/gympass|wellhub/i, 'wellhub.com'], [/tidal/i, 'tidal.com'], [/deezer/i, 'deezer.com']
  ];
  function domainFor(desc) {
    const d = String(desc || '');
    for (const [re, dom] of TABLE) if (re.test(d)) return dom;
    return null;
  }
  // Serviço de ícones do Google (favicon em 128 px). O app precisa liberar este endereço no CSP de imagens.
  const ICON_HOST = 'https://t3.gstatic.com/faviconV2';
  function iconUrl(domain) {
    if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) return null;
    return ICON_HOST + '?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=128&url=' + encodeURIComponent('https://' + domain);
  }
  return { domainFor, iconUrl, ICON_HOST };
});
