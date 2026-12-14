/**
 * Chave de assinatura para os runners: PKCS#12 (.p12/.pfx/.jks moderno do keytool),
 * JKS antigo (formato proprietário da Sun) ou, sem keystore, uma chave de depuração
 * gerada uma vez por instalação e guardada no cofre de segredos (para que as
 * atualizações do mesmo jogo instalem por cima no aparelho).
 */
import forge from 'node-forge';
import { secrets } from '../../git/secrets';
import type { SigningKey } from './sign';

const binary = (d: Uint8Array) => { let s = ''; for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000)); return s; };
const octets = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const toB64 = (d: Uint8Array) => btoa(binary(d));
const fromB64 = (s: string) => octets(atob(s));

function fromForge(key: forge.pki.rsa.PrivateKey, cert: forge.pki.Certificate): SigningKey {
  const info = forge.pki.wrapRsaPrivateKey(forge.pki.privateKeyToAsn1(key));
  return { pkcs8: octets(forge.asn1.toDer(info).getBytes()), cert: octets(forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes()) };
}

export function fingerprint(cert: Uint8Array): string {
  const md = forge.md.sha256.create();
  md.update(binary(cert));
  return md.digest().toHex().toUpperCase().match(/../g)!.join(':');
}

function fromPkcs12(bytes: Uint8Array, alias: string, password: string): SigningKey {
  let bags: forge.pkcs12.Bag[];
  try {
    const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(binary(bytes)), false, password);
    bags = p12.safeContents.flatMap((c) => c.safeBags);
  } catch {
    throw new Error('Não foi possível abrir a keystore: confira o arquivo e a senha.');
  }
  const keys = bags.filter((b) => b.key && (b.type === forge.pki.oids.pkcs8ShroudedKeyBag || b.type === forge.pki.oids.keyBag));
  const named = (b: forge.pkcs12.Bag) => String(b.attributes?.friendlyName?.[0] ?? '').toLowerCase();
  const bag = keys.find((b) => named(b) === alias.toLowerCase()) ?? (keys.length === 1 ? keys[0] : undefined);
  if (!bag?.key) throw new Error(`Alias "${alias}" não encontrado na keystore.`);
  const key = bag.key as forge.pki.rsa.PrivateKey;
  if (!key.n) throw new Error('Só chaves RSA são suportadas na assinatura rápida.');
  const cert = bags.map((b) => b.cert).find((c) => {
    const pub = c?.publicKey as forge.pki.rsa.PublicKey | undefined;
    return pub?.n?.compareTo(key.n) === 0;
  });
  if (!cert) throw new Error('A keystore não tem o certificado da chave.');
  return fromForge(key, cert);
}

/** JKS (0xFEEDFEED): chave protegida com o algoritmo proprietário da Sun (SHA-1 + XOR) */
async function fromJks(bytes: Uint8Array, alias: string, storePass: string, keyPass: string): Promise<SigningKey> {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const td = new TextDecoder();
  let p = 8;
  const count = dv.getUint32(p); p += 4;
  const utf = () => { const n = dv.getUint16(p); p += 2; const s = td.decode(bytes.subarray(p, p + n)); p += n; return s; };
  const certs = () => {
    const out: Uint8Array[] = [];
    const n = dv.getUint32(p); p += 4;
    for (let i = 0; i < n; i++) { utf(); const len = dv.getUint32(p); p += 4; out.push(bytes.subarray(p, p + len)); p += len; }
    return out;
  };
  const sha1 = async (d: Uint8Array) => new Uint8Array(await crypto.subtle.digest('SHA-1', d as BufferSource));
  const pw = (s: string) => { const o = new Uint8Array(s.length * 2); for (let i = 0; i < s.length; i++) { o[i * 2] = s.charCodeAt(i) >> 8; o[i * 2 + 1] = s.charCodeAt(i) & 0xff; } return o; };
  void storePass; // a integridade do arquivo (SHA-1 com "Mighty Aphrodite") não é conferida
  for (let i = 0; i < count; i++) {
    const tag = dv.getUint32(p); p += 4;
    const name = utf(); p += 8;
    if (tag === 2) { utf(); const len = dv.getUint32(p); p += 4 + len; continue; }
    const len = dv.getUint32(p); p += 4;
    const epki = bytes.subarray(p, p + len); p += len;
    const chain = certs();
    if (name.toLowerCase() !== alias.toLowerCase()) continue;
    const seq = forge.asn1.fromDer(binary(epki)).value as forge.asn1.Asn1[];
    const data = octets(seq[1].value as string);
    const salt = data.subarray(0, 20), enc = data.subarray(20, data.length - 20), check = data.subarray(data.length - 20);
    const pass = pw(keyPass);
    const plain = new Uint8Array(enc.length);
    let digest = salt;
    for (let off = 0; off < enc.length; off += 20) {
      const buf = new Uint8Array(pass.length + digest.length); buf.set(pass); buf.set(digest, pass.length);
      digest = await sha1(buf);
      for (let k = 0; k < 20 && off + k < enc.length; k++) plain[off + k] = enc[off + k] ^ digest[k];
    }
    const verify = new Uint8Array(pass.length + plain.length); verify.set(pass); verify.set(plain, pass.length);
    const got = await sha1(verify);
    if (got.some((v, k) => v !== check[k])) throw new Error('Senha da chave incorreta.');
    return { pkcs8: plain, cert: new Uint8Array(chain[0]) };
  }
  throw new Error(`Alias "${alias}" não encontrado na keystore.`);
}

export async function loadKeystore(file: Blob, alias: string, storePass: string, keyPass: string): Promise<SigningKey> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0xfe && bytes[1] === 0xed && bytes[2] === 0xfe && bytes[3] === 0xed) return fromJks(bytes, alias, storePass, keyPass || storePass);
  if (bytes[0] === 0xce && bytes[1] === 0xce) throw new Error('Keystore JCEKS não é suportada. Converta para PKCS#12 com keytool -importkeystore.');
  return fromPkcs12(bytes, alias, storePass || keyPass);
}

const DEBUG_KEY = 'build.runner.debugKey';

/** chave de depuração desta instalação (gerada na primeira vez) */
export async function debugKey(): Promise<SigningKey> {
  const store = await secrets();
  const saved = await store.get(DEBUG_KEY);
  if (saved) {
    const { pkcs8, cert } = JSON.parse(saved) as { pkcs8: string; cert: string };
    return { pkcs8: fromB64(pkcs8), cert: fromB64(cert) };
  }
  const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: Uint8Array.of(1, 0, 1), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const key = forge.pki.privateKeyFromAsn1(forge.asn1.fromDer(binary(pkcs8))) as forge.pki.rsa.PrivateKey;
  const cert = forge.pki.createCertificate();
  cert.publicKey = forge.pki.rsa.setPublicKey(key.n, key.e);
  cert.serialNumber = '01' + forge.util.bytesToHex(binary(crypto.getRandomValues(new Uint8Array(8))));
  cert.validity.notBefore = new Date(Date.now() - 86400000);
  cert.validity.notAfter = new Date(); cert.validity.notAfter.setUTCFullYear(cert.validity.notBefore.getUTCFullYear() + 30);
  const name = [{ name: 'commonName', value: 'GameIDE Debug' }, { name: 'organizationName', value: 'GameIDE' }];
  cert.setSubject(name); cert.setIssuer(name);
  cert.sign(key, forge.md.sha256.create());
  const result = fromForge(key, cert);
  await store.set(DEBUG_KEY, JSON.stringify({ pkcs8: toB64(result.pkcs8), cert: toB64(result.cert) }));
  return result;
}
