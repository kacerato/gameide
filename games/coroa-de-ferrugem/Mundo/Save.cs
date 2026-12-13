using System;
using System.Collections.Generic;
using System.IO;

namespace CoroaDeFerrugem;

/// <summary>save em JSON: pasta de dados do usuário no desktop/Android, localStorage no preview web</summary>
public static class Save
{
    public static string Caminho()
    {
        string pasta = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CoroaDeFerrugem");
        try { Directory.CreateDirectory(pasta); } catch (Exception) { }
        return Path.Combine(pasta, "save.json");
    }

    public static bool Existe()
    {
        try { return File.Exists(Caminho()); }
        catch (Exception) { return false; }
    }

    public static void Apagar()
    {
        try { if (File.Exists(Caminho())) File.Delete(Caminho()); }
        catch (Exception) { }
    }

    static JsonValue Lista(HashSet<string> s)
    {
        var a = JsonValue.Arr();
        foreach (var x in s) a.Add(JsonValue.Str(x));
        return a;
    }

    static void LerLista(JsonValue a, HashSet<string> s)
    {
        s.Clear();
        for (int i = 0; i < a.Count; i++) s.Add(a.At(i).AsString());
    }

    public static void Salvar(Mundo m)
    {
        var j = JsonValue.Obj();
        j.Set("versao", JsonValue.Num(1));
        j.Set("sala", JsonValue.Str(m.CheckSala));
        j.Set("bandeira", JsonValue.Str(m.CheckNome));
        j.Set("moedas", JsonValue.Num(m.Moedas));
        j.Set("chaves", JsonValue.Num(m.Chaves));
        j.Set("mortes", JsonValue.Num(m.Mortes));
        j.Set("derrotados", JsonValue.Num(m.Derrotados));
        j.Set("tempo", JsonValue.Num(Math.Floor(m.TempoJogo)));
        j.Set("vidaMax", JsonValue.Num(m.Rei != null ? m.Rei.VidaMax : m.VidaMaxSalva));
        j.Set("joias", JsonValue.Num(m.Joias));
        j.Set("coroa", JsonValue.Bool(m.CoroaNaMao));
        j.Set("fim", JsonValue.Bool(m.FimDeFase));
        j.Set("coletados", Lista(m.Coletados));
        j.Set("quebrados", Lista(m.Quebrados));
        j.Set("destrancadas", Lista(m.Destrancadas));
        j.Set("bandeiras", Lista(m.Bandeiras));
        j.Set("visitadas", Lista(m.Visitadas));
        try { File.WriteAllText(Caminho(), Json.Write(j)); }
        catch (Exception e) { Console.WriteLine("Não foi possível salvar: " + e.Message); }
    }

    public static bool Carregar(Mundo m)
    {
        try
        {
            if (!File.Exists(Caminho())) return false;
            var j = Json.Parse(File.ReadAllText(Caminho()));
            if (j.Kind != JsonKind.Object) return false;
            m.CheckSala = j.Get("sala").AsString("sala01");
            m.CheckNome = j.Get("bandeira").AsString("inicio");
            m.Moedas = j.Get("moedas").AsInt();
            m.Chaves = j.Get("chaves").AsInt();
            m.Mortes = j.Get("mortes").AsInt();
            m.Derrotados = j.Get("derrotados").AsInt();
            m.Joias = j.Get("joias").AsInt();
            m.VidaMaxSalva = j.Get("vidaMax").AsInt(3);
            m.CoroaNaMao = j.Get("coroa").AsBool();
            m.TempoJogo = j.Get("tempo").AsFloat();
            LerLista(j.Get("coletados"), m.Coletados);
            LerLista(j.Get("quebrados"), m.Quebrados);
            LerLista(j.Get("destrancadas"), m.Destrancadas);
            LerLista(j.Get("bandeiras"), m.Bandeiras);
            LerLista(j.Get("visitadas"), m.Visitadas);
            return true;
        }
        catch (Exception e)
        {
            Console.WriteLine("Save inválido: " + e.Message);
            return false;
        }
    }
}
