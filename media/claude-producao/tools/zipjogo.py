"""Empacota games/<id> num zip para IMPORTAR na IDE (cópia independente, sem vínculo com o repositório).
Remove settings.repoGame do gameide.json para a ferramenta 'Jogos do repositório' não sincronizar nada de volta."""
import json, os, sys, zipfile, fnmatch
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
SKIP_DIRS = {'builds', 'docs', 'tools', 'bin', 'obj', 'Android', '.git', 'node_modules', 'iOS'}
def main(gid, out):
    src = os.path.join(REPO, 'games', gid)
    man = json.load(open(os.path.join(src, 'gameide.json'), encoding='utf8')) if os.path.exists(os.path.join(src, 'gameide.json')) else None
    excl = (man or {}).get('build', {}).get('exclude', [])
    n = 0
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for d, dirs, files in os.walk(src):
            rel_d = os.path.relpath(d, src).replace('\\', '/')
            dirs[:] = [x for x in dirs if not (rel_d == '.' and x in SKIP_DIRS) and not x.startswith('.')]
            for f in files:
                rel = (f if rel_d == '.' else rel_d + '/' + f)
                if any(fnmatch.fnmatch(rel, e) for e in excl if not e.startswith('docs') ): continue
                if f.endswith(('.md', '.psd', '.aseprite', '.kra')): continue
                if rel == 'gameide.json' and man:
                    m = dict(man); s = dict(m.get('settings', {})); s.pop('repoGame', None); m['settings'] = s
                    z.writestr(rel, json.dumps(m, ensure_ascii=False, indent=2)); n += 1; continue
                z.write(os.path.join(d, f), rel); n += 1
        for extra in sys.argv[3:]:
            z.write(os.path.join(src, extra), extra); n += 1
    print(gid, n, 'arquivos', round(os.path.getsize(out) / 1e6, 1), 'MB')
if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
