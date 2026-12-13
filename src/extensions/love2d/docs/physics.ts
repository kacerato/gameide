/** love.physics (Box2D) */
export default String.raw`
!module love.physics | Física 2D (Box2D): mundos, corpos, formas, fixtures, juntas e contatos. Unidades em pixels; setMeter define quantos pixels valem 1 metro.
love.physics.setMeter | scale: number | - | Pixels por metro (padrão 30). Chame antes de criar o mundo.
love.physics.getMeter | - | scale: number | Pixels por metro.
love.physics.newWorld | xg?: number = 0, yg?: number = 0, sleep?: boolean = true | world: World | Cria um mundo com gravidade (px/s²). Ex.: newWorld(0, 9.81 * 64).
love.physics.newBody | world: World, x?: number = 0, y?: number = 0, type?: BodyType = "static" | body: Body | Cria um corpo: "static", "dynamic" ou "kinematic".
love.physics.newFixture | body: Body, shape: Shape, density?: number = 1 | fixture: Fixture | Prende uma forma a um corpo (com densidade, atrito, restituição).
love.physics.newRectangleShape | width: number, height: number | shape: PolygonShape | Retângulo centrado no corpo.
love.physics.newRectangleShape | x: number, y: number, width: number, height: number, angle?: number = 0 | shape: PolygonShape | Retângulo com deslocamento e ângulo.
love.physics.newCircleShape | radius: number | shape: CircleShape | Círculo centrado no corpo.
love.physics.newCircleShape | x: number, y: number, radius: number | shape: CircleShape | Círculo deslocado.
love.physics.newPolygonShape | x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, ...: number | shape: PolygonShape | Polígono convexo de 3 a 8 vértices.
love.physics.newEdgeShape | x1: number, y1: number, x2: number, y2: number | shape: EdgeShape | Segmento de reta (chão, paredes).
love.physics.newChainShape | loop: boolean, x1: number, y1: number, x2: number, y2: number, ...: number | shape: ChainShape | Sequência de segmentos (terreno).
love.physics.newDistanceJoint | body1: Body, body2: Body, x1: number, y1: number, x2: number, y2: number, collideConnected?: boolean | joint: DistanceJoint | Mantém dois pontos a uma distância fixa (ou elástica com setFrequency).
love.physics.newRevoluteJoint | body1: Body, body2: Body, x: number, y: number, collideConnected?: boolean | joint: RevoluteJoint | Dobradiça: os corpos giram em torno de um ponto.
love.physics.newWeldJoint | body1: Body, body2: Body, x: number, y: number, collideConnected?: boolean | joint: WeldJoint | Solda dois corpos.
love.physics.newRopeJoint | body1: Body, body2: Body, x1: number, y1: number, x2: number, y2: number, maxLength: number, collideConnected?: boolean | joint: RopeJoint | Corda: distância máxima entre dois pontos.
love.physics.newMouseJoint | body: Body, x: number, y: number | joint: MouseJoint | Puxa um ponto do corpo até um alvo (arrastar com o dedo/mouse).
love.physics.newPrismaticJoint | body1: Body, body2: Body, x: number, y: number, ax: number, ay: number, collideConnected?: boolean | joint: PrismaticJoint | Trilho: movimento ao longo de um eixo.
love.physics.newPulleyJoint | body1: Body, body2: Body, gx1: number, gy1: number, gx2: number, gy2: number, x1: number, y1: number, x2: number, y2: number, ratio?: number | joint: PulleyJoint | Polia.
love.physics.newGearJoint | joint1: Joint, joint2: Joint, ratio?: number | joint: GearJoint | Engrenagem entre duas juntas.
love.physics.newWheelJoint | body1: Body, body2: Body, x: number, y: number, ax: number, ay: number | joint: WheelJoint | Roda com suspensão.
love.physics.newFrictionJoint | body1: Body, body2: Body, x: number, y: number | joint: FrictionJoint | Atrito entre corpos (top-down).
love.physics.newMotorJoint | body1: Body, body2: Body, correctionFactor?: number | joint: MotorJoint | Controla posição/ângulo relativo.
love.physics.getDistance | fixture1: Fixture, fixture2: Fixture | distance: number, x1: number, y1: number, x2: number, y2: number | Distância entre duas fixtures.
!type World | Mundo de física.
World:update | dt: number, velocityiterations?: number = 8, positioniterations?: number = 3 | - | Avança a simulação. Chame em love.update(dt).
World:setCallbacks | beginContact?: function, endContact?: function, preSolve?: function, postSolve?: function | - | Funções chamadas com (fixtureA, fixtureB, contact) quando corpos se tocam.
World:getCallbacks | - | beginContact: function, endContact: function, preSolve: function, postSolve: function | Callbacks atuais.
World:setContactFilter | filter: function | - | Função (fixtureA, fixtureB) que decide se colidem.
World:getContactFilter | - | filter: function | Filtro de contato.
World:setGravity | x: number, y: number | - | Gravidade (px/s²).
World:getGravity | - | x: number, y: number | Gravidade.
World:getBodies | - | bodies: table | Todos os corpos.
World:getBodyCount | - | n: number | Número de corpos.
World:getJoints | - | joints: table | Todas as juntas.
World:getJointCount | - | n: number | Número de juntas.
World:getContacts | - | contacts: table | Contatos atuais.
World:getContactCount | - | n: number | Número de contatos.
World:queryBoundingBox | topLeftX: number, topLeftY: number, bottomRightX: number, bottomRightY: number, callback: function | - | Chama callback(fixture) para fixtures na área; retorne false para parar.
World:rayCast | x1: number, y1: number, x2: number, y2: number, callback: function | - | Lança um raio; callback(fixture, x, y, xn, yn, fraction) retorna -1, 0, fraction ou 1.
World:setSleepingAllowed | allow: boolean | - | Se corpos parados podem dormir.
World:isSleepingAllowed | - | allow: boolean | Se corpos podem dormir.
World:isLocked | - | locked: boolean | Se está no meio de um passo (não crie/destrua corpos).
World:translateOrigin | x: number, y: number | - | Desloca a origem do mundo.
World:destroy | - | - | Destrói o mundo e tudo dentro dele.
World:isDestroyed | - | destroyed: boolean | Se foi destruído.
!type Body | Corpo rígido: posição, rotação, velocidade, massa.
Body:getPosition | - | x: number, y: number | Posição (origem do corpo).
Body:setPosition | x: number, y: number | - | Teleporta o corpo.
Body:getX | - | x: number | Posição X.
Body:getY | - | y: number | Posição Y.
Body:setX | x: number | - | Posição X.
Body:setY | y: number | - | Posição Y.
Body:getAngle | - | angle: number | Rotação (radianos).
Body:setAngle | angle: number | - | Rotação.
Body:getTransform | - | x: number, y: number, angle: number | Posição e ângulo.
Body:setTransform | x: number, y: number, angle: number | - | Posição e ângulo.
Body:getLinearVelocity | - | x: number, y: number | Velocidade (px/s).
Body:setLinearVelocity | x: number, y: number | - | Velocidade (px/s).
Body:getAngularVelocity | - | w: number | Velocidade angular (rad/s).
Body:setAngularVelocity | w: number | - | Velocidade angular.
Body:applyForce | fx: number, fy: number, x?: number, y?: number | - | Aplica força contínua (chame todo quadro). Com x, y aplica num ponto (gera torque).
Body:applyLinearImpulse | ix: number, iy: number, x?: number, y?: number | - | Impulso instantâneo (pulo, explosão).
Body:applyTorque | torque: number | - | Torque contínuo.
Body:applyAngularImpulse | impulse: number | - | Impulso angular.
Body:getMass | - | mass: number | Massa (kg).
Body:setMass | mass: number | - | Massa.
Body:getInertia | - | inertia: number | Momento de inércia.
Body:setInertia | inertia: number | - | Momento de inércia.
Body:getMassData | - | x: number, y: number, mass: number, inertia: number | Centro de massa, massa e inércia.
Body:setMassData | x: number, y: number, mass: number, inertia: number | - | Define dados de massa.
Body:resetMassData | - | - | Recalcula a massa a partir das fixtures.
Body:getType | - | type: BodyType | "static", "dynamic" ou "kinematic".
Body:setType | type: BodyType | - | Muda o tipo.
Body:isBullet | - | status: boolean | Detecção contínua de colisão.
Body:setBullet | status: boolean | - | Ativa CCD para objetos rápidos.
Body:isFixedRotation | - | fixed: boolean | Se a rotação está travada.
Body:setFixedRotation | isFixed: boolean | - | Trava a rotação (personagens).
Body:getLinearDamping | - | damping: number | Amortecimento linear.
Body:setLinearDamping | ld: number | - | Amortecimento linear (atrito do ar).
Body:getAngularDamping | - | damping: number | Amortecimento angular.
Body:setAngularDamping | damping: number | - | Amortecimento angular.
Body:getGravityScale | - | scale: number | Multiplicador da gravidade.
Body:setGravityScale | scale: number | - | Multiplicador da gravidade (0 = flutua).
Body:isAwake | - | status: boolean | Se está acordado.
Body:setAwake | awake: boolean | - | Acorda/adormece.
Body:isActive | - | status: boolean | Se participa da simulação.
Body:setActive | active: boolean | - | Ativa/desativa na simulação.
Body:isSleepingAllowed | - | allowed: boolean | Se pode dormir.
Body:setSleepingAllowed | allowed: boolean | - | Se pode dormir.
Body:getWorldCenter | - | x: number, y: number | Centro de massa no mundo.
Body:getLocalCenter | - | x: number, y: number | Centro de massa local.
Body:getWorldPoint | localX: number, localY: number | worldX: number, worldY: number | Converte ponto local para o mundo.
Body:getWorldPoints | x1: number, y1: number, ...: number | x1: number, y1: number, ...: number | Converte vários pontos (use com shape:getPoints() para desenhar).
Body:getLocalPoint | worldX: number, worldY: number | localX: number, localY: number | Converte ponto do mundo para local.
Body:getWorldVector | localX: number, localY: number | worldX: number, worldY: number | Converte vetor local para o mundo.
Body:getLocalVector | worldX: number, worldY: number | localX: number, localY: number | Converte vetor do mundo para local.
Body:getLinearVelocityFromWorldPoint | x: number, y: number | vx: number, vy: number | Velocidade de um ponto do mundo preso ao corpo.
Body:getLinearVelocityFromLocalPoint | x: number, y: number | vx: number, vy: number | Velocidade de um ponto local.
Body:getFixtures | - | fixtures: table | Fixtures do corpo.
Body:getJoints | - | joints: table | Juntas do corpo.
Body:getContacts | - | contacts: table | Contatos do corpo.
Body:getWorld | - | world: World | Mundo do corpo.
Body:isTouching | otherbody: Body | touching: boolean | Se está em contato com outro corpo.
Body:setUserData | value: any | - | Guarda qualquer valor no corpo (ex.: a entidade do jogo).
Body:getUserData | - | value: any | Valor guardado com setUserData.
Body:destroy | - | - | Remove o corpo do mundo.
Body:isDestroyed | - | destroyed: boolean | Se foi destruído.
!type Fixture | Liga uma forma a um corpo com propriedades de material.
Fixture:getBody | - | body: Body | Corpo dono.
Fixture:getShape | - | shape: Shape | Forma.
Fixture:getType | - | type: ShapeType | Tipo da forma.
Fixture:setDensity | density: number | - | Densidade (chame body:resetMassData depois).
Fixture:getDensity | - | density: number | Densidade.
Fixture:setFriction | friction: number | - | Atrito (0..1).
Fixture:getFriction | - | friction: number | Atrito.
Fixture:setRestitution | restitution: number | - | Elasticidade (0 = não quica, 1 = quica totalmente).
Fixture:getRestitution | - | restitution: number | Elasticidade.
Fixture:setSensor | sensor: boolean | - | Sensor: detecta contato sem colidir (gatilhos, moedas).
Fixture:isSensor | - | sensor: boolean | Se é sensor.
Fixture:setCategory | category1: number, ...: number | - | Categorias de colisão (1..16).
Fixture:getCategory | - | category1: number, ...: number | Categorias.
Fixture:setMask | mask1: number, ...: number | - | Categorias com as quais NÃO colide.
Fixture:getMask | - | mask1: number, ...: number | Máscara.
Fixture:setGroupIndex | group: number | - | Grupo: positivo sempre colide, negativo nunca colide dentro do grupo.
Fixture:getGroupIndex | - | group: number | Grupo.
Fixture:setFilterData | categories: number, mask: number, group: number | - | Filtro em bits.
Fixture:getFilterData | - | categories: number, mask: number, group: number | Filtro em bits.
Fixture:testPoint | x: number, y: number | isInside: boolean | Se o ponto está dentro da forma.
Fixture:rayCast | x1: number, y1: number, x2: number, y2: number, maxFraction: number, childIndex?: number | xn: number, yn: number, fraction: number | Raio contra esta fixture.
Fixture:getBoundingBox | index?: number | topLeftX: number, topLeftY: number, bottomRightX: number, bottomRightY: number | Caixa envolvente.
Fixture:getMassData | - | x: number, y: number, mass: number, inertia: number | Dados de massa.
Fixture:setUserData | value: any | - | Guarda qualquer valor na fixture.
Fixture:getUserData | - | value: any | Valor guardado.
Fixture:destroy | - | - | Remove a fixture do corpo.
Fixture:isDestroyed | - | destroyed: boolean | Se foi destruída.
!type Shape | Forma de colisão.
Shape:getType | - | type: ShapeType | "circle", "polygon", "edge" ou "chain".
Shape:getRadius | - | radius: number | Raio.
Shape:getChildCount | - | count: number | Sub-formas (ChainShape).
Shape:testPoint | tx: number, ty: number, tr: number, x: number, y: number | hit: boolean | Teste de ponto com a forma transformada.
Shape:computeAABB | tx: number, ty: number, tr: number, childIndex?: number | topLeftX: number, topLeftY: number, bottomRightX: number, bottomRightY: number | Caixa envolvente.
Shape:computeMass | density: number | x: number, y: number, mass: number, inertia: number | Massa para uma densidade.
Shape:rayCast | x1: number, y1: number, x2: number, y2: number, maxFraction: number, tx: number, ty: number, tr: number | xn: number, yn: number, fraction: number | Raio contra a forma.
CircleShape:getPoint | - | x: number, y: number | Centro local.
CircleShape:setPoint | x: number, y: number | - | Centro local.
CircleShape:setRadius | radius: number | - | Raio.
PolygonShape:getPoints | - | x1: number, y1: number, ...: number | Vértices locais (use body:getWorldPoints(shape:getPoints()) para desenhar).
PolygonShape:validate | - | valid: boolean | Se o polígono é convexo e válido.
EdgeShape:getPoints | - | x1: number, y1: number, x2: number, y2: number | Pontas do segmento.
ChainShape:getPoints | - | x1: number, y1: number, ...: number | Vértices.
ChainShape:getVertexCount | - | count: number | Número de vértices.
ChainShape:getPoint | index: number | x: number, y: number | Um vértice.
ChainShape:getChildEdge | index: number | shape: EdgeShape | Um segmento.
!type Contact | Contato entre duas fixtures (recebido nos callbacks).
Contact:getFixtures | - | fixtureA: Fixture, fixtureB: Fixture | As duas fixtures.
Contact:getNormal | - | nx: number, ny: number | Normal de A para B.
Contact:getPositions | - | x1: number, y1: number, x2: number, y2: number | Pontos de contato.
Contact:isTouching | - | touching: boolean | Se as formas estão se tocando.
Contact:setEnabled | enabled: boolean | - | Desativa a resposta neste passo (use em preSolve para plataformas atravessáveis).
Contact:isEnabled | - | enabled: boolean | Se está ativo.
Contact:getFriction | - | friction: number | Atrito combinado.
Contact:setFriction | friction: number | - | Atrito deste contato.
Contact:getRestitution | - | restitution: number | Elasticidade combinada.
Contact:setRestitution | restitution: number | - | Elasticidade deste contato.
Contact:resetFriction | - | - | Restaura o atrito.
Contact:resetRestitution | - | - | Restaura a elasticidade.
Contact:getTangentSpeed | - | speed: number | Velocidade tangencial (esteiras).
Contact:setTangentSpeed | speed: number | - | Velocidade tangencial.
Contact:getChildren | - | indexA: number, indexB: number | Índices das sub-formas.
!type Joint | Junta entre corpos.
Joint:getType | - | type: JointType | Tipo da junta.
Joint:getBodies | - | bodyA: Body, bodyB: Body | Corpos ligados.
Joint:getAnchors | - | x1: number, y1: number, x2: number, y2: number | Pontos de ancoragem no mundo.
Joint:getReactionForce | invdt: number | x: number, y: number | Força de reação.
Joint:getReactionTorque | invdt: number | torque: number | Torque de reação.
Joint:getCollideConnected | - | c: boolean | Se os corpos ligados colidem entre si.
Joint:setUserData | value: any | - | Guarda um valor.
Joint:getUserData | - | value: any | Valor guardado.
Joint:destroy | - | - | Remove a junta.
Joint:isDestroyed | - | destroyed: boolean | Se foi destruída.
DistanceJoint:setLength | l: number | - | Comprimento.
DistanceJoint:getLength | - | l: number | Comprimento.
DistanceJoint:setFrequency | hz: number | - | Frequência da mola (0 = rígida).
DistanceJoint:getFrequency | - | hz: number | Frequência.
DistanceJoint:setDampingRatio | ratio: number | - | Amortecimento da mola.
DistanceJoint:getDampingRatio | - | ratio: number | Amortecimento.
RevoluteJoint:getJointAngle | - | angle: number | Ângulo relativo.
RevoluteJoint:getJointSpeed | - | s: number | Velocidade angular relativa.
RevoluteJoint:setLimitsEnabled | enable: boolean | - | Liga limites de ângulo.
RevoluteJoint:areLimitsEnabled | - | enabled: boolean | Se há limites.
RevoluteJoint:setLimits | lower: number, upper: number | - | Limites (radianos).
RevoluteJoint:getLimits | - | lower: number, upper: number | Limites.
RevoluteJoint:setMotorEnabled | enable: boolean | - | Liga o motor.
RevoluteJoint:isMotorEnabled | - | enabled: boolean | Se o motor está ligado.
RevoluteJoint:setMotorSpeed | s: number | - | Velocidade do motor (rad/s).
RevoluteJoint:getMotorSpeed | - | s: number | Velocidade do motor.
RevoluteJoint:setMaxMotorTorque | f: number | - | Torque máximo do motor.
RevoluteJoint:getMaxMotorTorque | - | f: number | Torque máximo.
RopeJoint:setMaxLength | maxlength: number | - | Comprimento máximo.
RopeJoint:getMaxLength | - | maxlength: number | Comprimento máximo.
MouseJoint:setTarget | x: number, y: number | - | Ponto alvo (posição do dedo/mouse).
MouseJoint:getTarget | - | x: number, y: number | Alvo.
MouseJoint:setMaxForce | f: number | - | Força máxima.
MouseJoint:getMaxForce | - | f: number | Força máxima.
MouseJoint:setFrequency | freq: number | - | Rigidez.
MouseJoint:getFrequency | - | freq: number | Rigidez.
MouseJoint:setDampingRatio | ratio: number | - | Amortecimento.
MouseJoint:getDampingRatio | - | ratio: number | Amortecimento.
`;
