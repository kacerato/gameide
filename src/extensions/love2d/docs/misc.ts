/** love.filesystem, love.math, love.data, love.image, love.thread, love.font, love.video + enums */
export default String.raw`
!module love.filesystem | Arquivos: lê do jogo e escreve no diretório de save (por identidade).
love.filesystem.read | name: string, size?: number | contents: string, size: number | Lê um arquivo inteiro (procura no save e depois no jogo).
love.filesystem.read | container: ContainerType, name: string, size?: number | contents: FileData, size: number | Lê como "string" ou "data".
love.filesystem.write | name: string, data: string, size?: number | success: boolean, message: string | Escreve (substitui) um arquivo no diretório de save.
love.filesystem.append | name: string, data: string, size?: number | success: boolean, errormsg: string | Acrescenta ao fim de um arquivo.
love.filesystem.getInfo | path: string, filtertype?: FileType | info: table | Informações {type, size, modtime} ou nil se não existir. Substitui exists/isFile/isDirectory.
love.filesystem.getDirectoryItems | dir: string | files: table | Nomes dos arquivos e pastas de um diretório.
love.filesystem.createDirectory | name: string | success: boolean | Cria uma pasta no save.
love.filesystem.remove | name: string | success: boolean | Apaga um arquivo ou pasta vazia do save.
love.filesystem.lines | name: string | iterator: function | Itera pelas linhas de um arquivo.
love.filesystem.load | name: string | chunk: function, errormsg: string | Carrega um arquivo Lua como função (sem executar).
love.filesystem.newFile | filename: string, mode?: FileMode | file: File | Abre um File ("r", "w", "a" ou "c").
love.filesystem.newFileData | contents: string, name: string | data: FileData | FileData em memória.
love.filesystem.newFileData | filepath: string | data: FileData | FileData a partir de um arquivo.
love.filesystem.getSaveDirectory | - | dir: string | Caminho real do diretório de save.
love.filesystem.getAppdataDirectory | - | path: string | Pasta de dados do usuário.
love.filesystem.getUserDirectory | - | path: string | Pasta pessoal do usuário.
love.filesystem.getWorkingDirectory | - | cwd: string | Diretório atual.
love.filesystem.getSource | - | path: string | Caminho do jogo (.love ou pasta).
love.filesystem.getSourceBaseDirectory | - | path: string | Pasta que contém o jogo.
love.filesystem.getRealDirectory | filepath: string | realdir: string | Onde o arquivo está de fato (save ou jogo).
love.filesystem.setIdentity | name: string, appendToPath?: boolean | - | Nome da pasta de save (normalmente t.identity em conf.lua).
love.filesystem.getIdentity | - | name: string | Identidade atual.
love.filesystem.isFused | - | fused: boolean | Se o jogo está fundido ao executável.
love.filesystem.mount | archive: string, mountpoint: string, appendToPath?: boolean | success: boolean | Monta um zip/pasta num caminho virtual.
love.filesystem.unmount | archive: string | success: boolean | Desmonta.
love.filesystem.setRequirePath | paths: string | - | Caminhos de busca do require ("?.lua;?/init.lua").
love.filesystem.getRequirePath | - | paths: string | Caminhos do require.
love.filesystem.setCRequirePath | paths: string | - | Caminhos de bibliotecas nativas.
love.filesystem.getCRequirePath | - | paths: string | Caminhos de bibliotecas nativas.
love.filesystem.setSymlinksEnabled | enable: boolean | - | Segue links simbólicos.
love.filesystem.areSymlinksEnabled | - | enabled: boolean | Se segue links simbólicos.
love.filesystem.isSymlink | path: string | symlink: boolean | Se é link simbólico.
!type File | Arquivo aberto.
File:open | mode: FileMode | ok: boolean, err: string | Abre o arquivo.
File:close | - | success: boolean | Fecha (e grava).
File:read | bytes?: number | contents: string, size: number | Lê bytes.
File:write | data: string, size?: number | success: boolean, err: string | Escreve.
File:lines | - | iterator: function | Itera pelas linhas.
File:seek | pos: number | success: boolean | Move a posição.
File:tell | - | pos: number | Posição atual.
File:getSize | - | size: number | Tamanho.
File:isOpen | - | open: boolean | Se está aberto.
File:getMode | - | mode: FileMode | Modo de abertura.
File:isEOF | - | eof: boolean | Se chegou ao fim.
File:getFilename | - | filename: string | Nome do arquivo.
File:flush | - | success: boolean | Grava o buffer.
File:setBuffer | mode: BufferMode, size?: number | success: boolean | Buffer de escrita.
FileData:getFilename | - | name: string | Nome do arquivo.
FileData:getExtension | - | ext: string | Extensão.
Data:getString | - | data: string | Conteúdo como string.
Data:getSize | - | size: number | Tamanho em bytes.
Data:clone | - | clone: Data | Cópia.

!module love.math | Matemática: números aleatórios, ruído, transformações, curvas, triangulação.
love.math.random | - | number: number | Número aleatório em [0, 1).
love.math.random | max: number | number: number | Inteiro aleatório em [1, max].
love.math.random | min: number, max: number | number: number | Inteiro aleatório em [min, max].
love.math.randomNormal | stddev?: number = 1, mean?: number = 0 | number: number | Número com distribuição normal.
love.math.setRandomSeed | seed: number | - | Semente do gerador (mesma semente = mesma sequência).
love.math.setRandomSeed | low: number, high: number | - | Semente de 64 bits em duas partes.
love.math.getRandomSeed | - | low: number, high: number | Semente atual.
love.math.setRandomState | state: string | - | Restaura o estado do gerador.
love.math.getRandomState | - | state: string | Estado do gerador (para salvar/repetir).
love.math.newRandomGenerator | seed?: number | rng: RandomGenerator | Gerador independente.
love.math.noise | x: number, y?: number, z?: number, w?: number | value: number | Ruído simplex/Perlin em [0, 1] (1 a 4 dimensões). Ótimo para terrenos e nuvens.
love.math.newTransform | x?: number, y?: number, angle?: number, sx?: number, sy?: number, ox?: number, oy?: number, kx?: number, ky?: number | transform: Transform | Matriz de transformação 2D.
love.math.newBezierCurve | vertices: table | curve: BezierCurve | Curva de Bézier a partir de pontos de controle.
love.math.triangulate | polygon: table | triangles: table | Divide um polígono simples em triângulos {x1, y1, x2, y2, x3, y3}.
love.math.isConvex | vertices: table | convex: boolean | Se o polígono é convexo.
love.math.gammaToLinear | r: number, g: number, b: number | lr: number, lg: number, lb: number | Converte cor sRGB para linear.
love.math.linearToGamma | lr: number, lg: number, lb: number | cr: number, cg: number, cb: number | Converte cor linear para sRGB.
love.math.colorFromBytes | rb: number, gb: number, bb: number, ab?: number | r: number, g: number, b: number, a: number | Converte cor 0..255 para 0..1.
love.math.colorToBytes | r: number, g: number, b: number, a?: number | rb: number, gb: number, bb: number, ab: number | Converte cor 0..1 para 0..255.
!type RandomGenerator | Gerador de números aleatórios.
RandomGenerator:random | min?: number, max?: number | number: number | Igual a love.math.random.
RandomGenerator:randomNormal | stddev?: number, mean?: number | number: number | Distribuição normal.
RandomGenerator:setSeed | seed: number | - | Semente.
RandomGenerator:getSeed | - | low: number, high: number | Semente.
RandomGenerator:getState | - | state: string | Estado.
RandomGenerator:setState | state: string | - | Restaura estado.
!type Transform | Matriz de transformação.
Transform:translate | dx: number, dy: number | transform: Transform | Aplica translação.
Transform:rotate | angle: number | transform: Transform | Aplica rotação.
Transform:scale | sx: number, sy?: number | transform: Transform | Aplica escala.
Transform:shear | kx: number, ky: number | transform: Transform | Aplica cisalhamento.
Transform:apply | other: Transform | transform: Transform | Multiplica por outra transformação.
Transform:reset | - | transform: Transform | Volta à identidade.
Transform:clone | - | clone: Transform | Cópia.
Transform:inverse | - | inverse: Transform | Inversa.
Transform:transformPoint | globalX: number, globalY: number | localX: number, localY: number | Aplica a transformação a um ponto.
Transform:inverseTransformPoint | localX: number, localY: number | globalX: number, globalY: number | Aplica a inversa a um ponto.
Transform:setTransformation | x: number, y: number, angle?: number, sx?: number, sy?: number, ox?: number, oy?: number, kx?: number, ky?: number | transform: Transform | Define a partir de posição/rotação/escala.
Transform:getMatrix | - | e1_1: number, e1_2: number, ...: number | Elementos da matriz 4x4.
Transform:setMatrix | e1_1: number, e1_2: number, ...: number | transform: Transform | Define a matriz.
Transform:isAffine2DTransform | - | affine: boolean | Se é afim 2D.
!type BezierCurve | Curva de Bézier.
BezierCurve:evaluate | t: number | x: number, y: number | Ponto da curva em t (0..1).
BezierCurve:render | depth?: number = 5 | coordinates: table | Lista de pontos para love.graphics.line.
BezierCurve:renderSegment | startpoint: number, endpoint: number, depth?: number | coordinates: table | Pontos de um trecho.
BezierCurve:getDerivative | - | derivative: BezierCurve | Curva derivada (tangente).
BezierCurve:getControlPoint | i: number | x: number, y: number | Ponto de controle.
BezierCurve:setControlPoint | i: number, x: number, y: number | - | Altera um ponto de controle.
BezierCurve:insertControlPoint | x: number, y: number, i?: number | - | Insere ponto de controle.
BezierCurve:removeControlPoint | index: number | - | Remove ponto de controle.
BezierCurve:getControlPointCount | - | count: number | Número de pontos.
BezierCurve:getDegree | - | degree: number | Grau da curva.
BezierCurve:getSegment | startpoint: number, endpoint: number | curve: BezierCurve | Sub-curva.
BezierCurve:translate | dx: number, dy: number | - | Move a curva.
BezierCurve:rotate | angle: number, ox?: number, oy?: number | - | Gira a curva.
BezierCurve:scale | s: number, ox?: number, oy?: number | - | Escala a curva.

!module love.data | Codificação, compressão, hash e empacotamento binário.
love.data.encode | containerType: ContainerType, format: EncodeFormat, sourceString: string, linelength?: number | encoded: string | Codifica em "base64" ou "hex".
love.data.decode | containerType: ContainerType, format: EncodeFormat, sourceString: string | decoded: string | Decodifica "base64" ou "hex".
love.data.compress | containerType: ContainerType, format: CompressedDataFormat, rawstring: string, level?: number | compressedData: CompressedData | Comprime (lz4, zlib, gzip, deflate).
love.data.decompress | containerType: ContainerType, compressedData: CompressedData | decompressedData: string | Descomprime.
love.data.hash | hashFunction: HashFunction, string: string | rawdigest: string | Hash ("md5", "sha1", "sha224", "sha256", "sha384", "sha512") como bytes crus.
love.data.pack | container: ContainerType, format: string, v1: any, ...: any | data: string | Empacota valores binários (como string.pack).
love.data.unpack | format: string, datastring: string, pos?: number | v1: any, ...: any | Desempacota valores binários.
love.data.getPackedSize | format: string | size: number | Tamanho de um formato de pack.
love.data.newByteData | datastring: string | bytedata: ByteData | Bloco de bytes.
love.data.newDataView | data: Data, offset: number, size: number | view: Data | Visão de parte de um Data.

!module love.image | Dados de imagem na memória (pixels).
love.image.newImageData | width: number, height: number, format?: PixelFormat, rawdata?: string | imageData: ImageData | ImageData vazio (transparente).
love.image.newImageData | filename: string | imageData: ImageData | Decodifica um arquivo de imagem para editar pixels.
love.image.newCompressedData | filename: string | compressedData: CompressedImageData | Textura comprimida (DDS/KTX).
love.image.isCompressed | filename: string | compressed: boolean | Se o arquivo é textura comprimida.
!type ImageData | Pixels editáveis na CPU.
ImageData:getWidth | - | width: number | Largura.
ImageData:getHeight | - | height: number | Altura.
ImageData:getDimensions | - | width: number, height: number | Dimensões.
ImageData:getPixel | x: number, y: number | r: number, g: number, b: number, a: number | Cor de um pixel (0..1). x, y começam em 0.
ImageData:setPixel | x: number, y: number, r: number, g: number, b: number, a: number | - | Altera um pixel.
ImageData:mapPixel | pixelFunction: function, x?: number, y?: number, width?: number, height?: number | - | Aplica function(x, y, r, g, b, a) -> r, g, b, a em cada pixel.
ImageData:paste | source: ImageData, dx: number, dy: number, sx: number, sy: number, sw: number, sh: number | - | Copia pixels de outro ImageData.
ImageData:encode | format: ImageFormat, filename?: string | filedata: FileData | Codifica em "png" ou "tga".
ImageData:getFormat | - | format: PixelFormat | Formato dos pixels.

!module love.thread | Threads e canais de comunicação.
love.thread.newThread | filename: string | thread: Thread | Cria uma thread a partir de um arquivo Lua.
love.thread.newThread | codestring: string | thread: Thread | Cria uma thread a partir de código.
love.thread.getChannel | name: string | channel: Channel | Canal nomeado compartilhado entre threads.
love.thread.newChannel | - | channel: Channel | Canal anônimo (passe como argumento para a thread).
!type Thread | Execução paralela de código Lua.
Thread:start | arg1?: any, ...: any | - | Inicia a thread (argumentos chegam como ... no código).
Thread:wait | - | - | Espera a thread terminar.
Thread:isRunning | - | running: boolean | Se está rodando.
Thread:getError | - | err: string | Mensagem de erro, se houve.
!type Channel | Fila thread-safe de mensagens.
Channel:push | value: any | id: number | Coloca um valor na fila.
Channel:pop | - | value: any | Retira o próximo valor (nil se vazia).
Channel:peek | - | value: any | Lê sem retirar.
Channel:demand | timeout?: number | value: any | Espera até haver um valor.
Channel:supply | value: any, timeout?: number | success: boolean | Coloca e espera ser lido.
Channel:getCount | - | count: number | Itens na fila.
Channel:hasRead | id: number | hasread: boolean | Se o valor enviado com id já foi lido.
Channel:clear | - | - | Esvazia a fila.
Channel:performAtomic | func: function, ...: any | ret1: any, ...: any | Executa func(channel, ...) de forma atômica.

!module love.font | Rasterização de fontes (baixo nível).
love.font.newRasterizer | filename: string | rasterizer: Rasterizer | Rasterizador de fonte.
love.font.newTrueTypeRasterizer | size?: number, hinting?: HintingMode | rasterizer: Rasterizer | Rasterizador TrueType.
love.font.newBMFontRasterizer | imageData: ImageData, glyphs: string | rasterizer: Rasterizer | Rasterizador BMFont.
love.font.newImageRasterizer | imageData: ImageData, glyphs: string | rasterizer: Rasterizer | Rasterizador de imagem.
love.font.newGlyphData | rasterizer: Rasterizer, glyph: number | glyphData: GlyphData | Dados de um glifo.
!module love.video | Decodificação de vídeo Ogg Theora.
love.video.newVideoStream | filename: string | videostream: VideoStream | Fluxo de vídeo.

# ------------------------------------------------------------ enums
!enum DrawMode | "fill" (preenchido) ou "line" (contorno).
!enum AlignMode | "left", "center", "right" ou "justify".
!enum ArcType | "pie", "open" ou "closed".
!enum BlendMode | "alpha", "replace", "screen", "add", "subtract", "multiply", "lighten", "darken".
!enum BlendAlphaMode | "alphamultiply" ou "premultiplied".
!enum FilterMode | "linear" (suave) ou "nearest" (pixel art).
!enum WrapMode | "clamp", "repeat", "mirroredrepeat", "clampzero".
!enum LineStyle | "smooth" ou "rough".
!enum LineJoin | "miter", "bevel" ou "none".
!enum StackType | "transform" ou "all".
!enum CompareMode | "equal", "notequal", "less", "lequal", "gequal", "greater", "never", "always".
!enum StencilAction | "replace", "increment", "decrement", "incrementwrap", "decrementwrap", "invert".
!enum MeshDrawMode | "fan", "strip", "triangles", "points".
!enum SpriteBatchUsage | "dynamic", "static", "stream".
!enum SourceType | "static", "stream", "queue".
!enum TimeUnit | "seconds" ou "samples".
!enum BodyType | "static", "dynamic", "kinematic".
!enum ShapeType | "circle", "polygon", "edge", "chain".
!enum FileType | "file", "directory", "symlink", "other".
!enum FileMode | "r", "w", "a", "c".
!enum ContainerType | "string" ou "data".
!enum EncodeFormat | "base64" ou "hex".
!enum HashFunction | "md5", "sha1", "sha224", "sha256", "sha384", "sha512".
!enum KeyConstant | Teclas: "a".."z", "0".."9", "space", "return", "escape", "backspace", "tab", "up", "down", "left", "right", "lshift", "rshift", "lctrl", "rctrl", "lalt", "ralt", "f1".."f12", "kp0".."kp9"...
!enum Scancode | Posição física das teclas (layout QWERTY americano): "w", "a", "s", "d", "space"...
!enum GamepadButton | "a", "b", "x", "y", "back", "guide", "start", "leftstick", "rightstick", "leftshoulder", "rightshoulder", "dpup", "dpdown", "dpleft", "dpright".
!enum GamepadAxis | "leftx", "lefty", "rightx", "righty", "triggerleft", "triggerright".
!enum ParticleInsertMode | "top", "bottom", "random".
!enum AreaSpreadDistribution | "uniform", "normal", "ellipse", "borderellipse", "borderrectangle", "none".
!enum FullscreenType | "desktop" ou "exclusive".
!enum DisplayOrientation | "unknown", "landscape", "landscapeflipped", "portrait", "portraitflipped".
!enum PowerState | "unknown", "battery", "nobattery", "charging", "charged".
!enum CursorType | "image", "arrow", "ibeam", "wait", "waitarrow", "crosshair", "sizenwse", "sizenesw", "sizewe", "sizens", "sizeall", "no", "hand".
`;
