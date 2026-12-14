/**
 * Assinatura de APK (esquemas v1 "JAR" e v2 "APK Signature Scheme") e de AAB (JAR)
 * feita em TypeScript, com WebCrypto (RSA PKCS#1 v1.5 + SHA-256). Não depende de
 * apksigner/jarsigner, então funciona no navegador e dentro do APK da IDE.
 * Referências: https://source.android.com/docs/security/features/apksigning/v2
 */
import forge from 'node-forge';
import { entryData, makeEntry, writeZip, type WriteOptions, type ZipEntry } from './zip';

export interface SigningKey {
  /** PrivateKeyInfo (PKCS#8) DER */
  pkcs8: Uint8Array;
  /** certificado X.509 DER */
  cert: Uint8Array;
}

const te = new TextEncoder();
const sha256 = async (d: Uint8Array) => new Uint8Array(await crypto.subtle.digest('SHA-256', d as BufferSource));
const b64 = (d: Uint8Array) => { let s = ''; for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000)); return btoa(s); };
const binary = (d: Uint8Array) => { let s = ''; for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000)); return s; };
const octets = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));

async function rsaSign(key: SigningKey, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('pkcs8', key.pkcs8 as BufferSource, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, data as BufferSource));
}

/** SubjectPublicKeyInfo DER do certificado */
function publicKeyDer(cert: Uint8Array): Uint8Array {
  const c = forge.pki.certificateFromAsn1(forge.asn1.fromDer(binary(cert)));
  return octets(forge.asn1.toDer(forge.pki.publicKeyToAsn1(c.publicKey)).getBytes());
}

/* --------------------------------------------------------------- v1 (JAR) */

/** linha de manifesto com quebra em 72 bytes (continuação começa com espaço) */
function mfLine(s: string): string {
  const b = te.encode(s);
  if (b.length <= 70) return s + '\r\n';
  let out = '', first = true, i = 0;
  const td = new TextDecoder();
  while (i < b.length) {
    let n = first ? 70 : 69;
    while (i + n < b.length && (b[i + n] & 0xc0) === 0x80) n--; // não corta no meio de um caractere UTF-8
    out += (first ? '' : ' ') + td.decode(b.subarray(i, i + n)) + '\r\n';
    i += n; first = false;
  }
  return out;
}

function pkcs7(key: SigningKey, signature: Uint8Array): Uint8Array {
  const a = forge.asn1, T = a.Type, C = a.Class;
  const certAsn1 = a.fromDer(binary(key.cert));
  const tbs = (certAsn1.value as forge.asn1.Asn1[])[0];
  const tbsFields = tbs.value as forge.asn1.Asn1[];
  const off = tbsFields[0].tagClass === C.CONTEXT_SPECIFIC ? 1 : 0; // [0] version
  const serial = tbsFields[off], issuer = tbsFields[off + 2];
  const oid = (o: string) => a.create(C.UNIVERSAL, T.OID, false, a.oidToDer(o).getBytes());
  const nul = () => a.create(C.UNIVERSAL, T.NULL, false, '');
  const seq = (...v: forge.asn1.Asn1[]) => a.create(C.UNIVERSAL, T.SEQUENCE, true, v);
  const set = (...v: forge.asn1.Asn1[]) => a.create(C.UNIVERSAL, T.SET, true, v);
  const int = (n: number) => a.create(C.UNIVERSAL, T.INTEGER, false, String.fromCharCode(n));
  const sha256Alg = seq(oid('2.16.840.1.101.3.4.2.1'), nul());
  const signed = seq(
    int(1),
    set(sha256Alg),
    seq(oid('1.2.840.113549.1.7.1')),
    a.create(C.CONTEXT_SPECIFIC, 0, true, [certAsn1]),
    set(seq(
      int(1),
      seq(issuer, serial),
      sha256Alg,
      seq(oid('1.2.840.113549.1.1.1'), nul()),
      a.create(C.UNIVERSAL, T.OCTETSTRING, false, binary(signature)),
    )),
  );
  const info = seq(oid('1.2.840.113549.1.7.2'), a.create(C.CONTEXT_SPECIFIC, 0, true, [signed]));
  return octets(a.toDer(info).getBytes());
}

/** remove assinaturas antigas (o runner vem assinado com a chave de quem o gerou) */
export function stripSignature(entries: ZipEntry[]): ZipEntry[] {
  return entries.filter((e) => !/^META-INF\/([^/]+\.(SF|RSA|DSA|EC)|MANIFEST\.MF)$/i.test(e.name));
}

/** acrescenta META-INF/MANIFEST.MF, <nome>.SF e <nome>.RSA */
export async function signJar(entries: ZipEntry[], key: SigningKey, opts: { name?: string; apkV2?: boolean; progress?: (f: number) => void } = {}): Promise<ZipEntry[]> {
  const list = stripSignature(entries).filter((e) => !e.name.endsWith('/'));
  let mf = 'Manifest-Version: 1.0\r\nCreated-By: 1.0 (GameIDE)\r\n\r\n';
  const sections: [string, string][] = [];
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    const digest = b64(await sha256(await entryData(e)));
    const section = mfLine('Name: ' + e.name) + 'SHA-256-Digest: ' + digest + '\r\n\r\n';
    sections.push([e.name, section]);
    mf += section;
    if (i % 32 === 0) opts.progress?.(i / list.length);
  }
  const mfBytes = te.encode(mf);
  let sf = 'Signature-Version: 1.0\r\nCreated-By: 1.0 (GameIDE)\r\nSHA-256-Digest-Manifest: ' + b64(await sha256(mfBytes)) + '\r\n';
  if (opts.apkV2) sf += 'X-Android-APK-Signed: 2\r\n';
  sf += '\r\n';
  for (const [name, section] of sections) sf += mfLine('Name: ' + name) + 'SHA-256-Digest: ' + b64(await sha256(te.encode(section))) + '\r\n\r\n';
  const sfBytes = te.encode(sf);
  const sig = await rsaSign(key, sfBytes);
  const base = (opts.name ?? 'CERT').toUpperCase().replace(/[^A-Z0-9_-]/g, '_').slice(0, 8) || 'CERT';
  const meta = [
    await makeEntry('META-INF/MANIFEST.MF', mfBytes),
    await makeEntry(`META-INF/${base}.SF`, sfBytes),
    await makeEntry(`META-INF/${base}.RSA`, pkcs7(key, sig)),
  ];
  // META-INF primeiro, como o jarsigner faz (MANIFEST.MF precisa estar no início para alguns leitores)
  return [...meta, ...stripSignature(entries)];
}

/* ---------------------------------------------------------------- v2 */

const u32 = (v: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v, true); return b; };
const u64 = (v: number) => { const b = new Uint8Array(8); const d = new DataView(b.buffer); d.setUint32(0, v >>> 0, true); d.setUint32(4, Math.floor(v / 2 ** 32), true); return b; };
const cat = (...p: Uint8Array[]) => { const n = p.reduce((s, x) => s + x.length, 0); const o = new Uint8Array(n); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
const lp = (d: Uint8Array) => cat(u32(d.length), d);
const lpSeq = (items: Uint8Array[]) => lp(cat(...items.map(lp)));

const ALGO_RSA_PKCS1_SHA256 = 0x0103;
const V2_BLOCK_ID = 0x7109871a;
const CHUNK = 1024 * 1024;

async function contentDigest(sections: Uint8Array[]): Promise<Uint8Array> {
  const digests: Uint8Array[] = [];
  for (const s of sections) {
    for (let i = 0; i < s.length; i += CHUNK) {
      const chunk = s.subarray(i, Math.min(s.length, i + CHUNK));
      digests.push(await sha256(cat(new Uint8Array([0xa5]), u32(chunk.length), chunk)));
    }
    if (s.length === 0) continue;
  }
  return sha256(cat(new Uint8Array([0x5a]), u32(digests.length), ...digests));
}

/** insere o APK Signing Block (v2) num zip já alinhado e com assinatura v1 */
export async function signApkV2(apk: Uint8Array, key: SigningKey): Promise<Uint8Array> {
  const dv = new DataView(apk.buffer, apk.byteOffset, apk.byteLength);
  const eocdAt = apk.length - 22;
  if (dv.getUint32(eocdAt, true) !== 0x06054b50) throw new Error('APK com comentário no zip não é suportado');
  const cdAt = dv.getUint32(eocdAt + 16, true);
  const entries = apk.subarray(0, cdAt), cd = apk.subarray(cdAt, eocdAt), eocd = apk.slice(eocdAt);
  const digest = await contentDigest([entries, cd, eocd]);
  const signedData = cat(
    lpSeq([cat(u32(ALGO_RSA_PKCS1_SHA256), lp(digest))]),
    lpSeq([key.cert]),
    lpSeq([]),
  );
  const signature = await rsaSign(key, signedData);
  const signer = cat(lp(signedData), lpSeq([cat(u32(ALGO_RSA_PKCS1_SHA256), lp(signature))]), lp(publicKeyDer(key.cert)));
  const value = lpSeq([signer]);
  const pair = cat(u64(4 + value.length), u32(V2_BLOCK_ID), value);
  const size = pair.length + 8 + 16; // pares + tamanho repetido + mágica
  const block = cat(u64(size), pair, u64(size), te.encode('APK Sig Block 42'));
  new DataView(eocd.buffer).setUint32(16, cdAt + block.length, true);
  return cat(entries, block, cd, eocd);
}

/** APK final: v1 + alinhamento + v2 */
export async function signApk(entries: ZipEntry[], key: SigningKey, write: WriteOptions, progress?: (f: number) => void): Promise<Uint8Array> {
  const signed = await signJar(entries, key, { apkV2: true, progress });
  return signApkV2(writeZip(signed, write), key);
}
