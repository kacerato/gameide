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
			L("pescador", "neutro", "A Ilha do Bambu esqueceu o verde. Meu barco está no fim do cais: é só subir quando quiser ir."),
		}, fim = function()
			if not E.flag("barco_liberado") then E.marcar("barco_liberado"); E.iniciarMissao("bambu"); E.dar("bilhete_barco", 1) end
		end }
	end
	return { linhas = {
		L("pescador", "neutro", "Sem o vermelho, o vento ficou confuso. Barco nenhum sai daqui."),
		L("pescador", "neutro", "Quando a cor voltar, venha falar comigo."),
	} }
end

D.nori_bambu = function(E)
	if E.missao("guardiao") == "concluida" then
		return { linhas = { L("pescador", "feliz", "Verde e carmim de volta! Dizem que a próxima ilha esqueceu o azul do céu... Mas isso fica para outra viagem.") } }
	end
	return { linhas = {
		L("pescador", "neutro", "Aqui também é tudo cinza onde devia ser verde. O barco volta para a Vila Dobradura quando você quiser."),
	} }
end

D.monge = function(E)
	local m = E.missao("verdes")
	if E.missao("guardiao") == "concluida" then
		return { linhas = {
			L("monge", "feliz", "O bambu cresce verde outra vez. O Guardião de Jade dorme em paz."),
			L("monge", "neutro", "Com o Corte de Jade, nenhuma touceira fecha seu caminho. Há uma no bambuzal guardando um presente."),
		} }
	end
	if not m then
		return { linhas = {
			L("monge", "neutro", "Uma mensageira do Correio dos Ventos? Chegou na hora certa, ou na pior."),
			L("monge", "neutro", "O Guardião de Jade protegia o verde da ilha. Uma linha de tinta o prendeu e ele se fechou no Templo do Bambu."),
			L("monge", "neutro", "O selo do templo, no Lago de Jade, pede três fragmentos verdes. Um está no bambuzal, além da fenda; outro na gruta do lago; o terceiro, com o maior dos papéis do lago."),
			L("monge", "feliz", "Seu Passo de Vento vai abrir caminhos que ninguém aqui consegue."),
		}, fim = function() E.concluirMissao("bambu"); E.iniciarMissao("verdes") end }
	end
	return { linhas = { L("monge", "neutro", "Fragmentos verdes: " .. E.qtd("fragmento_verde") .. " de 3. O templo fica ao norte do Lago de Jade.") } }
end

D.brasa = function(E)
	return { linhas = { L("ferreira", "neutro", "Forja da Brasa. Pincéis de ferro, bombas de tinta e remédio forte. Escolha.") }, fim = function(mundo) mundo.abrirLoja("brasa") end }
end

D.haicai = function(E)
	local m = E.missao("haicai")
	if m == "concluida" then
		return { linhas = { L("poeta", "feliz", "\"Pena de papel / o vento escreve o verde / no lago parado.\" Obrigado, mensageira.") } }
	end
	if E.qtd("pena_grou") >= 3 then
		return { linhas = {
			L("poeta", "feliz", "Três penas de grou! Agora o poema voa sozinho."),
			L("poeta", "feliz", "Tome este coração de papel. Eu o dobrei pensando em quem atravessa o mar."),
		}, fim = function(mundo)
			E.tirar("pena_grou", 3); E.concluirMissao("haicai"); E.dar("coracao_papel", 1); E.marcar("haicai_passeio")
			mundo.aviso("+1 coração")
		end }
	end
	return { linhas = {
		L("poeta", "neutro", "Falta uma palavra ao meu poema, e ela está nas penas dos grous de papel."),
		L("poeta", "neutro", "Me traga três penas de grou? Os grous derrubam algumas quando caem. (" .. E.qtd("pena_grou") .. "/3)"),
	}, fim = function() E.iniciarMissao("haicai") end }
end

D.haicai_bambuzal = function(E)
	return { linhas = { L("poeta", "feliz", "Vim ouvir o vento entre os bambus. Seu poema está com ele.") } }
end

D.yuzu_bambu = function(E)
	return { linhas = { L("menina", "feliz", "Eu vim escondida no barco do Seu Nori! Não conta pra ninguém!") } }
end

D.guardiao_inicio = function(E)
	return { linhas = {
		L("sumire", "neutro", "Guardião de Jade... essa linha de tinta está te machucando."),
		L("sumire", "neutro", "(As pedras do templo tremem. Ele não vai ouvir antes de cair.)"),
	} }
end

D.guardiao_fim = function(E)
	return { linhas = {
		L("sumire", "feliz", "A linha partiu, e o verde voltou para a ilha!"),
		L("sumire", "feliz", "O Guardião deixou um pouco de jade no meu pincel. Corte de Jade: agora ele corta touceiras de bambu."),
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
