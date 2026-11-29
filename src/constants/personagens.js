export const STATUS_JOGADOR = Object.freeze({
    nome: "Aventureiro",
    vida: 80,
    forca: 18,
    defesa: 10,
    velocidade: 1,
    nivel: 1
});

export const STATUS_INIMIGO = Object.freeze({
    VORAX: Object.freeze({
        nome: "Vorax",
        sprite: "../assets/sprites/Vorax_A_Idle1.png",
        descricao: "Engolidor de cavaleiros",
        vida: 80,
        forca: 15,
        ataque: 7,
        defesa: 8
    }),
    
    TRIGON: Object.freeze({
        nome: "Trigon",
        sprite: "../assets/sprites/Trigon_A_Idle1.png",
        descricao: "Demônio da noite",
        vida: 60,
        forca: 10,
        ataque: 8,
        defesa: 7
    })
});