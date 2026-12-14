from pathlib import Path
import zipfile,json
P=Path(__file__).resolve().parents[1]
DEST=P/'entrega/Projetos'
T,M,O='telhas-e-tambores','mare-de-cores','orbita-de-mel'
def empacotar(game):
    DEST.mkdir(parents=True,exist_ok=True)
    folder=P.parents[1]/'games'/game
    with zipfile.ZipFile(DEST/(game+'.zip'),'w',compression=8) as z:
        for f in sorted(folder.rglob('*')):
            if not f.is_file():continue
            k=f.relative_to(folder).as_posix()
            if '__pycache__' in k or k.split('/')[0] in ('obj','bin','builds','.git','.vs','artifacts') or f.suffix in ('.bak','.log','.tmp','.pyc'):continue
            if k=='gameide.json':
                m=json.loads(f.read_text(encoding='utf-8-sig'))
                m['settings'].pop('repoGame',None)
                z.writestr(k,json.dumps(m,ensure_ascii=False,indent=2)+'\n')
            else:z.write(f,k)
        print(game,len(z.namelist()),m['entry'] in z.namelist())
    assert zipfile.ZipFile(DEST/(game+'.zip')).testzip() is None
if __name__=='__main__':
    for g in (T,M,O):empacotar(g)
