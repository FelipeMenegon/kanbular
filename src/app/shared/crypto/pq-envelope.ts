import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';

// Envelope pós-quântico das credenciais (login e cadastro).
//
// O TLS continua sendo a primeira camada (no servidor: TLS 1.3 com o grupo
// híbrido X25519MLKEM768). Este envelope é uma segunda camada, no app: a senha
// sai do navegador já cifrada, então nem um proxy que termina o TLS, nem log
// de requisição, nem quem gravar o tráfego hoje pra quebrar com computador
// quântico amanhã ("harvest now, decrypt later") vê a senha.
//
// Protocolo kanbular-auth-v1 (o backend precisa seguir exatamente isto):
//
// 1. GET  /api/auth/handshake  ->  ServerHandshake
//    O servidor gera um par ML-KEM-768 NOVO a cada handshake (sigilo futuro),
//    válido por pouco tempo e de uso único, e assina a transcrição abaixo com a
//    chave ML-DSA-65 dele, usando o contexto HANDSHAKE_CONTEXT (FIPS 204).
//      transcrição = "kanbular-auth-v1" 0x00 id 0x00 expiresAt 0x00 kemPublicKey
// 2. O navegador confere a assinatura com a chave PÚBLICA fixada no app
//    (auth.config.ts). Assinatura inválida, chave de tamanho errado ou
//    handshake vencido: aborta sem enviar nada.
// 3. ML-KEM-768 encapsula -> (kemCiphertext, segredo de 32 bytes).
// 4. HKDF-SHA-256(segredo, salt = id, info = "kanbular-auth-v1/" + purpose)
//    -> chave AES-256-GCM.
// 5. AES-256-GCM, IV aleatório de 12 bytes, tag de 16 bytes no fim do payload
//    (formato do Web Crypto), AAD = "kanbular-auth-v1" 0x00 purpose 0x00 id 0x00 kemCiphertext.
// 6. POST /api/auth/{purpose} com SealedCredentials. O servidor decapsula,
//    descarta o handshake (uso único), decifra, confere a senha com Argon2id e
//    responde com um cookie de sessão HttpOnly + Secure + SameSite=Strict.
//    Nenhum token fica acessível ao JavaScript.

export const AUTH_PROTOCOL = 'kanbular-auth-v1';
export const HANDSHAKE_CONTEXT = 'kanbular-auth-handshake';

// handshake com validade maior que isso é recusado, mesmo com assinatura certa
const MAX_HANDSHAKE_LIFETIME_MS = 5 * 60 * 1000;
// tolerância pra diferença de relógio entre navegador e servidor
const CLOCK_SKEW_MS = 30 * 1000;

const HANDSHAKE_ID = /^[A-Za-z0-9_-]{22,128}$/;

export type AuthPurpose = 'login' | 'register';

export interface ServerHandshake {
  id: string;
  kemPublicKey: string; // base64, 1184 bytes
  expiresAt: string; // ISO 8601 (UTC)
  signature: string; // base64, 3309 bytes
}

export interface SealedCredentials {
  handshakeId: string;
  kemCiphertext: string; // base64, 1088 bytes
  iv: string; // base64, 12 bytes
  payload: string; // base64, AES-GCM (ciphertext + tag)
}

export type AuthCryptoFailure =
  'missing-server-key' | 'malformed-handshake' | 'expired-handshake' | 'bad-signature';

export class AuthCryptoError extends Error {
  constructor(readonly reason: AuthCryptoFailure) {
    super(`auth crypto: ${reason}`);
    this.name = 'AuthCryptoError';
  }
}

const encoder = new TextEncoder();

export function concatBytes(...parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function toBase64(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function fromBase64(text: string) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// campos de texto separados por 0x00; id e data não têm 0x00 (validados antes)
export function handshakeTranscript(id: string, expiresAt: string, kemPublicKey: Uint8Array) {
  const zero = new Uint8Array([0]);
  return concatBytes(
    encoder.encode(AUTH_PROTOCOL),
    zero,
    encoder.encode(id),
    zero,
    encoder.encode(expiresAt),
    zero,
    kemPublicKey,
  );
}

function sealAad(purpose: AuthPurpose, id: string, kemCiphertext: Uint8Array) {
  const zero = new Uint8Array([0]);
  return concatBytes(
    encoder.encode(AUTH_PROTOCOL),
    zero,
    encoder.encode(purpose),
    zero,
    encoder.encode(id),
    zero,
    kemCiphertext,
  );
}

function decode(text: unknown, expectedLength: number) {
  if (typeof text !== 'string') throw new AuthCryptoError('malformed-handshake');
  let bytes: Uint8Array;
  try {
    bytes = fromBase64(text);
  } catch {
    throw new AuthCryptoError('malformed-handshake');
  }
  if (bytes.length !== expectedLength) throw new AuthCryptoError('malformed-handshake');
  return bytes;
}

// Confere o handshake e devolve a chave ML-KEM do servidor, já autenticada.
export function verifyHandshake(
  handshake: ServerHandshake,
  pinnedServerKey: string,
  now = Date.now(),
): Uint8Array {
  if (!pinnedServerKey) throw new AuthCryptoError('missing-server-key');
  const serverKey = decode(pinnedServerKey, ml_dsa65.lengths.publicKey!);

  const { id, expiresAt } = handshake ?? {};
  if (typeof id !== 'string' || !HANDSHAKE_ID.test(id)) {
    throw new AuthCryptoError('malformed-handshake');
  }

  const expires = typeof expiresAt === 'string' ? Date.parse(expiresAt) : NaN;
  if (!Number.isFinite(expires)) throw new AuthCryptoError('malformed-handshake');
  if (expires <= now - CLOCK_SKEW_MS || expires > now + MAX_HANDSHAKE_LIFETIME_MS + CLOCK_SKEW_MS) {
    throw new AuthCryptoError('expired-handshake');
  }

  const kemPublicKey = decode(handshake.kemPublicKey, ml_kem768.lengths.publicKey!);
  const signature = decode(handshake.signature, ml_dsa65.lengths.signature!);

  let valid = false;
  try {
    valid = ml_dsa65.verify(
      signature,
      handshakeTranscript(id, expiresAt, kemPublicKey),
      serverKey,
      {
        context: encoder.encode(HANDSHAKE_CONTEXT),
      },
    );
  } catch {
    valid = false;
  }
  if (!valid) throw new AuthCryptoError('bad-signature');

  return kemPublicKey;
}

// <ArrayBuffer>: o Web Crypto não aceita bytes sobre SharedArrayBuffer
export interface Encapsulation {
  cipherText: Uint8Array<ArrayBuffer>;
  sharedSecret: Uint8Array<ArrayBuffer>;
}

// ML-KEM-768: gera um segredo que só o dono da chave do handshake recupera.
export function encapsulate(kemPublicKey: Uint8Array): Encapsulation {
  // o noble sempre cria os bytes sobre um ArrayBuffer comum; só a tipagem é genérica
  return ml_kem768.encapsulate(kemPublicKey) as Encapsulation;
}

// Cifra as credenciais com o segredo encapsulado. Apaga o segredo no fim.
export async function sealCredentials(
  handshakeId: string,
  { cipherText, sharedSecret }: Encapsulation,
  purpose: AuthPurpose,
  credentials: Record<string, string>,
): Promise<SealedCredentials> {
  const plaintext = encoder.encode(JSON.stringify(credentials));

  try {
    const baseKey = await crypto.subtle.importKey('raw', sharedSecret, 'HKDF', false, [
      'deriveKey',
    ]);
    const key = await crypto.subtle.deriveKey(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: encoder.encode(handshakeId),
        info: encoder.encode(`${AUTH_PROTOCOL}/${purpose}`),
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt'],
    );

    const iv = crypto.getRandomValues(new Uint8Array(12));
    const payload = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: sealAad(purpose, handshakeId, cipherText) },
      key,
      plaintext,
    );

    return {
      handshakeId,
      kemCiphertext: toBase64(cipherText),
      iv: toBase64(iv),
      payload: toBase64(new Uint8Array(payload)),
    };
  } finally {
    // melhor esforço: apaga o segredo e o texto puro da memória que dá pra apagar
    sharedSecret.fill(0);
    plaintext.fill(0);
  }
}
