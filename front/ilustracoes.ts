const IC = (p: string): string => '<rect width="64" height="64" rx="18" fill="var(--accent)" opacity=".13"/><g transform="translate(12 12) scale(.4)" fill="none" stroke="var(--accent)" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round">' + p + '</g>';
const ILL = {
  calendar: IC('<rect x="10" y="18" width="80" height="72" rx="14"/><path d="M10 40h80M32 8v18M68 8v18"/><path d="M34 66l10 10 22-22"/>')
};
export const ill = (k: keyof typeof ILL, s = 56, cls = ''): string => '<svg class="ill ' + cls + '" width="' + s + '" height="' + s + '" viewBox="0 0 64 64" aria-hidden="true" focusable="false">' + ILL[k] + '</svg>';
