function getNodeCrypto() {
  if (typeof bru !== 'undefined' && typeof bru.isSafeMode === 'function' && bru.isSafeMode()) {
    throw new Error(
      'Bruno está en Safe Mode. Cambia el sandbox de esta colección a Developer Mode para ejecutar AuthCrypto.',
    );
  }

  const crypto = require('crypto');

  if (!crypto || typeof crypto.publicEncrypt !== 'function') {
    throw new Error('Bruno no expone el módulo crypto en este runtime. Ejecuta la colección en Developer Mode.');
  }

  return crypto;
}

function randomUuid() {
  const crypto = getNodeCrypto();

  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  const bytes = crypto.randomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'));
  return [
    hex.slice(0, 4).join(''),
    hex.slice(4, 6).join(''),
    hex.slice(6, 8).join(''),
    hex.slice(8, 10).join(''),
    hex.slice(10, 16).join(''),
  ].join('-');
}

function randomDigits(length) {
  const crypto = getNodeCrypto();
  let output = '';
  for (let i = 0; i < length; i += 1) {
    output += crypto.randomInt(0, 10).toString();
  }
  return output;
}

function normalizeBase64(value) {
  return String(value || '').replace(/\s+/g, '');
}

function toBuffer(value, encoding = 'utf8') {
  if (Buffer.isBuffer(value)) {
    return value;
  }

  if (value instanceof Uint8Array) {
    return Buffer.from(value);
  }

  if (value instanceof ArrayBuffer) {
    return Buffer.from(new Uint8Array(value));
  }

  return Buffer.from(String(value), encoding);
}

function base64UrlEncode(bytes) {
  return toBuffer(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64Encode(bytes) {
  return toBuffer(bytes).toString('base64');
}

function base64UrlDecode(value) {
  const normalized = String(value || '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

function base64Decode(value) {
  return new Uint8Array(Buffer.from(String(value || '').replace(/\s+/g, ''), 'base64'));
}

function textToBytes(text) {
  return new TextEncoder().encode(String(text));
}

function bytesToText(bytes) {
  return new TextDecoder().decode(bytes);
}

function parseJson(value, fallback = null) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function isOpenSslSaltedBase64(value) {
  return String(value || '').trim().startsWith('U2FsdGVkX1');
}

function assertExpectedAuthApiBaseUrl(bru) {
  const authBaseUrl = String(bru.getEnvVar('authBaseUrl') || '').trim();
  if (!authBaseUrl) {
    throw new Error('Falta la variable authBaseUrl para validar el API correcto.');
  }

  let url;
  try {
    url = new URL(authBaseUrl);
  } catch {
    throw new Error('authBaseUrl no es una URL valida.');
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('authBaseUrl debe usar http o https.');
  }

  if (url.pathname.includes('/scalar') || url.pathname.includes('/openapi')) {
    throw new Error('authBaseUrl apunta a un recurso de documentacion, no al API.');
  }

  bru.setVar('authCryptoExpectedApiOrigin', url.origin);
  bru.setVar('authCryptoExpectedApiBaseUrl', authBaseUrl);
  return url.origin;
}

function importRsaPublicKey(publicKeyBase64) {
  const crypto = getNodeCrypto();
  const raw = String(publicKeyBase64 || '').trim();

  if (!raw) {
    throw new Error('publicKey invalida: valor vacio.');
  }

  // Acepta PEM multilinea tal como llega desde el keyset.
  if (raw.includes('-----BEGIN PUBLIC KEY-----') || raw.includes('-----BEGIN RSA PUBLIC KEY-----')) {
    return crypto.createPublicKey(raw);
  }

  const normalized = normalizeBase64(raw);
  const der = Buffer.from(normalized, 'base64');

  return crypto.createPublicKey({
    key: der,
    format: 'der',
    type: 'spki',
  });
}

function validatePublicKeyMaterial(publicKeyBase64) {
  const crypto = getNodeCrypto();
  const key = importRsaPublicKey(publicKeyBase64);
  if (key.asymmetricKeyType !== 'rsa') {
    throw new Error('publicKey invalida: la llave publicada no es RSA.');
  }

  // Fingerprint estable sobre SPKI DER, independiente de si el origen fue PEM o Base64.
  const derBytes = key.export({ format: 'der', type: 'spki' });
  const fingerprint = crypto.createHash('sha256').update(derBytes).digest('base64');
  const modulusLength = key.asymmetricKeyDetails && key.asymmetricKeyDetails.modulusLength
    ? key.asymmetricKeyDetails.modulusLength
    : null;

  if (modulusLength !== null && modulusLength < 2048) {
    throw new Error('publicKey invalida: longitud RSA menor a 2048 bits.');
  }

  return { fingerprint, modulusLength };
}

function canonicalizeKeyset(keyset) {
  if (!keyset || typeof keyset !== 'object') {
    throw new Error('Keyset invalido: payload ausente.');
  }

  const formatDate = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return String(value || '');
    }

    return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
  };

  const keys = Array.isArray(keyset.keys) ? [...keyset.keys] : [];
  keys.sort((a, b) => {
    const left = String(a.kid || '');
    const right = String(b.kid || '');
    if (left < right) {
      return -1;
    }
    if (left > right) {
      return 1;
    }
    return 0;
  });

  const encode = (value) => JSON.stringify(String(value ?? ''))
    .replace(/\+/g, '\\u002B');
  const parts = [];
  parts.push('{"activeKeyId":');
  parts.push(encode(keyset.activeKeyId));
  parts.push(',"keys":[');

  keys.forEach((key, index) => {
    if (index > 0) {
      parts.push(',');
    }

    parts.push('{');
    parts.push('"kid":', encode(key.kid), ',');
    parts.push('"alg":', encode(key.alg), ',');
    parts.push('"use":', encode(key.use), ',');
    parts.push('"status":', encode(key.status), ',');
    parts.push('"publicKey":', encode(key.publicKey), ',');
    parts.push('"validFrom":', encode(formatDate(key.validFrom)), ',');
    parts.push('"refreshAfter":', encode(formatDate(key.refreshAfter)), ',');
    parts.push('"expiresAt":', encode(formatDate(key.expiresAt)));
    parts.push('}');
  });

  parts.push(']}');
  return parts.join('');
}

function verifyKeysetSignature(container, verificationPublicKeyBase64) {
  const crypto = getNodeCrypto();
  if (!container || typeof container !== 'object') {
    throw new Error('Contenedor de keyset invalido.');
  }

  if (!container.signature || !container.signatureAlg || !container.signatureKeyId) {
    throw new Error('Contenedor firmado invalido: faltan campos de firma.');
  }

  if (container.signatureAlg !== 'RSASSA-PKCS1-v1_5-SHA256') {
    throw new Error('Contenedor firmado invalido: signatureAlg no soportado.');
  }

  const expectedSignatureKeyId = String(bru.getEnvVar('authCryptoSignatureKeyId') || '').trim();
  if (expectedSignatureKeyId && container.signatureKeyId !== expectedSignatureKeyId) {
    throw new Error('Contenedor firmado invalido: signatureKeyId no coincide.');
  }

  const publicKey = importRsaPublicKey(verificationPublicKeyBase64);
  const canonical = canonicalizeKeyset(container.keyset);
  const signature = Buffer.from(base64Decode(container.signature));
  const isValid = crypto.verify('RSA-SHA256', Buffer.from(canonical, 'utf8'), publicKey, signature);

  if (!isValid) {
    throw new Error('Firma del keyset invalida.');
  }

  return true;
}

function rsaEncryptUtf8(plainText, publicKeyBase64) {
  const crypto = getNodeCrypto();
  const rsaKey = importRsaPublicKey(publicKeyBase64);
  const encrypted = crypto.publicEncrypt(
    {
      key: rsaKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    Buffer.from(String(plainText), 'utf8'),
  );

  return base64Encode(encrypted);
}

function generateSessionMaterial(publicKeyBase64) {
  const crypto = getNodeCrypto();
  const aesRaw = crypto.randomBytes(32);
  const aesRawBase64 = base64Encode(aesRaw);
  const wrappedBase64 = rsaEncryptUtf8(aesRawBase64, publicKeyBase64);

  return {
    aesRaw: new Uint8Array(aesRaw),
    aesRawBase64,
    wrappedBase64,
  };
}

function decryptEnvelope(envelope, aesRawBytes) {
  const crypto = getNodeCrypto();
  const nonce = Buffer.from(base64UrlDecode(envelope.nonce || envelope.Nonce));
  const ciphertext = Buffer.from(base64UrlDecode(envelope.ciphertext || envelope.Ciphertext));
  const tag = Buffer.from(base64UrlDecode(envelope.tag || envelope.Tag));

  const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(aesRawBytes), nonce, {
    authTagLength: 16,
  });
  decipher.setAuthTag(tag);

  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  const text = plain.toString('utf8');
  const parsed = parseJson(text);
  return parsed === null ? text : parsed;
}

function isEnvelopeShape(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }

  const alg = value.alg || value.Alg;
  const nonce = value.nonce || value.Nonce;
  const ciphertext = value.ciphertext || value.Ciphertext;
  const tag = value.tag || value.Tag;
  return Boolean(alg && nonce && ciphertext && tag);
}

function validateClassAEnvelope(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Clase A invalida: data debe ser objeto.');
  }

  if ((value.alg || value.Alg) !== 'AES-256-GCM') {
    throw new Error('Clase A invalida: alg debe ser AES-256-GCM.');
  }

  if (!String(value.nonce || value.Nonce || '').trim()) {
    throw new Error('Clase A invalida: falta nonce.');
  }

  if (!String(value.ciphertext || value.Ciphertext || '').trim()) {
    throw new Error('Clase A invalida: falta ciphertext.');
  }

  if (!String(value.tag || value.Tag || '').trim()) {
    throw new Error('Clase A invalida: falta tag.');
  }

  return true;
}

function decryptClassBObject(data, aesRawBytes) {
  const walk = (node) => {
    if (Array.isArray(node)) {
      return node.map((item) => walk(item));
    }

    if (!node || typeof node !== 'object') {
      return node;
    }

    if (isEnvelopeShape(node) && (node.alg || node.Alg) === 'AES-256-GCM') {
      return decryptEnvelope(node, aesRawBytes);
    }

    const output = {};
    Object.keys(node).forEach((key) => {
      output[key] = walk(node[key]);
    });
    return output;
  };

  return walk(data);
}

function decryptClassBObjectSafe(data, aesRawBytes) {
  const warnings = [];

  const walk = (node, path) => {
    if (Array.isArray(node)) {
      return node.map((item, index) => walk(item, `${path}[${index}]`));
    }

    if (!node || typeof node !== 'object') {
      return node;
    }

    if (isEnvelopeShape(node) && (node.alg || node.Alg) === 'AES-256-GCM') {
      try {
        return decryptEnvelope(node, aesRawBytes);
      } catch (error) {
        warnings.push(`${path}: ${error.message}`);
        return node;
      }
    }

    const output = {};
    Object.keys(node).forEach((key) => {
      output[key] = walk(node[key], `${path}.${key}`);
    });
    return output;
  };

  return {
    value: walk(data, '$'),
    warnings,
  };
}

function countEncryptedNodes(data) {
  const walk = (node) => {
    if (Array.isArray(node)) {
      return node.reduce((sum, item) => sum + walk(item), 0);
    }

    if (!node || typeof node !== 'object') {
      return 0;
    }

    if (isEnvelopeShape(node) && (node.alg || node.Alg) === 'AES-256-GCM') {
      return 1;
    }

    return Object.keys(node).reduce((sum, key) => sum + walk(node[key]), 0);
  };

  return walk(data);
}

function decryptOpenSslAesString(textoCifradoBase64, claveAes) {
  const crypto = getNodeCrypto();
  if (!isOpenSslSaltedBase64(textoCifradoBase64)) {
    return String(textoCifradoBase64 || '');
  }

  const datos = Buffer.from(String(textoCifradoBase64).replace(/\s+/g, ''), 'base64');
  if (datos.length <= 16 || datos.subarray(0, 8).toString('utf8') !== 'Salted__') {
    return String(textoCifradoBase64 || '');
  }

  const salt = datos.subarray(8, 16);
  const ciphertext = datos.subarray(16);
  const passphrase = String(claveAes || '');
  const passphraseBytes = Buffer.from(passphrase, 'utf8');

  const md5 = (buffers) => crypto.createHash('md5').update(Buffer.concat(buffers)).digest();
  const d1 = md5([Buffer.alloc(0), passphraseBytes, salt]);
  const d2 = md5([d1, passphraseBytes, salt]);
  const d3 = md5([d2, passphraseBytes, salt]);

  const key = Buffer.concat([d1, d2]).subarray(0, 32);
  const iv = d3;

  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  decipher.setAutoPadding(true);

  try {
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plain.toString('utf8');
  } catch {
    return String(textoCifradoBase64 || '');
  }
}

function decodeJwtClaims(token) {
  const parts = String(token || '').split('.');
  if (parts.length < 2) {
    throw new Error('Access token invalido: no es JWT.');
  }

  return JSON.parse(bytesToText(base64UrlDecode(parts[1])));
}

function assertJwtMinimalClaims(claims) {
  if (!claims || typeof claims !== 'object') {
    throw new Error('JWT invalido: claims ausentes.');
  }

  const sid = claims.cryptoSessionId || claims.sid;
  if (!String(claims.sub || '').trim()) {
    throw new Error('JWT invalido: falta sub.');
  }

  if (!String(sid || '').trim()) {
    throw new Error('JWT invalido: falta sid/cryptoSessionId.');
  }

  const forbidden = [
    'key_public_1',
    'key_public_2',
    'wrappedAesKey',
    'identificacion',
    'email',
    'correoElectronico',
    'sessionGuid',
    'ipCliente',
  ];

  const foundForbidden = forbidden.filter((key) => Object.prototype.hasOwnProperty.call(claims, key));
  if (foundForbidden.length > 0) {
    throw new Error(`JWT invalido: contiene claims prohibidos (${foundForbidden.join(', ')}).`);
  }

  return true;
}

function isIsoDate(value) {
  return !Number.isNaN(Date.parse(value));
}

function validateKeyset(container, now = new Date()) {
  const body = unwrapResultBody(container);
  if (!body || typeof body !== 'object') {
    throw new Error('Contenedor de keyset invalido: payload ausente.');
  }

  const verificationPublicKey = bru.getEnvVar('authCryptoSignaturePublicKey');
  if (!verificationPublicKey) {
    throw new Error('Falta authCryptoSignaturePublicKey para validar la firma del keyset.');
  }

  verifyKeysetSignature(body, verificationPublicKey);

  const keyset = body.keyset;
  if (!keyset || typeof keyset !== 'object') {
    throw new Error('Keyset invalido: falta keyset.');
  }

  if (!keyset.activeKeyId) {
    throw new Error('Keyset invalido: falta activeKeyId');
  }

  if (!Array.isArray(keyset.keys) || keyset.keys.length === 0) {
    throw new Error('Keyset invalido: falta keys[]');
  }

  const activeKey = keyset.keys.find((item) => item.kid === keyset.activeKeyId);
  if (!activeKey) {
    throw new Error('Keyset invalido: activeKeyId no existe en keys[]');
  }

  if (activeKey.alg !== 'RSA-OAEP-256') {
    throw new Error('Keyset invalido: algoritmo no soportado');
  }

  if (activeKey.use !== 'enc') {
    throw new Error("Keyset invalido: use debe ser 'enc'");
  }

  if (activeKey.status !== 'active') {
    throw new Error('Keyset invalido: la clave activa no esta en estado active');
  }

  if (!String(activeKey.publicKey || '').trim()) {
    throw new Error('Keyset invalido: publicKey vacia');
  }

  if (
    !isIsoDate(activeKey.validFrom) ||
    !isIsoDate(activeKey.refreshAfter) ||
    !isIsoDate(activeKey.expiresAt)
  ) {
    throw new Error('Keyset invalido: fechas invalidas');
  }

  if (now >= new Date(activeKey.expiresAt)) {
    throw new Error('Keyset invalido: clave expirada');
  }

  return activeKey;
}

function shouldRefreshKeyset(activeKey, now = new Date()) {
  return now >= new Date(activeKey.refreshAfter);
}

function applyStandardHeaders(req, bru) {
  const fingerprint = bru.getEnvVar('authCryptoFingerprint') || 'fp-auth-crypto-bruno';
  const sessionId = bru.getVar('authCryptoSessionId')
    || bru.getEnvVar('authCryptoSessionId')
    || randomUuid();
  const requestId = randomUuid();
  const applicationCode = String(bru.getEnvVar('authCryptoCodigoAplicacion') || '1');
  const bootstrapPublicKey = bru.getEnvVar('authCryptoBootstrapPublicKey');
  const activePublicKey = bru.getVar('authCryptoActivePublicKey');
  const encryptionPublicKey = activePublicKey || bootstrapPublicKey;

  let applicationCodeHeader = applicationCode;
  let applicationCodeHeaderMode = 'plain-fallback';

  if (encryptionPublicKey) {
    applicationCodeHeader = rsaEncryptUtf8(applicationCode, encryptionPublicKey);
    applicationCodeHeaderMode = 'rsa-oaep-256';
  }

  bru.setVar('authCryptoSessionId', sessionId);
  bru.setVar('authCryptoLastRequestId', requestId);
  bru.setVar('authCryptoFingerprint', fingerprint);
  bru.setVar('authCryptoCodigoAplicacionPlano', applicationCode);
  bru.setVar('authCryptoCodigoAplicacion', applicationCodeHeader);
  bru.setVar('authCryptoCodigoAplicacionHeaderMode', applicationCodeHeaderMode);

  return {
    fingerprint,
    sessionId,
    requestId,
    applicationCode,
    applicationCodeHeader,
    applicationCodeHeaderMode,
  };
}

function requireEnvVars(bru, keys) {
  const missing = keys.filter((key) => {
    const value = bru.getEnvVar(key);
    return value === null || value === undefined || String(value).trim() === '';
  });

  if (missing.length > 0) {
    throw new Error(`Faltan variables de entorno para AuthCrypto: ${missing.join(', ')}`);
  }
}

function unwrapResultBody(body) {
  if (!body || typeof body !== 'object') {
    return body;
  }

  return body.data || body.Data || body.valor || body.Valor || body.value || body;
}

function getErrorCode(body) {
  if (!body) {
    return null;
  }

  if (typeof body === 'string') {
    const parsed = parseJson(body);
    return parsed ? getErrorCode(parsed) : null;
  }

  if (typeof body !== 'object') {
    return null;
  }

  return body.codigoError
    || body.codigo
    || body.errorCode
    || (body.extensions && (body.extensions.codigoError || body.extensions.codigo))
    || null;
}

function extractRefreshTokenFromSetCookie(setCookieHeader, cookieName = 'BGRDigital.RefreshToken') {
  if (!setCookieHeader) {
    return null;
  }

  const entries = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  for (const entry of entries) {
    const match = String(entry).match(new RegExp(`${cookieName}=([^;]+)`));
    if (match) {
      return match[1];
    }
  }

  return null;
}

function parseSetCookieFlags(setCookieHeader, cookieName = 'BGRDigital.RefreshToken') {
  if (!setCookieHeader) {
    return null;
  }

  const entries = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  const target = entries.find((entry) => String(entry).includes(`${cookieName}=`));
  if (!target) {
    return null;
  }

  const segments = String(target).split(';').map((part) => part.trim());
  const attrs = segments.slice(1).reduce((acc, segment) => {
    const [rawKey, rawValue] = segment.split('=');
    const key = String(rawKey || '').toLowerCase();
    if (!key) {
      return acc;
    }

    acc[key] = rawValue === undefined ? true : String(rawValue).trim();
    return acc;
  }, {});

  return {
    raw: String(target),
    hasHttpOnly: Boolean(attrs.httponly),
    hasSecure: Boolean(attrs.secure),
    sameSite: String(attrs.samesite || '').toLowerCase(),
    hasExpires: Object.prototype.hasOwnProperty.call(attrs, 'expires'),
    hasMaxAge: Object.prototype.hasOwnProperty.call(attrs, 'max-age'),
  };
}

module.exports = {
  assertJwtMinimalClaims,
  applyStandardHeaders,
  assertExpectedAuthApiBaseUrl,
  base64Decode,
  base64Encode,
  base64UrlDecode,
  base64UrlEncode,
  canonicalizeKeyset,
  countEncryptedNodes,
  decryptClassBObject,
  decryptClassBObjectSafe,
  decodeJwtClaims,
  decryptEnvelope,
  decryptOpenSslAesString,
  extractRefreshTokenFromSetCookie,
      parseSetCookieFlags,
      validateClassAEnvelope,
  generateSessionMaterial,
  getErrorCode,
  importRsaPublicKey,
  parseJson,
  randomDigits,
  randomUuid,
  requireEnvVars,
  rsaEncryptUtf8,
  validatePublicKeyMaterial,
  verifyKeysetSignature,
  shouldRefreshKeyset,
  unwrapResultBody,
  validateKeyset,
};
