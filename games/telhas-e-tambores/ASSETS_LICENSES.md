# Telhas e Tambores

Batuque precisa chamar Bia, Dora e Tito para o bloco. Atravesse as três ruas e reúna a meta de notas de cada uma. Pisar num surdo dá impulso automático. As notas ficam com você mesmo após uma queda.

- Corra com as setas ou A e D. Pule com espaço, ↑ ou W.
- Use Enter para confirmar, P ou Esc para pausar e R para reiniciar a rua. Em telas táteis, segure uma seta e toque no botão amarelo para pular.
- Na GameIDE, abra `maps/ladeira.tilemap.json`, `maps/janelas.tilemap.json` ou `maps/bloco.tilemap.json`. Os blocos com a propriedade `platform` sustentam o gato. A camada Cortejo define o início, as notas, os surdos e o palco.
- As animações de Batuque vêm de `assets/batuque.anim.json` e as do elenco de `assets/festa.anim.json`. Os dois arquivos referenciam atlas de 32 × 32 pixels por quadro. A trilha de frevo fica em `assets/cortejo.wav`.

## Licença e fontes

Arte, tipografia, mapas, música e efeitos são originais desta produção e foram dedicados ao domínio público sob [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Atribuição opcional a Estúdio Aurora. Os geradores estão em `tools`.

Com Python, Pillow e NumPy instalados, `python -B tools/gerar.py` recria os mapas e os ativos. Salve antes as alterações manuais, pois o gerador reescreve os arquivos. Para testar a travessia com LÖVE 11.5, execute `love . --ensaio` na pasta do jogo.
