/** love.graphics (funções) */
export default String.raw`
!module love.graphics | Desenho 2D: formas, imagens, texto, transformações, canvas, shaders.
# --- desenho
love.graphics.draw | drawable: Drawable, x?: number = 0, y?: number = 0, r?: number = 0, sx?: number = 1, sy?: number = sx, ox?: number = 0, oy?: number = 0, kx?: number = 0, ky?: number = 0 | - | Desenha uma Image, Canvas, SpriteBatch, Mesh, ParticleSystem ou Text. r = rotação em radianos, sx/sy = escala, ox/oy = origem (pivô), kx/ky = cisalhamento.
love.graphics.draw | texture: Texture, quad: Quad, x?: number, y?: number, r?: number, sx?: number, sy?: number, ox?: number, oy?: number, kx?: number, ky?: number | - | Desenha só a região de um Quad (sprite sheet).
love.graphics.draw | drawable: Drawable, transform: Transform | - | Desenha usando um objeto Transform.
love.graphics.drawLayer | texture: Texture, layerindex: number, x?: number, y?: number, r?: number, sx?: number, sy?: number | - | Desenha uma camada de ArrayImage/Canvas de camadas.
love.graphics.drawInstanced | mesh: Mesh, instancecount: number, x?: number, y?: number, r?: number, sx?: number, sy?: number | - | Desenha várias instâncias de um Mesh (instancing).
love.graphics.rectangle | mode: DrawMode, x: number, y: number, width: number, height: number, rx?: number, ry?: number = rx, segments?: number | - | Retângulo "fill" ou "line"; rx/ry arredondam os cantos.
love.graphics.circle | mode: DrawMode, x: number, y: number, radius: number, segments?: number | - | Círculo centrado em (x, y).
love.graphics.ellipse | mode: DrawMode, x: number, y: number, radiusx: number, radiusy: number, segments?: number | - | Elipse centrada em (x, y).
love.graphics.arc | drawmode: DrawMode, arctype?: ArcType = "pie", x: number, y: number, radius: number, angle1: number, angle2: number, segments?: number | - | Arco de angle1 a angle2 (radianos). arctype: "pie", "open" ou "closed".
love.graphics.polygon | mode: DrawMode, ...: number | - | Polígono a partir de x1, y1, x2, y2, ... (ou uma tabela de vértices). "fill" exige polígono convexo.
love.graphics.line | x1: number, y1: number, x2: number, y2: number, ...: number | - | Linha (polilinha) ligando os pontos. Aceita uma tabela {x1, y1, x2, y2...}.
love.graphics.points | x: number, y: number, ...: number | - | Desenha pontos; aceita tabela de {x, y, r, g, b, a}.
love.graphics.print | text: string, x?: number = 0, y?: number = 0, r?: number = 0, sx?: number = 1, sy?: number = sx, ox?: number = 0, oy?: number = 0, kx?: number = 0, ky?: number = 0 | - | Escreve texto com a fonte atual. text pode ser tabela colorida {cor1, "texto1", cor2, "texto2"}.
love.graphics.print | text: string, font: Font, x?: number, y?: number, r?: number, sx?: number, sy?: number | - | Escreve texto com uma fonte específica.
love.graphics.printf | text: string, x: number, y: number, limit: number, align?: AlignMode = "left", r?: number, sx?: number, sy?: number, ox?: number, oy?: number, kx?: number, ky?: number | - | Texto com quebra automática na largura limit e alinhamento ("left", "center", "right", "justify").
love.graphics.printf | text: string, font: Font, x: number, y: number, limit: number, align?: AlignMode | - | printf com uma fonte específica.
love.graphics.clear | r?: number, g?: number, b?: number, a?: number = 1 | - | Limpa a tela/canvas atual. Sem argumentos limpa com preto transparente.
love.graphics.discard | discardcolor?: boolean, discardstencil?: boolean | - | Descarta o conteúdo do alvo atual (otimização).
love.graphics.present | - | - | Mostra o que foi desenhado (chamado por love.run).
love.graphics.captureScreenshot | callback: function | - | Captura a tela no fim do quadro; callback recebe um ImageData.
love.graphics.captureScreenshot | filename: string | - | Salva a captura em PNG no diretório de save.
# --- estado
love.graphics.setColor | red: number, green: number, blue: number, alpha?: number = 1 | - | Cor de desenho (componentes de 0 a 1). Multiplica imagens e texto.
love.graphics.setColor | rgba: table | - | Cor a partir de tabela {r, g, b, a}.
love.graphics.getColor | - | r: number, g: number, b: number, a: number | Cor atual.
love.graphics.setBackgroundColor | red: number, green: number, blue: number, alpha?: number = 1 | - | Cor usada para limpar a tela a cada quadro.
love.graphics.getBackgroundColor | - | r: number, g: number, b: number, a: number | Cor de fundo atual.
love.graphics.setColorMask | red: boolean, green: boolean, blue: boolean, alpha: boolean | - | Quais canais de cor são escritos.
love.graphics.getColorMask | - | r: boolean, g: boolean, b: boolean, a: boolean | Máscara de cor atual.
love.graphics.setBlendMode | mode: BlendMode, alphamode?: BlendAlphaMode = "alphamultiply" | - | Modo de mistura: "alpha", "add", "subtract", "multiply", "replace", "screen", "lighten", "darken".
love.graphics.getBlendMode | - | mode: BlendMode, alphamode: BlendAlphaMode | Modo de mistura atual.
love.graphics.setLineWidth | width: number | - | Espessura das linhas.
love.graphics.getLineWidth | - | width: number | Espessura das linhas.
love.graphics.setLineStyle | style: LineStyle | - | "smooth" (suavizada) ou "rough" (pixelada).
love.graphics.getLineStyle | - | style: LineStyle | Estilo de linha.
love.graphics.setLineJoin | join: LineJoin | - | Junção de linhas: "miter", "bevel", "none".
love.graphics.getLineJoin | - | join: LineJoin | Junção atual.
love.graphics.setPointSize | size: number | - | Tamanho dos pontos (love.graphics.points).
love.graphics.getPointSize | - | size: number | Tamanho dos pontos.
love.graphics.setFont | font: Font | - | Fonte usada por print/printf.
love.graphics.getFont | - | font: Font | Fonte atual.
love.graphics.setNewFont | size: number | font: Font | Cria uma fonte padrão do tamanho dado e a define como atual.
love.graphics.setNewFont | filename: string, size?: number | font: Font | Cria fonte a partir de arquivo e a define como atual.
love.graphics.setDefaultFilter | min: FilterMode, mag?: FilterMode = min, anisotropy?: number = 1 | - | Filtro padrão de novas imagens/canvas/fontes. Use "nearest" para pixel art nítida.
love.graphics.getDefaultFilter | - | min: FilterMode, mag: FilterMode, anisotropy: number | Filtro padrão.
love.graphics.setDefaultMipmapFilter | filtermode?: FilterMode, sharpness?: number | - | Filtro padrão de mipmaps.
love.graphics.setScissor | x?: number, y?: number, width?: number, height?: number | - | Recorta o desenho a um retângulo (em pixels de tela). Sem argumentos desliga.
love.graphics.intersectScissor | x: number, y: number, width: number, height: number | - | Interseção com o recorte atual.
love.graphics.getScissor | - | x: number, y: number, width: number, height: number | Recorte atual (ou nil).
love.graphics.stencil | stencilfunction: function, action?: StencilAction = "replace", value?: number = 1, keepvalues?: boolean = false | - | Desenha formas no stencil (máscara) usando a função dada.
love.graphics.setStencilTest | comparemode?: CompareMode, comparevalue?: number | - | Só desenha onde o stencil passa no teste. Ex.: setStencilTest("greater", 0). Sem argumentos desliga.
love.graphics.getStencilTest | - | comparemode: CompareMode, comparevalue: number | Teste de stencil atual.
love.graphics.setWireframe | enable: boolean | - | Modo arame (desktop).
love.graphics.isWireframe | - | wireframe: boolean | Se está em modo arame.
love.graphics.setMeshCullMode | mode: CullMode | - | Descarte de faces de Mesh.
love.graphics.getMeshCullMode | - | mode: CullMode | Modo de descarte.
love.graphics.setFrontFaceWinding | winding: VertexWinding | - | Ordem dos vértices da face frontal.
love.graphics.getFrontFaceWinding | - | winding: VertexWinding | Ordem frontal.
love.graphics.setDepthMode | comparemode?: CompareMode, write?: boolean | - | Teste de profundidade.
love.graphics.getDepthMode | - | comparemode: CompareMode, write: boolean | Modo de profundidade.
love.graphics.reset | - | - | Restaura todo o estado gráfico ao padrão.
# --- transformações
love.graphics.origin | - | - | Remove todas as transformações (identidade).
love.graphics.translate | dx: number, dy: number | - | Move o sistema de coordenadas (câmera: translate(-camx, -camy)).
love.graphics.rotate | angle: number | - | Gira o sistema de coordenadas (radianos).
love.graphics.scale | sx: number, sy?: number = sx | - | Escala o sistema de coordenadas.
love.graphics.shear | kx: number, ky: number | - | Cisalha o sistema de coordenadas.
love.graphics.push | stack?: StackType = "transform" | - | Salva a transformação atual ("all" salva também cor, fonte, canvas...).
love.graphics.pop | - | - | Restaura o que foi salvo pelo último push.
love.graphics.applyTransform | transform: Transform | - | Multiplica a transformação atual por um Transform.
love.graphics.replaceTransform | transform: Transform | - | Substitui a transformação atual.
love.graphics.transformPoint | globalX: number, globalY: number | screenX: number, screenY: number | Converte um ponto do mundo para a tela usando a transformação atual.
love.graphics.inverseTransformPoint | screenX: number, screenY: number | globalX: number, globalY: number | Converte um ponto da tela para o mundo (ex.: clique com câmera).
love.graphics.getStackDepth | - | depth: number | Quantos push estão ativos.
# --- alvos e shaders
love.graphics.setCanvas | canvas?: Canvas | - | Desenha num Canvas em vez da tela. Sem argumentos volta para a tela.
love.graphics.setCanvas | canvas: Canvas, mipmap?: number | - | Desenha num nível de mipmap.
love.graphics.setCanvas | setup: table | - | Vários canvas/stencil: {canvas1, canvas2, stencil = true}.
love.graphics.getCanvas | - | canvas: Canvas | Canvas atual (nil = tela).
love.graphics.setShader | shader?: Shader | - | Ativa um Shader para os próximos desenhos. Sem argumentos desativa.
love.graphics.getShader | - | shader: Shader | Shader atual.
# --- criação
love.graphics.newImage | filename: string, settings?: table | image: Image | Carrega uma imagem (PNG, JPG...). settings: {mipmaps, linear, dpiscale}.
love.graphics.newImage | imageData: ImageData, settings?: table | image: Image | Cria imagem a partir de ImageData.
love.graphics.newArrayImage | slices: table, settings?: table | image: Image | Imagem com várias camadas do mesmo tamanho.
love.graphics.newVolumeImage | layers: table, settings?: table | image: Image | Textura 3D.
love.graphics.newCubeImage | filename: string, settings?: table | image: Image | Cubemap.
love.graphics.newCanvas | width?: number, height?: number, settings?: table | canvas: Canvas | Superfície de desenho fora da tela (tamanho da janela por padrão).
love.graphics.newQuad | x: number, y: number, width: number, height: number, sw: number, sh: number | quad: Quad | Região retangular de uma textura de tamanho sw x sh (sprite sheet).
love.graphics.newQuad | x: number, y: number, width: number, height: number, texture: Texture | quad: Quad | Quad usando as dimensões da textura.
love.graphics.newFont | size?: number = 12 | font: Font | Fonte padrão (Vera Sans) do tamanho dado.
love.graphics.newFont | filename: string, size?: number = 12, hinting?: HintingMode | font: Font | Fonte TrueType/OpenType de um arquivo.
love.graphics.newImageFont | filename: string, glyphs: string, extraspacing?: number = 0 | font: Font | Fonte bitmap: glifos separados por uma coluna da cor do primeiro pixel.
love.graphics.newSpriteBatch | texture: Texture, maxsprites?: number = 1000, usage?: SpriteBatchUsage = "dynamic" | spriteBatch: SpriteBatch | Lote de sprites da mesma textura desenhados de uma vez (tilemaps, partículas).
love.graphics.newText | font: Font, textstring?: string | text: Text | Texto pré-formatado reutilizável.
love.graphics.newMesh | vertices: table, mode?: MeshDrawMode = "fan", usage?: SpriteBatchUsage = "dynamic" | mesh: Mesh | Malha de vértices {x, y, u, v, r, g, b, a}.
love.graphics.newMesh | vertexcount: number, mode?: MeshDrawMode, usage?: SpriteBatchUsage | mesh: Mesh | Malha com n vértices vazios.
love.graphics.newMesh | vertexformat: table, vertices: table, mode?: MeshDrawMode, usage?: SpriteBatchUsage | mesh: Mesh | Malha com formato de vértice personalizado.
love.graphics.newParticleSystem | texture: Texture, buffer?: number = 1000 | system: ParticleSystem | Sistema de partículas (fumaça, fogo, faíscas).
love.graphics.newShader | code: string | shader: Shader | Compila um shader GLSL (pixel e/ou vertex). Aceita código ou caminho de arquivo.
love.graphics.newShader | pixelcode: string, vertexcode: string | shader: Shader | Shader com códigos separados.
love.graphics.newVideo | filename: string, settings?: table | video: Video | Vídeo Ogg Theora.
love.graphics.validateShader | gles: boolean, code: string | status: boolean, message: string | Verifica se um shader compila.
# --- informações
love.graphics.getWidth | - | width: number | Largura da tela/janela em pixels.
love.graphics.getHeight | - | height: number | Altura da tela/janela em pixels.
love.graphics.getDimensions | - | width: number, height: number | Largura e altura da tela.
love.graphics.getPixelWidth | - | pixelwidth: number | Largura em pixels reais (DPI).
love.graphics.getPixelHeight | - | pixelheight: number | Altura em pixels reais (DPI).
love.graphics.getPixelDimensions | - | pixelwidth: number, pixelheight: number | Dimensões em pixels reais.
love.graphics.getDPIScale | - | scale: number | Escala de DPI da tela.
love.graphics.getStats | stats?: table | stats: table | Estatísticas do quadro: drawcalls, canvasswitches, texturememory, images, canvases, fonts, shaderswitches.
love.graphics.getRendererInfo | - | name: string, version: string, vendor: string, device: string | Informações do driver gráfico.
love.graphics.getSystemLimits | - | limits: table | Limites do hardware (texturesize, pointsize...).
love.graphics.getSupported | - | features: table | Recursos gráficos suportados.
love.graphics.getTextureTypes | - | texturetypes: table | Tipos de textura suportados.
love.graphics.getCanvasFormats | - | formats: table | Formatos de Canvas suportados.
love.graphics.getImageFormats | - | formats: table | Formatos de imagem suportados.
love.graphics.isActive | - | active: boolean | Se é possível desenhar (falso quando o app mobile está em segundo plano).
love.graphics.isGammaCorrect | - | gammacorrect: boolean | Se a renderização com correção de gama está ativa.
love.graphics.flushBatch | - | - | Envia os desenhos acumulados para a GPU.
`;
