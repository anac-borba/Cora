/* Ícones das telas (traço fino, uma cor só). Carregado antes do app.js. */
(function () {
  'use strict';
  const IC = (p) => '<rect width="64" height="64" rx="18" fill="var(--accent)" opacity=".13"/><g transform="translate(12 12) scale(.4)" fill="none" stroke="var(--accent)" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round">' + p + '</g>';
  const ILL = {
    wallet: IC('<path d="M10 30a12 12 0 0 1 12-12h56a8 8 0 0 1 8 8v54a8 8 0 0 1-8 8H22a12 12 0 0 1-12-12z"/><path d="M90 50H72a10 10 0 0 0 0 20h18"/>'),
    calendar: IC('<rect x="10" y="18" width="80" height="72" rx="14"/><path d="M10 40h80M32 8v18M68 8v18"/><path d="M34 66l10 10 22-22"/>'),
    card: IC('<rect x="6" y="22" width="88" height="58" rx="12"/><path d="M6 42h88M22 64h18"/>'),
    piggy: IC('<path d="M12 74l24-26 16 14 36-40"/><path d="M62 22h26v26"/>'),
    cat: IC('<path d="M50 56c-10 0-18 9-18 18 0 7 5 11 11 11 4 0 5-2 7-2s3 2 7 2c6 0 11-4 11-11 0-9-8-18-18-18z"/><circle cx="26" cy="46" r="7"/><circle cx="40" cy="30" r="7"/><circle cx="60" cy="30" r="7"/><circle cx="74" cy="46" r="7"/>'),
    house: IC('<path d="M12 46L50 14l38 32"/><path d="M22 40v44a4 4 0 0 0 4 4h48a4 4 0 0 0 4-4V40"/><path d="M42 88V62h16v26"/>')
  };
  const ill = (k, s, cls) => '<svg class="ill ' + (cls || '') + '" width="' + (s || 56) + '" height="' + (s || 56) + '" viewBox="0 0 64 64" aria-hidden="true" focusable="false">' + ILL[k] + '</svg>';
  window.LumiereIll = ill;
})();
