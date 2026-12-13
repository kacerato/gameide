/** tipos de love.graphics: Image, Canvas, Quad, Font, SpriteBatch, Text, Mesh, ParticleSystem, Shader */
export default String.raw`
!type Drawable | Qualquer coisa que pode ser passada a love.graphics.draw.
!type Texture | Superclasse de Image e Canvas.
!type Image | Imagem carregada na GPU (love.graphics.newImage).
!type Canvas | Textura em que se pode desenhar (render target).
!type Quad | Região retangular de uma textura.
!type Font | Fonte para love.graphics.print.
!type SpriteBatch | Lote de sprites de uma textura.
!type Text | Texto pré-formatado.
!type Mesh | Malha de vértices texturizada.
!type ParticleSystem | Emissor de partículas.
!type Shader | Programa GLSL.
!type Video | Vídeo Theora.
Object:type | - | type: string | Nome do tipo do objeto ("Image", "Body"...).
Object:typeOf | name: string | b: boolean | Se o objeto é do tipo dado ou de um subtipo.
Object:release | - | success: boolean | Libera o objeto imediatamente (sem esperar o coletor de lixo).
# Texture (Image e Canvas)
Texture:getWidth | - | width: number | Largura em pixels.
Texture:getHeight | - | height: number | Altura em pixels.
Texture:getDimensions | - | width: number, height: number | Largura e altura.
Texture:getPixelWidth | - | pixelwidth: number | Largura em pixels reais.
Texture:getPixelHeight | - | pixelheight: number | Altura em pixels reais.
Texture:getPixelDimensions | - | pixelwidth: number, pixelheight: number | Dimensões em pixels reais.
Texture:getDPIScale | - | dpiscale: number | Escala de DPI da textura.
Texture:setFilter | min: FilterMode, mag?: FilterMode = min, anisotropy?: number = 1 | - | Filtro ao escalar: "linear" (suave) ou "nearest" (pixelado).
Texture:getFilter | - | min: FilterMode, mag: FilterMode, anisotropy: number | Filtro atual.
Texture:setWrap | horiz: WrapMode, vert?: WrapMode = horiz | - | Repetição da textura fora de 0..1: "clamp", "repeat", "mirroredrepeat", "clampzero".
Texture:getWrap | - | horiz: WrapMode, vert: WrapMode | Modo de repetição.
Texture:setMipmapFilter | filtermode?: FilterMode, sharpness?: number | - | Filtro de mipmaps.
Texture:getMipmapFilter | - | mode: FilterMode, sharpness: number | Filtro de mipmaps.
Texture:getMipmapCount | - | mipmaps: number | Número de mipmaps.
Texture:getTextureType | - | texturetype: TextureType | "2d", "array", "cube" ou "volume".
Texture:getFormat | - | format: PixelFormat | Formato de pixel.
Texture:isReadable | - | readable: boolean | Se pode ser lida (desenhada).
Texture:getLayerCount | - | layers: number | Camadas (ArrayImage).
Texture:getDepth | - | depth: number | Profundidade (VolumeImage).
Image:replacePixels | data: ImageData, slice?: number, mipmap?: number, x?: number, y?: number, reloadmipmaps?: boolean | - | Substitui os pixels da imagem pelos de um ImageData.
Image:isCompressed | - | compressed: boolean | Se é uma textura comprimida (DXT/ETC...).
Image:isFormatLinear | - | linear: boolean | Se a imagem está em espaço linear.
Canvas:renderTo | func: function, ...: any | - | Chama func com este Canvas ativo (equivale a setCanvas/func/setCanvas()).
Canvas:newImageData | slice?: number, mipmap?: number, x?: number, y?: number, width?: number, height?: number | data: ImageData | Copia os pixels do Canvas para um ImageData.
Canvas:getMSAA | - | samples: number | Amostras de antisserrilhamento.
Canvas:generateMipmaps | - | - | Gera mipmaps a partir do conteúdo.
# Quad
Quad:setViewport | x: number, y: number, w: number, h: number, sw?: number, sh?: number | - | Muda a região do Quad.
Quad:getViewport | - | x: number, y: number, w: number, h: number | Região do Quad.
Quad:getTextureDimensions | - | sw: number, sh: number | Dimensões de referência da textura.
Quad:setLayer | layer: number | - | Camada usada com ArrayImage.
Quad:getLayer | - | layer: number | Camada.
# Font
Font:getWidth | text: string | width: number | Largura do texto em pixels nesta fonte.
Font:getHeight | - | height: number | Altura da fonte em pixels.
Font:getLineHeight | - | height: number | Multiplicador de altura de linha.
Font:setLineHeight | height: number | - | Multiplicador de altura de linha (1 = padrão).
Font:getAscent | - | ascent: number | Ascendente (acima da linha de base).
Font:getDescent | - | descent: number | Descendente (negativo).
Font:getBaseline | - | baseline: number | Posição da linha de base.
Font:getWrap | text: string, wraplimit: number | width: number, wrappedtext: table | Quebra o texto na largura dada; retorna a maior largura e as linhas.
Font:setFilter | min: FilterMode, mag?: FilterMode, anisotropy?: number | - | Filtro da fonte ("nearest" para fontes pixeladas).
Font:getFilter | - | min: FilterMode, mag: FilterMode, anisotropy: number | Filtro da fonte.
Font:hasGlyphs | text: string | hasglyph: boolean | Se a fonte tem todos os glifos.
Font:setFallbacks | fallbackfont1: Font, ...: Font | - | Fontes usadas quando faltar um glifo.
Font:getKerning | leftchar: string, rightchar: string | kerning: number | Kerning entre dois caracteres.
Font:getDPIScale | - | dpiscale: number | Escala de DPI.
# SpriteBatch
SpriteBatch:add | x?: number, y?: number, r?: number, sx?: number, sy?: number, ox?: number, oy?: number, kx?: number, ky?: number | id: number | Adiciona um sprite (a textura inteira); retorna o índice.
SpriteBatch:add | quad: Quad, x?: number, y?: number, r?: number, sx?: number, sy?: number, ox?: number, oy?: number, kx?: number, ky?: number | id: number | Adiciona um sprite com Quad.
SpriteBatch:set | spriteindex: number, x?: number, y?: number, r?: number, sx?: number, sy?: number | - | Altera um sprite existente.
SpriteBatch:set | spriteindex: number, quad: Quad, x?: number, y?: number, r?: number, sx?: number, sy?: number | - | Altera um sprite existente com Quad.
SpriteBatch:addLayer | layerindex: number, x?: number, y?: number | id: number | Adiciona sprite de uma camada de ArrayImage.
SpriteBatch:setLayer | spriteindex: number, layerindex: number, x?: number, y?: number | - | Altera sprite de camada.
SpriteBatch:clear | - | - | Remove todos os sprites.
SpriteBatch:flush | - | - | Envia as alterações para a GPU.
SpriteBatch:setColor | r?: number, g?: number, b?: number, a?: number | - | Cor dos próximos sprites adicionados. Sem argumentos desliga.
SpriteBatch:getColor | - | r: number, g: number, b: number, a: number | Cor atual do lote.
SpriteBatch:getCount | - | count: number | Quantos sprites há no lote.
SpriteBatch:getBufferSize | - | size: number | Capacidade máxima.
SpriteBatch:setBufferSize | size: number | - | Muda a capacidade.
SpriteBatch:setTexture | texture: Texture | - | Troca a textura.
SpriteBatch:getTexture | - | texture: Texture | Textura do lote.
SpriteBatch:setDrawRange | start?: number, count?: number | - | Desenha só um intervalo de sprites.
SpriteBatch:attachAttribute | name: string, mesh: Mesh | - | Associa atributo de vértice de um Mesh.
# Text
Text:set | textstring: string | - | Substitui o texto.
Text:setf | textstring: string, wraplimit: number, align: AlignMode | - | Substitui por texto com quebra e alinhamento.
Text:add | textstring: string, x?: number, y?: number, angle?: number, sx?: number, sy?: number | index: number | Acrescenta texto numa posição.
Text:addf | textstring: string, wraplimit: number, align: AlignMode, x?: number, y?: number | index: number | Acrescenta texto formatado.
Text:clear | - | - | Remove todo o texto.
Text:getWidth | index?: number | width: number | Largura do texto.
Text:getHeight | index?: number | height: number | Altura do texto.
Text:getDimensions | index?: number | width: number, height: number | Dimensões do texto.
Text:setFont | font: Font | - | Troca a fonte.
Text:getFont | - | font: Font | Fonte usada.
# Mesh
Mesh:setVertices | vertices: table, startvertex?: number = 1 | - | Substitui vértices {x, y, u, v, r, g, b, a}.
Mesh:setVertex | index: number, x: number, y: number, u: number, v: number, r?: number, g?: number, b?: number, a?: number | - | Altera um vértice.
Mesh:getVertex | index: number | x: number, y: number, u: number, v: number, r: number, g: number, b: number, a: number | Lê um vértice.
Mesh:getVertexCount | - | count: number | Número de vértices.
Mesh:setVertexMap | map: table | - | Índices dos vértices a desenhar (index buffer).
Mesh:getVertexMap | - | map: table | Mapa de vértices.
Mesh:setTexture | texture?: Texture | - | Textura da malha.
Mesh:getTexture | - | texture: Texture | Textura atual.
Mesh:setDrawMode | mode: MeshDrawMode | - | "fan", "strip", "triangles" ou "points".
Mesh:getDrawMode | - | mode: MeshDrawMode | Modo de desenho.
Mesh:setDrawRange | start?: number, count?: number | - | Desenha só um intervalo.
Mesh:getDrawRange | - | start: number, count: number | Intervalo atual.
Mesh:getVertexFormat | - | format: table | Formato dos vértices.
Mesh:setVertexAttribute | vertexindex: number, attributeindex: number, value1: number, ...: number | - | Altera um atributo de um vértice.
Mesh:isAttributeEnabled | name: string | enabled: boolean | Se o atributo está ativo.
Mesh:setAttributeEnabled | name: string, enable: boolean | - | Ativa/desativa atributo.
Mesh:attachAttribute | name: string, mesh: Mesh | - | Usa atributo de outro Mesh.
Mesh:flush | - | - | Envia alterações para a GPU.
# ParticleSystem
ParticleSystem:start | - | - | Começa a emitir.
ParticleSystem:stop | - | - | Para de emitir e reinicia o tempo de vida do emissor.
ParticleSystem:pause | - | - | Pausa a simulação.
ParticleSystem:reset | - | - | Remove todas as partículas.
ParticleSystem:emit | numparticles: number | - | Emite um número de partículas imediatamente (explosões).
ParticleSystem:update | dt: number | - | Avança a simulação. Chame em love.update.
ParticleSystem:isActive | - | active: boolean | Se está emitindo.
ParticleSystem:isPaused | - | paused: boolean | Se está pausado.
ParticleSystem:isStopped | - | stopped: boolean | Se está parado.
ParticleSystem:isEmpty | - | empty: boolean | Se não há partículas vivas.
ParticleSystem:isFull | - | full: boolean | Se atingiu o limite.
ParticleSystem:getCount | - | count: number | Partículas vivas.
ParticleSystem:setEmissionRate | rate: number | - | Partículas por segundo.
ParticleSystem:getEmissionRate | - | rate: number | Partículas por segundo.
ParticleSystem:setEmitterLifetime | life: number | - | Duração da emissão (-1 = infinita).
ParticleSystem:getEmitterLifetime | - | life: number | Duração da emissão.
ParticleSystem:setParticleLifetime | min: number, max?: number = min | - | Tempo de vida de cada partícula (s).
ParticleSystem:getParticleLifetime | - | min: number, max: number | Tempo de vida das partículas.
ParticleSystem:setPosition | x: number, y: number | - | Posição do emissor.
ParticleSystem:getPosition | - | x: number, y: number | Posição do emissor.
ParticleSystem:moveTo | x: number, y: number | - | Move o emissor interpolando as novas partículas no caminho.
ParticleSystem:setDirection | direction: number | - | Direção de emissão (radianos).
ParticleSystem:getDirection | - | direction: number | Direção.
ParticleSystem:setSpread | spread: number | - | Abertura do cone de emissão (radianos).
ParticleSystem:getSpread | - | spread: number | Abertura.
ParticleSystem:setSpeed | min: number, max?: number = min | - | Velocidade inicial (px/s).
ParticleSystem:getSpeed | - | min: number, max: number | Velocidade inicial.
ParticleSystem:setLinearAcceleration | xmin: number, ymin: number, xmax?: number, ymax?: number | - | Aceleração (gravidade, vento).
ParticleSystem:getLinearAcceleration | - | xmin: number, ymin: number, xmax: number, ymax: number | Aceleração.
ParticleSystem:setRadialAcceleration | min: number, max?: number | - | Aceleração para longe do emissor.
ParticleSystem:getRadialAcceleration | - | min: number, max: number | Aceleração radial.
ParticleSystem:setTangentialAcceleration | min: number, max?: number | - | Aceleração perpendicular (redemoinho).
ParticleSystem:getTangentialAcceleration | - | min: number, max: number | Aceleração tangencial.
ParticleSystem:setLinearDamping | min: number, max?: number | - | Amortecimento da velocidade.
ParticleSystem:getLinearDamping | - | min: number, max: number | Amortecimento.
ParticleSystem:setSizes | size1: number, ...: number | - | Até 8 tamanhos interpolados ao longo da vida.
ParticleSystem:getSizes | - | size1: number, ...: number | Tamanhos.
ParticleSystem:setSizeVariation | variation: number | - | Variação de tamanho (0..1).
ParticleSystem:getSizeVariation | - | variation: number | Variação de tamanho.
ParticleSystem:setColors | r1: number, g1: number, b1: number, a1: number, ...: number | - | Até 8 cores interpoladas ao longo da vida (ou tabelas {r, g, b, a}).
ParticleSystem:getColors | - | r1: number, g1: number, b1: number, a1: number, ...: number | Cores.
ParticleSystem:setRotation | min: number, max?: number | - | Rotação inicial.
ParticleSystem:getRotation | - | min: number, max: number | Rotação inicial.
ParticleSystem:setSpin | min: number, max?: number | - | Velocidade de giro (rad/s).
ParticleSystem:getSpin | - | min: number, max: number | Giro.
ParticleSystem:setSpinVariation | variation: number | - | Variação do giro.
ParticleSystem:getSpinVariation | - | variation: number | Variação do giro.
ParticleSystem:setRelativeRotation | enable: boolean | - | Gira a partícula na direção do movimento.
ParticleSystem:hasRelativeRotation | - | enable: boolean | Rotação relativa ativa.
ParticleSystem:setOffset | x: number, y: number | - | Origem das partículas (padrão: centro).
ParticleSystem:getOffset | - | ox: number, oy: number | Origem.
ParticleSystem:setQuads | quad1: Quad, ...: Quad | - | Quads usados ao longo da vida (animação).
ParticleSystem:getQuads | - | quads: table | Quads.
ParticleSystem:setTexture | texture: Texture | - | Textura das partículas.
ParticleSystem:getTexture | - | texture: Texture | Textura.
ParticleSystem:setBufferSize | size: number | - | Máximo de partículas.
ParticleSystem:getBufferSize | - | size: number | Máximo de partículas.
ParticleSystem:setInsertMode | mode: ParticleInsertMode | - | Onde novas partículas entram: "top", "bottom", "random".
ParticleSystem:getInsertMode | - | mode: ParticleInsertMode | Modo de inserção.
ParticleSystem:setEmissionArea | distribution: AreaSpreadDistribution, dx: number, dy: number, angle?: number, directionRelativeToCenter?: boolean | - | Área de emissão: "uniform", "normal", "ellipse", "borderellipse", "borderrectangle", "none".
ParticleSystem:getEmissionArea | - | distribution: AreaSpreadDistribution, dx: number, dy: number, angle: number, directionRelativeToCenter: boolean | Área de emissão.
ParticleSystem:clone | - | particlesystem: ParticleSystem | Cópia com as mesmas configurações (sem partículas).
# Shader
Shader:send | name: string, number: number, ...: number | - | Envia valor(es) para uma variável extern/uniform do shader (número, vetor como tabela, matriz, Texture, boolean).
Shader:send | name: string, vector: table, ...: table | - | Envia vetores {x, y, z, w}.
Shader:send | name: string, texture: Texture | - | Envia uma textura (Image ou Canvas).
Shader:sendColor | name: string, color: table, ...: table | - | Envia cor(es) convertendo de sRGB quando gammacorrect.
Shader:hasUniform | name: string | hasuniform: boolean | Se a variável existe (e é usada) no shader.
Shader:getWarnings | - | warnings: string | Avisos de compilação.
`;
