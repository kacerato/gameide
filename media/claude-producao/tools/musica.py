#!/usr/bin/env python3
"""
musica.py - gerador procedural de trilhas e sons de UI para os videos do GameIDE
("Vale do Broto"). Tudo sintetizado do zero (numpy + stdlib), melodias originais.
Licenca do audio gerado: CC0-1.0 (dominio publico).

Uso:  python musica.py <pasta_de_saida>

Gera (48 kHz, 16 bit, estereo):
  trilha_trailer.wav  (+ .json com BPM, compasso e inicio das secoes)
  trilha_longa.wav    (+ .json, loop perfeito)
  trilha_tutorial.wav (+ .json, loop perfeito)
  ui_tap, ui_whoosh, ui_pop, ui_success, ui_type, ui_type1..3, logo_sting
"""
import sys, os, json, time, wave
import numpy as np

SR = 48000
RNG = np.random.default_rng(20261214)   # semente fixa -> saida reprodutivel
TWO_PI = 2.0 * np.pi


def mtof(m):
    return 440.0 * 2.0 ** ((m - 69) / 12.0)


# --------------------------------------------------------------------------
# Osciladores (PolyBLEP = anti-aliasing para dente-de-serra e pulso)
# --------------------------------------------------------------------------
def _phase(f, n, ph0=None):
    if ph0 is None:
        ph0 = RNG.random()
    n = int(n)
    if np.ndim(f) == 0:                      # frequencia fixa: caminho rapido
        inc = float(f) / SR
        return (ph0 + inc * np.arange(n)) % 1.0, inc
    inc = np.broadcast_to(np.asarray(f, dtype=np.float64) / SR, (n,)).copy()
    ph = (np.cumsum(inc) - inc + ph0) % 1.0
    return ph, inc


def _blep(t, dt):
    r = np.zeros_like(t)
    scalar = np.ndim(dt) == 0
    m = t < dt
    x = t[m] / (dt if scalar else dt[m])
    r[m] = x + x - x * x - 1.0
    m = t > 1.0 - dt
    x = (t[m] - 1.0) / (dt if scalar else dt[m])
    r[m] = x * x + x + x + 1.0
    return r


def osc_saw(f, n, ph0=None):
    t, dt = _phase(f, n, ph0)
    return 2.0 * t - 1.0 - _blep(t, dt)


def osc_pulse(f, n, duty=0.5, ph0=None):
    t, dt = _phase(f, n, ph0)
    y = np.where(t < duty, 1.0, -1.0)
    y += _blep(t, dt)
    y -= _blep((t - duty) % 1.0, dt)
    return y - (2.0 * duty - 1.0)


def osc_tri(f, n, ph0=None):
    # harmonicos caem com 1/n^2 -> aliasing desprezivel nas faixas usadas
    t, _ = _phase(f, n, ph0)
    return 1.0 - 4.0 * np.abs(t - 0.5)


def osc_sine(f, n, ph0=0.0):
    t, _ = _phase(f, n, ph0)
    return np.sin(TWO_PI * t)


def adsr(n_on, a, d, s, r):
    """Envelope ADSR (ataque linear, decaimento/release exponenciais)."""
    n_on = max(1, int(n_on))
    A = max(1, int(a * SR))
    R = max(16, int(r * SR))
    g = np.arange(n_on, dtype=np.float64)
    dec = max(1e-4, d) * SR
    on = np.where(g < A, g / A, s + (1.0 - s) * np.exp(-np.maximum(g - A, 0) / dec))
    k = np.arange(R, dtype=np.float64)
    rel = on[-1] * np.exp(-5.0 * k / R) * (1.0 - k / R)
    return np.concatenate([on, rel])


# --------------------------------------------------------------------------
# Filtros: resposta exata de biquads RBJ aplicada no dominio da frequencia
# (equivale ao filtro IIR em regime permanente; circular -> perfeito p/ loops)
# --------------------------------------------------------------------------
def biquad_resp(kind, f0, q, freqs, gain_db=0.0, z=None):
    f0 = min(f0, SR * 0.45)
    w0 = TWO_PI * f0 / SR
    c, al = np.cos(w0), np.sin(w0) / (2.0 * q)
    A = 10.0 ** (gain_db / 40.0)
    a = (1 + al, -2 * c, 1 - al)
    if kind == 'lp':
        b = ((1 - c) / 2, 1 - c, (1 - c) / 2)
    elif kind == 'hp':
        b = ((1 + c) / 2, -(1 + c), (1 + c) / 2)
    elif kind == 'bp':
        b = (al, 0.0, -al)
    elif kind == 'peak':
        b = (1 + al * A, -2 * c, 1 - al * A)
        a = (1 + al / A, -2 * c, 1 - al / A)
    else:
        raise ValueError(kind)
    if z is None:
        z = np.exp(-1j * TWO_PI * freqs / SR)
    return (b[0] + b[1] * z + b[2] * z * z) / (a[0] + a[1] * z + a[2] * z * z)


_FGRID = np.linspace(0.0, SR / 2, 96001)    # grade de 0,25 Hz


def resp(stages, n):
    """Resposta complexa dos biquads nos bins do rfft(n): calculada numa grade fina
    e interpolada (a resposta e suave; erro desprezivel, bem mais rapido)."""
    H = np.ones(len(_FGRID), dtype=np.complex128)
    for st in stages:
        H *= biquad_resp(st[0], st[1], st[2], _FGRID, st[3] if len(st) > 3 else 0.0)
    fb = np.arange(n // 2 + 1) * (SR / n)
    out = np.empty(len(fb), np.complex64)
    out.real = np.interp(fb, _FGRID, H.real)
    out.imag = np.interp(fb, _FGRID, H.imag)
    return out


def eq(x, stages):
    if not stages:
        return x
    n = x.shape[0]
    fr = np.fft.rfftfreq(n, 1.0 / SR)
    H = np.ones(len(fr), dtype=np.complex128)
    for st in stages:
        H *= biquad_resp(st[0], st[1], st[2], fr, st[3] if len(st) > 3 else 0.0)
    X = np.fft.rfft(x, axis=0)
    X *= H[:, None] if x.ndim == 2 else H
    return np.fft.irfft(X, n, axis=0).astype(x.dtype)


def eq_shot(x, stages, pad=8192):
    n = x.shape[0]
    p = np.pad(x, ((0, pad),) + ((0, 0),) * (x.ndim - 1))
    return eq(p, stages)[:n]


def conv_circ(x, ir):
    n = x.shape[0]
    X = np.fft.rfft(x, axis=0)
    X *= np.fft.rfft(ir, n, axis=0)
    return np.fft.irfft(X, n, axis=0)


def sweep_noise(n, f0, f1, q, rng, curve=None):
    """Ruido com passa-faixa varrendo f0->f1 (overlap-add com janela Hann)."""
    win, hop = 1024, 256
    noise = rng.standard_normal(n + win)
    out = np.zeros(n + win)
    w = np.hanning(win)
    fr = np.fft.rfftfreq(win, 1.0 / SR)
    for pos in range(0, n, hop):
        x = pos / max(1, n - 1)
        if curve is not None:
            x = curve(x)
        fc = f0 * (f1 / f0) ** x
        H = np.abs(biquad_resp('bp', fc, q, fr))
        seg = noise[pos:pos + win] * w
        out[pos:pos + win] += np.fft.irfft(np.fft.rfft(seg) * H, win)
    return out[:n] / 2.0


# --------------------------------------------------------------------------
# Instrumentos (retornam mono ou estereo, ja com envelope)
# --------------------------------------------------------------------------
def inst_pad(m, dur, vel, att=0.4, rel=1.1):
    f = mtof(m)
    env = adsr(dur * SR, att, 1.6, 0.75, rel)
    n = len(env)
    a = osc_saw(f * 2 ** (-8 / 1200), n)
    b = osc_saw(f, n)
    c = osc_saw(f * 2 ** (9 / 1200), n)
    L = a + 0.6 * b + 0.35 * c
    R = c + 0.6 * b + 0.35 * a
    return np.stack([L, R], 1) * (env * vel * 0.2)[:, None]


def inst_bass(m, dur, vel, rel=0.06):
    f = mtof(m)
    env = adsr(dur * SR, 0.004, 0.35, 0.75, rel)
    n = len(env)
    t, _ = _phase(f, n, 0.75)          # comeca em zero (tri e seno)
    y = 0.75 * (1.0 - 4.0 * np.abs(t - 0.5)) + 0.4 * np.sin(TWO_PI * (t - 0.75))
    return y * env * vel


def inst_lead(m, dur, vel, duty=0.3, vib_c=14, dc=5):
    f = mtof(m)
    env = adsr(dur * SR, 0.008, 0.3, 0.62, 0.12)
    n = len(env)
    t = np.arange(n) / SR
    vib = 2 ** (vib_c / 1200 * np.sin(TWO_PI * 5.4 * t) * np.clip((t - 0.15) / 0.25, 0, 1))
    a = osc_pulse(f * vib * 2 ** (-dc / 1200), n, duty)
    b = osc_pulse(f * vib * 2 ** (dc / 1200), n, duty)
    return np.stack([0.62 * a + 0.38 * b, 0.38 * a + 0.62 * b], 1) * (env * vel * 0.5)[:, None]


def inst_arp(m, dur, vel, kind='pulse', duty=0.25):
    f = mtof(m)
    env = adsr(dur * SR, 0.002, 0.10, 0.18, 0.07)
    n = len(env)
    if kind == 'pulse':
        y = osc_pulse(f, n, duty) * 0.6
    else:
        y = osc_tri(f, n)
    return y * env * vel


def inst_bell(m, dur, vel, kind='bell'):
    f = mtof(m)
    n = int((dur + 1.4) * SR)
    t = np.arange(n) / SR
    parts = ([(1, 1, 1.3), (2.0, .3, .5), (3.01, .1, .25), (4.17, .05, .12)] if kind == 'bell'
             else [(1, 1, .55), (3.93, .16, .09), (2.0, .12, .2)])
    y = np.zeros(n)
    for ratio, amp, tau in parts:
        if f * ratio < SR * 0.4:
            y += amp * np.sin(TWO_PI * f * ratio * t + RNG.random() * 6.28) * np.exp(-t / tau)
    y *= np.clip(t / 0.004, 0, 1)
    off = int(dur * SR)
    y[off:] *= np.exp(-np.arange(n - off) / (0.25 * SR))
    y[-256:] *= np.linspace(1, 0, 256)
    return y * vel * 0.5


def inst_ep(m, dur, vel):
    """Piano eletrico FM suave (trilha tutorial)."""
    f = mtof(m)
    env = adsr(dur * SR, 0.004, 1.1, 0.3, 0.35)
    n = len(env)
    t = np.arange(n) / SR
    idx = 1.3 * np.exp(-t / 0.22) + 0.12
    mod = np.sin(TWO_PI * f * t + RNG.random())
    car = np.sin(TWO_PI * f * t + idx * mod) + 0.12 * np.sin(TWO_PI * 2 * f * t) * np.exp(-t / 0.15)
    trem = 0.12 * np.sin(TWO_PI * 4.3 * t)
    y = car * env * vel * 0.5
    return np.stack([y * (1 + trem), y * (1 - trem)], 1)


# ---- bateria (amostras sintetizadas uma vez)
def _drum_rng():
    return np.random.default_rng(777)


def drum_kick(soft=False):
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    f = (44 + 85 * np.exp(-t / 0.03)) if soft else (46 + 120 * np.exp(-t / 0.028))
    ph = TWO_PI * np.cumsum(f) / SR
    y = np.sin(ph) * np.exp(-t / (0.22 if soft else 0.2))
    click = eq_shot(_drum_rng().standard_normal(n), [('lp', 2500, .7)]) * np.exp(-t / 0.004) * 0.12
    y = (y + (0 if soft else click)) * np.clip(t / 0.001, 0, 1)
    y[-512:] *= np.linspace(1, 0, 512)
    return y


def drum_snare(soft=False):
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    r = _drum_rng()
    nz = eq_shot(r.standard_normal(n), [('bp', 2400 if soft else 1900, .6), ('lp', 5000 if soft else 9000, .7)])
    y = nz * np.exp(-t / (0.06 if soft else 0.11)) * 1.4
    y += 0.6 * np.sin(TWO_PI * (330 if soft else 190) * t) * np.exp(-t / (0.02 if soft else 0.06))
    y *= np.clip(t / 0.0007, 0, 1)
    y[-512:] *= np.linspace(1, 0, 512)
    return y


def drum_hat(open_=False):
    n = int((0.4 if open_ else 0.08) * SR)
    t = np.arange(n) / SR
    nz = eq_shot(_drum_rng().standard_normal(n), [('hp', 6500, .7), ('lp', 13000, .7)])
    y = nz * np.exp(-t / (0.13 if open_ else 0.018)) * np.clip(t / 0.0005, 0, 1)
    y[-256:] *= np.linspace(1, 0, 256)
    return y


def drum_shaker():
    n = int(0.09 * SR)
    t = np.arange(n) / SR
    nz = eq_shot(_drum_rng().standard_normal(n), [('bp', 6000, .9), ('lp', 11000, .7)])
    y = nz * np.clip(t / 0.008, 0, 1) * np.exp(-np.maximum(t - 0.008, 0) / 0.025)
    y[-256:] *= np.linspace(1, 0, 256)
    return y


def drum_crash():
    n = int(2.6 * SR)
    t = np.arange(n) / SR
    r = _drum_rng()
    nz = eq_shot(r.standard_normal((n, 2)), [('hp', 3800, .7), ('lp', 11000, .7)])
    y = nz * (np.exp(-t / 0.75) * np.clip(t / 0.001, 0, 1))[:, None]
    y[-1024:] *= np.linspace(1, 0, 1024)[:, None]
    return y


# --------------------------------------------------------------------------
# Harmonia
# --------------------------------------------------------------------------
NOTE = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6,
        'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
QUAL = {'': [0, 4, 7], 'm': [0, 3, 7], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10],
        'm9': [0, 3, 7, 10, 14], 'maj9': [0, 4, 7, 11, 14], '6': [0, 4, 7, 9], '7': [0, 4, 7, 10],
        '7sus': [0, 5, 7, 10, 14], 'sus': [0, 5, 7], 'add9': [0, 4, 7, 14], '69': [0, 4, 9, 14]}


def chord(name):
    root = name[:2] if len(name) > 1 and name[1] in '#b' else name[:1]
    return NOTE[root], QUAL[name[len(root):]]


def voicing(ch, lo):
    pc, ints = ch
    base = lo + ((pc - lo) % 12)
    return [base + i for i in ints]


def bass_root(ch, lo=36):
    return lo + ((ch[0] - lo) % 12)


# --------------------------------------------------------------------------
# Trilha / mixagem
# --------------------------------------------------------------------------
def reverb_ir(rt60=1.8, length=2.4, predelay=0.014, damp=5500, seed=7):
    rng = np.random.default_rng(seed)
    n = int(length * SR)
    t = np.arange(n) / SR
    env = 10 ** (-3 * t / rt60) * np.clip(t / 0.006, 0, 1)
    env[-2048:] *= np.linspace(1, 0, 2048)
    ir = rng.standard_normal((n, 2)) * env[:, None]
    ir = eq_shot(ir, [('lp', damp, .6), ('hp', 200, .6)])
    ir /= np.sqrt((ir ** 2).sum(axis=0)).max()
    return np.pad(ir, ((int(predelay * SR), 0), (0, 0)))


def delay_ir(time_s, fb=0.42, taps=6):
    d = int(round(time_s * SR))
    ir = np.zeros((d * taps + 1, 2))
    for k in range(1, taps + 1):
        ir[k * d, (k + 1) % 2] = fb ** (k - 1)   # ping-pong
    return ir


def _is_smooth(n):
    for p in (2, 3, 5, 7, 11):
        while n % p == 0:
            n //= p
    return n == 1


def fast_len(n, nearest=False):
    """Comprimento com fatores 2,3,5 (FFT rapida). nearest=True procura nos dois sentidos."""
    for d in range(0, n):
        if _is_smooth(n + d):
            return n + d
        if nearest and _is_smooth(n - d):
            return n - d
    return n


def active_rms(x):
    a = np.abs(x).mean(axis=1) if x.ndim == 2 else np.abs(x)
    pk = a.max()
    if pk <= 0:
        return 1e-9
    blk = 2400
    nb = len(a) // blk
    e = (a[:nb * blk].astype(np.float64) ** 2).reshape(nb, blk).mean(axis=1)
    e = e[e > (pk * 1e-3) ** 2]
    return float(np.sqrt(e.mean())) if len(e) else 1e-9


class Track:
    def __init__(self, length_s, loop=False, tail_s=0.0):
        self.L = int(round(length_s * SR))
        self.loop = loop
        self.N = self.L if loop else fast_len(self.L + int(round(tail_s * SR)))
        nb = self.N // 2 + 1
        self.dry = np.zeros((nb, 2), np.complex64)   # mistura acumulada no dominio da frequencia
        self.rev = np.zeros((nb, 2), np.complex64)
        self.dly = np.zeros((nb, 2), np.complex64)

    def bus(self):
        return np.zeros((self.N, 2), np.float32)

    def place(self, bus, t, sig, pan=0.0, gain=1.0):
        if sig.ndim == 1:
            ang = (np.clip(pan, -1, 1) + 1) * np.pi / 4
            g = np.array([np.cos(ang), np.sin(ang)]) * np.sqrt(2) * gain
            sig = sig[:, None] * g
        else:
            sig = sig * (np.array([min(1, 1 - pan), min(1, 1 + pan)]) * gain)
        s = int(round(t * SR))
        n = sig.shape[0]
        if self.loop:
            s %= self.N
            pos = 0
            while pos < n:
                k = min(n - pos, self.N - s)
                bus[s:s + k] += sig[pos:pos + k]
                pos += k
                s = 0
        else:
            if s < 0:
                sig, s = sig[-s:], 0
            if s >= self.N:
                return
            k = min(sig.shape[0], self.N - s)
            bus[s:s + k] += sig[:k]

    def mix(self, bus, stages=(), level_db=-20.0, rev=0.0, dly=0.0):
        """EQ (biquads) + nivel por RMS ativo; acumula no espectro (1 FFT por bus)."""
        a = np.abs(bus).mean(axis=1)
        blk = 2400
        nbk = len(a) // blk
        e = (a[:nbk * blk].astype(np.float64) ** 2).reshape(nbk, blk).mean(axis=1)
        n_act = max(1, int((e > (a.max() * 1e-3) ** 2).sum()) * blk)
        X = np.fft.rfft(bus, axis=0).astype(np.complex64, copy=False)
        X *= resp(list(stages), self.N)[:, None]
        energy = 2.0 * float(np.vdot(X, X).real) / self.N           # Parseval (aprox.)
        rms = np.sqrt(energy / (2 * n_act))
        X *= np.float32(10 ** (level_db / 20) / max(rms, 1e-9))
        self.dry += X
        if rev:
            self.rev += X * np.float32(rev)
        if dly:
            self.dly += X * np.float32(dly)

    def render(self, rt60=1.8, rev_gain=0.35, delay_s=0.3, dly_gain=0.3, master=(), comp=True):
        N = self.N
        S = self.dry
        if np.any(self.rev):
            S += self.rev * (rev_gain * np.fft.rfft(reverb_ir(rt60=rt60, length=rt60 * 1.3), N, axis=0)).astype(np.complex64)
        if np.any(self.dly):
            D = np.fft.rfft(delay_ir(delay_s), N, axis=0) * resp([('lp', 3000, .7), ('hp', 250, .7)], N)[:, None]
            S += self.dly * (dly_gain * D).astype(np.complex64)
        S *= resp([('hp', 28, .7)] + list(master), N)[:, None]
        out = np.fft.irfft(S, N, axis=0).astype(np.float64)
        self.dry = self.rev = self.dly = None
        out *= 10 ** (-18 / 20) / np.sqrt((out ** 2).mean())
        if comp:
            out = compress(out, loop=self.loop)
        return finalize(out)


def compress(x, thr_db=-15.0, ratio=2.5, att=0.012, rel=0.25, loop=False):
    blk = 240
    n = x.shape[0]
    nb = int(np.ceil(n / blk))
    p = np.pad(x, ((0, nb * blk - n), (0, 0)))
    ms = (p ** 2).mean(axis=1).reshape(nb, blk).mean(axis=1)
    target = np.maximum(0.0, 10 * np.log10(ms + 1e-12) - thr_db) * (1 - 1 / ratio)
    aa, ar = np.exp(-blk / (att * SR)), np.exp(-blk / (rel * SR))
    g = np.empty(nb)
    cur = 0.0
    for _ in range(2 if loop else 1):
        for i in range(nb):
            tg = target[i]
            cur = tg + (cur - tg) * (aa if tg > cur else ar)
            g[i] = cur
    centers = (np.arange(nb) + 0.5) * blk
    gl = 10 ** (-g / 20)
    tt = np.arange(n)
    gain = np.interp(tt, centers, gl, period=n) if loop else np.interp(tt, centers, gl)
    return x * gain[:, None]


def soft_limit(x, k=0.85):
    a = np.abs(x)
    over = a > k
    x = x.copy()
    x[over] = np.sign(x[over]) * (k + (1 - k) * np.tanh((a[over] - k) / (1 - k)))
    return x


def finalize(x, peak_db=-1.0):
    ref = np.percentile(np.abs(x[::7]), 99.98)
    x = soft_limit(x * (0.85 / max(ref, 1e-9)))
    return x * (10 ** (peak_db / 20) / np.abs(x).max())


def write_wav(path, x):
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    rng = np.random.default_rng(99)
    dith = (rng.random(x.shape) - rng.random(x.shape)) / 32768.0
    y = np.clip(np.round((x + dith) * 32767), -32768, 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(y.tobytes())


def wjson(path, obj):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)


def scale_third_below(m, scale_pcs):
    pcs = sorted(scale_pcs)
    for k in range(1, 6):
        if (m - k) % 12 in pcs:
            cand = m - k
            # segundo grau abaixo = terca diatonica
            for k2 in range(1, 6):
                if (cand - k2) % 12 in pcs:
                    return cand - k2
    return m - 3


# --------------------------------------------------------------------------
# 1) Trailer  (F maior, 116 BPM)
# --------------------------------------------------------------------------
PH_A = [
    [(0, 1, 74), (1, .5, 77), (1.5, .5, 81), (2, 1.5, 79), (3.5, .5, 77)],
    [(0, 1, 76), (1, .5, 72), (1.5, .5, 76), (2, 2, 79)],
    [(0, .5, 81), (.5, .5, 79), (1, 1, 76), (2, .5, 72), (2.5, .5, 74), (3, 1, 76)],
    [(0, 1.5, 77), (1.5, .5, 76), (2, 2, 74)],
]
PH_A2 = PH_A[:3] + [[(0, 1, 77), (1, 1, 79), (2, 2, 81)]]
PH_B = [
    [(0, 1, 74), (1, .5, 77), (1.5, .5, 81), (2, 1, 82), (3, 1, 81)],
    [(0, .5, 79), (.5, .5, 81), (1, 1, 79), (2, 1, 76), (3, .5, 79), (3.5, .5, 72)],
    [(0, 3, 77), (3, .5, 76), (3.5, .5, 79)],
    [(0, 2, 81)],
]
PH_C = [
    [(0, 1, 74), (1, .5, 77), (1.5, .5, 81), (2, 1, 82), (3, 1, 81)],
    [(0, .5, 79), (.5, .5, 81), (1, 1, 84), (2, 2, 79)],
    [(0, 1, 82), (1, 1, 81), (2, 1, 79), (3, 1, 77)],
    [(0, 1, 76), (1, 1, 79), (2, 1.5, 84), (3.5, .5, 82)],
]
F_MAJOR = [5, 7, 9, 10, 0, 2, 4]


def make_trailer(outdir):
    bpm = 116
    beat = 60.0 / bpm
    bar = 4 * beat

    def T(b, bt=0.0):
        return (b * 4 + bt) * beat

    prog = (['Bbmaj7', 'Am7', 'Gm7', 'Csus'] +
            ['Bbmaj7', 'Am7', 'Gm7', 'C'] * 2 +
            ['Bbmaj7', 'C', 'Am7', 'Dm7'] * 3 + ['Bbmaj7', 'C', 'F', 'Fmaj7'] +
            ['Dm7', 'Bbmaj7', 'F', 'C'] * 2 +
            ['Bbmaj7', 'C', 'Am7', 'Dm7', 'Bbmaj7', 'C', 'Gm7', 'C'])
    assert len(prog) == 44
    S = dict(intro=0, build=4, main=12, breakdown=28, finale=36, end=44)
    END_CH = chord('Fadd9')
    tr = Track(T(44) + 5.0, loop=False, tail_s=0.6)
    rng = np.random.default_rng(1)

    def section(b):
        for k in ('end', 'finale', 'breakdown', 'main', 'build', 'intro'):
            if b >= S[k]:
                return k

    # --- pad
    bus = tr.bus()
    for b, cn in enumerate(prog):
        sec = section(b)
        vel = {'intro': .5 + .15 * b / 3, 'build': .55, 'main': .5, 'breakdown': .8, 'finale': .5}[sec]
        att = 1.6 if b == 0 else 0.35
        for m in voicing(chord(cn), 53):
            tr.place(bus, T(b), inst_pad(m, bar, vel, att=att), 0)
    for m in voicing(END_CH, 53):
        tr.place(bus, T(44), inst_pad(m, 2.2, .8, att=.03, rel=2.6), 0)
    tr.mix(bus, [('hp', 120, .7), ('lp', 1700, .7), ('lp', 2600, .7)], -23, rev=.5)
    del bus

    # --- baixo
    bus = tr.bus()
    bounce = [0, 0, 12, 0, 7, 0, 12, 7]
    for b, cn in enumerate(prog):
        sec = section(b)
        r = bass_root(chord(cn))
        if sec == 'build' and b < 8:
            for bt in (0, 2):
                tr.place(bus, T(b, bt), inst_bass(r, 1.9 * beat, .8))
        elif sec == 'build':
            for i in range(8):
                tr.place(bus, T(b, i * .5), inst_bass(r, .42 * beat, .85 if i % 2 == 0 else .7))
        elif sec in ('main', 'finale'):
            for i, o in enumerate(bounce):
                tr.place(bus, T(b, i * .5), inst_bass(r + o, .45 * beat, 1.0 if i % 2 == 0 else .75))
        elif sec == 'breakdown':
            if b < 32:
                tr.place(bus, T(b), inst_bass(r, 3.8 * beat, .8, rel=.2))
            else:
                for bt in range(4):
                    tr.place(bus, T(b, bt), inst_bass(r, .8 * beat, .85))
    tr.place(bus, T(44), inst_bass(bass_root(END_CH), 2.6, 1.0, rel=1.2))
    tr.mix(bus, [('hp', 32, .7), ('lp', 1100, .7)], -17.5, rev=.03)
    del bus

    # --- arpejo
    bus = tr.bus()
    pat = [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 1, 3, 2, 4, 3, 1]
    for b, cn in enumerate(prog):
        sec = section(b)
        vs = voicing(chord(cn), 65)[:4]
        tones = vs + [vs[0] + 12]
        if sec == 'intro' and b < 2:
            continue
        if sec in ('intro', 'breakdown'):
            step, kind, vel = .5, 'tri', (.45 if sec == 'intro' else .5)
        elif sec == 'build' and b < 8:
            step, kind, vel = .5, 'pulse', .5
        else:
            step, kind, vel = .25, 'pulse', (.55 + .25 * (b - 8) / 3 if sec == 'build' else .7)
        nst = int(4 / step)
        for i in range(nst):
            m = tones[pat[i % 16] % len(tones)]
            v = vel * (1.0 if i % 4 == 0 else .75)
            tr.place(bus, T(b, i * step), inst_arp(m, step * beat * .8, v, kind, .25 if sec != 'finale' else .125),
                     pan=.35 if i % 2 else -.35)
    up = voicing(END_CH, 65) + [77, 81, 84, 89]
    for i, m in enumerate(up):
        tr.place(bus, T(44) + i * beat / 8, inst_arp(m, .4, .6, 'pulse', .25), pan=(i % 3 - 1) * .4)
    tr.mix(bus, [('hp', 250, .7), ('lp', 3600, .7)], -26, rev=.22, dly=.45)
    del bus

    # --- lead (pulso) e sino
    bus = tr.bus()

    def phrase(start_bar, ph, inst, vel, harm=False, octv=0):
        for i, barnotes in enumerate(ph):
            for bt, d, m in barnotes:
                tr.place(bus, T(start_bar + i, bt), inst(m + octv, d * beat * .92, vel), 0)
                if harm:
                    tr.place(bus, T(start_bar + i, bt), inst(scale_third_below(m, F_MAJOR), d * beat * .92, vel * .55), -.3)

    lead = lambda m, d, v: inst_lead(m, d, v)
    phrase(8, PH_A[:2], lead, .55)
    phrase(12, PH_A, lead, 1.0)
    phrase(16, PH_A2, lead, 1.0)
    phrase(20, PH_A, lead, 1.0)
    phrase(24, PH_B, lead, 1.0)
    phrase(36, PH_A, lead, 1.0, harm=True)
    phrase(40, PH_C, lead, 1.0, harm=True)
    tr.place(bus, T(44), inst_lead(81, 2.4, 1.0), .1)
    tr.place(bus, T(44), inst_lead(77, 2.4, .55), -.3)
    tr.mix(bus, [('hp', 200, .7), ('lp', 4800, .7), ('peak', 2600, 1.0, -2)], -19, rev=.3, dly=.25)
    del bus

    bus = tr.bus()
    bell_intro = [[(0, 2, 81), (2, 2, 77)], [(0, 3, 76), (3, 1, 72)], [(0, 2, 74), (2, 2, 70)], [(0, 4, 72)]]
    bell_brk = [[(0, 4, 81)], [(0, 4, 77)], [(0, 2, 72), (2, 2, 77)], [(0, 4, 79)],
                [(0, 2, 84), (2, 2, 81)], [(0, 4, 82)], [(0, 3, 81), (3, 1, 79)], [(0, 4, 79)]]
    for i, notes in enumerate(bell_intro):
        for bt, d, m in notes:
            tr.place(bus, T(i, bt), inst_bell(m, d * beat, .8), .2)
    for i, notes in enumerate(bell_brk):
        for bt, d, m in notes:
            tr.place(bus, T(28 + i, bt), inst_bell(m, d * beat, .8), -.2)
    tr.place(bus, T(44), inst_bell(84, 2.0, .7), .25)
    tr.place(bus, T(44, .5), inst_bell(89, 2.0, .5), -.25)
    tr.mix(bus, [('hp', 300, .7), ('lp', 6000, .7)], -24, rev=.55, dly=.4)
    del bus

    # --- bateria
    bus = tr.bus()
    K, SN, HH, OH = drum_kick(), drum_snare(), drum_hat(), drum_hat(True)

    def hit(smp, b, bt, v, pan=0.0):
        tr.place(bus, T(b, bt) + rng.normal(0, .002), smp * v * rng.uniform(.92, 1.0), pan)

    for b in range(44):
        sec = section(b)
        if sec == 'build' and b >= 8:
            kicks = (0, 2) if b < 10 else (0, 1, 2, 3)
            for bt in kicks:
                hit(K, b, bt, .9)
            for i in range(8):
                hit(HH, b, i * .5, .35 if i % 2 else .22, .25)
            if b == 11:
                for i in range(8):
                    hit(SN, b, 2 + i * .25, .25 + .6 * i / 7, -.05)
        elif sec in ('main', 'finale'):
            for bt, v in ((0, 1.0), (2, .9), (2.5, .6)):
                hit(K, b, bt, v)
            for bt in (1, 3):
                hit(SN, b, bt, .85, -.05)
            step = .25 if sec == 'finale' else .5
            for i in range(int(4 / step)):
                pos = i * step
                v = .42 if pos % 1 == .5 else (.3 if pos % .5 else .26)
                hit(HH, b, pos, v, .25)
            if sec == 'main' and b % 2 == 1:
                hit(HH, b, 3.75, .3, .25)
            if b in (19, 23):
                hit(OH, b, 3.5, .35, .3)
            if b in (27, 43):
                for i, bt in enumerate((3, 3.25, 3.5, 3.75)):
                    hit(SN, b, bt, .5 + .12 * i, -.05)
        elif sec == 'breakdown':
            if b < 32:
                for bt in range(4):
                    hit(HH, b, bt + .5, .2, .25)
            else:
                for bt in range(4):
                    hit(K, b, bt, .55 + .1 * (b - 32))
                for i in range(8):
                    hit(HH, b, i * .5, .3 if i % 2 else .2, .25)
                if b == 35:
                    for i in range(16):
                        hit(SN, b, i * .25, .15 + .7 * (i / 15) ** 1.5, -.05)
    hit(K, 44, 0, 1.0)
    tr.mix(bus, [('hp', 30, .7), ('lp', 14000, .7)], -17, rev=.07)
    del bus

    # --- efeitos: prato e subidas de ruido
    bus = tr.bus()
    CR = drum_crash()
    for b in (12, 20, 36, 40):
        tr.place(bus, T(b), CR * .8)
    tr.place(bus, T(44), CR * 1.0)
    frng = np.random.default_rng(5)
    for b0, nb in ((10, 2), (34, 2)):
        n = int(nb * bar * SR)
        rs = sweep_noise(n, 400, 7000, 1.2, frng, curve=lambda x: x ** 1.6)
        rs *= np.linspace(0, 1, n) ** 2
        rs[-int(.01 * SR):] *= np.linspace(1, 0, int(.01 * SR))
        tr.place(bus, T(b0), rs * .6, 0)
    tr.mix(bus, [('hp', 300, .7)], -27, rev=.35)
    del bus

    x = tr.render(rt60=1.7, rev_gain=.32, delay_s=.75 * beat, dly_gain=.28)
    nf = int(.4 * SR)
    x[-nf:] *= np.linspace(1, 0, nf)[:, None] ** 2
    write_wav(os.path.join(outdir, 'trilha_trailer.wav'), x)
    wjson(os.path.join(outdir, 'trilha_trailer.json'), {
        'arquivo': 'trilha_trailer.wav', 'licenca': 'CC0-1.0', 'tom': 'Fa maior', 'compasso': '4/4',
        'bpm': bpm, 'batida_s': round(beat, 6), 'compasso_s': round(bar, 6),
        'duracao_s': round(len(x) / SR, 3),
        'secoes_s': {k: round(T(v), 4) for k, v in S.items()},
        'secoes_compasso': S,
        'notas': 'intro = 4 compassos suaves (logo); end = acorde final de Fa (decai ~5 s)'})
    return len(x) / SR


# --------------------------------------------------------------------------
# 2/3) Trilhas calmas em loop (lo-fi chiptune)
# --------------------------------------------------------------------------
def swing(pos, amt=0.06):
    fr = pos % 1.0
    if abs(fr - .5) < 1e-6 or abs(fr - .25) < 1e-6 or abs(fr - .75) < 1e-6:
        return pos + amt
    return pos


def make_bed(outdir, name, bpm, key, progs, sections, style, seed):
    rng = np.random.default_rng(seed)
    bars = []
    for s in sections:
        p = progs[s['prog']]
        for i in range(s['bars']):
            bars.append((p[i % len(p)], s, i))
    nb = len(bars)
    # ajusta o BPM em <0,1% para o loop ter um numero de amostras "FFT-friendly"
    Ls = fast_len(int(round(nb * 240.0 / bpm * SR)), nearest=True)
    bar = Ls / SR / nb
    beat = bar / 4
    bpm = 240.0 / bar
    tr = Track(Ls / SR, loop=True)

    def T(b, bt=0.0):
        return (b * 4 + bt) * beat

    # --- acordes (pad quente; tutorial: piano eletrico + pad bem baixo)
    bus = tr.bus()
    for b, (cn, s, i) in enumerate(bars):
        vs = voicing(chord(cn), 52)
        pv = s.get('pad', .6)
        for m in vs[:5]:
            tr.place(bus, T(b), inst_pad(m, bar, pv, att=.7, rel=1.4), 0)
    tr.mix(bus, [('hp', 110, .7), ('lp', 950 if style == 'A' else 800, .7), ('lp', 1400, .7)],
           -22 if style == 'A' else -27, rev=.55)
    del bus
    if style == 'B':
        bus = tr.bus()
        comp = [(0, 1.4), (1.75, .6), (2.5, 1.3)]
        for b, (cn, s, i) in enumerate(bars):
            vs = voicing(chord(cn), 55)
            for k, (bt, d) in enumerate(comp):
                if s.get('keys', 1) == 0 and k > 0:
                    continue
                v = (.8 if k == 0 else .55) * rng.uniform(.9, 1)
                for j, m in enumerate(vs[:5]):
                    tr.place(bus, T(b, swing(bt)) + j * .006, inst_ep(m, d * beat, v), 0)
        tr.mix(bus, [('hp', 140, .7), ('lp', 2200, .7), ('peak', 1500, .8, -3)], -23, rev=.4)
        del bus

    # --- baixo
    bus = tr.bus()
    pat2 = ([(0, 1.5, 0), (1.5, .5, 0), (2.5, 1, 7), (3.5, .45, 12)] if style == 'A'
            else [(0, .75, 0), (.75, 1.5, 0), (2.5, .5, 7), (3, .9, 12)])
    for b, (cn, s, i) in enumerate(bars):
        r = bass_root(chord(cn), 33)
        lvl = s['bass']
        if lvl == 1:
            tr.place(bus, T(b), inst_bass(r, 2.4 * beat, .9, rel=.15))
            tr.place(bus, T(b, 2.5), inst_bass(r + (7 if i % 2 else 0), 1.4 * beat, .75, rel=.15))
        else:
            for bt, d, o in pat2:
                tr.place(bus, T(b, swing(bt)), inst_bass(r + o, d * beat * .95, .9 if bt == 0 else .72, rel=.1))
    tr.mix(bus, [('hp', 30, .7), ('lp', 650, .7)], -17.5, rev=.03)
    del bus

    # --- arpejo suave
    bus = tr.bus()
    for b, (cn, s, i) in enumerate(bars):
        lvl = s['arp']
        if not lvl:
            continue
        vs = voicing(chord(cn), 67 if style == 'A' else 64)[:4]
        tones = vs + [vs[1] + 12]
        if style == 'A':
            pat = [0, 1, 2, 3, 4, 3, 2, 1]
        else:
            pat = [4, 2, 3, 1, 2, 0, 1, 3]
        step = .5 if lvl == 1 else .25
        for k in range(int(4 / step)):
            if lvl == 2 and rng.random() < .35:
                continue
            m = tones[pat[k % 8]]
            v = (.5 if k % 2 == 0 else .38) * rng.uniform(.85, 1)
            tr.place(bus, T(b, swing(k * step)), inst_arp(m, step * beat * .7, v, 'pulse' if style == 'A' else 'tri', .5),
                     pan=(.4 if k % 2 else -.4))
    tr.mix(bus, [('hp', 300, .7), ('lp', 1800 if style == 'A' else 2400, .7), ('lp', 3000, .7)],
           -30, rev=.35, dly=.6)
    del bus

    # --- notas de sino esparsas (pouca melodia na faixa da voz)
    bus = tr.bus()
    for b, (cn, s, i) in enumerate(bars):
        if not s.get('lead') or i % 2:
            continue
        if rng.random() < .3:
            continue
        vs = [m for m in voicing(chord(cn), 76) if m <= 90]
        npos = [(0, 2), (2.5, 1.5)] if rng.random() < .5 else [(.5, 1.5), (2, 1), (3, 2)]
        for bt, d in npos:
            m = vs[rng.integers(0, len(vs))]
            tr.place(bus, T(b, bt), inst_bell(m, d * beat, rng.uniform(.6, .9), 'bell' if style == 'A' else 'mar'),
                     pan=rng.uniform(-.4, .4))
    tr.mix(bus, [('hp', 400, .7), ('lp', 5000, .7)], -31, rev=.6, dly=.5)
    del bus

    # --- bateria com swing
    bus = tr.bus()
    K, SN, HH, OH, SH = drum_kick(True), drum_snare(True), drum_hat(), drum_hat(True), drum_shaker()

    def hit(smp, b, bt, v, pan=0.0):
        tr.place(bus, T(b, swing(bt)) + rng.normal(0, .003), smp * v * rng.uniform(.88, 1.0), pan)

    for b, (cn, s, i) in enumerate(bars):
        lvl = s['drums']
        last = i == s['bars'] - 1
        if lvl == 0:
            continue
        if style == 'A':
            kicks = [(0, 1.0), (2.5, .85)] + ([(1.75, .5)] if lvl == 2 and i % 2 else [])
            for bt, v in kicks:
                hit(K, b, bt, v)
            for k in range(8):
                hit(HH, b, k * .5, .26 if k % 2 == 0 else .15, .3)
            if lvl == 2:
                for bt in (1, 3):
                    hit(SN, b, bt, .7, -.1)
                for k in range(16):
                    if k % 2 and rng.random() < .3:
                        hit(HH, b, k * .25, .08, .3)
        else:
            for bt, v in ((0, 1.0), (.75, .45), (2.25, .8)):
                hit(K, b, bt, v)
            for k in range(16):
                hit(SH, b, k * .25, (.2, .08, .13, .08)[k % 4], -.25)
            if lvl == 2:
                for bt in (1, 3):
                    hit(SN, b, bt, .6, .1)
                for k in range(4):
                    hit(HH, b, k + .5, .14, .3)
        if last:
            hit(OH, b, 3.5, .22, .3)
    tr.mix(bus, [('hp', 35, .7), ('lp', 9000, .7)], -21, rev=.08)
    del bus

    # bolso para a voz: leve recorte 700 Hz - 3 kHz na mix
    x = tr.render(rt60=2.2, rev_gain=.3, delay_s=.75 * beat, dly_gain=.3,
                  master=[('peak', 1600, .55, -3.5)])
    write_wav(os.path.join(outdir, name + '.wav'), x)
    secs, b0 = [], 0
    for s in sections:
        secs.append({'nome': s['name'], 'inicio_s': round(T(b0), 4), 'compassos': s['bars']})
        b0 += s['bars']
    wjson(os.path.join(outdir, name + '.json'), {
        'arquivo': name + '.wav', 'licenca': 'CC0-1.0', 'tom': key, 'compasso': '4/4',
        'bpm': round(bpm, 4), 'batida_s': round(beat, 6), 'compasso_s': round(bar, 6),
        'loop': True, 'loop_compassos': nb, 'loop_s': round(len(x) / SR, 4), 'loop_amostras': len(x),
        'secoes': secs,
        'notas': 'O fim emenda no inicio sem clique (reverb/eco/compressor circulares). '
                 'Pode repetir o arquivo inteiro ou cortar em multiplos de compasso_s.'})
    return len(x) / SR, x


def make_longa(outdir):
    progs = {
        'P1': ['Gmaj7', 'F#m7', 'Em9', 'A7sus'],
        'P2': ['Bm9', 'Gmaj9', 'Dmaj7', 'A6'],
        'P3': ['Em9', 'A7sus', 'F#m7', 'Bm7'],
        'P4': ['Gmaj9', 'A6', 'F#m7', 'Bm9'],
    }
    S = lambda name, p, d, a, l, bs, pad=.6: dict(name=name, prog=p, bars=8, drums=d, arp=a, lead=l, bass=bs, pad=pad)
    sections = [
        S('a1', 'P1', 1, 0, 0, 1), S('a2', 'P1', 2, 1, 0, 2), S('b1', 'P2', 2, 1, 1, 2),
        S('b2', 'P2', 2, 2, 0, 2), S('c1', 'P3', 0, 1, 1, 1, .8), S('c2', 'P3', 1, 2, 0, 1),
        S('a3', 'P1', 2, 2, 1, 2), S('d1', 'P4', 2, 1, 0, 2), S('b3', 'P2', 1, 1, 1, 1),
        S('c3', 'P3', 0, 2, 0, 1, .8), S('a4', 'P1', 1, 0, 0, 1),
    ]
    return make_bed(outdir, 'trilha_longa', 90, 'Re maior', progs, sections, 'A', 11)


def make_tutorial(outdir):
    progs = {
        'Q1': ['Fm9', 'Dbmaj7', 'Abmaj7', 'Eb6'],
        'Q2': ['Dbmaj9', 'Cm7', 'Bbm9', 'Eb7sus'],
        'Q3': ['Bbm9', 'Eb7sus', 'Abmaj7', 'Fm9'],
        'Q4': ['Dbmaj7', 'Eb6', 'Cm7', 'Fm9'],
    }
    S = lambda name, p, d, a, l, bs, keys=1: dict(name=name, prog=p, bars=8, drums=d, arp=a, lead=l, bass=bs, keys=keys, pad=.6)
    sections = [
        S('a1', 'Q1', 1, 0, 0, 1, 0), S('a2', 'Q1', 1, 1, 0, 2), S('b1', 'Q2', 2, 1, 0, 2),
        S('b2', 'Q2', 2, 2, 1, 2), S('c1', 'Q3', 0, 1, 1, 1, 0), S('c2', 'Q3', 1, 2, 0, 2),
        S('a3', 'Q1', 2, 1, 1, 2), S('d1', 'Q4', 2, 2, 0, 2), S('b3', 'Q2', 1, 0, 1, 1),
        S('c3', 'Q3', 0, 1, 0, 1, 0), S('a4', 'Q1', 1, 0, 0, 1, 0),
    ]
    return make_bed(outdir, 'trilha_tutorial', 86, 'Lab maior / Fa menor', progs, sections, 'B', 23)


# --------------------------------------------------------------------------
# 4) Sons de interface (mono-compativeis: L == R), pico ~ -12 dBFS
# --------------------------------------------------------------------------
UI_PEAK = 10 ** (-12 / 20)


def _ui_norm(y, fade_ms=4):
    nf = int(fade_ms / 1000 * SR)
    y = y.copy()
    y[-nf:] *= np.linspace(1, 0, nf)
    return y * (UI_PEAK / np.abs(y).max())


def make_ui(outdir):
    r = np.random.default_rng(4242)
    out = {}
    # tap: pop suave ~40 ms
    n = int(.04 * SR)
    t = np.arange(n) / SR
    f = 620 + 700 * np.exp(-t / .006)
    y = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-t / .009) * np.clip(t / .0008, 0, 1)
    y += eq_shot(r.standard_normal(n), [('bp', 3000, .8)]) * np.exp(-t / .0015) * .15
    out['ui_tap'] = _ui_norm(eq_shot(y, [('lp', 6000, .7)]))
    # whoosh: ruido filtrado varrendo, ~350 ms
    n = int(.35 * SR)
    t = np.arange(n) / SR
    y = sweep_noise(n, 500, 3200, 1.4, r, curve=lambda x: np.sin(np.pi * x * .85))
    env = np.sin(np.pi * np.clip(t / .35, 0, 1)) ** 1.6 * (1 - .3 * t / .35)
    y = eq_shot(y * env, [('lp', 6000, .7), ('hp', 250, .7)])
    out['ui_whoosh'] = _ui_norm(y, 10)
    # pop: blip agudo subindo
    n = int(.11 * SR)
    t = np.arange(n) / SR
    f = 700 * (2.1 ** np.clip(t / .035, 0, 1))
    ph = np.cumsum(f) / SR
    y = (np.sin(TWO_PI * ph) + .18 * osc_pulse(f, n, .25, 0)) * np.clip(t / .002, 0, 1) * np.exp(-t / .03)
    out['ui_pop'] = _ui_norm(eq_shot(y, [('lp', 5500, .7)]), 8)
    # success: arpejo de 3 notas (La5 Do6 Fa6) ~420 ms
    n = int(.43 * SR)
    y = np.zeros(n)
    for k, (m, st, d) in enumerate(((81, 0, .07), (84, .085, .07), (89, .17, .2))):
        f = mtof(m)
        env = adsr(d * SR, .002, .12, .35, .12 if k < 2 else .17)
        nn = len(env)
        s = (osc_pulse(f, nn, .25, 0) * .5 + np.sin(TWO_PI * f * np.arange(nn) / SR)) * env
        i0 = int(st * SR)
        k1 = min(nn, n - i0)
        y[i0:i0 + k1] += s[:k1]
    y = eq_shot(y, [('lp', 5000, .7), ('hp', 300, .7)])
    y += .25 * np.concatenate([np.zeros(int(.09 * SR)), y[:-int(.09 * SR)]])   # eco curto
    out['ui_success'] = _ui_norm(y, 25)
    # type: tique de tecla ~20 ms (+ 3 variacoes)
    for name, fc, f0, sd in (('ui_type', 3200, 210, 1), ('ui_type1', 2700, 190, 2),
                             ('ui_type2', 3700, 240, 3), ('ui_type3', 3000, 170, 4)):
        rr = np.random.default_rng(100 + sd)
        n = int(.02 * SR)
        t = np.arange(n) / SR
        y = eq_shot(rr.standard_normal(n), [('bp', fc, 1.1)]) * np.exp(-t / .0025) * np.clip(t / .0003, 0, 1)
        y += .35 * np.sin(TWO_PI * f0 * t) * np.exp(-t / .004)
        out[name] = _ui_norm(eq_shot(y, [('lp', 7000, .7)]), 3)
    for k, v in out.items():
        write_wav(os.path.join(outdir, k + '.wav'), v)

    # logo_sting: subida em pulso + acorde de Fa maior (add9), ~2.5 s
    tr = Track(2.5, loop=False, tail_s=0.0)
    beat = 60 / 116
    bus = tr.bus()
    ups = [65, 69, 72, 77, 81]
    for i, m in enumerate(ups):
        tr.place(bus, i * .07, inst_arp(m, .09, .5 + .1 * i, 'pulse', .25), pan=(i - 2) * .15)
    for i, m in enumerate([77, 81, 84, 89]):
        tr.place(bus, .42 + i * beat / 8, inst_arp(m, .2, .5, 'pulse', .125), pan=(i % 2 - .5) * .6)
    tr.mix(bus, [('hp', 250, .7), ('lp', 4000, .7)], -20, rev=.3, dly=.3)
    bus = tr.bus()
    for m in voicing(chord('Fadd9'), 53):
        tr.place(bus, .38, inst_pad(m, .9, .8, att=.02, rel=1.1))
    tr.mix(bus, [('hp', 120, .7), ('lp', 2200, .7)], -21, rev=.5)
    bus = tr.bus()
    tr.place(bus, .38, inst_lead(81, .8, 1.0, vib_c=10))
    tr.place(bus, .38, inst_lead(77, .8, .5, vib_c=10), -.3)
    tr.place(bus, .38, inst_bell(89, .9, .6), .3)
    tr.mix(bus, [('hp', 200, .7), ('lp', 5000, .7)], -19, rev=.4)
    bus = tr.bus()
    tr.place(bus, .38, inst_bass(41, .8, 1.0, rel=.6))
    tr.place(bus, .38, drum_kick() * .8)
    tr.mix(bus, [('hp', 30, .7), ('lp', 1200, .7)], -17)
    x = tr.render(rt60=1.4, rev_gain=.3, delay_s=.75 * beat, dly_gain=.25, comp=False)
    nf = int(.5 * SR)
    x[-nf:] *= np.linspace(1, 0, nf)[:, None] ** 2
    x *= UI_PEAK / np.abs(x).max()
    write_wav(os.path.join(outdir, 'logo_sting.wav'), x)
    return list(out) + ['logo_sting']


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    outdir = sys.argv[1]
    os.makedirs(outdir, exist_ok=True)
    t0 = time.time()
    print('UI...', make_ui(outdir), f'{time.time() - t0:.1f}s')
    d = make_trailer(outdir)
    print(f'trailer {d:.1f}s  ({time.time() - t0:.1f}s)')
    d, _ = make_longa(outdir)
    print(f'longa {d:.1f}s  ({time.time() - t0:.1f}s)')
    d, _ = make_tutorial(outdir)
    print(f'tutorial {d:.1f}s  ({time.time() - t0:.1f}s)')


if __name__ == '__main__':
    main()
