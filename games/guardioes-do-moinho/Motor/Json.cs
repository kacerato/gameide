using System.Collections.Generic;
using System.Text;

namespace GuardioesDoMoinho;

public enum JsonTipo { Nulo, Bool, Numero, Texto, Lista, Objeto }

/// <summary>
/// JSON mínimo escrito à mão: roda igual no .NET, no Android e no preview web da IDE
/// (o interpretador de C# do preview não tem System.Text.Json). Lê mapas, partículas, ondas e o save.
/// </summary>
public class Jv
{
    public static readonly Jv Nulo = new Jv(JsonTipo.Nulo);

    public JsonTipo Tipo;
    public double Num;
    public string Txt = "";
    public bool Sim;
    public List<Jv> Itens;
    public Dictionary<string, Jv> Campos;
    public List<string> Chaves;

    public Jv(JsonTipo tipo)
    {
        Tipo = tipo;
        if (tipo == JsonTipo.Lista) Itens = new List<Jv>();
        if (tipo == JsonTipo.Objeto) { Campos = new Dictionary<string, Jv>(); Chaves = new List<string>(); }
    }

    public static Jv N(double v) { var j = new Jv(JsonTipo.Numero); j.Num = v; return j; }
    public static Jv T(string v) { var j = new Jv(JsonTipo.Texto); j.Txt = v ?? ""; return j; }
    public static Jv B(bool v) { var j = new Jv(JsonTipo.Bool); j.Sim = v; return j; }
    public static Jv Lista() { return new Jv(JsonTipo.Lista); }
    public static Jv Obj() { return new Jv(JsonTipo.Objeto); }

    public bool EhNulo { get { return Tipo == JsonTipo.Nulo; } }
    public int Qtd { get { return Tipo == JsonTipo.Lista ? Itens.Count : Tipo == JsonTipo.Objeto ? Chaves.Count : 0; } }
    public bool Tem(string k) { return Tipo == JsonTipo.Objeto && Campos.ContainsKey(k); }

    public Jv this[string k]
    {
        get
        {
            if (Tipo != JsonTipo.Objeto) return Nulo;
            Jv v;
            if (Campos.TryGetValue(k, out v)) return v;
            return Nulo;
        }
    }

    public Jv Em(int i)
    {
        if (Tipo != JsonTipo.Lista || i < 0 || i >= Itens.Count) return Nulo;
        return Itens[i];
    }

    public void Por(string k, Jv v)
    {
        if (!Campos.ContainsKey(k)) Chaves.Add(k);
        Campos[k] = v;
    }

    public void Add(Jv v) { Itens.Add(v); }

    public int Int(int padrao = 0)
    {
        if (Tipo == JsonTipo.Numero) return (int)System.Math.Round(Num);
        if (Tipo == JsonTipo.Bool) return Sim ? 1 : 0;
        if (Tipo == JsonTipo.Texto) { double d; if (Json.Numero(Txt, out d)) return (int)d; }
        return padrao;
    }

    public float F(float padrao = 0f)
    {
        if (Tipo == JsonTipo.Numero) return (float)Num;
        if (Tipo == JsonTipo.Texto) { double d; if (Json.Numero(Txt, out d)) return (float)d; }
        return padrao;
    }

    public string S(string padrao = "")
    {
        if (Tipo == JsonTipo.Texto) return Txt;
        if (Tipo == JsonTipo.Numero) return Json.FormatarNumero(Num);
        if (Tipo == JsonTipo.Bool) return Sim ? "true" : "false";
        return padrao;
    }

    public bool Bool(bool padrao = false)
    {
        if (Tipo == JsonTipo.Bool) return Sim;
        if (Tipo == JsonTipo.Numero) return Num != 0;
        if (Tipo == JsonTipo.Texto) return Txt == "true" || Txt == "sim" || Txt == "1";
        return padrao;
    }
}

public static class Json
{
    const string Digitos = "0123456789";

    public static Jv Ler(string s)
    {
        int i = 0;
        return Valor(s, ref i);
    }

    static void Espacos(string s, ref int i)
    {
        while (i < s.Length)
        {
            var c = s[i];
            if (c == ' ' || c == '\n' || c == '\r' || c == '\t') i++;
            else break;
        }
    }

    static Jv Valor(string s, ref int i)
    {
        Espacos(s, ref i);
        if (i >= s.Length) return Jv.Nulo;
        var c = s[i];
        if (c == '{')
        {
            var o = Jv.Obj();
            i++;
            Espacos(s, ref i);
            if (i < s.Length && s[i] == '}') { i++; return o; }
            while (i < s.Length)
            {
                Espacos(s, ref i);
                string k = Texto(s, ref i);
                Espacos(s, ref i);
                i++;
                o.Por(k, Valor(s, ref i));
                Espacos(s, ref i);
                if (i < s.Length && s[i] == ',') { i++; continue; }
                i++;
                break;
            }
            return o;
        }
        if (c == '[')
        {
            var a = Jv.Lista();
            i++;
            Espacos(s, ref i);
            if (i < s.Length && s[i] == ']') { i++; return a; }
            while (i < s.Length)
            {
                a.Add(Valor(s, ref i));
                Espacos(s, ref i);
                if (i < s.Length && s[i] == ',') { i++; continue; }
                i++;
                break;
            }
            return a;
        }
        if (c == '"') return Jv.T(Texto(s, ref i));
        if (c == 't') { i += 4; return Jv.B(true); }
        if (c == 'f') { i += 5; return Jv.B(false); }
        if (c == 'n') { i += 4; return Jv.Nulo; }
        int ini = i;
        while (i < s.Length)
        {
            var d = s[i];
            if (d == ',' || d == ']' || d == '}' || d == ' ' || d == '\n' || d == '\r' || d == '\t') break;
            i++;
        }
        double n;
        Numero(s.Substring(ini, i - ini), out n);
        return Jv.N(n);
    }

    static string Texto(string s, ref int i)
    {
        i++;
        var sb = new StringBuilder();
        while (i < s.Length)
        {
            var c = s[i];
            if (c == '"') { i++; break; }
            if (c == '\\')
            {
                i++;
                var e = s[i];
                if (e == 'n') sb.Append('\n');
                else if (e == 't') sb.Append('\t');
                else if (e == 'r') { }
                else if (e == 'u')
                {
                    int code = 0;
                    for (int k = 1; k <= 4; k++) code = code * 16 + Hex(s[i + k]);
                    sb.Append((char)code);
                    i += 4;
                }
                else sb.Append(e);
                i++;
                continue;
            }
            sb.Append(c);
            i++;
        }
        return sb.ToString();
    }

    static int Hex(char c)
    {
        int d = "0123456789abcdef".IndexOf(c);
        if (d < 0) d = "0123456789ABCDEF".IndexOf(c);
        return d < 0 ? 0 : d;
    }

    /// <summary>número em formato JSON, sem depender da cultura do sistema (vírgula decimal no pt-BR)</summary>
    public static bool Numero(string t, out double valor)
    {
        valor = 0;
        if (t == null || t.Length == 0) return false;
        int i = 0;
        bool neg = false;
        if (t[0] == '-') { neg = true; i = 1; }
        else if (t[0] == '+') i = 1;
        double v = 0;
        bool algum = false;
        while (i < t.Length && Digitos.IndexOf(t[i]) >= 0) { v = v * 10 + Digitos.IndexOf(t[i]); i++; algum = true; }
        if (i < t.Length && t[i] == '.')
        {
            i++;
            double esc = 0.1;
            while (i < t.Length && Digitos.IndexOf(t[i]) >= 0) { v += Digitos.IndexOf(t[i]) * esc; esc *= 0.1; i++; algum = true; }
        }
        if (i < t.Length && (t[i] == 'e' || t[i] == 'E'))
        {
            i++;
            bool en = false;
            if (i < t.Length && (t[i] == '-' || t[i] == '+')) { en = t[i] == '-'; i++; }
            int ex = 0;
            while (i < t.Length && Digitos.IndexOf(t[i]) >= 0) { ex = ex * 10 + Digitos.IndexOf(t[i]); i++; }
            v *= System.Math.Pow(10, en ? -ex : ex);
        }
        if (!algum) return false;
        valor = neg ? -v : v;
        return true;
    }

    public static string FormatarNumero(double v)
    {
        if (v == System.Math.Floor(v) && System.Math.Abs(v) < 1e9) return ((long)v).ToString();
        long inteiro = (long)System.Math.Floor(System.Math.Abs(v) * 1000 + 0.5);
        string s = (inteiro / 1000).ToString() + "." + (inteiro % 1000).ToString().PadLeft(3, '0');
        while (s.EndsWith("0")) s = s.Substring(0, s.Length - 1);
        if (s.EndsWith(".")) s = s.Substring(0, s.Length - 1);
        return (v < 0 ? "-" : "") + s;
    }

    public static string Escrever(Jv v)
    {
        var sb = new StringBuilder();
        Escrever(sb, v);
        return sb.ToString();
    }

    static void Escrever(StringBuilder sb, Jv v)
    {
        switch (v.Tipo)
        {
            case JsonTipo.Nulo: sb.Append("null"); break;
            case JsonTipo.Bool: sb.Append(v.Sim ? "true" : "false"); break;
            case JsonTipo.Numero: sb.Append(FormatarNumero(v.Num)); break;
            case JsonTipo.Texto: Aspas(sb, v.Txt); break;
            case JsonTipo.Lista:
                sb.Append("[");
                for (int i = 0; i < v.Itens.Count; i++) { if (i > 0) sb.Append(","); Escrever(sb, v.Itens[i]); }
                sb.Append("]");
                break;
            case JsonTipo.Objeto:
                sb.Append("{");
                for (int i = 0; i < v.Chaves.Count; i++)
                {
                    if (i > 0) sb.Append(",");
                    Aspas(sb, v.Chaves[i]);
                    sb.Append(":");
                    Escrever(sb, v.Campos[v.Chaves[i]]);
                }
                sb.Append("}");
                break;
        }
    }

    static void Aspas(StringBuilder sb, string s)
    {
        sb.Append("\"");
        for (int i = 0; i < s.Length; i++)
        {
            var c = s[i];
            if (c == '"') sb.Append("\\\"");
            else if (c == '\\') sb.Append("\\\\");
            else if (c == '\n') sb.Append("\\n");
            else sb.Append(c);
        }
        sb.Append("\"");
    }
}
