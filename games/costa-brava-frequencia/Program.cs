#if !WEB
using FrequenciaPirata;

if (args.Length == 1 && args[0] == "--testar")
{
    Captura.Testar();
    return;
}
Game1.Args = args;
using var game = new Game1();
game.Run();
#endif
