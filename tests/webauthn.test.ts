import test from 'node:test';
import assert from 'node:assert/strict';
import { cborRead, parseRegistration, verifyAssertion } from '../lib/webauthn';
import { FakeDevice, HOST, ORIGIN } from './helpers';

const CH = 'desafio-1';
const enroll = (d: FakeDevice) => { const r = d.register(CH); return parseRegistration(r.attestationObject, r.clientDataJSON, CH, ORIGIN, HOST); };

test('cadastra o aparelho e aceita uma assinatura válida', () => {
  const d = new FakeDevice();
  assert.equal(verifyAssertion(d.assert(CH), enroll(d), CH, ORIGIN, HOST), true);
});

test('recusa cadastro com origem, site ou desafio errado', () => {
  const d = new FakeDevice();
  const tryIt = (r: ReturnType<FakeDevice['register']>, ch = CH) => () => parseRegistration(r.attestationObject, r.clientDataJSON, ch, ORIGIN, HOST);
  assert.throws(tryIt(d.register(CH, { origin: 'https://golpe.test' })), /origin/);
  assert.throws(tryIt(d.register(CH, { rpId: 'golpe.test' })), /rpid/);
  assert.throws(tryIt(d.register(CH), 'outro'), /challenge/);
});

test('exige verificação biométrica, não só presença', () => {
  const d = new FakeDevice();
  const key = enroll(d);
  assert.throws(() => verifyAssertion(d.assert(CH, { flags: 0x01 }), key, CH, ORIGIN, HOST), /flags/);
});

test('recusa assinatura de phishing, de outro tipo ou de outro desafio', () => {
  const d = new FakeDevice();
  const key = enroll(d);
  assert.throws(() => verifyAssertion(d.assert(CH, { origin: 'https://golpe.test' }), key, CH, ORIGIN, HOST), /origin/);
  assert.throws(() => verifyAssertion(d.assert(CH, { type: 'webauthn.create' }), key, CH, ORIGIN, HOST), /type/);
  assert.throws(() => verifyAssertion(d.assert('antigo'), key, CH, ORIGIN, HOST), /challenge/);
});

test('recusa outro aparelho e assinatura adulterada', () => {
  const d = new FakeDevice(), other = new FakeDevice();
  const key = enroll(d);
  assert.throws(() => verifyAssertion({ ...other.assert(CH), id: key.id }, key, CH, ORIGIN, HOST), /signature/);
  assert.throws(() => verifyAssertion(other.assert(CH), key, CH, ORIGIN, HOST), /credential/);
});

test('CBOR: lê os tipos usados e falha rápido em dados truncados', () => {
  assert.deepEqual(cborRead(Buffer.from('8301206161', 'hex'), 0)[0], [1, -1, 'a']);
  assert.throws(() => cborRead(Buffer.from('9affffffff', 'hex'), 0), /cbor_truncated/); // lista que diz ter 4 bilhões de itens
  assert.throws(() => cborRead(Buffer.from('5820aa', 'hex'), 0), /cbor_truncated/);
});
