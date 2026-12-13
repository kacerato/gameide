import forge from 'node-forge';

export interface KeyInput { alias: string; password: string; owner?: string; file?: ArrayBuffer }
export interface KeyResult { bytes: Uint8Array; alias: string; expires: string; fingerprint: string }

const binary = (bytes: Uint8Array) => {
  let result = '';
  for (let i = 0; i < bytes.length; i += 0x8000) result += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return result;
};
const octets = (s: string) => Uint8Array.from(s, v => v.charCodeAt(0));

async function createKey({owner, alias, password}: KeyInput) {
  const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 3072,
    publicExponent: Uint8Array.of(1, 0, 1), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const encoded = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const key = forge.pki.privateKeyFromAsn1(forge.asn1.fromDer(binary(encoded)));
  encoded.fill(0);
  const cert = forge.pki.createCertificate();
  cert.publicKey = forge.pki.rsa.setPublicKey(key.n, key.e);
  cert.serialNumber = '01' + forge.util.bytesToHex(binary(crypto.getRandomValues(new Uint8Array(15))));
  cert.validity.notBefore = new Date();
  cert.validity.notAfter = new Date();
  cert.validity.notAfter.setUTCFullYear(cert.validity.notBefore.getUTCFullYear() + 30);
  // @types/node-forge types valueTagClass as Class, but x509.js expects an ASN.1 type tag.
  const name = [{ name: 'commonName', value: owner!, valueTagClass: Number(forge.asn1.Type.UTF8) }];
  cert.setSubject(name);
  cert.setIssuer(name);
  cert.setExtensions([{ name: 'basicConstraints', cA: false }, { name: 'keyUsage', digitalSignature: true }]);
  cert.sign(key, forge.md.sha256.create());
  const pfx = forge.pkcs12.toPkcs12Asn1(key, cert, password, {
    friendlyName: alias, algorithm: 'aes256', count: 100000, saltSize: 16, useMac: true,
  });
  return octets(forge.asn1.toDer(pfx).getBytes());
}

function inspectKey(bytes: Uint8Array, {alias, password}: KeyInput): KeyResult {
  if (bytes[0] === 0xfe && bytes[1] === 0xed) {
    throw new Error('Formato JKS antigo. Use o campo de arquivo do alvo ou converta uma cópia para PKCS#12 com keytool.');
  }
  let bags: forge.pkcs12.Bag[];
  try {
    const pfx = forge.asn1.fromDer(binary(bytes));
    if (!Array.isArray(pfx.value) || pfx.value.length < 3) throw new Error();
    bags = forge.pkcs12.pkcs12FromAsn1(pfx, true, password).safeContents.flatMap(entry => entry.safeBags);
  } catch {
    throw new Error('Não foi possível abrir a keystore. Confira o arquivo PKCS#12 e a senha.');
  }
  const bag = bags.find(b => b.type === forge.pki.oids.pkcs8ShroudedKeyBag &&
    String(b.attributes.friendlyName?.[0] ?? '').toLowerCase() === alias.toLowerCase());
  if (!bag) throw new Error('Alias não encontrado entre as chaves protegidas. Confira o nome da chave.');
  const key = bag.key;
  if (!key || key.n.bitLength() < 2048) throw new Error('Selecione uma chave RSA de 2048 bits ou mais.');
  const cert = bags.map(b => b.cert).find(c => {
    const pub = c?.publicKey as forge.pki.rsa.PublicKey | undefined;
    return pub?.n?.compareTo(key.n) === 0 && pub.e.compareTo(key.e) === 0;
  });
  if (!cert) throw new Error('Não há certificado correspondente à chave de upload.');
  if (cert.validity.notAfter.getTime() < Date.now() || cert.validity.notBefore.getTime() > Date.now()) {
    throw new Error('O certificado está fora do prazo de validade. Confira o relógio e o arquivo.');
  }
  const digest = forge.md.sha256.create();
  digest.update(forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes());
  const fingerprint = digest.digest().toHex().toUpperCase().match(/../g)!.join(':');
  return { bytes, alias, expires: cert.validity.notAfter.toISOString(), fingerprint };
}

self.onmessage = async (e: MessageEvent<KeyInput>) => {
  try {
    const bytes = e.data.file ? new Uint8Array(e.data.file) : await createKey(e.data);
    const result = inspectKey(bytes, e.data);
    self.postMessage({ result }, { transfer: [bytes.buffer] });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Não foi possível concluir a operação.' });
  }
};
