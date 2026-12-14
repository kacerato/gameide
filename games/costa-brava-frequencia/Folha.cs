using System;
using System.Collections.Generic;
using System.IO;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace FrequenciaPirata;

// Lê os dois formatos editados pelos painéis Atlas e Animação da GameIDE.
public class Folha
{
    public Texture2D Textura;
    Dictionary<string, Rectangle[]> quadros = new Dictionary<string, Rectangle[]>();
    Dictionary<string, float> ritmos = new Dictionary<string, float>();
    Dictionary<string, string> modos = new Dictionary<string, string>();

    static JsonValue Ler(string caminho)
    {
        using var arquivo = TitleContainer.OpenStream(caminho);
        using var leitor = new StreamReader(arquivo);
        return Json.Parse(leitor.ReadToEnd());
    }

    public Folha(GraphicsDevice gpu, string nome)
    {
        var anim = Ler("Content/" + nome + ".anim.json");
        var atlas = Ler(anim.Get("atlas").Text);
        using var arquivo = TitleContainer.OpenStream(atlas.Get("image").Text);
        Textura = Texture2D.FromStream(gpu, arquivo);
        var caixas = new Dictionary<string, Rectangle>();
        foreach (var q in atlas.Get("frames").Items)
        {
            caixas[q.Get("name").Text] = new Rectangle(q.Get("x").AsInt(), q.Get("y").AsInt(),
                                                       q.Get("w").AsInt(), q.Get("h").AsInt());
        }
        foreach (var c in anim.Get("clips").Items)
        {
            string id = c.Get("name").Text;
            var lista = c.Get("frames");
            var ciclo = new Rectangle[lista.Count];
            for (int i = 0; i < ciclo.Length; i++) ciclo[i] = caixas[lista.At(i).Text];
            if (ciclo.Length == 0) throw new InvalidDataException("Clipe sem quadros em " + nome + ".anim.json");
            quadros[id] = ciclo;
            ritmos[id] = c.Get("fps").AsFloat();
            modos[id] = c.Get("mode").Text;
        }
    }

    public static int Indice(int quadro, int total, string modo)
    {
        if (total < 2) return 0;
        if (modo == "once") return Math.Min(quadro, total - 1);
        if (modo == "pingpong")
        {
            int periodo = 2 * total - 2;
            int passo = quadro % periodo;
            return passo < total ? passo : periodo - passo;
        }
        return quadro % total;
    }

    public Rectangle Quadro(string id, float t)
    {
        var ciclo = quadros[id];
        return ciclo[Indice((int)(t * ritmos[id]), ciclo.Length, modos[id])];
    }
}

