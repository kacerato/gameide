-- Festival do calendário: Festival das Lanternas, no dia 24 do verão, à noite na praça da vila.
-- Objetos do mapa com a propriedade sohFestival só aparecem no dia; os moradores vão aos pontos
-- festival_N. Na barraca, a jogadora solta uma lanterna (amizade com quem estiver na praça).
return {
  id = 'lanternas',
  nome = 'Festival das Lanternas',
  estacao = 'verao', dia = 24,
  mapa = 'vila',
  inicio = 17 * 60, fim = 23 * 60,
  pontos = { iara = 'festival_1', bento = 'festival_2', tome = 'festival_3', bia = 'festival_4', lume = 'festival_5', nilo = 'festival_6' },
  amizade = 30,
  brinde = 'lanterna_papel',
  aviso = 'Amanhã é o Festival das Lanternas! À noite, na praça da vila.',
  avisoDia = 'Hoje é o Festival das Lanternas! Das 17h às 23h, na praça.',
  falas = {
    iara = { '[feliz]Olha quanta luz, {lia}! Cada lanterna leva um desejo para o mar.', 'Eu desejei que as flores da sua avó voltem a florir no pomar.' },
    bento = { 'Quarenta festivais neste cais... e ainda me arrepio quando as lanternas sobem.', '[feliz]Solte a sua. O mar gosta de visita.' },
    tome = { 'Eu forjei os ganchos de todas essas lanternas. Ficaram bonitas, né?', '[feliz]Não conta pra ninguém que eu chorei no ano passado.' },
    bia = { '[feliz]Eu queria fazer uma lanterna a vapor. Me proibiram. De novo.', 'Mas a sua vai subir mais alto que todas, aposto!' },
    lume = { 'Daqui a pouco eu acendo o farol para guiar as lanternas até o horizonte.', '[feliz]Sua avó sempre soltava a primeira. Hoje é a sua vez, querida.' },
    nilo = { '[feliz]Entreguei lanterna pra vila inteira hoje! Até pro gato do Bento.', 'Pega a sua na barraca, antes que acabe!' },
  },
}
