# Arte e áudio de Frequência Pirata

Os personagens, o logotipo, os retratos, os cenários de Porto Coral, a composição Sintonia e os efeitos originais são disponibilizados sob [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br). A fonte de pixels e as funções de empacotamento foram adaptadas de Órbita de Mel, também sob CC0.

## Regeneração dos ativos

A partir da pasta do projeto, com Python, Pillow e NumPy instalados, execute os quatro comandos. Eles reescrevem os PNG, os atlas, os clipes e os WAV, inclusive ajustes manuais que você tenha feito na IDE.

```sh
python -B ferramentas/elenco.py
python -B ferramentas/porto.py
python -B ferramentas/provas.py
python -B ferramentas/som.py
```

O jogo usa os arquivos de `Content/` diretamente no DesktopGL e no preview da GameIDE. As bibliotecas externas mantêm as licenças de seus autores.