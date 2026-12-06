import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import {
  AUTH_PROTOCOL,
  AuthCryptoError,
  HANDSHAKE_CONTEXT,
  ServerHandshake,
  concatBytes,
  encapsulate,
  fromBase64,
  handshakeTranscript,
  sealCredentials,
  toBase64,
  verifyHandshake,
} from './pq-envelope';

const encoder = new TextEncoder();
const NOW = Date.parse('2026-12-06T12:00:00Z');

// faz o papel do servidor: só existe no teste, as chaves somem no fim
function fakeServer() {
  const signing = ml_dsa65.keygen();
  const kem = ml_kem768.keygen();

  function handshake(overrides: Partial<ServerHandshake> = {}): ServerHandshake {
    const id = overrides.id ?? 'hs_0123456789abcdefghijKL';
    const expiresAt = overrides.expiresAt ?? new Date(NOW + 60_000).toISOString();
    const signature = ml_dsa65.sign(
      handshakeTranscript(id, expiresAt, kem.publicKey),
      signing.secretKey,
      {
        context: encoder.encode(HANDSHAKE_CONTEXT),
      },
    );
    return {
      id,
      expiresAt,
      kemPublicKey: toBase64(kem.publicKey),
      signature: toBase64(signature),
      ...overrides,
    };
  }

  async function open(
    sealed: { handshakeId: string; kemCiphertext: string; iv: string; payload: string },
    purpose: string,
  ) {
    const cipherText = fromBase64(sealed.kemCiphertext);
    const secret = ml_kem768.decapsulate(cipherText, kem.secretKey);
    const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: encoder.encode(sealed.handshakeId),
        info: encoder.encode(`${AUTH_PROTOCOL}/${purpose}`),
      },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt'],
    );
    const zero = new Uint8Array([0]);
    const aad = concatBytes(
      encoder.encode(AUTH_PROTOCOL),
      zero,
      encoder.encode(purpose),
      zero,
      encoder.encode(sealed.handshakeId),
      zero,
      cipherText,
    );
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(sealed.iv), additionalData: aad },
      key,
      fromBase64(sealed.payload),
    );
    return JSON.parse(new TextDecoder().decode(plain));
  }

  return { publicKey: toBase64(signing.publicKey), handshake, open };
}

function reasonOf(fn: () => unknown) {
  try {
    fn();
  } catch (error) {
    return error instanceof AuthCryptoError ? error.reason : 'other';
  }
  return 'ok';
}

describe('pq-envelope', () => {
  const server = fakeServer();

  it('seals credentials that only the server can open', async () => {
    const handshake = server.handshake();
    const kemKey = verifyHandshake(handshake, server.publicKey, NOW);
    const sealed = await sealCredentials(handshake.id, encapsulate(kemKey), 'login', {
      email: 'ana@example.com',
      password: 'correct horse battery staple',
    });

    expect(sealed.payload).not.toContain('correct horse');
    expect(fromBase64(sealed.kemCiphertext).length).toBe(1088);
    expect(await server.open(sealed, 'login')).toEqual({
      email: 'ana@example.com',
      password: 'correct horse battery staple',
    });
  });

  it('binds the purpose: a login envelope does not open as register', async () => {
    const handshake = server.handshake();
    const sealed = await sealCredentials(
      handshake.id,
      encapsulate(verifyHandshake(handshake, server.publicKey, NOW)),
      'login',
      { email: 'a@b.co', password: 'x' },
    );
    await expect(server.open(sealed, 'register')).rejects.toThrow();
  });

  it('refuses a handshake whose KEM key was swapped', () => {
    const attacker = ml_kem768.keygen();
    const forged = { ...server.handshake(), kemPublicKey: toBase64(attacker.publicKey) };
    expect(reasonOf(() => verifyHandshake(forged, server.publicKey, NOW))).toBe('bad-signature');
  });

  it('refuses a handshake signed by another key', () => {
    const other = fakeServer();
    expect(reasonOf(() => verifyHandshake(other.handshake(), server.publicKey, NOW))).toBe(
      'bad-signature',
    );
  });

  it('refuses expired or too long-lived handshakes', () => {
    const old = server.handshake({ expiresAt: new Date(NOW - 120_000).toISOString() });
    const forever = server.handshake({ expiresAt: new Date(NOW + 3_600_000).toISOString() });
    expect(reasonOf(() => verifyHandshake(old, server.publicKey, NOW))).toBe('expired-handshake');
    expect(reasonOf(() => verifyHandshake(forever, server.publicKey, NOW))).toBe(
      'expired-handshake',
    );
  });

  it('refuses malformed input and a missing pinned key', () => {
    expect(
      reasonOf(() => verifyHandshake(server.handshake({ id: 'a\u0000b' }), server.publicKey, NOW)),
    ).toBe('malformed-handshake');
    expect(
      reasonOf(() =>
        verifyHandshake({ ...server.handshake(), signature: 'AAAA' }, server.publicKey, NOW),
      ),
    ).toBe('malformed-handshake');
    expect(reasonOf(() => verifyHandshake(server.handshake(), '', NOW))).toBe('missing-server-key');
  });
});
