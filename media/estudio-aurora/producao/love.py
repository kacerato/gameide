from tour import *
def build(pg,c):
    inicio(pg,c,T)
    c.menu('Build')
    c.click('=Arquivo .love')
    c.click('=Gerar build',1.6)
    with pg.expect_download(timeout=10000) as dl:c.click('=Baixar')
    target=L/'Telhas-e-Tambores.love'
    dl.value.save_as(str(target))
    with zipfile.ZipFile(target) as z:
        assert z.testzip() is None
        sources=ROOT/'games'/T
        names=z.namelist()
        assert all(z.read(f)==(sources/f).read_bytes() for f in names if f.endswith('.lua'))
        assert all(f.relative_to(sources).as_posix() in names for folder in ['assets','maps'] for f in (sources/folder).glob('*'))
        print('LÖVE',len(names),'arquivos, todos os fontes conferidos')
    os.replace(target,P/'entrega/Projetos'/target.name)
if __name__=='__main__':take('build',build,1)