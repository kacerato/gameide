-- Diálogos. Cada NPC tem `conversas` (a primeira que casar com as condições e ainda não foi
-- usada hoje é escolhida, por prioridade) e `presentes` (reações). Uma fala pode começar com
-- [feliz] ou [triste] para trocar o retrato. {lia} vira o nome da jogadora.
-- Condições (quando): coracoes, estacao, clima, hora = {de, ate}, mapa, dia, flag, semflag.
-- Escolhas: { pergunta = '...', opcoes = { { 'texto', amizade = n, resposta = { ... }, define = 'flag' } } }
-- uma_vez = true: só acontece uma vez no jogo (marca a flag "visto_<npc>_<id>"). evento = true: evento de coração.

local D = {}

D.iara = {
  presentes = {
    ama = '[feliz]Ah! Como você sabia? Vou guardar isso no lugar mais bonito da loja.',
    gosta = '[feliz]Que gentileza, {lia}. Obrigada!',
    neutro = 'Hm, obrigada. Vou achar um uso pra isso.',
    odeia = '[triste]Ah... isso. É... obrigada, eu acho.',
    aniversario = '[feliz]Você lembrou do meu aniversário! Que dia lindo!',
  },
  conversas = {
    { id = 'conhecer', uma_vez = true, prioridade = 100, falas = {
      '[feliz]Você é a neta da dona Rosa! A cartógrafa! Seja bem-vinda ao Vale do Orvalho.',
      'Eu sou a Iara. Cuido da mercearia e de cada flor desta vila.',
      'Sementes, adubo, ferramentas simples... se precisar, é só vir ao balcão das 9h às 17h.',
      'Uma dica da sua avó: regue antes das 8h. O orvalho da manhã ajuda as plantas a crescer mais rápido.',
    } },
    { id = 'chuva', quando = { clima = 'chuva' }, falas = { 'Dia de chuva é dia de folga do regador, né?', 'Mas eu fico preocupada com as minhas tulipas...' } },
    { id = 'manha', quando = { hora = { 360, 600 } }, falas = { 'Bom dia, {lia}! Já viu o brilho do orvalho na sua plantação hoje?' } },
    { id = 'loja', quando = { mapa = 'loja' }, falas = { 'Chegaram sementes fresquinhas. Quer dar uma olhada no balcão?' } },
    { id = 'flores', falas = { 'Sabia que cada flor tem um significado? O girassol, por exemplo, é lealdade.', '[feliz]Por isso dou girassóis pros meus amigos.' } },
    { id = 'vovo', falas = { 'Sua avó vinha toda segunda comprar sementes de nabo.', '[triste]Ela dizia que nabo era humilde e honesto. Sinto falta dela.' } },
    { id = 'tarde', quando = { hora = { 1020, 1200 } }, falas = { 'O fim de tarde na praça é a minha hora favorita. A fonte fica dourada.' } },
    { id = 'h2', evento = true, uma_vez = true, prioridade = 90, quando = { coracoes = 2 }, falas = {
      'Ei, {lia}... posso te mostrar uma coisa?',
      'Eu guardo as sementes da primeira flor que plantei. Nunca tive coragem de plantar.',
      { pergunta = 'O que você acha que eu devia fazer?', opcoes = {
        { 'Plante! Elas querem crescer.', amizade = 40, resposta = { '[feliz]Você tem razão. Amanhã cedo, antes das 8h. Com orvalho!' } },
        { 'Guarde, são uma lembrança.', amizade = 15, resposta = { 'É... talvez você esteja certa. Obrigada por me ouvir.' } },
      } },
    } },
    { id = 'amiga', quando = { coracoes = 4 }, falas = { '[feliz]Plantei aquelas sementes. Já brotaram! Venha ver um dia desses.' } },
  },
}

D.bento = {
  -- entrega única: a vara de pesca (inclusive para quem já conhecia o Bento num save antigo)
  daItem = { item = 'vara', flag = 'vara_recebida', fala = '[feliz]Tome, leve esta vara velha minha. Lance na água e puxe quando o peixe morder!' },
  presentes = {
    ama = '[feliz]Ora, ora! Isso aqui é presente de rei! Muito obrigado, menina.',
    gosta = '[feliz]Hehe, isso cai bem. Valeu!',
    neutro = 'Hum. Obrigado.',
    odeia = '[triste]Isso? Eu vou... usar de isca, talvez.',
    aniversario = '[feliz]Meu aniversário! Há anos ninguém lembrava. Obrigado mesmo.',
  },
  conversas = {
    { id = 'conhecer', uma_vez = true, prioridade = 100, falas = {
      'Hm? Você é nova por aqui. Ah, a neta da Rosa. Tem o mesmo olhar teimoso.',
      'Bento. Pescador. Quarenta anos neste cais.',
      'A maré aqui muda com a estação. No verão ela recua e mostra os corais.',
    } },
    { id = 'cais', quando = { mapa = 'praia' }, falas = { 'Shh... os peixes ouvem tudo. Fale baixo.', 'Quando tiver uma vara, venha pescar comigo. Eu ensino o truque da linha.' } },
    { id = 'chuva', quando = { clima = 'chuva' }, falas = { 'Peixe gosta de chuva. Eu gosto de peixe. Logo, eu gosto de chuva.' } },
    { id = 'mar', falas = { 'Dizem que tem um peixe que brilha no fundo da gruta. Nunca vi. Mas acredito.' } },
    { id = 'rosa', falas = { 'Sua avó desenhou o primeiro mapa das correntes da baía. Está pendurado no farol até hoje.', '[feliz]Talento de família, pelo jeito.' } },
    { id = 'praca', quando = { mapa = 'vila' }, falas = { 'Minhas pernas pedem praça depois do almoço. Sente um pouco, se quiser.' } },
    { id = 'h2', evento = true, uma_vez = true, prioridade = 90, quando = { coracoes = 2 }, falas = {
      'Sabe, {lia}, eu tinha um barco chamado Gaivota.',
      '[triste]Uma tempestade levou ele. Desde então eu só pesco do cais.',
      { pergunta = 'Você acha que um velho como eu devia voltar ao mar?', opcoes = {
        { 'Nunca é tarde pra recomeçar.', amizade = 40, resposta = { '[feliz]Heh. A Bia disse a mesma coisa. Vou falar com ela sobre um barco novo.' }, define = 'bento_barco' },
        { 'O cais também é bonito.', amizade = 10, resposta = { 'É. É sim. O cais é um bom lugar.' } },
      } },
    } },
  },
}

D.tome = {
  presentes = {
    ama = '[feliz]HA! Agora sim! Isso vai virar algo grandioso na bigorna!',
    gosta = 'Bom material. Gostei.',
    neutro = 'Certo. Valeu.',
    odeia = '[triste]Flores não forjam nada, {lia}.',
    aniversario = '[feliz]Meu aniversário! Vou forjar um bolo. Brincadeira. Obrigado!',
  },
  conversas = {
    { id = 'conhecer', uma_vez = true, prioridade = 100, falas = {
      'Ei! Cuidado com as faíscas. Sou o Tomé, o ferreiro.',
      'Suas ferramentas são da sua avó? São boas, mas velhas. Traga barras de metal e eu melhoro elas.',
      'Só que a fornalha nova ainda não ficou pronta. Paciência!',
    } },
    { id = 'forja', quando = { hora = { 480, 1080 } }, falas = { 'Tlim, tlim, tlim! A música mais bonita do vale.' } },
    { id = 'mina', falas = { 'A mina debaixo da gruta tem cobre e ferro. Mas desabou uma parte no inverno.', 'Quando eu escorar, te aviso. Não desça sozinha antes disso!' } },
    { id = 'madeira', semflag = 'tome_madeira', falas = { 'Preciso de 10 madeiras pra terminar a fornalha.', 'Se trouxer, te pago bem. Ou melhor: te devo uma.' } },
    { id = 'bia', falas = { 'A Bia vive pegando minhas sucatas. Diz que é pra "pesquisa".', '[feliz]Mas os inventos dela funcionam. Às vezes.' } },
    { id = 'h2', evento = true, uma_vez = true, prioridade = 90, quando = { coracoes = 2 }, falas = {
      'Posso te contar um segredo? Eu morro de medo do escuro.',
      'Por isso a fornalha fica acesa a noite toda.',
      { pergunta = 'Ridículo para um ferreiro, não acha?', opcoes = {
        { 'Todo mundo tem um medo.', amizade = 40, resposta = { '[feliz]...Obrigado, {lia}. Você é boa gente.' } },
        { 'Um pouco, sim.', amizade = -10, resposta = { '[triste]É. Eu sei.' } },
      } },
    } },
  },
}

D.bia = {
  presentes = {
    ama = '[feliz]PERFEITO! Era exatamente a peça que faltava! Você é demais!',
    gosta = '[feliz]Ooh, útil! Obrigada!',
    neutro = 'Hm, vou catalogar isso.',
    odeia = '[triste]Eca. Não, obrigada. Quer dizer... obrigada.',
    aniversario = '[feliz]Um presente de aniversário! Vou construir uma estante só pra ele!',
  },
  conversas = {
    { id = 'conhecer', uma_vez = true, prioridade = 100, falas = {
      '[feliz]Oi! Você é a cartógrafa? Eu sou a Bia, inventora!',
      'Estou projetando um aspersor que rega sozinho. Imagina não precisar mais do regador!',
      'Se você me ajudar com materiais, te ensino a montar um.',
    } },
    { id = 'aspersor', quando = { coracoes = 2 }, semflag = 'receita_aspersor', prioridade = 80, falas = {
      '[feliz]Terminei! Aqui está o projeto do aspersor. Uma barra de cobre e uma de ferro e pronto!',
    }, define = 'receita_aspersor', receita = 'aspersor' },
    { id = 'lago', quando = { mapa = 'fazenda' }, falas = { 'Seu lago tem uma correnteza estranha. Estou medindo. Ciência!' } },
    { id = 'invento', falas = { 'Meu último invento explodiu. Mas explodiu de um jeito PROMISSOR.' } },
    { id = 'chuva', quando = { clima = 'chuva' }, falas = { 'Chuva é ótima pra testar coisas à prova d\'água. Nada do que eu fiz é à prova d\'água.' } },
    { id = 'mapas', falas = { 'Você desenha mapas? Me empresta um? Quero saber onde fica cada pedra de cobre do vale.' } },
  },
}

D.lume = {
  presentes = {
    ama = '[feliz]Ah, querida... isso aquece meu coração como a luz do farol.',
    gosta = '[feliz]Que lindo. Obrigada, flor.',
    neutro = 'Obrigada, querida.',
    odeia = '[triste]Hm. Você está bem, querida? Isso é... um presente?',
    aniversario = '[feliz]Ninguém lembra do aniversário de uma velha faroleira. Você lembrou.',
  },
  conversas = {
    { id = 'conhecer', uma_vez = true, prioridade = 100, falas = {
      'Ora, ora. A pequena Lia. Eu te carreguei no colo, sabia?',
      'Sou a Lume. Cuido do farol desde antes de você nascer.',
      '[feliz]Sua avó e eu tomávamos chá toda tarde. Apareça quando quiser.',
    } },
    { id = 'mare', falas = { 'A maré deste ano está estranha. Recua mais cedo. O mar está contando algo.' } },
    { id = 'noite', quando = { hora = { 1140, 1500 } }, falas = { 'À noite o farol me faz companhia. A luz gira, gira... e eu conto histórias pra ela.' } },
    { id = 'rosa', falas = { 'A Rosa deixou um mapa inacabado. Disse que você saberia terminar.', '[triste]Ela tinha tanta fé em você.' }, define = 'mapa_rosa' },
    { id = 'cha', falas = { 'Chá de ervas é o remédio pra tudo. Até pra saudade.' } },
    { id = 'h2', evento = true, uma_vez = true, prioridade = 90, quando = { coracoes = 2 }, falas = {
      'Querida, quero te mostrar a vista do alto do farol um dia.',
      'De lá dá pra ver todo o vale. Até o pomar da sua avó... quer dizer, o seu pomar.',
      { pergunta = 'Você vai cuidar dele direitinho?', opcoes = {
        { 'Prometo, dona Lume.', amizade = 40, resposta = { '[feliz]Eu sei que vai. Está no seu sangue.' } },
        { 'Ainda não sei se fico.', amizade = 0, resposta = { 'Tudo bem. O vale sabe esperar.' } },
      } },
    } },
  },
}

D.nilo = {
  presentes = {
    ama = '[feliz]Sério?! Pra mim? Isso vai direto pra minha mochila de tesouros!',
    gosta = '[feliz]Valeu, {lia}! Energia pra mais entregas!',
    neutro = 'Opa, obrigado!',
    odeia = '[triste]Hã... Vou entregar isso pra alguém que goste. Brincadeira. Obrigado.',
    aniversario = '[feliz]Ninguém NUNCA me entrega presente. Eu que entrego! Obrigado!',
  },
  conversas = {
    { id = 'conhecer', uma_vez = true, prioridade = 100, falas = {
      '[feliz]Bom dia! Nilo, entregador oficial do Vale do Orvalho!',
      'Tudo que você colocar na caixa de envio ao lado da sua casa, eu recolho à noite e vendo na cidade.',
      'O dinheiro aparece pra você de manhã. Prático, né?',
    } },
    { id = 'caixa', quando = { mapa = 'fazenda' }, falas = { 'Passando pra conferir a caixa de envio! Bota o que quiser vender lá dentro.' } },
    { id = 'corrida', falas = { 'Eu conheço todos os atalhos do vale. Do farol à gruta em dois minutos!' } },
    { id = 'fofoca', falas = { 'Não conta pra ninguém, mas o Bento anda olhando muito pra oficina da Bia...', 'Acho que tem invento novo vindo aí.' } },
    { id = 'chuva', quando = { clima = 'chuva' }, falas = { 'Chuva? Entrega não para! Só fica mais molhada.' } },
    { id = 'h2', evento = true, uma_vez = true, prioridade = 90, quando = { coracoes = 2 }, falas = {
      'Sabe por que eu virei entregador? Pra conhecer todo mundo.',
      'Eu cheguei aqui pequeno, sozinho. Entregando coisas, ninguém mais foi estranho pra mim.',
      { pergunta = 'Você também chegou agora. Tá se sentindo em casa?', opcoes = {
        { 'Cada dia mais.', amizade = 40, resposta = { '[feliz]Eu sabia! O vale tem esse efeito.' } },
        { 'Ainda me sinto de fora.', amizade = 20, resposta = { 'Vai passar. Eu te ajudo. Promessa de entregador!' } },
      } },
    } },
  },
}

-- falas da casa, objetos e sistema
D.sistema = {
  cama_cedo = 'Ainda é cedo... Dormir agora?',
  cama = 'Dormir e salvar o dia?',
  caixa_envio = 'Caixa de envio. Coloque aqui o que quer vender: o Nilo recolhe à noite.',
  desmaio = 'Lia desmaiou de cansaço... Alguém a levou para casa.',
}

return D
