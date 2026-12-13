import { h, icon } from '../../ui/dom';

type Rule = { pattern: RegExp; why: string; fix: string };
export interface Diagnosis { line: number; why: string; fix: string; matched: boolean }

const rules: Rule[] = [
  { pattern: /keystore was tampered|keystore password was incorrect|cannot recover key|unrecoverablekeyexception|password verification failed/i,
    why: 'A ferramenta não conseguiu abrir a chave de assinatura.',
    fix: 'No assistente de keystore, confira a senha do arquivo, a senha da chave e o alias. Para atualizar o app, use o arquivo da publicação anterior.' },
  { pattern: /alias .*does not exist|no key with alias|keystore file .*not found|failed to read key|invalid keystore/i,
    why: 'A chave ou o alias de assinatura não foi encontrado.',
    fix: 'Selecione o arquivo original no assistente de keystore e confirme o alias usado pelo projeto.' },
  { pattern: /SDK location not found|ANDROID_HOME is not set|failed to find target with hash string|failed to install the following Android SDK/i,
    why: 'O compilador não encontrou o Android SDK ou a plataforma escolhida.',
    fix: 'Instale a plataforma no SDK Manager e confira ANDROID_HOME no computador ou servidor que executa o build.' },
  { pattern: /JAVA_HOME|unsupported class file major version|requires java|jdk (version|not found)|unsupportedclassversionerror|java\.lang\.unsupported/i,
    why: 'A versão ou o local do JDK não atende ao compilador.',
    fix: 'Confira a versão exigida pelo Gradle e pelo plugin Android. Ajuste JAVA_HOME e PATH para o mesmo JDK no ambiente de build.' },
  { pattern: /ndk (?:at|version|not|is|dir)|NDK_HOME|CXX\d{4}|ndkVersion/i,
    why: 'O NDK instalado não corresponde à configuração do projeto.',
    fix: 'Compare ndkVersion com as versões instaladas no SDK Manager. Instale a versão pedida e confira o caminho no ambiente de build.' },
  { pattern: /(?:16\s*k[bB]|16384).*(?:align|page)|(?:align|page).*(?:16\s*k[bB]|16384)/i,
    why: 'Há uma biblioteca ou pacote sem o alinhamento de páginas de 16 KB.',
    fix: 'Atualize as bibliotecas nativas, recompile e confira a seção lib no APK Analyzer.' },
  { pattern: /versionCode.*(?:used|higher|maior|utilizado|repetido)|version code .*already/i,
    why: 'O código da versão já foi usado.',
    fix: 'Abra o alvo Android e aumente o versionCode em relação ao último envio ao Play Console.' },
  { pattern: /(?:NETSDK1147|workload.*(?:not installed|needs to be installed))|\.NET SDK .*(?:não encontrado|not found)/i,
    why: 'A instalação do .NET está incompleta para este alvo.',
    fix: 'Confira as versões com dotnet --list-sdks e execute dotnet workload restore na pasta da solução.' },
  { pattern: /(?:HTTP\s*)?(?:401|403)\b.*(?:auth|forbidden|token)|recusou a autenticação/i,
    why: 'O servidor não autorizou o build.',
    fix: 'Em Servidor, confira o endereço e atualize o token de acesso. Use Testar conexão antes de tentar novamente.' },
  { pattern: /servidor de build (?:inacessível|configurado|não configurado)|failed to fetch|ECONNREFUSED|ENOTFOUND/i,
    why: 'Não foi possível se conectar ao servidor de build.',
    fix: 'Confira a URL em Servidor e toque em Testar conexão. Se o servidor estiver fora do ar, use um alvo disponível no app.' },
  { pattern: /(?:main\.lua|\.csproj).*(?:não encontrado|precisa estar)|no such file or directory|file not found/i,
    why: 'Falta um arquivo necessário para compilar.',
    fix: 'Abra Arquivos e confira o caminho e as letras maiúsculas do nome indicado no log.' },
  { pattern: /MSB3073\b/i,
    why: 'Uma ferramenta chamada pelo MSBuild devolveu um código de erro.',
    fix: 'Procure o primeiro erro acima de MSB3073. Confira o caminho do comando e as dependências dele, inclusive o pipeline de conteúdo.' },
  { pattern: /(?:corona|solar2d|código|code|status|exit).*?\b256\b/i,
    why: 'O processo do Solar2D terminou com um erro genérico.',
    fix: 'Verifique as linhas anteriores ao código 256. Confira build.settings, os plugins e a configuração de assinatura no CoronaBuilder.' },
];

export function diagnose(lines: string[]): Diagnosis | null {
  if (!lines.length) return null;
  for (const {pattern, why, fix} of rules) {
    const line = lines.findIndex(s => pattern.test(s));
    if (line >= 0) return { line, why, fix, matched: true };
  }
  const index = lines.findIndex(s => /error|erro|exception|falhou|failed|fatal/i.test(s));
  return {
    line: index < 0 ? lines.length - 1 : index, matched: false,
    why: 'O trecho disponível não identifica uma causa específica.',
    fix: 'Procure o primeiro erro no log completo. Verifique o arquivo e a linha citados antes de repetir o build.',
  };
}

export function explanation(lines: string[]) {
  const d = diagnose(lines);
  if (!d) return null;
  const start = Math.max(0, d.line - 1);
  return h('section', { class: 'bld-explanation' },
    h('h3', { class: 'bld-h' }, icon('explain-error'), 'Entenda o erro'),
    h('div', { class: 'bld-log excerpt' }, ...lines.slice(start, d.line + 2).map((line, i) =>
      h('div', { class: i + start === d.line ? 'hit' : '' }, line))),
    h('h4', null, 'Provável causa'), h('p', null, d.why),
    h('h4', null, 'Como resolver'), h('p', null, d.fix));
}
