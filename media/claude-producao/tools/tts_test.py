import sys, asyncio, os; sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'pydeps')); import edge_tts
print(edge_tts.__file__)
T = "Esta é a GameIDE: um estúdio completo de jogos 2D que cabe no seu celular. Você escreve o código, desenha os sprites, monta as fases e testa o jogo, tudo no mesmo lugar."
async def main():
    for v in ['pt-BR-AntonioNeural','pt-BR-FranciscaNeural','pt-BR-ThalitaMultilingualNeural']:
        await edge_tts.Communicate(T, v, rate='+6%').save(f'../build/voz/{v}.mp3'); print('ok', v)
asyncio.run(main())
