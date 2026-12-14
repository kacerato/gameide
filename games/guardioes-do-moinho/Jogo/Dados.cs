using System;
using System.Collections.Generic;

namespace GuardioesDoMoinho;

/// <summary>espantalho-torre (data/torres.json); arrays por nível 1..3</summary>
public class TorreDef
{
    public string Id, Nome, Desc, Projetil;
    public int[] Custo = new int[3];
    public float[] Alcance = new float[3], Dano = new float[3], Cadencia = new float[3];
    public float[] Raio = new float[3], Atordoa = new float[3], Empurra = new float[3], Lentidao = new float[3];
    public bool Voadores;
    public float VelProjetil;
    public int Indice;
}

/// <summary>praga mecânica (data/inimigos.json)</summary>
public class InimigoDef
{
    public string Id, Nome, Desc, Filho;
    public float Vida, Vel;
    public int Farinha, Dano, Armadura, Divide;
    public bool Voa, Chefe, Congela;
}

public static class Dados
{
    public static List<TorreDef> Torres = new List<TorreDef>();
    public static Dictionary<string, InimigoDef> Inimigos = new Dictionary<string, InimigoDef>();
    public static Jv Ondas = Jv.Nulo;
    public static readonly string[] Mapas = { "primavera", "outono", "inverno" };

    static float[] Tres(Jv a, float padrao)
    {
        var r = new float[3];
        for (int i = 0; i < 3; i++) r[i] = a.EhNulo ? padrao : a.Em(Math.Min(i, a.Qtd - 1)).F(padrao);
        return r;
    }

    public static void Carregar()
    {
        Torres.Clear();
        Inimigos.Clear();
        var t = Arte.LerJson("data/torres.json");
        var ordem = t["ordem"];
        for (int i = 0; i < ordem.Qtd; i++)
        {
            string id = ordem.Em(i).S();
            var j = t[id];
            var d = new TorreDef();
            d.Id = id; d.Indice = i;
            d.Nome = j["nome"].S(id); d.Desc = j["desc"].S("");
            d.Projetil = j["projetil"].S("");
            var c = Tres(j["custo"], 50);
            for (int k = 0; k < 3; k++) d.Custo[k] = (int)c[k];
            d.Alcance = Tres(j["alcance"], 50); d.Dano = Tres(j["dano"], 5); d.Cadencia = Tres(j["cadencia"], 1);
            d.Raio = Tres(j["raio"], 0); d.Atordoa = Tres(j["atordoa"], 0); d.Empurra = Tres(j["empurra"], 0); d.Lentidao = Tres(j["lentidao"], 0);
            d.Voadores = j["voadores"].Bool(true);
            d.VelProjetil = j["velProjetil"].F(200);
            Torres.Add(d);
        }
        var e = Arte.LerJson("data/inimigos.json");
        foreach (var id in e.Chaves)
        {
            if (id.StartsWith("_")) continue;
            var j = e[id];
            var d = new InimigoDef();
            d.Id = id; d.Nome = j["nome"].S(id); d.Desc = j["desc"].S("");
            d.Vida = j["vida"].F(10); d.Vel = j["vel"].F(20);
            d.Farinha = j["farinha"].Int(3); d.Dano = j["dano"].Int(1); d.Armadura = j["armadura"].Int(0);
            d.Voa = j["voa"].Bool(false); d.Chefe = j["chefe"].Bool(false); d.Congela = j["congela"].Bool(false);
            d.Divide = j["divide"].Int(0); d.Filho = j["filho"].S("");
            Inimigos[id] = d;
        }
        Ondas = Arte.LerJson("data/ondas.json");
    }

    public static int IndiceMapa(string id) { return Array.IndexOf(Mapas, id); }

    public static string NomeMapa(string id)
    {
        if (id == "primavera") return "Campos da Primavera";
        if (id == "outono") return "Colheita de Outono";
        return "Geada do Inverno";
    }
}
