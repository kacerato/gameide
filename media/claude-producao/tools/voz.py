"""Narração com edge_tts (voz neural pt-BR) + marcas de palavra para legendas.

uso: python voz.py falas.json saida_dir
  falas.json = [{"id": "s01", "text": "..."}]
Gera saida_dir/<id>.wav (48 kHz mono, com silêncio aparado e leve polimento) e
saida_dir/<id>.json (duração e palavras com início/fim em segundos).
Só sintetiza de novo se o texto/voz mudou (cache por hash).
"""
import asyncio, hashlib, json, os, subprocess, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pydeps'))
import edge_tts  # noqa: E402  (7.4.2 local: a 7.2.8 global recebe 403)

VOICE = os.environ.get('GV_VOICE', 'pt-BR-ThalitaMultilingualNeural')
RATE = os.environ.get('GV_RATE', '+4%')
PITCH = os.environ.get('GV_PITCH', '+0Hz')

# pronúncia: escrevemos como se fala, a legenda usa o texto original
SAY = {
    'GameIDE': 'Game IDE', 'LÖVE': 'Lâv', 'Solar2D': 'Solar 2D', 'MonoGame': 'Mono Game', 'APK': 'A P K',
    '.love': 'ponto love', 'C#': 'C sharp', 'GLSL': 'G L S L', 'Lua': 'Lua', 'IDE': 'I D E', 'FPS': 'F P S',
    'Git': 'Guit', 'git': 'guit', 'autotile': 'autotáile', 'tilemap': 'táilmap', 'tilemaps': 'táilmaps', 'shaders': 'xêiders', 'shader': 'xêider',
    'sprites': 'sprites', 'Broto': 'Broto', 'zip': 'zip', 'hot reload': 'hot reload', 'breakpoint': 'breikpoint', 'breakpoints': 'breikpoints',
    'profiler': 'profáiler', 'Profiler': 'Profáiler', 'gamepad': 'gueimped', 'Shorts': 'Shorts', 'pixel art': 'píxel art',
}


def spoken(text):
    out = text
    for k in sorted(SAY, key=len, reverse=True):
        out = out.replace(k, SAY[k])
    return out


async def synth(text, mp3):
    com = edge_tts.Communicate(spoken(text), VOICE, rate=RATE, pitch=PITCH, boundary='WordBoundary')
    words = []
    with open(mp3, 'wb') as f:
        async for ch in com.stream():
            if ch['type'] == 'audio':
                f.write(ch['data'])
            elif ch['type'] == 'WordBoundary':
                words.append({'w': ch['text'], 's': ch['offset'] / 1e7, 'e': (ch['offset'] + ch['duration']) / 1e7})
    return words


def dur(path):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout)


async def main(src, outdir):
    os.makedirs(outdir, exist_ok=True)
    lines = json.load(open(src, encoding='utf8'))
    for ln in lines:
        h = hashlib.sha1(f"{VOICE}|{RATE}|{PITCH}|{ln['text']}|v3".encode()).hexdigest()[:12]
        js = os.path.join(outdir, ln['id'] + '.json'); wav = os.path.join(outdir, ln['id'] + '.wav')
        if os.path.exists(js) and json.load(open(js, encoding='utf8')).get('hash') == h and os.path.exists(wav):
            continue
        mp3 = os.path.join(outdir, ln['id'] + '.mp3')
        for tentativa in range(4):
            try:
                words = await synth(ln['text'], mp3); break
            except Exception as e:  # rede instável: tenta de novo
                print('tts erro', ln['id'], e); await asyncio.sleep(2 + tentativa * 3)
        else:
            raise SystemExit('falha no TTS: ' + ln['id'])
        # apara silêncio inicial, leve EQ de presença, de-esser suave, e 48 kHz
        lead = words[0]['s'] if words else 0
        cut = max(0.0, lead - 0.06)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', f'{cut:.3f}', '-i', mp3, '-af',
                        'highpass=f=70,equalizer=f=3200:t=q:w=1.2:g=1.5,equalizer=f=7000:t=q:w=2:g=-2,'
                        'areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.08,areverse,'
                        'aresample=48000', '-ac', '1', wav], check=True)
        for w in words:
            w['s'] = round(w['s'] - cut, 3); w['e'] = round(w['e'] - cut, 3)
        json.dump({'id': ln['id'], 'text': ln['text'], 'hash': h, 'dur': dur(wav), 'words': words}, open(js, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
        os.remove(mp3)
        print('voz', ln['id'], round(dur(wav), 2))


if __name__ == '__main__':
    asyncio.run(main(sys.argv[1], sys.argv[2]))
