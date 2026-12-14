from faixas import *
import zipfile,base64
E=P/'entrega'
INSTRUCOES="""GameIDE • Estúdio Aurora

Abra o ZIP de um jogo diretamente em Importar, na página inicial da GameIDE. Em seguida, entre no projeto e use Executar.

Telhas e Tambores • LÖVE
Busque os músicos nos telhados e colete as notas. Pise nos tambores para ganhar altura. Use as setas ou A e D e pule com Espaço. No celular, segure uma seta e toque no botão amarelo.

Maré de Cores • Solar2D
Desenhe caminhos entre peixes iguais. Arraste o dedo ou o mouse pelas células vizinhas. Reúna os pares sem cruzar as trilhas para liberar o próximo recife.

Órbita de Mel • MonoGame
Segure a tela ou Espaço para diminuir a velocidade da abelha. Solte quando a trajetória ficar verde. Passe perto do centro de cada flor para fazer um pouso perfeito.

Os projetos incluem imagens, trilhas, efeitos, metadados e os geradores de arte em tools ou ferramentas. Os avisos de licença estão nos arquivos ASSETS_LICENSES.md. O arquivo .love é a versão empacotada de Telhas e Tambores para o runtime LÖVE.

Aula • Primeiro Compasso
1. Crie um projeto LÖVE vazio de 960 × 540 em paisagem.
2. Extraia Arte-e-som.zip. No painel Arquivos, importe os oito arquivos na raiz, ao lado de main.lua.
3. Abra o main.lua da primeira etapa, copie o conteúdo inteiro e substitua o código no editor. Salve e execute.
4. Repita o processo para as etapas seguintes. Cada versão inclui as anteriores.
5. Na última, toque, clique ou pressione Espaço quando a nota passar sobre a marca amarela. Tente acertar pelo menos seis das oito notas.
6. Para conferir o resultado sem montar a aula, importe o ZIP Primeiro-Compasso em um projeto separado.

As imagens e a amostra de áudio da aula foram criadas para Telhas e Tambores e são disponibilizadas sob CC0 1.0.
"""
def kit():
    with zipfile.ZipFile(E/'Materiais-GameIDE.zip','w',compression=8) as z:
        z.writestr('Comece aqui.txt',INSTRUCOES)
        for folder in ['Projetos','Oficina']:
            for f in sorted((E/folder).rglob('*')):
                if f.is_file():z.write(f,f.relative_to(E).as_posix())
    assert zipfile.ZipFile(E/'Materiais-GameIDE.zip').testzip() is None
def viewer():
    names=['Trailer','Por dentro da GameIDE','Aula de Primeiro Compasso','Shorts']
    records=[]
    for i,id in enumerate(NOMES):
        title,blurb,*_=nome(id,'txt').read_text(encoding='utf8').split('\n\n')
        subs=nome(id,'pt-BR.srt').read_text(encoding='utf8')
        vtt='WEBVTT\n\n'+re.sub(r'(\d\d:\d\d:\d\d),(\d{3})',r'\1.\2',subs)+'\n'
        _,_,chap,n=faixas(id)
        def tc(t):return f'{t//60:02}:{t%60:02}'
        records.append(dict(name=names[i],file=NOMES[id],title=title,intro=blurb,vtt=vtt,time=tc(round(n/30)),size='1080 × 1920' if i==3 else '1920 × 1080',chapters=[(s/F,tc(s//F),ch) for s,ch in chap]))
    logo=base64.b64encode((ROOT/'public/brand/192x192.png').read_bytes()).decode()
    html=(P/'producao/sessao.html').read_text(encoding='utf8').replace('@@ICON@@',logo).replace('@@FILMES@@',json.dumps(records,ensure_ascii=False))
    (E/'GameIDE.html').write_text(html,encoding='utf8')
def bundle():
    dest=E/'Publicacao-GameIDE.zip'
    with zipfile.ZipFile(dest,'w',compression=zipfile.ZIP_STORED) as z:
        for n in ['GameIDE.html','Materiais-GameIDE.zip']:
            z.write(E/n,n)
        for d in ['Projetos','Oficina','YouTube','Partidas']:
            for f in (E/d).rglob('*'):
                if f.is_file():z.write(f,f.relative_to(E).as_posix())
        for id in NOMES:
            for ext in ['mp4','txt','pt-BR.srt','jpg']:assert 'YouTube/'+nome(id,ext).name in z.namelist()
    print(dest,dest.stat().st_size,flush=True)
    assert zipfile.ZipFile(dest).testzip() is None
if __name__=='__main__':
    kit()
    viewer()
    if 'zip' in sys.argv:bundle()