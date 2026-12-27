import { toast } from './avisos';
import { boot } from './main';
import { render } from './render';
import { $, campo, reduceMotion, wait } from './util';

class ErroHttp extends Error {
  constructor(mensagem: string, readonly status: number) { super(mensagem); }
}
interface ChaveJson { type: 'public-key'; id: string }
interface OpcoesJson {
  challenge: string;
  timeout: number;
  rpId: string;
  allowCredentials: ChaveJson[];
  rp: PublicKeyCredentialRpEntity;
  user: { id: string; name: string; displayName: string };
  pubKeyCredParams: PublicKeyCredentialParameters[];
  authenticatorSelection: AuthenticatorSelectionCriteria;
}
interface RespostaFace { token: string; publicKey: OpcoesJson }

const cancelado = (e: unknown): boolean => e instanceof Error && (e.name === 'NotAllowedError' || e.name === 'AbortError');

const b64u = {
  enc: (buf: ArrayBuffer): string => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: (s: string): Uint8Array<ArrayBuffer> => { let t = s.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; return Uint8Array.from(atob(t), (c) => c.charCodeAt(0)); }
};
export const faceSupported = (): boolean => !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create);
export let faceOn = false, faceMsg = '', faceBusy = false;
async function wa(step: string, extra?: object): Promise<RespostaFace> {
  const r = await fetch('/api/webauthn', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ step }, extra || {})) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { throw new ErroHttp(j.error || 'erro', r.status); }
  return j;
}
export async function faceStatus(): Promise<void> {
  faceOn = false;
  if (!faceSupported()) return;
  try { const r = await fetch('/api/webauthn', { credentials: 'same-origin' }); const j = await r.json(); faceOn = !!j.enabled; } catch { }
}
export function setFaceUi(senha = !faceOn): void {
  $('#comRosto').hidden = senha;
  $('#comSenha').hidden = !senha;
  $('#usarRosto').hidden = !faceOn;
  $('#login').classList.add('pronto');
}
interface Cena { reconheceu(): Promise<void>; falhou(): Promise<void>; sair(): void }
function lendoRosto(): Cena {
  const el = $('#rosto'), voz = $('#rostoVoz'), calmo = reduceMotion();
  el.className = 'rosto lendo'; el.hidden = false; voz.textContent = '';
  return {
    reconheceu: async () => { el.classList.replace('lendo', 'ok'); voz.textContent = 'Rosto reconhecido'; await wait(calmo ? 350 : 1050); },
    falhou: async () => { el.classList.replace('lendo', 'nao'); await wait(calmo ? 0 : 420); },
    sair: () => { el.classList.add('fim'); setTimeout(() => { el.hidden = true; }, calmo ? 0 : 260); }
  };
}
export async function faceLogin(): Promise<void> {
  const msg = $('#loginMsg'), btn = $<HTMLButtonElement>('#faceBtn');
  btn.disabled = true; msg.hidden = true;
  const cena = lendoRosto();
  try {
    const o = await wa('auth-options');
    const pk = o.publicKey;
    const cred = await navigator.credentials.get({ publicKey: { challenge: b64u.dec(pk.challenge), rpId: pk.rpId, allowCredentials: pk.allowCredentials.map((c) => ({ type: c.type, id: b64u.dec(c.id) })), userVerification: 'required', timeout: pk.timeout } }) as PublicKeyCredential;
    const r = cred.response as AuthenticatorAssertionResponse;
    await wa('auth-verify', { token: o.token, id: cred.id, clientDataJSON: b64u.enc(r.clientDataJSON), authenticatorData: b64u.enc(r.authenticatorData), signature: b64u.enc(r.signature) });
    campo('#pw').value = '';
    await Promise.all([cena.reconheceu(), boot()]);
    cena.sair();
  } catch (e) {
    await cena.falhou();
    cena.sair();
    msg.textContent = cancelado(e) ? 'Face ID cancelado. Tente de novo ou use a senha.'
      : e instanceof ErroHttp && e.status === 429 ? 'Muitas tentativas. Use a senha ou tente mais tarde.' : 'Não foi possível entrar com Face ID. Use a senha.';
    msg.hidden = false;
  }
  btn.disabled = false;
}
export async function faceEnable(): Promise<void> {
  faceBusy = true; faceMsg = ''; render();
  try {
    const o = await wa('reg-options');
    const pk = o.publicKey;
    const cred = await navigator.credentials.create({ publicKey: { challenge: b64u.dec(pk.challenge), rp: pk.rp, user: { id: b64u.dec(pk.user.id), name: pk.user.name, displayName: pk.user.displayName }, pubKeyCredParams: pk.pubKeyCredParams, authenticatorSelection: pk.authenticatorSelection, timeout: pk.timeout, attestation: 'none' } }) as PublicKeyCredential;
    const r = cred.response as AuthenticatorAttestationResponse;
    await wa('reg-verify', { token: o.token, attestationObject: b64u.enc(r.attestationObject), clientDataJSON: b64u.enc(r.clientDataJSON) });
    faceOn = true; faceMsg = 'Face ID ativado neste aparelho.';
  } catch (e) {
    faceMsg = cancelado(e) ? 'Ativação cancelada.' : 'Não foi possível ativar o Face ID neste aparelho.';
  }
  faceBusy = false; render();
  toast({ title: faceMsg, duration: 3200 });
}
export async function faceDisable(): Promise<void> {
  faceBusy = true; render();
  try { await wa('remove'); faceOn = false; faceMsg = 'Face ID desativado neste aparelho.'; } catch (e) { faceMsg = 'Não foi possível desativar.'; }
  faceBusy = false; render();
  toast({ title: faceMsg, duration: 3200 });
}
/** Passkeys antigas ainda dizem "meus-gastos"; navegadores recentes deixam trocar o nome sem cadastrar de novo. */
export async function faceNome(): Promise<void> {
  const pk = window.PublicKeyCredential as unknown as { signalCurrentUserDetails?: (o: { rpId: string; userId: string; name: string; displayName: string }) => Promise<void> } | undefined;
  if (!faceOn || !pk?.signalCurrentUserDetails) return;
  try {
    if (localStorage.getItem('mg-passkey') === 'Cora') return;
    await pk.signalCurrentUserDetails({ rpId: location.hostname, userId: btoa('meus-gastos').replace(/=+$/, ''), name: 'Cora', displayName: 'Cora' });
    localStorage.setItem('mg-passkey', 'Cora');
  } catch { return; }
}
