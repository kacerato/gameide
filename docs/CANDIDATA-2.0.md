# GameIDE 2.0: escopo e critérios de saída

## Base

A última versão publicada do editor é a 0.1.2. Suas correções estão no PR #1; a branch principal ainda não tem essa integração. O trabalho abaixo parte do código da release, para evitar perder correções de prefabs, máscaras, animações, autotile, autosave e do Mover bloco.

## Incluído nesta candidata

- **Testar cena** abre a cena selecionada em uma cópia temporária, para LÖVE e Solar2D. Não sobrescreve a entrada do projeto. **Executar projeto** continua abrindo a entrada original.
- A ação não aparece para MonoGame nem para cenas cujo alvo só emite dados. Isso não promete execução nativa dos motores no preview web.
- O cenário de regressão verifica que uma entrada existente não é alterada e que cada motor recebe o ponto de entrada correto.

## Antes de declarar estável

| Fluxo | O que verificar |
| --- | --- |
| Projetos | Criar, importar, duplicar, editar, exportar backup, encerrar o app à força e recuperar o projeto e seus assets. |
| Editor 2D | Terreno e colisão nas diagonais, importação Tiled, prefab com filhos e overrides, referências do atlas, e mover chão/telhado/objetos com um único Desfazer. |
| Prévias | A mesma cena com posição, câmera, toque e colisão em cada alvo suportado. Separar comportamento do shim web de execução nativa. |
| Android | APK do editor instalado; exportar e instalar um jogo pequeno de cada motor. Com ferramentas baixadas, reiniciar offline e repetir quando aplicável. Não usar só o ZIP para declarar o APK funcional. |
| Distribuição | Conferir versão, atualização sobre a anterior sem perder projetos, assinatura, e execução em ambiente 16 KiB. Para Play, conferir o SDK-alvo vigente da saída exata e o alinhamento dos APKs gerados pelo AAB. |

Comandos locais: `npm ci`, `npm run build`, `node scripts/test-gameide-reliability.mjs`, `node --test scripts/verify-scenes.mjs`. Resultados web não substituem os testes Android.

## Próximas etapas

1. Dar visibilidade à recuperação de rascunhos após reinício, com recuperação verificável antes de substituir a última revisão.
2. Mostrar o estado da exportação por motor: runtime baixado, compila sem rede, limitação de asset conhecida e APK realmente executado.
3. Fazer um rastreador de eventos que leva do sensor ou ação à referência que falhou, começando por uma cena com porta, colisão e animação.
4. Para as animações, oferecer antecipação, contato e recuperação com marcadores e âncoras por quadro. Primeiro validar exportação exata nos motores suportados.

O [roadmap de funções](ROADMAP.md) continua como inventário. Este documento distingue o que entrou nesta candidata de propostas e critérios de aceitação.
