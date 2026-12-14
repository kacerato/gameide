"""Fundo animado "Vale do Broto" em pixel art para os vídeos (loop de 12 s).

Usa o panorama oficial public/brand/valley-wide.png e completa o céu noturno com
faixas de cor (sem gradiente: degraus com pontilhado), estrelas que piscam, uma
estrela cadente ocasional, vaga-lumes âmbar sobre a grama e brilho na água.
Saída: build/fundo_16x9.mp4 (1920×1080) e build/fundo_9x16.mp4 (1080×1920).
"""
import math, os, random, subprocess, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))
REPO = os.path.abspath(os.path.join(ROOT, '..', '..'))
OUT = os.path.join(ROOT, 'build')
FPS, SECS = 30, 12
N = FPS * SECS

valley = np.array(Image.open(os.path.join(REPO, 'public', 'brand', 'valley-wide.png')).convert('RGB'))  # 86×440

SKY = [(14, 16, 34), (17, 19, 42), (21, 22, 52), (26, 27, 63), (31, 32, 75), (36, 37, 87), (41, 43, 98)]
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0


def sky(w, h):
    img = np.zeros((h, w, 3), np.uint8)
    flat = 26  # faixa final lisa, igual ao topo do panorama (sem emenda visível)
    for y in range(h):
        f = min(1.0, y / max(1, h - 1 - flat)) * (len(SKY) - 1)
        i = int(f); frac = f - i
        for x in range(w):
            j = min(len(SKY) - 1, i + (1 if frac > BAYER[y % 4, x % 4] else 0))
            img[y, x] = SKY[j]
    return img


def extend_valley(width):
    """estende o panorama até `width` espelhando bordas (árvores/grama continuam)."""
    h, w, _ = valley.shape
    if width <= w:
        return valley
    pad = width - w; l = pad // 2; r = pad - l
    left = valley[:, :l][:, ::-1] if l else valley[:, :0]
    right = valley[:, w - r:][:, ::-1] if r else valley[:, :0]
    return np.concatenate([left, valley, right], axis=1)


def build(W, H, crop_x=None, name='16x9', seed=7):
    rnd = random.Random(seed)
    base = sky(W, H)
    v = extend_valley(W) if crop_x is None else valley[:, crop_x:crop_x + W]
    vh = v.shape[0]
    base[H - vh:] = v
    # céu do panorama emenda com nosso céu: suaviza a linha superior do panorama copiando o tom da faixa
    top = H - vh
    # árvores cortadas no topo do panorama continuam para cima (copas pontudas)
    for x in range(W):
        if tuple(v[0, x]) in ((15, 24, 47), (17, 33, 66)):
            k = 0
            while k < x and tuple(v[0, x - k - 1]) == tuple(v[0, x]): k += 1
            run_l = k; k = 0
            while x + k + 1 < W and tuple(v[0, x + k + 1]) == tuple(v[0, x]): k += 1
            hgt = min(run_l, k) * 2
            base[top - hgt:top, x] = v[0, x]
    stars = []
    for _ in range(int(W * top / 260)):
        x, y = rnd.randrange(W), rnd.randrange(0, max(1, top - 4))
        stars.append((x, y, rnd.random() * 6.28, rnd.choice([1, 1, 1, 2]), rnd.uniform(0.6, 1.6)))
    big = [(rnd.randrange(8, W - 8), rnd.randrange(6, max(8, top - 20)), rnd.random() * 6.28) for _ in range(max(3, W // 70))]
    # vaga-lumes sobre a grama (faixa inferior)
    flies = [(rnd.uniform(0, W), rnd.uniform(H - vh + 40, H - 14), rnd.uniform(0, 6.28), rnd.uniform(0.15, 0.4)) for _ in range(max(6, W // 30))]
    # brilho na água: pixels claros do panorama na faixa da água piscam
    water = []
    for y in range(H - vh + 50, H - vh + 75):
        for x in range(W):
            r, g, b = base[y, x]
            if b > 150 and r > 120 and rnd.random() < 0.5:
                water.append((x, y, rnd.random() * 6.28))
    frames_dir = os.path.join(os.environ.get('GV_WORK', 'C:/Users/donod/gameide-video-work'), f'fundo_{name}')
    os.makedirs(frames_dir, exist_ok=True)
    shoot_t = 4.0  # estrela cadente uma vez por loop
    for n in range(N):
        t = n / FPS; ph = 2 * math.pi * t / SECS
        img = base.copy()
        for x, y, p, s, sp in stars:
            k = 0.5 + 0.5 * math.sin(ph * round(sp * 3) + p)
            c = int(120 + 135 * k)
            col = (c, c, min(255, c + 20))
            img[y:y + s, x:x + s] = col
        for x, y, p in big:
            k = 0.5 + 0.5 * math.sin(ph * 2 + p)
            c = (255, 233, 170) if k > 0.35 else (190, 180, 150)
            img[y, x - 1:x + 2] = c; img[y - 1:y + 2, x] = c
            if k > 0.8:
                img[y, x - 2] = img[y, x + 2] = img[y - 2, x] = img[y + 2, x] = (150, 140, 120)
        for x, y, p in water:
            if math.sin(ph * 4 + p) > 0.6:
                img[y, x] = (255, 214, 150)
            elif math.sin(ph * 4 + p) < -0.7:
                img[y, x] = (60, 80, 140)
        for fx, fy, p, sp in flies:
            x = int((fx + 8 * math.sin(ph * 1 + p)) % W); y = int(fy + 4 * math.sin(ph * 2 + p * 1.7))
            k = 0.5 + 0.5 * math.sin(ph * 3 + p * 2)
            if k > 0.3 and 0 <= y < H:
                img[y, x] = (255, 187, 98) if k > 0.65 else (170, 120, 60)
        # estrela cadente
        dt = t - shoot_t
        if 0 <= dt < 0.9:
            sx = int(W * 0.15 + dt * W * 0.5); sy = int(top * 0.12 + dt * top * 0.25)
            for k in range(14):
                x, y = sx - k * 2, sy - k
                if 0 <= x < W and 0 <= y < H:
                    c = max(0, 255 - k * 18)
                    img[y, x] = (c, c, min(255, c + 30))
        Image.fromarray(img).save(os.path.join(frames_dir, f'{n:04d}.png'))
    return frames_dir


def encode(frames_dir, scale, out):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-framerate', str(FPS), '-i', os.path.join(frames_dir, '%04d.png'),
                    '-vf', f'scale=iw*{scale}:ih*{scale}:flags=neighbor,format=yuv420p', '-c:v', 'libx264', '-crf', '12',
                    '-preset', 'medium', '-tune', 'animation', out], check=True)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    d = build(480, 270, name='16x9'); encode(d, 4, os.path.join(OUT, 'fundo_16x9.mp4'))
    d = build(270, 480, crop_x=160, name='9x16', seed=11); encode(d, 4, os.path.join(OUT, 'fundo_9x16.mp4'))
    Image.open(os.path.join(os.environ.get('GV_WORK', 'C:/Users/donod/gameide-video-work'), 'fundo_16x9', '0120.png')).resize((1920, 1080), Image.NEAREST).save(os.path.join(OUT, 'fundo_16x9.png'))
    Image.open(os.path.join(os.environ.get('GV_WORK', 'C:/Users/donod/gameide-video-work'), 'fundo_9x16', '0120.png')).resize((1080, 1920), Image.NEAREST).save(os.path.join(OUT, 'fundo_9x16.png'))
    print('ok')
