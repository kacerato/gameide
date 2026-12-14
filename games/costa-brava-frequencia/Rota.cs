namespace FrequenciaPirata;

// A posição de cada telhado é o centro da superfície de pouso.
// A altura aumenta em direção ao céu. As distâncias estão em pixels lógicos.
public static class Rota
{
    public const float SegundoSalto = 215f;
    public const float VelocidadeDrone = 97f;
    public const float Corrida = 96f;
    public const float Gravidade = 546f;
    public const float Salto = 222f;
    public const int Frequencia = 973;

    public static readonly int[] Centro = new int[] { 80,182,287,168,78,185,289,414,305,199,98,206,319,412 };
    public static readonly int[] Altura = new int[] { 0,58,118,274,333,391,450,609,670,733,795,855,1015,1075 };
    public static readonly int[] Largura = new int[] { 142,81,118,120,85,103,111,112,86,108,83,117,112,120 };
    public static readonly int[] Origem = new int[] { 2,6,11 };
    public static readonly int[] Fim = new int[] { 3,7,12 };
    public static readonly int[] FotoX = new int[] { 401,182,312 };
    public static readonly int[] FotoY = new int[] { 201,546,944 };
    public static readonly string[] Prova = new string[] { "PLANTA DE DEMOLIÇÃO","CONTRATO DA VÉRTICE","ALVARÁ FALSO" };
    public static readonly int[] DiscoX = new int[] { 31,40,454,359 };
    public static readonly int[] DiscoY = new int[] { 31,372,647,1050 };
    public static readonly int[] AtalhoX = new int[] { 90,153,382 };
    public static readonly int[] AtalhoY = new int[] { 77,374,725 };
    public static readonly string[] Bairros = new string[] { "CINE CORAL","HOTEL ONDA","PONTA NORTE","RÁDIO LIVRE" };
}