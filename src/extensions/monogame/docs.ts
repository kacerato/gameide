/**
 * Documentação integrada do MonoGame 3.8 (subset amplo da API usada em jogos 2D).
 * Carregada sob demanda (import dinâmico em index.ts) para não pesar o boot.
 * Nomes qualificados ("SpriteBatch.Draw") permitem completar membros após "spriteBatch.".
 */
import type { ApiDoc, CompletionKind } from '../../core/types';

const BASE = 'https://docs.monogame.net/api/';
const NS: Record<string, string> = {
  Game: 'Microsoft.Xna.Framework', GraphicsDeviceManager: 'Microsoft.Xna.Framework', GameTime: 'Microsoft.Xna.Framework',
  Vector2: 'Microsoft.Xna.Framework', Rectangle: 'Microsoft.Xna.Framework', Color: 'Microsoft.Xna.Framework', Matrix: 'Microsoft.Xna.Framework',
  MathHelper: 'Microsoft.Xna.Framework', Point: 'Microsoft.Xna.Framework', GameWindow: 'Microsoft.Xna.Framework',
  SpriteBatch: 'Microsoft.Xna.Framework.Graphics', Texture2D: 'Microsoft.Xna.Framework.Graphics', SpriteFont: 'Microsoft.Xna.Framework.Graphics',
  GraphicsDevice: 'Microsoft.Xna.Framework.Graphics', Effect: 'Microsoft.Xna.Framework.Graphics', RenderTarget2D: 'Microsoft.Xna.Framework.Graphics',
  Viewport: 'Microsoft.Xna.Framework.Graphics', SpriteEffects: 'Microsoft.Xna.Framework.Graphics', SpriteSortMode: 'Microsoft.Xna.Framework.Graphics',
  BlendState: 'Microsoft.Xna.Framework.Graphics', SamplerState: 'Microsoft.Xna.Framework.Graphics',
  Keyboard: 'Microsoft.Xna.Framework.Input', KeyboardState: 'Microsoft.Xna.Framework.Input', Keys: 'Microsoft.Xna.Framework.Input',
  Mouse: 'Microsoft.Xna.Framework.Input', MouseState: 'Microsoft.Xna.Framework.Input', ButtonState: 'Microsoft.Xna.Framework.Input',
  GamePad: 'Microsoft.Xna.Framework.Input', GamePadState: 'Microsoft.Xna.Framework.Input', Buttons: 'Microsoft.Xna.Framework.Input',
  TouchPanel: 'Microsoft.Xna.Framework.Input.Touch', TouchCollection: 'Microsoft.Xna.Framework.Input.Touch', TouchLocation: 'Microsoft.Xna.Framework.Input.Touch',
  TouchLocationState: 'Microsoft.Xna.Framework.Input.Touch', GestureType: 'Microsoft.Xna.Framework.Input.Touch', GestureSample: 'Microsoft.Xna.Framework.Input.Touch',
  SoundEffect: 'Microsoft.Xna.Framework.Audio', SoundEffectInstance: 'Microsoft.Xna.Framework.Audio', SoundState: 'Microsoft.Xna.Framework.Audio',
  Song: 'Microsoft.Xna.Framework.Media', MediaPlayer: 'Microsoft.Xna.Framework.Media', ContentManager: 'Microsoft.Xna.Framework.Content',
};
/** tipo -> namespace (usado pelo language service para usings automáticos) */
export const TYPE_NAMESPACES = NS;

type Row = [name: string, kind: CompletionKind, signature: string, description: string, extra?: Partial<ApiDoc>];

function urlFor(name: string): string {
  const type = name.split('.')[0];
  const ns = NS[type];
  return ns ? `${BASE}${ns}.${type}.html` : BASE;
}

/** extrai params "Tipo nome" de uma assinatura simples */
function paramsOf(sig: string): ApiDoc['params'] {
  const m = /\(([^)]*)\)/.exec(sig);
  if (!m || !m[1].trim()) return undefined;
  return m[1].split(',').map((p) => {
    const t = p.trim().replace(/\s*=\s*.*$/, '');
    const parts = t.split(/\s+/);
    const name = parts.pop()!;
    return { name, type: parts.join(' '), optional: /=/.test(p) };
  });
}

const rows: Row[] = [
  /* ------------------------------------------------------------------ Game */
  ['Game', 'class', 'public class Game1 : Game', 'Classe base do jogo. Implemente Initialize, LoadContent, Update e Draw; o loop chama Update e Draw a cada frame (60 FPS por padrão).'],
  ['Game.Initialize', 'method', 'protected override void Initialize()', 'Chamado uma vez antes de LoadContent. Configure serviços e estado que não dependem de conteúdo. Chame base.Initialize() (ele dispara LoadContent).', { isCallback: true, example: 'protected override void Initialize()\n{\n    // TODO: inicialização\n    base.Initialize();\n}' }],
  ['Game.LoadContent', 'method', 'protected override void LoadContent()', 'Carrega texturas, fontes e sons com Content.Load<T>(). Crie o SpriteBatch aqui.', { isCallback: true, example: 'protected override void LoadContent()\n{\n    _spriteBatch = new SpriteBatch(GraphicsDevice);\n}' }],
  ['Game.UnloadContent', 'method', 'protected override void UnloadContent()', 'Libera conteúdo não gerenciado pelo ContentManager.', { isCallback: true }],
  ['Game.Update', 'method', 'protected override void Update(GameTime gameTime)', 'Lógica do jogo: entrada, física, IA. Chamado a cada frame antes de Draw.', { isCallback: true, example: 'protected override void Update(GameTime gameTime)\n{\n    if (Keyboard.GetState().IsKeyDown(Keys.Escape))\n        Exit();\n    base.Update(gameTime);\n}' }],
  ['Game.Draw', 'method', 'protected override void Draw(GameTime gameTime)', 'Renderiza o frame. Normalmente: GraphicsDevice.Clear, depois _spriteBatch.Begin/Draw/End.', { isCallback: true, example: 'protected override void Draw(GameTime gameTime)\n{\n    GraphicsDevice.Clear(Color.CornflowerBlue);\n    _spriteBatch.Begin();\n    _spriteBatch.End();\n    base.Draw(gameTime);\n}' }],
  ['Game.Exit', 'method', 'void Exit()', 'Encerra o jogo (ignorado no iOS).'],
  ['Game.Run', 'method', 'void Run()', 'Inicia o loop do jogo. Chamado em Program.cs: using var game = new Game1(); game.Run();'],
  ['Game.Content', 'property', 'ContentManager Content { get; }', 'ContentManager do jogo. Defina Content.RootDirectory = "Content" no construtor.'],
  ['Game.GraphicsDevice', 'property', 'GraphicsDevice GraphicsDevice { get; }', 'Dispositivo gráfico: Clear, Viewport, SetRenderTarget.'],
  ['Game.IsMouseVisible', 'property', 'bool IsMouseVisible { get; set; }', 'Mostra ou esconde o cursor do mouse sobre a janela.'],
  ['Game.IsFixedTimeStep', 'property', 'bool IsFixedTimeStep { get; set; }', 'Quando true (padrão), Update é chamado em intervalos fixos de TargetElapsedTime.'],
  ['Game.TargetElapsedTime', 'property', 'TimeSpan TargetElapsedTime { get; set; }', 'Intervalo alvo entre Updates. Ex.: TimeSpan.FromSeconds(1.0 / 30) para 30 FPS.'],
  ['Game.Window', 'property', 'GameWindow Window { get; }', 'Janela do jogo (Title, AllowUserResizing, ClientBounds).'],
  ['Game.IsActive', 'property', 'bool IsActive { get; }', 'true quando a janela tem foco.'],
  ['Game.Services', 'property', 'GameServiceContainer Services { get; }', 'Container de serviços compartilhados.'],
  ['Game.Components', 'property', 'GameComponentCollection Components { get; }', 'Componentes (GameComponent) atualizados automaticamente.'],
  ['GameWindow.Title', 'property', 'string Title { get; set; }', 'Título da janela.'],
  ['GameWindow.AllowUserResizing', 'property', 'bool AllowUserResizing { get; set; }', 'Permite redimensionar a janela.'],
  ['GameWindow.ClientBounds', 'property', 'Rectangle ClientBounds { get; }', 'Área cliente da janela em pixels.'],

  /* ------------------------------------------------- GraphicsDeviceManager */
  ['GraphicsDeviceManager', 'class', 'new GraphicsDeviceManager(Game game)', 'Gerencia o dispositivo gráfico e a resolução. Crie no construtor do Game.', { example: '_graphics = new GraphicsDeviceManager(this);' }],
  ['GraphicsDeviceManager.PreferredBackBufferWidth', 'property', 'int PreferredBackBufferWidth { get; set; }', 'Largura desejada do back buffer. Chame ApplyChanges() depois de alterar.'],
  ['GraphicsDeviceManager.PreferredBackBufferHeight', 'property', 'int PreferredBackBufferHeight { get; set; }', 'Altura desejada do back buffer. Chame ApplyChanges() depois de alterar.'],
  ['GraphicsDeviceManager.IsFullScreen', 'property', 'bool IsFullScreen { get; set; }', 'Tela cheia. No Android/iOS é sempre tela cheia.'],
  ['GraphicsDeviceManager.SupportedOrientations', 'property', 'DisplayOrientation SupportedOrientations { get; set; }', 'Orientações permitidas em mobile (LandscapeLeft | LandscapeRight | Portrait).'],
  ['GraphicsDeviceManager.SynchronizeWithVerticalRetrace', 'property', 'bool SynchronizeWithVerticalRetrace { get; set; }', 'VSync.'],
  ['GraphicsDeviceManager.ApplyChanges', 'method', 'void ApplyChanges()', 'Aplica mudanças de resolução/tela cheia.'],
  ['GraphicsDeviceManager.ToggleFullScreen', 'method', 'void ToggleFullScreen()', 'Alterna tela cheia.'],
  ['GraphicsDevice.Clear', 'method', 'void Clear(Color color)', 'Limpa o render target atual com uma cor.'],
  ['GraphicsDevice.Viewport', 'property', 'Viewport Viewport { get; set; }', 'Área de desenho atual (Width, Height, Bounds).'],
  ['GraphicsDevice.SetRenderTarget', 'method', 'void SetRenderTarget(RenderTarget2D renderTarget)', 'Desenha em uma textura. Passe null para voltar à tela.'],
  ['GraphicsDevice.PresentationParameters', 'property', 'PresentationParameters PresentationParameters { get; }', 'Parâmetros do back buffer.'],

  /* ----------------------------------------------------------- SpriteBatch */
  ['SpriteBatch', 'class', 'new SpriteBatch(GraphicsDevice graphicsDevice)', 'Agrupa desenhos 2D (sprites e texto) em lotes. Todo Draw precisa estar entre Begin() e End().', { example: '_spriteBatch = new SpriteBatch(GraphicsDevice);' }],
  ['SpriteBatch.Begin', 'method', 'void Begin(SpriteSortMode sortMode = Deferred, BlendState blendState = null, SamplerState samplerState = null, DepthStencilState depthStencilState = null, RasterizerState rasterizerState = null, Effect effect = null, Matrix? transformMatrix = null)', 'Inicia um lote. Use samplerState: SamplerState.PointClamp para pixel art e transformMatrix para câmera.', {
    overloads: [
      'Begin()',
      'Begin(SpriteSortMode sortMode)',
      'Begin(SpriteSortMode sortMode, BlendState blendState)',
      'Begin(SpriteSortMode sortMode, BlendState blendState, SamplerState samplerState, DepthStencilState depthStencilState, RasterizerState rasterizerState)',
      'Begin(SpriteSortMode sortMode, BlendState blendState, SamplerState samplerState, DepthStencilState depthStencilState, RasterizerState rasterizerState, Effect effect)',
      'Begin(SpriteSortMode sortMode, BlendState blendState, SamplerState samplerState, DepthStencilState depthStencilState, RasterizerState rasterizerState, Effect effect, Matrix? transformMatrix)',
      'Begin(samplerState: SamplerState.PointClamp)',
      'Begin(transformMatrix: camera.Transform)',
    ],
    example: '_spriteBatch.Begin(samplerState: SamplerState.PointClamp);',
  }],
  ['SpriteBatch.Draw', 'method', 'void Draw(Texture2D texture, Vector2 position, Color color)', 'Desenha uma textura. Sobrecargas com retângulo de origem (spritesheet), rotação, origem, escala, efeitos (flip) e profundidade.', {
    overloads: [
      'Draw(Texture2D texture, Vector2 position, Color color)',
      'Draw(Texture2D texture, Rectangle destinationRectangle, Color color)',
      'Draw(Texture2D texture, Vector2 position, Rectangle? sourceRectangle, Color color)',
      'Draw(Texture2D texture, Rectangle destinationRectangle, Rectangle? sourceRectangle, Color color)',
      'Draw(Texture2D texture, Vector2 position, Rectangle? sourceRectangle, Color color, float rotation, Vector2 origin, float scale, SpriteEffects effects, float layerDepth)',
      'Draw(Texture2D texture, Vector2 position, Rectangle? sourceRectangle, Color color, float rotation, Vector2 origin, Vector2 scale, SpriteEffects effects, float layerDepth)',
      'Draw(Texture2D texture, Rectangle destinationRectangle, Rectangle? sourceRectangle, Color color, float rotation, Vector2 origin, SpriteEffects effects, float layerDepth)',
    ],
    example: '_spriteBatch.Draw(_texture, _position, Color.White);',
  }],
  ['SpriteBatch.DrawString', 'method', 'void DrawString(SpriteFont spriteFont, string text, Vector2 position, Color color)', 'Desenha texto com uma SpriteFont carregada pelo Content.', {
    overloads: [
      'DrawString(SpriteFont spriteFont, string text, Vector2 position, Color color)',
      'DrawString(SpriteFont spriteFont, string text, Vector2 position, Color color, float rotation, Vector2 origin, float scale, SpriteEffects effects, float layerDepth)',
      'DrawString(SpriteFont spriteFont, string text, Vector2 position, Color color, float rotation, Vector2 origin, Vector2 scale, SpriteEffects effects, float layerDepth)',
      'DrawString(SpriteFont spriteFont, StringBuilder text, Vector2 position, Color color)',
    ],
    example: '_spriteBatch.DrawString(_font, "Pontos: " + score, new Vector2(10, 10), Color.White);',
  }],
  ['SpriteBatch.End', 'method', 'void End()', 'Finaliza o lote e envia os desenhos para a GPU.'],
  ['SpriteBatch.Dispose', 'method', 'void Dispose()', 'Libera recursos do SpriteBatch.'],
  ['SpriteBatch.GraphicsDevice', 'property', 'GraphicsDevice GraphicsDevice { get; }', 'Dispositivo associado.'],
  ['SpriteSortMode', 'enum', 'enum SpriteSortMode', 'Ordenação: Deferred, Immediate, Texture, BackToFront, FrontToBack.'],
  ['SpriteSortMode.Deferred', 'enum', 'SpriteSortMode.Deferred', 'Desenha na ordem das chamadas ao final (End). Padrão.'],
  ['SpriteSortMode.BackToFront', 'enum', 'SpriteSortMode.BackToFront', 'Ordena por layerDepth decrescente.'],
  ['SpriteSortMode.FrontToBack', 'enum', 'SpriteSortMode.FrontToBack', 'Ordena por layerDepth crescente.'],
  ['SpriteSortMode.Immediate', 'enum', 'SpriteSortMode.Immediate', 'Desenha imediatamente a cada Draw.'],
  ['SpriteEffects', 'enum', 'enum SpriteEffects', 'Espelhamento: None, FlipHorizontally, FlipVertically.'],
  ['SpriteEffects.None', 'enum', 'SpriteEffects.None', 'Sem espelhamento.'],
  ['SpriteEffects.FlipHorizontally', 'enum', 'SpriteEffects.FlipHorizontally', 'Espelha na horizontal.'],
  ['SpriteEffects.FlipVertically', 'enum', 'SpriteEffects.FlipVertically', 'Espelha na vertical.'],
  ['SamplerState.PointClamp', 'property', 'static SamplerState PointClamp', 'Filtro nearest-neighbor (pixel art nítida).'],
  ['SamplerState.LinearClamp', 'property', 'static SamplerState LinearClamp', 'Filtro bilinear (padrão).'],
  ['SamplerState.PointWrap', 'property', 'static SamplerState PointWrap', 'Nearest-neighbor com repetição.'],
  ['BlendState.AlphaBlend', 'property', 'static BlendState AlphaBlend', 'Alfa pré-multiplicado (padrão).'],
  ['BlendState.Additive', 'property', 'static BlendState Additive', 'Mistura aditiva (brilho, partículas).'],
  ['BlendState.NonPremultiplied', 'property', 'static BlendState NonPremultiplied', 'Alfa não pré-multiplicado.'],
  ['BlendState.Opaque', 'property', 'static BlendState Opaque', 'Sem transparência.'],

  /* -------------------------------------------------------- Texture2D, etc */
  ['Texture2D', 'class', 'class Texture2D', 'Imagem 2D na GPU. Normalmente carregada com Content.Load<Texture2D>("nome").', { example: '_texture = Content.Load<Texture2D>("hero");' }],
  ['Texture2D.Width', 'property', 'int Width { get; }', 'Largura em pixels.'],
  ['Texture2D.Height', 'property', 'int Height { get; }', 'Altura em pixels.'],
  ['Texture2D.Bounds', 'property', 'Rectangle Bounds { get; }', 'Retângulo (0, 0, Width, Height).'],
  ['Texture2D.SetData', 'method', 'void SetData<T>(T[] data)', 'Copia pixels (ex.: Color[]) para a textura. Útil para criar uma textura 1x1 branca.', { example: 'var pixel = new Texture2D(GraphicsDevice, 1, 1);\npixel.SetData(new[] { Color.White });' }],
  ['Texture2D.GetData', 'method', 'void GetData<T>(T[] data)', 'Lê os pixels da textura.'],
  ['Texture2D.FromStream', 'method', 'static Texture2D FromStream(GraphicsDevice graphicsDevice, Stream stream)', 'Cria textura a partir de um arquivo PNG/JPG sem o pipeline de conteúdo.'],
  ['SpriteFont', 'class', 'class SpriteFont', 'Fonte bitmap gerada pelo pipeline a partir de um arquivo .spritefont.', { example: '_font = Content.Load<SpriteFont>("Font");' }],
  ['SpriteFont.MeasureString', 'method', 'Vector2 MeasureString(string text)', 'Tamanho do texto em pixels (útil para centralizar).'],
  ['SpriteFont.LineSpacing', 'property', 'int LineSpacing { get; set; }', 'Espaçamento entre linhas.'],
  ['SpriteFont.Spacing', 'property', 'float Spacing { get; set; }', 'Espaçamento entre caracteres.'],
  ['RenderTarget2D', 'class', 'new RenderTarget2D(GraphicsDevice graphicsDevice, int width, int height)', 'Textura em que se pode desenhar. Use para resolução virtual (pixel art) e pós-processamento.', { example: '_target = new RenderTarget2D(GraphicsDevice, 320, 180);\n// Draw:\nGraphicsDevice.SetRenderTarget(_target);\n// ... desenha o jogo ...\nGraphicsDevice.SetRenderTarget(null);\n_spriteBatch.Begin(samplerState: SamplerState.PointClamp);\n_spriteBatch.Draw(_target, GraphicsDevice.Viewport.Bounds, Color.White);\n_spriteBatch.End();' }],
  ['Viewport', 'class', 'struct Viewport', 'Região de desenho do GraphicsDevice.'],
  ['Viewport.Width', 'property', 'int Width { get; set; }', 'Largura em pixels.'],
  ['Viewport.Height', 'property', 'int Height { get; set; }', 'Altura em pixels.'],
  ['Viewport.Bounds', 'property', 'Rectangle Bounds { get; set; }', 'Retângulo da viewport.'],
  ['Viewport.X', 'property', 'int X { get; set; }', 'Posição X.'],
  ['Viewport.Y', 'property', 'int Y { get; set; }', 'Posição Y.'],
  ['Viewport.AspectRatio', 'property', 'float AspectRatio { get; }', 'Largura / altura.'],
  ['Effect', 'class', 'class Effect', 'Shader HLSL (.fx) compilado pelo MGCB. Passe para SpriteBatch.Begin(effect: ...).', { example: '_effect = Content.Load<Effect>("Grayscale");\n_spriteBatch.Begin(effect: _effect);' }],
  ['Effect.Parameters', 'property', 'EffectParameterCollection Parameters { get; }', 'Parâmetros do shader: _effect.Parameters["Time"].SetValue(t);'],
  ['Effect.CurrentTechnique', 'property', 'EffectTechnique CurrentTechnique { get; set; }', 'Técnica ativa.'],
  ['Effect.Techniques', 'property', 'EffectTechniqueCollection Techniques { get; }', 'Técnicas disponíveis.'],

  /* -------------------------------------------------------- ContentManager */
  ['ContentManager', 'class', 'class ContentManager', 'Carrega assets compilados (.xnb) pelo pipeline (Content.mgcb).'],
  ['ContentManager.Load', 'method', 'T Load<T>(string assetName)', 'Carrega um asset pelo nome (sem extensão, relativo a RootDirectory). O asset precisa estar no Content.mgcb.', { example: 'var tex = Content.Load<Texture2D>("hero");' }],
  ['ContentManager.RootDirectory', 'property', 'string RootDirectory { get; set; }', 'Pasta raiz dos assets, normalmente "Content".'],
  ['ContentManager.Unload', 'method', 'void Unload()', 'Descarrega todos os assets carregados por este ContentManager.'],

  /* ------------------------------------------------------------ Vector2 */
  ['Vector2', 'class', 'new Vector2(float x, float y)', 'Vetor 2D (posição, velocidade, escala).', { overloads: ['Vector2(float x, float y)', 'Vector2(float value)'] }],
  ['Vector2.X', 'field', 'float X', 'Componente X.'],
  ['Vector2.Y', 'field', 'float Y', 'Componente Y.'],
  ['Vector2.Zero', 'property', 'static Vector2 Zero', '(0, 0).'],
  ['Vector2.One', 'property', 'static Vector2 One', '(1, 1).'],
  ['Vector2.UnitX', 'property', 'static Vector2 UnitX', '(1, 0).'],
  ['Vector2.UnitY', 'property', 'static Vector2 UnitY', '(0, 1).'],
  ['Vector2.Length', 'method', 'float Length()', 'Comprimento do vetor.'],
  ['Vector2.LengthSquared', 'method', 'float LengthSquared()', 'Comprimento ao quadrado (mais rápido para comparações).'],
  ['Vector2.Normalize', 'method', 'void Normalize()', 'Normaliza este vetor (comprimento 1). Cuidado com vetor zero.'],
  ['Vector2.Distance', 'method', 'static float Distance(Vector2 a, Vector2 b)', 'Distância entre dois pontos.'],
  ['Vector2.Dot', 'method', 'static float Dot(Vector2 a, Vector2 b)', 'Produto escalar.'],
  ['Vector2.Lerp', 'method', 'static Vector2 Lerp(Vector2 a, Vector2 b, float amount)', 'Interpolação linear.'],
  ['Vector2.Clamp', 'method', 'static Vector2 Clamp(Vector2 value, Vector2 min, Vector2 max)', 'Limita cada componente.'],
  ['Vector2.Transform', 'method', 'static Vector2 Transform(Vector2 position, Matrix matrix)', 'Aplica uma matriz (ex.: converter tela→mundo com Matrix.Invert(camera)).'],
  ['Vector2.Min', 'method', 'static Vector2 Min(Vector2 a, Vector2 b)', 'Mínimo por componente.'],
  ['Vector2.Max', 'method', 'static Vector2 Max(Vector2 a, Vector2 b)', 'Máximo por componente.'],
  ['Point', 'class', 'new Point(int x, int y)', 'Ponto inteiro 2D.'],
  ['Point.X', 'field', 'int X', 'X.'],
  ['Point.Y', 'field', 'int Y', 'Y.'],
  ['Point.ToVector2', 'method', 'Vector2 ToVector2()', 'Converte para Vector2.'],

  /* ------------------------------------------------------------ Rectangle */
  ['Rectangle', 'class', 'new Rectangle(int x, int y, int width, int height)', 'Retângulo inteiro. Usado para colisão AABB e recortes de spritesheet.'],
  ['Rectangle.X', 'field', 'int X', 'Posição X.'],
  ['Rectangle.Y', 'field', 'int Y', 'Posição Y.'],
  ['Rectangle.Width', 'field', 'int Width', 'Largura.'],
  ['Rectangle.Height', 'field', 'int Height', 'Altura.'],
  ['Rectangle.Left', 'property', 'int Left { get; }', 'X.'],
  ['Rectangle.Right', 'property', 'int Right { get; }', 'X + Width.'],
  ['Rectangle.Top', 'property', 'int Top { get; }', 'Y.'],
  ['Rectangle.Bottom', 'property', 'int Bottom { get; }', 'Y + Height.'],
  ['Rectangle.Center', 'property', 'Point Center { get; }', 'Centro do retângulo.'],
  ['Rectangle.Location', 'property', 'Point Location { get; set; }', 'Canto superior esquerdo.'],
  ['Rectangle.Size', 'property', 'Point Size { get; set; }', 'Largura e altura.'],
  ['Rectangle.Empty', 'property', 'static Rectangle Empty', 'Retângulo vazio.'],
  ['Rectangle.Intersects', 'method', 'bool Intersects(Rectangle value)', 'true se os retângulos se sobrepõem (colisão AABB).', { example: 'if (player.Intersects(coin)) score++;' }],
  ['Rectangle.Contains', 'method', 'bool Contains(Point value)', 'true se o ponto está dentro.', { overloads: ['Contains(Point value)', 'Contains(Vector2 value)', 'Contains(int x, int y)', 'Contains(Rectangle value)'] }],
  ['Rectangle.Offset', 'method', 'void Offset(int offsetX, int offsetY)', 'Move o retângulo.'],
  ['Rectangle.Inflate', 'method', 'void Inflate(int horizontalAmount, int verticalAmount)', 'Aumenta o retângulo nas duas direções.'],
  ['Rectangle.Intersect', 'method', 'static Rectangle Intersect(Rectangle a, Rectangle b)', 'Área de interseção.'],
  ['Rectangle.Union', 'method', 'static Rectangle Union(Rectangle a, Rectangle b)', 'Menor retângulo que contém ambos.'],

  /* ---------------------------------------------------------------- Color */
  ['Color', 'class', 'new Color(int r, int g, int b, int a = 255)', 'Cor RGBA. Construtores aceitam int (0–255) ou float (0–1). Multiplique por float para transparência: Color.White * 0.5f.', { overloads: ['Color(int r, int g, int b)', 'Color(int r, int g, int b, int alpha)', 'Color(float r, float g, float b)', 'Color(Color color, float alpha)'] }],
  ...['White', 'Black', 'Transparent', 'CornflowerBlue', 'Red', 'Green', 'Blue', 'Yellow', 'Orange', 'Purple', 'Gray', 'DarkGray', 'LightGray', 'Cyan', 'Magenta', 'Brown', 'Pink', 'Gold', 'Lime', 'Navy', 'Teal', 'SkyBlue', 'DarkGreen', 'DarkBlue', 'DarkRed', 'Crimson', 'Coral', 'Beige', 'Silver', 'Violet', 'Indigo', 'Olive', 'Maroon']
    .map((c): Row => [`Color.${c}`, 'property', `static Color ${c}`, `Cor predefinida ${c}.`]),
  ['Color.R', 'property', 'byte R { get; set; }', 'Vermelho (0–255).'],
  ['Color.G', 'property', 'byte G { get; set; }', 'Verde (0–255).'],
  ['Color.B', 'property', 'byte B { get; set; }', 'Azul (0–255).'],
  ['Color.A', 'property', 'byte A { get; set; }', 'Alfa (0–255).'],
  ['Color.Lerp', 'method', 'static Color Lerp(Color a, Color b, float amount)', 'Interpola duas cores.'],
  ['Color.FromNonPremultiplied', 'method', 'static Color FromNonPremultiplied(int r, int g, int b, int a)', 'Cria cor com alfa não pré-multiplicado.'],

  /* --------------------------------------------------------------- Matrix */
  ['Matrix', 'class', 'struct Matrix', 'Matriz 4x4 para transformações (câmera 2D, escala de resolução).', { example: 'var camera = Matrix.CreateTranslation(-pos.X + w / 2f, -pos.Y + h / 2f, 0) * Matrix.CreateScale(zoom);' }],
  ['Matrix.Identity', 'property', 'static Matrix Identity', 'Matriz identidade.'],
  ['Matrix.CreateTranslation', 'method', 'static Matrix CreateTranslation(float x, float y, float z)', 'Translação.'],
  ['Matrix.CreateScale', 'method', 'static Matrix CreateScale(float scale)', 'Escala uniforme.', { overloads: ['CreateScale(float scale)', 'CreateScale(float x, float y, float z)'] }],
  ['Matrix.CreateRotationZ', 'method', 'static Matrix CreateRotationZ(float radians)', 'Rotação em torno de Z (2D).'],
  ['Matrix.Invert', 'method', 'static Matrix Invert(Matrix matrix)', 'Inversa (tela → mundo).'],
  ['Matrix.CreateOrthographicOffCenter', 'method', 'static Matrix CreateOrthographicOffCenter(float left, float right, float bottom, float top, float zNear, float zFar)', 'Projeção ortográfica (para BasicEffect/Effect).'],

  /* ----------------------------------------------------------- MathHelper */
  ['MathHelper', 'class', 'static class MathHelper', 'Funções matemáticas comuns em jogos.'],
  ['MathHelper.Clamp', 'method', 'static float Clamp(float value, float min, float max)', 'Limita um valor ao intervalo.'],
  ['MathHelper.Lerp', 'method', 'static float Lerp(float value1, float value2, float amount)', 'Interpolação linear.'],
  ['MathHelper.ToRadians', 'method', 'static float ToRadians(float degrees)', 'Graus → radianos.'],
  ['MathHelper.ToDegrees', 'method', 'static float ToDegrees(float radians)', 'Radianos → graus.'],
  ['MathHelper.Pi', 'constant', 'const float Pi', 'π.'],
  ['MathHelper.TwoPi', 'constant', 'const float TwoPi', '2π.'],
  ['MathHelper.PiOver2', 'constant', 'const float PiOver2', 'π/2.'],
  ['MathHelper.PiOver4', 'constant', 'const float PiOver4', 'π/4.'],
  ['MathHelper.WrapAngle', 'method', 'static float WrapAngle(float angle)', 'Normaliza ângulo para [-π, π].'],
  ['MathHelper.SmoothStep', 'method', 'static float SmoothStep(float value1, float value2, float amount)', 'Interpolação suave (cúbica).'],
  ['MathHelper.Distance', 'method', 'static float Distance(float value1, float value2)', 'Distância absoluta.'],
  ['MathHelper.Min', 'method', 'static float Min(float a, float b)', 'Mínimo.'],
  ['MathHelper.Max', 'method', 'static float Max(float a, float b)', 'Máximo.'],

  /* -------------------------------------------------------------- GameTime */
  ['GameTime', 'class', 'class GameTime', 'Tempo do jogo passado a Update e Draw.'],
  ['GameTime.ElapsedGameTime', 'property', 'TimeSpan ElapsedGameTime { get; }', 'Tempo desde o último Update. Delta: (float)gameTime.ElapsedGameTime.TotalSeconds.', { example: 'float dt = (float)gameTime.ElapsedGameTime.TotalSeconds;' }],
  ['GameTime.TotalGameTime', 'property', 'TimeSpan TotalGameTime { get; }', 'Tempo total desde o início.'],
  ['GameTime.IsRunningSlowly', 'property', 'bool IsRunningSlowly { get; }', 'true quando o jogo não consegue manter TargetElapsedTime.'],
  ['TimeSpan.TotalSeconds', 'property', 'double TotalSeconds { get; }', 'Duração em segundos (double).'],
  ['TimeSpan.TotalMilliseconds', 'property', 'double TotalMilliseconds { get; }', 'Duração em milissegundos.'],
  ['TimeSpan.FromSeconds', 'method', 'static TimeSpan FromSeconds(double value)', 'Cria TimeSpan a partir de segundos.'],

  /* ---------------------------------------------------------- Keyboard */
  ['Keyboard', 'class', 'static class Keyboard', 'Teclado.'],
  ['Keyboard.GetState', 'method', 'static KeyboardState GetState()', 'Estado atual do teclado. Guarde o anterior para detectar "acabou de apertar".', { example: 'var kb = Keyboard.GetState();\nif (kb.IsKeyDown(Keys.Right)) _position.X += speed * dt;' }],
  ['KeyboardState', 'class', 'struct KeyboardState', 'Snapshot do teclado.'],
  ['KeyboardState.IsKeyDown', 'method', 'bool IsKeyDown(Keys key)', 'true se a tecla está pressionada.'],
  ['KeyboardState.IsKeyUp', 'method', 'bool IsKeyUp(Keys key)', 'true se a tecla está solta.'],
  ['KeyboardState.GetPressedKeys', 'method', 'Keys[] GetPressedKeys()', 'Teclas pressionadas.'],
  ['Keys', 'enum', 'enum Keys', 'Códigos de tecla.'],
  ...['Left', 'Right', 'Up', 'Down', 'Space', 'Enter', 'Escape', 'LeftShift', 'LeftControl', 'Tab', 'Back', 'A', 'B', 'C', 'D', 'E', 'F', 'Q', 'R', 'S', 'W', 'X', 'Z', 'P', 'D1', 'D2', 'D3', 'F1', 'F11']
    .map((k): Row => [`Keys.${k}`, 'enum', `Keys.${k}`, `Tecla ${k}.`]),

  /* ------------------------------------------------------------- Mouse */
  ['Mouse', 'class', 'static class Mouse', 'Mouse.'],
  ['Mouse.GetState', 'method', 'static MouseState GetState()', 'Estado atual do mouse (posição em pixels da janela).'],
  ['MouseState.X', 'property', 'int X { get; }', 'X do cursor.'],
  ['MouseState.Y', 'property', 'int Y { get; }', 'Y do cursor.'],
  ['MouseState.Position', 'property', 'Point Position { get; }', 'Posição do cursor.'],
  ['MouseState.LeftButton', 'property', 'ButtonState LeftButton { get; }', 'Pressed ou Released.'],
  ['MouseState.RightButton', 'property', 'ButtonState RightButton { get; }', 'Pressed ou Released.'],
  ['MouseState.ScrollWheelValue', 'property', 'int ScrollWheelValue { get; }', 'Valor acumulado da roda.'],
  ['ButtonState.Pressed', 'enum', 'ButtonState.Pressed', 'Botão pressionado.'],
  ['ButtonState.Released', 'enum', 'ButtonState.Released', 'Botão solto.'],

  /* ------------------------------------------------------------- Touch */
  ['TouchPanel', 'class', 'static class TouchPanel', 'Tela de toque (Android/iOS).'],
  ['TouchPanel.GetState', 'method', 'static TouchCollection GetState()', 'Toques ativos neste frame.', { example: 'foreach (var touch in TouchPanel.GetState())\n{\n    if (touch.State == TouchLocationState.Pressed)\n        _target = touch.Position;\n}' }],
  ['TouchPanel.EnabledGestures', 'property', 'static GestureType EnabledGestures { get; set; }', 'Gestos habilitados (Tap | Flick | Pinch...).', { example: 'TouchPanel.EnabledGestures = GestureType.Tap | GestureType.FreeDrag;' }],
  ['TouchPanel.IsGestureAvailable', 'property', 'static bool IsGestureAvailable { get; }', 'true enquanto houver gestos na fila.'],
  ['TouchPanel.ReadGesture', 'method', 'static GestureSample ReadGesture()', 'Retira o próximo gesto da fila.', { example: 'while (TouchPanel.IsGestureAvailable)\n{\n    var g = TouchPanel.ReadGesture();\n    if (g.GestureType == GestureType.Tap) Jump();\n}' }],
  ['TouchPanel.DisplayWidth', 'property', 'static int DisplayWidth { get; set; }', 'Largura usada para escalar as coordenadas de toque.'],
  ['TouchPanel.DisplayHeight', 'property', 'static int DisplayHeight { get; set; }', 'Altura usada para escalar as coordenadas de toque.'],
  ['TouchCollection', 'class', 'struct TouchCollection', 'Lista de TouchLocation (use foreach ou Count/índice).'],
  ['TouchCollection.Count', 'property', 'int Count { get; }', 'Número de toques.'],
  ['TouchCollection.IsConnected', 'property', 'bool IsConnected { get; }', 'true se há tela de toque.'],
  ['TouchLocation.Position', 'property', 'Vector2 Position { get; }', 'Posição do toque.'],
  ['TouchLocation.State', 'property', 'TouchLocationState State { get; }', 'Pressed, Moved ou Released.'],
  ['TouchLocation.Id', 'property', 'int Id { get; }', 'Identificador do dedo.'],
  ['TouchLocationState.Pressed', 'enum', 'TouchLocationState.Pressed', 'Dedo acabou de tocar.'],
  ['TouchLocationState.Moved', 'enum', 'TouchLocationState.Moved', 'Dedo se moveu.'],
  ['TouchLocationState.Released', 'enum', 'TouchLocationState.Released', 'Dedo levantou.'],
  ['GestureType', 'enum', 'enum GestureType', 'Tipos de gesto (flags).'],
  ...['Tap', 'DoubleTap', 'Hold', 'HorizontalDrag', 'VerticalDrag', 'FreeDrag', 'Pinch', 'Flick', 'DragComplete', 'PinchComplete']
    .map((g): Row => [`GestureType.${g}`, 'enum', `GestureType.${g}`, `Gesto ${g}.`]),
  ['GestureSample.GestureType', 'property', 'GestureType GestureType { get; }', 'Tipo do gesto.'],
  ['GestureSample.Position', 'property', 'Vector2 Position { get; }', 'Posição do primeiro dedo.'],
  ['GestureSample.Delta', 'property', 'Vector2 Delta { get; }', 'Deslocamento (drag/flick).'],

  /* ----------------------------------------------------------- GamePad */
  ['GamePad', 'class', 'static class GamePad', 'Controles (Xbox/PlayStation/genéricos).'],
  ['GamePad.GetState', 'method', 'static GamePadState GetState(PlayerIndex playerIndex)', 'Estado do controle do jogador.', { example: 'var pad = GamePad.GetState(PlayerIndex.One);\nif (pad.Buttons.A == ButtonState.Pressed) Jump();' }],
  ['GamePad.SetVibration', 'method', 'static bool SetVibration(PlayerIndex playerIndex, float leftMotor, float rightMotor)', 'Vibração.'],
  ['GamePadState.IsConnected', 'property', 'bool IsConnected { get; }', 'Controle conectado.'],
  ['GamePadState.Buttons', 'property', 'GamePadButtons Buttons { get; }', 'Botões (A, B, X, Y, Start, Back...).'],
  ['GamePadState.ThumbSticks', 'property', 'GamePadThumbSticks ThumbSticks { get; }', 'Analógicos (Left, Right) em [-1, 1]. Y positivo é para cima.'],
  ['GamePadState.DPad', 'property', 'GamePadDPad DPad { get; }', 'Direcional.'],
  ['GamePadState.Triggers', 'property', 'GamePadTriggers Triggers { get; }', 'Gatilhos (Left, Right) em [0, 1].'],
  ['GamePadState.IsButtonDown', 'method', 'bool IsButtonDown(Buttons button)', 'true se o botão está pressionado.'],

  /* -------------------------------------------------------------- Audio */
  ['SoundEffect', 'class', 'class SoundEffect', 'Som curto carregado inteiro na memória (WAV/OGG via pipeline).', { example: '_jump = Content.Load<SoundEffect>("jump");\n_jump.Play();' }],
  ['SoundEffect.Play', 'method', 'bool Play()', 'Toca o som (fire-and-forget).', { overloads: ['Play()', 'Play(float volume, float pitch, float pan)'] }],
  ['SoundEffect.CreateInstance', 'method', 'SoundEffectInstance CreateInstance()', 'Cria instância controlável (loop, pausa, volume).'],
  ['SoundEffect.Duration', 'property', 'TimeSpan Duration { get; }', 'Duração.'],
  ['SoundEffect.MasterVolume', 'property', 'static float MasterVolume { get; set; }', 'Volume global dos efeitos (0–1).'],
  ['SoundEffectInstance', 'class', 'class SoundEffectInstance', 'Instância de som com controle.'],
  ['SoundEffectInstance.Play', 'method', 'void Play()', 'Toca.'],
  ['SoundEffectInstance.Pause', 'method', 'void Pause()', 'Pausa.'],
  ['SoundEffectInstance.Resume', 'method', 'void Resume()', 'Continua.'],
  ['SoundEffectInstance.Stop', 'method', 'void Stop()', 'Para.'],
  ['SoundEffectInstance.IsLooped', 'property', 'bool IsLooped { get; set; }', 'Repetição.'],
  ['SoundEffectInstance.Volume', 'property', 'float Volume { get; set; }', 'Volume (0–1).'],
  ['SoundEffectInstance.Pitch', 'property', 'float Pitch { get; set; }', 'Tom (-1 a 1).'],
  ['SoundEffectInstance.Pan', 'property', 'float Pan { get; set; }', 'Balanço (-1 esquerda, 1 direita).'],
  ['SoundEffectInstance.State', 'property', 'SoundState State { get; }', 'Playing, Paused ou Stopped.'],
  ['Song', 'class', 'class Song', 'Música em streaming (MP3/OGG). Tocada pelo MediaPlayer.', { example: '_music = Content.Load<Song>("music");\nMediaPlayer.IsRepeating = true;\nMediaPlayer.Play(_music);' }],
  ['Song.Duration', 'property', 'TimeSpan Duration { get; }', 'Duração.'],
  ['Song.Name', 'property', 'string Name { get; }', 'Nome.'],
  ['MediaPlayer', 'class', 'static class MediaPlayer', 'Toca uma Song por vez.'],
  ['MediaPlayer.Play', 'method', 'static void Play(Song song)', 'Toca a música.'],
  ['MediaPlayer.Pause', 'method', 'static void Pause()', 'Pausa.'],
  ['MediaPlayer.Resume', 'method', 'static void Resume()', 'Continua.'],
  ['MediaPlayer.Stop', 'method', 'static void Stop()', 'Para.'],
  ['MediaPlayer.Volume', 'property', 'static float Volume { get; set; }', 'Volume (0–1).'],
  ['MediaPlayer.IsRepeating', 'property', 'static bool IsRepeating { get; set; }', 'Repete ao terminar.'],
  ['MediaPlayer.IsMuted', 'property', 'static bool IsMuted { get; set; }', 'Mudo.'],
  ['MediaPlayer.State', 'property', 'static MediaState State { get; }', 'Playing, Paused ou Stopped.'],
];

export const MONOGAME_DOCS: ApiDoc[] = rows.map(([name, kind, signature, description, extra]) => ({
  name, kind, signature, description,
  params: kind === 'method' || kind === 'class' ? paramsOf(signature) : undefined,
  url: urlFor(name),
  ...extra,
}));

/** membros por tipo (para completion por tipo declarado) */
export function membersByType(docs: ApiDoc[]): Map<string, ApiDoc[]> {
  const m = new Map<string, ApiDoc[]>();
  for (const d of docs) {
    const i = d.name.indexOf('.');
    if (i < 0) continue;
    const t = d.name.slice(0, i);
    (m.get(t) ?? m.set(t, []).get(t)!).push(d);
  }
  return m;
}

export default MONOGAME_DOCS;
