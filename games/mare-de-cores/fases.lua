-- Cada par de dígitos representa coluna e linha, ambas começando em 1.
-- Os extremos são os peixes. O caminho intermediário é uma dica possível.
-- Casas sem rota viram corais. O jogador pode desenhar outras soluções.
return {
    { nome="Prainha", lado=4, trilhas={
        "11 21 31 32", "41 42 43 44", "12 22 23 33", "13 14 24 34"
    }},
    { nome="Canal de areia", lado=4, tipos={5,1,6}, trilhas={
        "44 34 24 14 13", "41 42 43 33 23 22", "12 11 21 31 32"
    }},
    { nome="Jardim rosa", lado=5, tipos={1,3,4,2}, trilhas={
        "15 14 13 23 22", "12 11 21 31 32 42", "24 25 35 45 55 54",
        "41 51 52 53 43 44 34"
    }},
    { nome="Dois arcos", lado=5, tipos={6,4,2,5}, trilhas={
        "11 21 31 41", "51 52 42 32 33 23 13 12", "43 53 54 55 45 35 25", "34 24 14 15"
    }},
    { nome="Floresta de algas", lado=5, tipos={5,2,1,3,6}, trilhas={
        "11 12 13 14 15 25", "35 45 55 54 53 52 51 41",
        "44 43 42 32", "31 21 22 23", "24 34 33"
    }},
    { nome="Poço azul", lado=6, tipos={3,5,1,4,2}, trilhas={
        "16 15 14 13 12 11", "46 56 66 65 64 63 62 61", "55 54 44 34 35 36 26",
        "25 24 23 33 43 42", "53 52 51 41 31 21 22"
    }},
    { nome="Bancos de sal", lado=6, trilhas={
        "43 42 41 31 21", "11 12 13 14 15 16", "32 22 23 24", "34 35 25 26",
        "36 46 45 55 54 53 52 51", "56 66 65 64 63 62 61"
    }},
    { nome="Labirinto", lado=6, tipos={4,5,3,2,6,1}, trilhas={
        "66 65 64 63 62 61", "52 51 41", "54 55 56 46 36 26 16",
        "45 44 34 24 25", "43 33 32 31 21 11 12", "15 14 13 23 22"
    }},
    { nome="Grande recife", lado=6, tipos={1,2,4,3,5}, trilhas={
        "66 65 64 63 62 61 51 41 31 21", "11 12 22 32 42 52 53 54",
        "56 55 45 44 43", "13 23 33 34 35 25", "46 36 26 16 15 14 24"
    }}
}
