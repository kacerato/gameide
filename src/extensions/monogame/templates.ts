import type { FileTemplate, ProjectTemplate } from '../../core/types';

export const MONOGAME_VERSION = '3.8.2.1105';

export const csproj = (name: string, platform: 'DesktopGL' | 'Android' = 'DesktopGL') => platform === 'DesktopGL'
  ? `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>WinExe</OutputType>
    <TargetFramework>net8.0</TargetFramework>
    <RollForward>Major</RollForward>
    <PublishReadyToRun>false</PublishReadyToRun>
    <TieredCompilation>false</TieredCompilation>
    <AssemblyName>${name}</AssemblyName>
    <RootNamespace>${name}</RootNamespace>
    <Nullable>disable</Nullable>
  </PropertyGroup>
  <ItemGroup>
    <!-- Arquivos do Android ficam fora do build DesktopGL -->
    <Compile Remove="Android/**" />
  </ItemGroup>
  <ItemGroup>
    <PackageReference Include="MonoGame.Framework.DesktopGL" Version="${MONOGAME_VERSION}" />
    <PackageReference Include="MonoGame.Content.Builder.Task" Version="${MONOGAME_VERSION}" />
  </ItemGroup>
  <Target Name="RestoreDotnetTools" BeforeTargets="Restore">
    <Message Text="Restoring dotnet tools" Importance="High" />
    <Exec Command="dotnet tool restore" />
  </Target>
</Project>
`
  : `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net8.0-android</TargetFramework>
    <SupportedOSPlatformVersion>23</SupportedOSPlatformVersion>
    <OutputType>Exe</OutputType>
    <ApplicationId>com.gameide.${name.toLowerCase()}</ApplicationId>
    <ApplicationVersion>1</ApplicationVersion>
    <ApplicationDisplayVersion>1.0</ApplicationDisplayVersion>
    <RootNamespace>${name}</RootNamespace>
  </PropertyGroup>
  <ItemGroup>
    <Compile Include="../*.cs" Exclude="../Program.cs" />
    <MonoGameContentReference Include="../Content/Content.mgcb" />
  </ItemGroup>
  <ItemGroup>
    <PackageReference Include="MonoGame.Framework.Android" Version="${MONOGAME_VERSION}" />
    <PackageReference Include="MonoGame.Content.Builder.Task" Version="${MONOGAME_VERSION}" />
  </ItemGroup>
</Project>
`;

const toolsManifest = `{
  "version": 1,
  "isRoot": true,
  "tools": {
    "dotnet-mgcb": { "version": "${MONOGAME_VERSION}", "commands": ["mgcb"] },
    "dotnet-mgcb-editor": { "version": "${MONOGAME_VERSION}", "commands": ["mgcb-editor"] }
  }
}
`;

export const mgcb = (platform = 'DesktopGL', body = '') => `
#----------------------------- Global Properties ----------------------------#

/outputDir:bin/$(Platform)
/intermediateDir:obj/$(Platform)
/platform:${platform}
/config:
/profile:Reach
/compress:False

#-------------------------------- References --------------------------------#


#---------------------------------- Content ---------------------------------#
${body}`;

export const mgcbTexture = (file: string) => `
#begin ${file}
/importer:TextureImporter
/processor:TextureProcessor
/processorParam:ColorKeyColor=255,0,255,255
/processorParam:ColorKeyEnabled=True
/processorParam:GenerateMipmaps=False
/processorParam:PremultiplyAlpha=True
/processorParam:ResizeToPowerOfTwo=False
/processorParam:MakeSquare=False
/processorParam:TextureFormat=Color
/build:${file}
`;

const program = (ns: string) => `using var game = new ${ns}.Game1();
game.Run();
`;

const gitignore = 'bin/\nobj/\n.vs/\n*.user\n';

/* -------------------------------------------------------------- Vazio */
const emptyGame = (ns: string) => `using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;
using Microsoft.Xna.Framework.Input.Touch;

namespace ${ns};

public class Game1 : Game
{
    private GraphicsDeviceManager _graphics;
    private SpriteBatch _spriteBatch;
    private Texture2D _pixel;
    private Vector2 _position = new Vector2(100, 100);
    private float _speed = 200f;

    public Game1()
    {
        _graphics = new GraphicsDeviceManager(this);
        Content.RootDirectory = "Content";
        IsMouseVisible = true;
    }

    protected override void Initialize()
    {
        _graphics.PreferredBackBufferWidth = 800;
        _graphics.PreferredBackBufferHeight = 480;
        _graphics.ApplyChanges();
        base.Initialize();
    }

    protected override void LoadContent()
    {
        _spriteBatch = new SpriteBatch(GraphicsDevice);

        // textura 1x1 branca para desenhar retângulos sem assets
        _pixel = new Texture2D(GraphicsDevice, 1, 1);
        _pixel.SetData(new[] { Color.White });
    }

    protected override void Update(GameTime gameTime)
    {
        if (Keyboard.GetState().IsKeyDown(Keys.Escape))
            Exit();

        float dt = (float)gameTime.ElapsedGameTime.TotalSeconds;
        var kb = Keyboard.GetState();
        if (kb.IsKeyDown(Keys.Left)) _position.X -= _speed * dt;
        if (kb.IsKeyDown(Keys.Right)) _position.X += _speed * dt;
        if (kb.IsKeyDown(Keys.Up)) _position.Y -= _speed * dt;
        if (kb.IsKeyDown(Keys.Down)) _position.Y += _speed * dt;

        foreach (var touch in TouchPanel.GetState())
            _position = touch.Position - new Vector2(16, 16);

        base.Update(gameTime);
    }

    protected override void Draw(GameTime gameTime)
    {
        GraphicsDevice.Clear(Color.CornflowerBlue);

        _spriteBatch.Begin();
        _spriteBatch.Draw(_pixel, new Rectangle((int)_position.X, (int)_position.Y, 32, 32), Color.Orange);
        _spriteBatch.End();

        base.Draw(gameTime);
    }
}
`;

/* --------------------------------------------------------- Plataforma */
const platformerGame = (ns: string) => `using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;
using Microsoft.Xna.Framework.Input.Touch;

namespace ${ns};

public class Game1 : Game
{
    private GraphicsDeviceManager _graphics;
    private SpriteBatch _spriteBatch;
    private Texture2D _pixel;

    private Vector2 _pos = new Vector2(64, 100);
    private Vector2 _vel = Vector2.Zero;
    private bool _onGround;
    private List<Rectangle> _platforms = new List<Rectangle>();
    private List<Rectangle> _coins = new List<Rectangle>();
    private int _score;

    private const float Gravity = 1400f;
    private const float MoveSpeed = 220f;
    private const float JumpSpeed = 560f;
    private const int Size = 24;

    public Game1()
    {
        _graphics = new GraphicsDeviceManager(this);
        Content.RootDirectory = "Content";
        IsMouseVisible = true;
    }

    protected override void Initialize()
    {
        _graphics.PreferredBackBufferWidth = 800;
        _graphics.PreferredBackBufferHeight = 480;
        _graphics.ApplyChanges();

        _platforms.Add(new Rectangle(0, 440, 800, 40));
        _platforms.Add(new Rectangle(160, 350, 160, 16));
        _platforms.Add(new Rectangle(400, 280, 140, 16));
        _platforms.Add(new Rectangle(600, 200, 120, 16));
        for (int i = 0; i < 5; i++)
            _coins.Add(new Rectangle(200 + i * 110, 160 + (i % 2) * 120, 12, 12));
        base.Initialize();
    }

    protected override void LoadContent()
    {
        _spriteBatch = new SpriteBatch(GraphicsDevice);
        _pixel = new Texture2D(GraphicsDevice, 1, 1);
        _pixel.SetData(new[] { Color.White });
    }

    private Rectangle Bounds => new Rectangle((int)_pos.X, (int)_pos.Y, Size, Size);

    protected override void Update(GameTime gameTime)
    {
        float dt = (float)gameTime.ElapsedGameTime.TotalSeconds;
        var kb = Keyboard.GetState();
        var touches = TouchPanel.GetState();

        float dir = 0;
        if (kb.IsKeyDown(Keys.Left) || kb.IsKeyDown(Keys.A)) dir -= 1;
        if (kb.IsKeyDown(Keys.Right) || kb.IsKeyDown(Keys.D)) dir += 1;
        bool jump = kb.IsKeyDown(Keys.Space) || kb.IsKeyDown(Keys.Up);
        foreach (var t in touches)
        {
            if (t.Position.Y < 240) jump = true;
            else if (t.Position.X < 400) dir = -1;
            else dir = 1;
        }

        _vel.X = dir * MoveSpeed;
        if (jump && _onGround) _vel.Y = -JumpSpeed;
        _vel.Y += Gravity * dt;

        // eixo X
        _pos.X += _vel.X * dt;
        foreach (var p in _platforms)
        {
            if (Bounds.Intersects(p))
            {
                if (_vel.X > 0) _pos.X = p.Left - Size;
                else if (_vel.X < 0) _pos.X = p.Right;
            }
        }
        // eixo Y
        _pos.Y += _vel.Y * dt;
        _onGround = false;
        foreach (var p in _platforms)
        {
            if (Bounds.Intersects(p))
            {
                if (_vel.Y > 0) { _pos.Y = p.Top - Size; _onGround = true; }
                else if (_vel.Y < 0) _pos.Y = p.Bottom;
                _vel.Y = 0;
            }
        }
        // sonda 1px abaixo dos pés: mantém _onGround estável enquanto parado
        var feet = new Rectangle((int)_pos.X, (int)_pos.Y + Size, Size, 1);
        foreach (var p in _platforms)
            if (_vel.Y >= 0 && feet.Intersects(p)) _onGround = true;

        for (int i = _coins.Count - 1; i >= 0; i--)
        {
            if (Bounds.Intersects(_coins[i]))
            {
                _coins.RemoveAt(i);
                _score++;
            }
        }

        if (_pos.Y > 600) { _pos = new Vector2(64, 100); _vel = Vector2.Zero; }
        _pos.X = MathHelper.Clamp(_pos.X, 0, 800 - Size);

        base.Update(gameTime);
    }

    protected override void Draw(GameTime gameTime)
    {
        GraphicsDevice.Clear(new Color(30, 30, 46));
        _spriteBatch.Begin(samplerState: SamplerState.PointClamp);
        foreach (var p in _platforms)
            _spriteBatch.Draw(_pixel, p, new Color(90, 200, 120));
        foreach (var c in _coins)
            _spriteBatch.Draw(_pixel, c, Color.Gold);
        _spriteBatch.Draw(_pixel, Bounds, Color.Orange);
        for (int i = 0; i < _score; i++)
            _spriteBatch.Draw(_pixel, new Rectangle(10 + i * 16, 10, 12, 12), Color.Gold);
        _spriteBatch.End();
        base.Draw(gameTime);
    }
}
`;

/* -------------------------------------------------------- Mobile touch */
const touchGame = (ns: string) => `using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;
using Microsoft.Xna.Framework.Input.Touch;

namespace ${ns};

public class Game1 : Game
{
    private GraphicsDeviceManager _graphics;
    private SpriteBatch _spriteBatch;
    private Texture2D _pixel;
    private List<Vector2> _dots = new List<Vector2>();
    private Vector2 _player = new Vector2(180, 320);
    private Vector2 _target = new Vector2(180, 320);

    public Game1()
    {
        _graphics = new GraphicsDeviceManager(this);
        Content.RootDirectory = "Content";
        _graphics.IsFullScreen = true;
        _graphics.SupportedOrientations = DisplayOrientation.Portrait;
    }

    protected override void Initialize()
    {
        _graphics.PreferredBackBufferWidth = 360;
        _graphics.PreferredBackBufferHeight = 640;
        _graphics.ApplyChanges();
        TouchPanel.EnabledGestures = GestureType.Tap | GestureType.FreeDrag;
        base.Initialize();
    }

    protected override void LoadContent()
    {
        _spriteBatch = new SpriteBatch(GraphicsDevice);
        _pixel = new Texture2D(GraphicsDevice, 1, 1);
        _pixel.SetData(new[] { Color.White });
    }

    protected override void Update(GameTime gameTime)
    {
        float dt = (float)gameTime.ElapsedGameTime.TotalSeconds;

        while (TouchPanel.IsGestureAvailable)
        {
            var g = TouchPanel.ReadGesture();
            if (g.GestureType == GestureType.Tap)
                _dots.Add(g.Position);
        }
        foreach (var touch in TouchPanel.GetState())
        {
            if (touch.State == TouchLocationState.Moved || touch.State == TouchLocationState.Pressed)
                _target = touch.Position;
        }

        _player = Vector2.Lerp(_player, _target, 8f * dt);
        if (_dots.Count > 20) _dots.RemoveAt(0);

        base.Update(gameTime);
    }

    protected override void Draw(GameTime gameTime)
    {
        GraphicsDevice.Clear(new Color(20, 24, 40));
        _spriteBatch.Begin();
        foreach (var d in _dots)
            _spriteBatch.Draw(_pixel, new Rectangle((int)d.X - 4, (int)d.Y - 4, 8, 8), Color.SkyBlue);
        _spriteBatch.Draw(_pixel, new Rectangle((int)_player.X - 20, (int)_player.Y - 20, 40, 40), Color.Orange);
        _spriteBatch.End();
        base.Draw(gameTime);
    }
}
`;

const androidActivity = (ns: string) => `using Android.App;
using Android.Content.PM;
using Android.OS;
using Android.Views;
using Microsoft.Xna.Framework;

namespace ${ns};

[Activity(
    Label = "@string/app_name",
    MainLauncher = true,
    AlwaysRetainTaskState = true,
    LaunchMode = LaunchMode.SingleInstance,
    ScreenOrientation = ScreenOrientation.Portrait,
    ConfigurationChanges = ConfigChanges.Orientation | ConfigChanges.Keyboard | ConfigChanges.KeyboardHidden | ConfigChanges.ScreenSize
)]
public class Activity1 : AndroidGameActivity
{
    private Game1 _game;
    private View _view;

    protected override void OnCreate(Bundle bundle)
    {
        base.OnCreate(bundle);
        _game = new Game1();
        _view = _game.Services.GetService(typeof(View)) as View;
        SetContentView(_view);
        _game.Run();
    }
}
`;

const androidManifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android" android:versionCode="1" android:versionName="1.0">
  <uses-feature android:glEsVersion="0x00020000" android:required="true" />
  <application android:label="@string/app_name"></application>
</manifest>
`;

const strings = (name: string) => `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <string name="app_name">${name}</string>
</resources>
`;

/** nome C# válido derivado do nome do projeto (resolvido no momento da criação) */
export const DEFAULT_NS = 'MeuJogo';

function common(ns: string, game: string, platform: 'DesktopGL' | 'Android' = 'DesktopGL'): FileTemplate[] {
  return [
    { path: 'Game1.cs', content: game },
    { path: 'Program.cs', content: program(ns) },
    { path: `${ns}.csproj`, content: csproj(ns) },
    { path: 'Content/Content.mgcb', content: mgcb(platform) },
    { path: '.config/dotnet-tools.json', content: toolsManifest },
    { path: '.gitignore', content: gitignore },
  ];
}

export const templates: ProjectTemplate[] = [
  {
    id: 'monogame-empty',
    name: 'Vazio',
    description: 'Game1 + Program + .csproj DesktopGL + Content.mgcb. Um quadrado que anda com as setas ou toque.',
    icon: 'file',
    files: common(DEFAULT_NS, emptyGame(DEFAULT_NS)),
    manifest: { entry: 'Game1.cs', resolution: { width: 800, height: 480 }, orientation: 'landscape', settings: { platform: 'DesktopGL', targetFramework: 'net8.0', namespace: DEFAULT_NS } },
  },
  {
    id: 'monogame-platformer',
    name: 'Plataforma',
    description: 'Gravidade, pulo, colisão AABB com Rectangle.Intersects e moedas. Teclado ou toque.',
    icon: 'platformer',
    files: common(DEFAULT_NS, platformerGame(DEFAULT_NS)),
    manifest: { entry: 'Game1.cs', resolution: { width: 800, height: 480 }, orientation: 'landscape', settings: { platform: 'DesktopGL', targetFramework: 'net8.0', namespace: DEFAULT_NS } },
  },
  {
    id: 'monogame-touch',
    name: 'Mobile touch (Android)',
    description: 'Retrato 360×640, TouchPanel + gestos. Inclui Android/ (Activity1, AndroidManifest, .csproj net8.0-android).',
    icon: 'phone',
    files: [
      ...common(DEFAULT_NS, touchGame(DEFAULT_NS)),
      { path: `Android/${DEFAULT_NS}.Android.csproj`, content: csproj(DEFAULT_NS, 'Android') },
      { path: 'Android/Activity1.cs', content: androidActivity(DEFAULT_NS) },
      { path: 'Android/AndroidManifest.xml', content: androidManifest },
      { path: 'Android/Resources/Values/Strings.xml', content: strings('Meu Jogo') },
    ],
    manifest: { entry: 'Game1.cs', resolution: { width: 360, height: 640 }, orientation: 'portrait', settings: { platform: 'Android', targetFramework: 'net8.0', namespace: DEFAULT_NS } },
  },
];
