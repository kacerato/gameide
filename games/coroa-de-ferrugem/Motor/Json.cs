using System.Collections.Generic;
using System.Text;

namespace CoroaDeFerrugem;

public enum JsonKind { Null, Bool, Number, String, Array, Object }

/// <summary>
/// Valor JSON mínimo, escrito à mão para rodar igual no .NET e no preview web da IDE
/// (sem System.Text.Json). Lê os .tilemap.json, .scene.json, sprites.json e o save.
/// </summary>
public class JsonValue
{
    public static readonly JsonValue Null = new JsonValue(JsonKind.Null);

    public JsonKind Kind;
    public double Number;
    public string Text = "";
    public bool Flag;
    public List<JsonValue> Items;
    public Dictionary<string, JsonValue> Fields;
    public List<string> Keys;

    public JsonValue(JsonKind kind)
    {
        Kind = kind;
        if (kind == JsonKind.Array) Items = new List<JsonValue>();
        if (kind == JsonKind.Object) { Fields = new Dictionary<string, JsonValue>(); Keys = new List<string>(); }
    }

    public static JsonValue Num(double v) { var j = new JsonValue(JsonKind.Number); j.Number = v; return j; }
    public static JsonValue Str(string v) { var j = new JsonValue(JsonKind.String); j.Text = v ?? ""; return j; }
    public static JsonValue Bool(bool v) { var j = new JsonValue(JsonKind.Bool); j.Flag = v; return j; }
    public static JsonValue Arr() { return new JsonValue(JsonKind.Array); }
    public static JsonValue Obj() { return new JsonValue(JsonKind.Object); }

    public bool IsNull => Kind == JsonKind.Null;
    public int Count => Kind == JsonKind.Array ? Items.Count : Kind == JsonKind.Object ? Keys.Count : 0;

    public bool Has(string key) { return Kind == JsonKind.Object && Fields.ContainsKey(key); }

    public JsonValue Get(string key)
    {
        if (Kind != JsonKind.Object) return Null;
        JsonValue v;
        if (Fields.TryGetValue(key, out v)) return v;
        return Null;
    }

    public JsonValue At(int i)
    {
        if (Kind != JsonKind.Array || i < 0 || i >= Items.Count) return Null;
        return Items[i];
    }

    public void Set(string key, JsonValue v)
    {
        if (!Fields.ContainsKey(key)) Keys.Add(key);
        Fields[key] = v;
    }

    public void Add(JsonValue v) { Items.Add(v); }

    public int AsInt(int def = 0)
    {
        if (Kind == JsonKind.Number) return (int)System.Math.Round(Number);
        if (Kind == JsonKind.Bool) return Flag ? 1 : 0;
        if (Kind == JsonKind.String) { double d; if (Json.TryNumber(Text, out d)) return (int)d; }
        return def;
    }

    public float AsFloat(float def = 0f)
    {
        if (Kind == JsonKind.Number) return (float)Number;
        if (Kind == JsonKind.String) { double d; if (Json.TryNumber(Text, out d)) return (float)d; }
        return def;
    }

    public string AsString(string def = "")
    {
        if (Kind == JsonKind.String) return Text;
        if (Kind == JsonKind.Number) return Json.FormatNumber(Number);
        if (Kind == JsonKind.Bool) return Flag ? "true" : "false";
        return def;
    }

    public bool AsBool(bool def = false)
    {
        if (Kind == JsonKind.Bool) return Flag;
        if (Kind == JsonKind.Number) return Number != 0;
        if (Kind == JsonKind.String) return Text == "true" || Text == "sim" || Text == "1";
        return def;
    }
}

public static class Json
{
    const string Digits = "0123456789";

    public static JsonValue Parse(string s)
    {
        int i = 0;
        var v = ParseValue(s, ref i);
        return v;
    }

    static void SkipWs(string s, ref int i)
    {
        while (i < s.Length)
        {
            var c = s[i];
            if (c == ' ' || c == '\n' || c == '\r' || c == '\t') i++;
            else break;
        }
    }

    static JsonValue ParseValue(string s, ref int i)
    {
        SkipWs(s, ref i);
        if (i >= s.Length) return JsonValue.Null;
        var c = s[i];
        if (c == '{')
        {
            var o = JsonValue.Obj();
            i++;
            SkipWs(s, ref i);
            if (i < s.Length && s[i] == '}') { i++; return o; }
            while (i < s.Length)
            {
                SkipWs(s, ref i);
                string key = ParseString(s, ref i);
                SkipWs(s, ref i);
                i++; // ':'
                var val = ParseValue(s, ref i);
                o.Set(key, val);
                SkipWs(s, ref i);
                if (i < s.Length && s[i] == ',') { i++; continue; }
                i++; // '}'
                break;
            }
            return o;
        }
        if (c == '[')
        {
            var a = JsonValue.Arr();
            i++;
            SkipWs(s, ref i);
            if (i < s.Length && s[i] == ']') { i++; return a; }
            while (i < s.Length)
            {
                a.Add(ParseValue(s, ref i));
                SkipWs(s, ref i);
                if (i < s.Length && s[i] == ',') { i++; continue; }
                i++; // ']'
                break;
            }
            return a;
        }
        if (c == '"') return JsonValue.Str(ParseString(s, ref i));
        if (c == 't') { i += 4; return JsonValue.Bool(true); }
        if (c == 'f') { i += 5; return JsonValue.Bool(false); }
        if (c == 'n') { i += 4; return JsonValue.Null; }
        int start = i;
        while (i < s.Length)
        {
            var d = s[i];
            if (d == ',' || d == ']' || d == '}' || d == ' ' || d == '\n' || d == '\r' || d == '\t') break;
            i++;
        }
        double num;
        TryNumber(s.Substring(start, i - start), out num);
        return JsonValue.Num(num);
    }

    static string ParseString(string s, ref int i)
    {
        i++; // abre aspas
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
                    for (int k = 1; k <= 4; k++) code = code * 16 + HexDigit(s[i + k]);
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

    static int HexDigit(char c)
    {
        int d = "0123456789abcdef".IndexOf(c);
        if (d < 0) d = "0123456789ABCDEF".IndexOf(c);
        return d < 0 ? 0 : d;
    }

    /// <summary>número no formato JSON, independente da cultura do sistema</summary>
    public static bool TryNumber(string t, out double value)
    {
        value = 0;
        if (t == null || t.Length == 0) return false;
        int i = 0;
        bool neg = false;
        if (t[0] == '-') { neg = true; i = 1; }
        else if (t[0] == '+') i = 1;
        double v = 0;
        bool any = false;
        while (i < t.Length && Digits.IndexOf(t[i]) >= 0) { v = v * 10 + Digits.IndexOf(t[i]); i++; any = true; }
        if (i < t.Length && t[i] == '.')
        {
            i++;
            double scale = 0.1;
            while (i < t.Length && Digits.IndexOf(t[i]) >= 0) { v += Digits.IndexOf(t[i]) * scale; scale *= 0.1; i++; any = true; }
        }
        if (i < t.Length && (t[i] == 'e' || t[i] == 'E'))
        {
            i++;
            bool eneg = false;
            if (i < t.Length && (t[i] == '-' || t[i] == '+')) { eneg = t[i] == '-'; i++; }
            int ex = 0;
            while (i < t.Length && Digits.IndexOf(t[i]) >= 0) { ex = ex * 10 + Digits.IndexOf(t[i]); i++; }
            v *= System.Math.Pow(10, eneg ? -ex : ex);
        }
        if (!any) return false;
        value = neg ? -v : v;
        return true;
    }

    public static string FormatNumber(double v)
    {
        if (v == System.Math.Floor(v) && System.Math.Abs(v) < 1e9) return ((long)v).ToString();
        long whole = (long)System.Math.Floor(System.Math.Abs(v) * 1000 + 0.5);
        string s = (whole / 1000).ToString() + "." + (whole % 1000).ToString().PadLeft(3, '0');
        while (s.EndsWith("0")) s = s.Substring(0, s.Length - 1);
        if (s.EndsWith(".")) s = s.Substring(0, s.Length - 1);
        return (v < 0 ? "-" : "") + s;
    }

    public static string Write(JsonValue v)
    {
        var sb = new StringBuilder();
        WriteTo(sb, v);
        return sb.ToString();
    }

    static void WriteTo(StringBuilder sb, JsonValue v)
    {
        switch (v.Kind)
        {
            case JsonKind.Null: sb.Append("null"); break;
            case JsonKind.Bool: sb.Append(v.Flag ? "true" : "false"); break;
            case JsonKind.Number: sb.Append(FormatNumber(v.Number)); break;
            case JsonKind.String: WriteString(sb, v.Text); break;
            case JsonKind.Array:
                sb.Append("[");
                for (int i = 0; i < v.Items.Count; i++) { if (i > 0) sb.Append(","); WriteTo(sb, v.Items[i]); }
                sb.Append("]");
                break;
            case JsonKind.Object:
                sb.Append("{");
                for (int i = 0; i < v.Keys.Count; i++)
                {
                    if (i > 0) sb.Append(",");
                    WriteString(sb, v.Keys[i]);
                    sb.Append(":");
                    WriteTo(sb, v.Fields[v.Keys[i]]);
                }
                sb.Append("}");
                break;
        }
    }

    static void WriteString(StringBuilder sb, string s)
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
