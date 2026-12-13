-- Diálogos. Cada entrada recebe o módulo Estado (E) e devolve
-- { linhas = { {q = quem, h = humor, t = texto}, ... }, fim = function(mundo) end }
-- quem: id do retrato ("sumire", "anciao"...). humor: "neutro" | "feliz".
local D = {}

local function L(q, h, t) return { q = q, h = h, t = t } end

D.intro = function(E)
	return { linhas = {
		L("sumire", "neutro", "Ilha do Papel... Que estranho. As lanternas, os telhados, as flores: tudo perdeu o vermelho."),
		L("sumire", "feliz", "Tenho uma carta para o Mestre Origo. Melhor entregar logo."),
	} }
end

D.origo = function(E)
	if E.missao("carta") == "ativa" then
		return { linhas = {
			L("anciao", "neutro", "Uma mensageira? Com esse lenço... você é do Correio dos Ventos."),
			L("sumire", "neutro", "Trago uma carta selada para o senhor, Mestre Origo."),
			L("anciao", "neutro", "\"A Pipa Carmim, guardiã da ilha, enlouqueceu e engoliu o vermelho.\" Então é verdade."),
			L("anciao", "neutro", "Ela se trancou no Santuário do Carmim, no fim do Bosque de Origami. O selo da porta pede três fragmentos da cor esquecida."),
			L("anciao", "feliz", "Os fragmentos se espalharam pela Trilha dos Varais e pelo bosque. Traga os três e devolva a cor à nossa ilha."),
			L("anciao", "neutro", "Vou avisar a Sentinela Dobra para deixar você passar pelo portão norte."),
		}, fim = function()
			E.concluirMissao("carta"); E.tirar("carta_selada")
			E.marcar("carta_entregue"); E.iniciarMissao("fragmentos")
		end }
	end
	if E.missao("pipa") == "concluida" then
		return { linhas = {
			L("anciao", "feliz", "Olhe os telhados! O carmim voltou. A ilha inteira está respirando de novo."),
			L("anciao", "neutro", "O vento mudou. Seu Nori, no cais, já pode levar você até a Ilha do Bambu."),
		} }
	end
	local n = E.qtd("fragmento_carmim")
	if n >= 3 then
		return { linhas = { L("anciao", "feliz", "Três fragmentos! Vá ao santuário, no norte do bosque. Que o vento guie seu pincel.") } }
	end
	return { linhas = { L("anciao", "neutro", "Fragmentos: " .. n .. " de 3. A Trilha dos Varais fica ao norte; o bosque, a leste dela.") } }
end

D.kami = function(E)
	local linhas
	if E.missao("pipa") == "concluida" then
		linhas = { L("lojista", "feliz", "Meu toldo voltou a ser vermelho! Hoje tem desconto no sorriso. Vai levar algo?") }
	else
		linhas = { L("lojista", "neutro", "Bem-vinda à Barraca da Kami! Chá, bolinhos e coisas úteis para quem anda pela trilha.") }
	end
	return { linhas = linhas, fim = function(mundo) mundo.abrirLoja("kami") end }
end

D.tobias = function(E)
	if not E.flag("carta_entregue") then
		return { linhas = {
			L("carteiro", "neutro", "Ufa, a mensageira chegou! Eu sou o Tobias, o carteiro daqui."),
			L("carteiro", "neutro", "O Mestre Origo mora na casa a oeste da praça. A carta é para ele."),
			L("carteiro", "feliz", "Ah, e as lanternas de papel da praça guardam o seu progresso. Encoste nelas para descansar."),
		} }
	end
	return { linhas = {
		L("carteiro", "neutro", "Dica de carteiro: aperte a esquiva no meio do ataque de um inimigo. Você atravessa o golpe sem um arranhão."),
		L("carteiro", "feliz", "E não esqueça: aquele brilho piscando antes do ataque é o aviso. Afaste-se!"),
	} }
end

D.yuzu = function(E)
	local m = E.missao("sapo")
	if m == "concluida" then
		return { linhas = { L("menina", "feliz", "O sapinho pula de novo! Obrigada, moça do lenço!") } }
	end
	if E.qtd("origami_sapo") > 0 then
		return { linhas = {
			L("menina", "feliz", "Meu sapo de origami! Você achou!"),
			L("menina", "feliz", "Toma, guardei estas moedas pra você. E um dango!"),
		}, fim = function(mundo)
			E.tirar("origami_sapo"); E.concluirMissao("sapo"); E.dar("moedas", 40); E.dar("dango", 1)
			mundo.aviso("+40 moedas  +1 Dango")
		end }
	end
	return { linhas = {
		L("menina", "neutro", "Meu sapo de origami pulou longe... foi parar lá na Trilha dos Varais, perto do primeiro varal."),
		L("menina", "neutro", "Se você achar, traz de volta?"),
	}, fim = function() E.iniciarMissao("sapo") end }
end

D.nori = function(E)
	if E.missao("pipa") == "concluida" then
		return { linhas = {
			L("pescador", "feliz", "Sente esse vento? É vento de travessia. Com o Passo de Vento você aguenta o mar aberto."),
			L("pescador", "neutro", "A Ilha do Bambu esqueceu o verde. O barco sai assim que o mar acalmar. (Continua na próxima rodada.)"),
		}, fim = function() E.iniciarMissao("bambu"); E.dar("bilhete_barco", 1) end }
	end
	return { linhas = {
		L("pescador", "neutro", "Sem o vermelho, o vento ficou confuso. Barco nenhum sai daqui."),
		L("pescador", "neutro", "Quando a cor voltar, venha falar comigo."),
	} }
end

D.fita = function(E)
	if E.missao("pipa") == "concluida" then
		return { linhas = { L("tecela", "feliz", "Minhas linhas vermelhas! Agora sim dá para bordar o pôr do sol.") } }
	end
	return { linhas = {
		L("tecela", "neutro", "Sem o carmim, meus bordados parecem fotografias antigas."),
		L("tecela", "neutro", "Ouvi dizer que no bosque, depois da barreira de vento, tem um baú escondido. Mas o vento não deixa ninguém passar."),
	} }
end

D.fita_bosque = D.fita

D.dobra = function(E)
	if not E.flag("carta_entregue") then
		return { linhas = {
			L("guarda", "neutro", "Alto! A trilha está cheia de papéis furiosos. Ninguém passa sem a palavra do Mestre Origo."),
		} }
	end
	return { linhas = { L("guarda", "feliz", "O Mestre falou de você. Pode passar, mensageira. Boa sorte!") } }
end

D.pipa_inicio = function(E)
	return { linhas = {
		L("sumire", "neutro", "Pipa Carmim! Devolva o vermelho da ilha."),
		L("sumire", "neutro", "(Ela não responde. A linha dela está toda emaranhada...)"),
	} }
end

D.pipa_fim = function(E)
	return { linhas = {
		L("sumire", "feliz", "A linha se soltou... e o carmim voltou!"),
		L("sumire", "feliz", "Um sopro de vento ficou comigo. Passo de Vento: a esquiva agora atravessa fendas e desfaz barreiras de vento."),
	} }
end

return D
