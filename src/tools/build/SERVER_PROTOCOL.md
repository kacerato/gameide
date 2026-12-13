# Protocolo do servidor de build da GameIDE (v1)

O painel **Build** pode delegar alvos `mode: 'server'` (APK/AAB, IPA, executáveis .NET…) a um servidor HTTP
configurado em **Build → Configurar servidor** (setting `build.serverUrl`). O cliente está em
`src/tools/build/client.ts` (`HttpBuildServerClient`, implementa `BuildServerClient` de `src/core/types.ts`).

Um alvo usa o servidor assim:

```ts
async build(ctx) {
  if (!ctx.server) throw new Error('Configure um servidor de build');
  const zip = /* JSZip do projeto */;
  return ctx.server.submit({ target: 'android-apk', framework: 'love2d', zip, options: ctx.options }, ctx);
}
```

## Convenções

- URL base sem barra final, ex.: `https://build.exemplo.com`. Todas as rotas abaixo são relativas a ela.
- Todas as respostas são JSON (`Content-Type: application/json`), exceto o download de artefatos.
- Cabeçalhos enviados pelo cliente:
  - `X-GameIDE-Protocol: 1`
  - `Authorization: Bearer <token>`: opcional. O token fica no cofre de segredos do app (nunca em settings).
- **CORS:** no modo web o app roda em outra origem. O servidor deve responder ao preflight `OPTIONS` e enviar
  `Access-Control-Allow-Origin` (a origem do app ou `*`), `Access-Control-Allow-Headers: Authorization, X-GameIDE-Protocol`
  e `Access-Control-Allow-Methods: GET, POST, DELETE`.
- Erros: status HTTP ≥ 400 com corpo `{ "error": "mensagem legível" }`. 401/403 = token inválido.
- Use **HTTPS**: o envio inclui o projeto inteiro e pode incluir senhas de assinatura.

## 1. `GET /v1/info` (opcional, usado por "Testar conexão")

```json
{ "name": "Meu servidor", "version": "1.4.0", "protocol": 1,
  "targets": [{ "framework": "love2d", "target": "android-apk" }] }
```

## 2. `POST /v1/builds`: criar job

`multipart/form-data` com as partes:

| parte          | tipo   | conteúdo |
|----------------|--------|----------|
| `target`       | texto  | id do `BuildTarget` (ex.: `android-apk`) |
| `framework`    | texto  | id do framework (`love2d`, `solar2d`, `monogame`…) |
| `options`      | texto  | JSON com as opções do formulário (veja abaixo) |
| `project`      | arquivo| `project.zip`: os arquivos do projeto (com `gameide.json` na raiz) |
| `file:<chave>` | arquivo| uma parte por opção do tipo arquivo (keystore, ícone…) |

`options` é um objeto JSON plano. Opções de arquivo são substituídas por uma referência à parte multipart:

```json
{
  "version": "1.2.0",
  "versionCode": 7,
  "packageId": "com.estudio.jogo",
  "icon": { "$file": "file:icon", "name": "icon.png" },
  "keystore": { "$file": "file:keystore", "name": "release.jks" },
  "keystorePassword": "…",
  "keyAlias": "upload"
}
```

Campos cujo nome contém `password`, `pass`, `secret`, `token`, `storepass`, `keypass` ou `pin` são segredos.
O cliente nunca os grava em logs nem no histórico. **O servidor também não deve registrá-los** e deve
apagar keystores e senhas assim que o job terminar.

Para Android, o assistente gera ou importa PKCS#12 com chave RSA. O campo
`file:keystore` contém o arquivo protegido. A senha é solicitada a cada build e
enviada em `keystorePassword` e `keyPassword` somente após a confirmação do
envio. Leia o alias em `keyAlias` ou em `keystoreAlias` no Solar2D. Quando
presentes, aplique `minSdkVersion`, `targetSdkVersion` e `versionCode` no
empacotamento. O painel avalia a configuração declarada e sinaliza que o AAB
final ainda precisa de revisão. O cliente não publica artefatos automaticamente.

A verificação para celulares e tablets segue a
[API de destino exigida pelo Google Play](https://support.google.com/googleplay/android-developer/answer/11926878?hl=pt-BR),
o [formato Android App Bundle](https://developer.android.com/guide/app-bundle?hl=pt-br)
e o [alinhamento das bibliotecas nativas](https://developer.android.com/guide/practices/page-sizes?hl=pt-br).

Resposta `201 Created` (ou `202 Accepted`):

```json
{ "id": "b7f3c2", "status": "queued" }
```

## 3. `GET /v1/builds/{id}?logOffset=N`: status e log incremental

O cliente consulta a cada ~1,5 s (ou após `retryAfterMs`). `logOffset` é o número de linhas de log já recebidas.
O servidor devolve só as linhas novas a partir desse índice e o próximo offset.

```json
{
  "id": "b7f3c2",
  "status": "running",
  "progress": 0.42,
  "stage": "gradle assembleRelease",
  "log": ["> Task :app:mergeReleaseResources", "> Task :app:packageRelease"],
  "logOffset": 118,
  "retryAfterMs": 1000
}
```

`status` é um destes: `queued`, `running`, `succeeded`, `failed` ou `canceled`. `progress` vai de 0 a 1 e é opcional.

Quando `status` for `succeeded`:

```json
{
  "id": "b7f3c2",
  "status": "succeeded",
  "progress": 1,
  "log": [],
  "logOffset": 240,
  "artifacts": [
    { "name": "Jogo-1.2.0.apk", "mime": "application/vnd.android.package-archive", "size": 18234112,
      "url": "/v1/builds/b7f3c2/artifacts/Jogo-1.2.0.apk" }
  ]
}
```

Quando `failed`: `{ "status": "failed", "error": "Gradle: assinatura inválida", ... }`.

`url` dos artefatos pode ser absoluta (ex.: link assinado de storage) ou relativa à URL base.
Se for de outra origem, ela também precisa de CORS. O cliente baixa cada artefato com `GET` (com o mesmo
`Authorization`) e o entrega ao IDE como `BuildArtifact { name, data: Blob, mime }`.

## 4. `DELETE /v1/builds/{id}`: cancelar

Chamado quando o usuário toca em **Cancelar**. Responda `204`. O job deve passar a `canceled`.

## 5. Retenção

Os artefatos devem ficar disponíveis por pelo menos 1 hora depois de `succeeded`. Depois disso o servidor pode apagá-los.
O app guarda uma cópia local (histórico no IndexedDB `gameide-builds`, últimos 20 builds).

## Exemplo mínimo (Node/Express, pseudo-código)

```js
app.post('/v1/builds', upload.any(), (req, res) => {
  const id = crypto.randomUUID().slice(0, 8);
  jobs[id] = { status: 'queued', log: [], progress: 0 };
  runBuild(id, req.body.target, JSON.parse(req.body.options), req.files); // assíncrono
  res.status(201).json({ id, status: 'queued' });
});
app.get('/v1/builds/:id', (req, res) => {
  const j = jobs[req.params.id]; const off = +req.query.logOffset || 0;
  res.json({ id: req.params.id, status: j.status, progress: j.progress, log: j.log.slice(off),
             logOffset: j.log.length, error: j.error, artifacts: j.artifacts });
});
app.delete('/v1/builds/:id', (req, res) => { cancel(req.params.id); res.sendStatus(204); });
```
