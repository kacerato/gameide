"""Sinos de vidro, baixo macio e percussão sintetizados para o jogo (CC0)."""
from pathlib import Path
import numpy as np
import wave

OUT = Path(__file__).resolve().parents[1] / "Content"
SR = 44100
TAU = np.pi*2


def write(name, a):
    with wave.open(str(OUT/(str(name)+'.wav')), "wb") as out:
        out.setparams((1, 2, SR, len(a), 'NONE', ''))
        out.writeframes(np.rint(np.clip(a, -1, 1)*32767).astype('<i2').tobytes())


def read(name):
    with wave.open(str(OUT/(name+'.wav')), "rb") as f:
        return np.frombuffer(f.readframes(f.getnframes()),dtype='<i2') / 32768


def bell(note, duration, bright=.35, shift=0):
    f = 440*2**((note-69)/12)
    t = np.arange(round(SR*duration))/SR
    p = TAU*(f*t + shift*t*t*.5)
    return (np.sin(p)+bright*np.sin(2*p)*np.exp(-5*t)+.18*np.sin(3*p))*np.exp(-4*t/duration)*np.minimum(t*190,1)*np.minimum((duration-t)*85,1)


def render():
    # Oito compassos de uma valsa a duas vozes. O final das notas atravessa a emenda.
    step = .25
    theme = np.zeros(round(SR*48*step))
    rng = np.random.default_rng(85)
    prog=[(48,55,60,64),(43,55,59,62),(45,52,60,64),(41,53,57,60),
          (48,55,60,64),(40,52,56,59),(41,53,57,60),(43,53,59,62)]
    tune=[[76,0,79,81,0,79],[74,0,71,0,67,0],[72,0,76,79,81,0],[79,77,76,72,0,0],
          [79,0,76,72,0,74],[76,0,71,68,0,71],[69,72,76,77,76,72],[74,0,71,67,0,0]]
    def add(offset, part):
        idx=(np.arange(len(part))+int(SR*offset))%len(theme)
        theme[idx]+=part
    for i,(lo,a,b,c) in enumerate(prog):
        for j,note in enumerate(tune[i]):
            u=(i*6+j)*step
            if note:
                add(u,.19*bell(note,.61))
                add(u+.375,.043*bell(note,.37))
            add(u,.082*bell((a,b,c)[j%3],.52,.45))
            if j==0:
                add(u,.17*bell(lo-12,1.14,.13))
                t=np.arange(int(.19*SR))/SR
                add(u,.12*np.sin(TAU*(61*t-80*t*t))*np.exp(-28*t))
            if j in (2,4):
                z=rng.normal(size=round(SR*.08))
                add(u,.018*np.diff(z)*np.exp(np.linspace(0,-5,len(z)-1)))
    write('jardim',np.tanh(theme))
    for cue, seq, space, tail, slide in [
        ('partida',[72,76,79,84],.075,.29,0), ('voo',[57,69],.055,.18,430),
        ('pouso',[74,81],.078,.35,14), ('perfeito',[76,79,84],.067,.43,0),
        ('falha',[61,57,53],.10,.26,-180),('vitoria',[72,76,79,84,88,91,96],.125,.92,0),
        ('toque',[76,81],.047,.1,0)]:
        s=np.zeros(round((len(seq)*space+tail)*SR))
        for i,n in enumerate(seq):
            v=bell(n,tail,.24,slide)*.36
            k=round(i*space*SR)
            s[k:k+len(v)]+=v
        write(cue,s)


def mix(folder):
    notes=(folder/'sons.tsv').read_text().strip().splitlines()
    duration=int(notes.pop().split()[0])/60
    soundtrack=np.resize(read('jardim'),round(duration*SR))*.46
    foley=np.zeros(len(soundtrack))
    for event in notes:
        tick, name = event.split()
        start=round(int(tick)*SR/60)
        a=read(name)[:len(foley)-start]
        foley[start:start+len(a)]+=a
    soundtrack[-SR:]*=np.linspace(1,0,SR)
    write_at=folder.resolve()
    for name,data in [('trilha',soundtrack),('efeitos',foley),('mix',foley+soundtrack)]:
        write(write_at/name,data)


if __name__=='__main__':
    import sys
    if len(sys.argv)>1:mix(Path(sys.argv[1]))
    else:render()
