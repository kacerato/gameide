using System;
using System.IO;

namespace GuardioesDoMoinho;

/// <summary>
/// Progresso (estrelas por mapa) e preferências num JSON na pasta de dados do usuário.
/// No preview web da IDE, File grava no localStorage do navegador.
/// </summary>
public static class Save
{
    public static Jv Dados = Jv.Obj();
    static string caminho;

    static string Caminho()
    {
        if (caminho != null) return caminho;
        string pasta = "";
        try { pasta = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData); } catch (Exception) { }
        if (pasta == null || pasta == "") pasta = ".";
        try { pasta = Path.Combine(pasta, "GuardioesDoMoinho"); Directory.CreateDirectory(pasta); } catch (Exception) { }
        caminho = Path.Combine(pasta, "progresso.json");
        return caminho;
    }

    public static void Carregar()
    {
        try
        {
            if (File.Exists(Caminho())) Dados = Json.Ler(File.ReadAllText(Caminho()));
        }
        catch (Exception) { Dados = Jv.Obj(); }
        if (Dados.Tipo != JsonTipo.Objeto) Dados = Jv.Obj();
        if (!Dados.Tem("mapas")) Dados.Por("mapas", Jv.Obj());
        Som.Efeitos = Dados["efeitos"].Bool(true);
        Som.Musica = Dados["musica"].Bool(true);
    }

    public static void Gravar()
    {
        Dados.Por("efeitos", Jv.B(Som.Efeitos));
        Dados.Por("musica", Jv.B(Som.Musica));
        try { File.WriteAllText(Caminho(), Json.Escrever(Dados)); } catch (Exception e) { Console.WriteLine("[save] " + e.Message); }
    }

    public static int Estrelas(string mapa) { return Dados["mapas"][mapa]["estrelas"].Int(0); }

    public static void Registrar(string mapa, int estrelas)
    {
        var m = Dados["mapas"];
        if (!m.Tem(mapa)) m.Por(mapa, Jv.Obj());
        if (estrelas > Estrelas(mapa)) m[mapa].Por("estrelas", Jv.N(estrelas));
        Gravar();
    }

    public static void Apagar() { Dados = Jv.Obj(); Dados.Por("mapas", Jv.Obj()); Gravar(); }
}
