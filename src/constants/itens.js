export const CURA_PADRAO = 45;
export const CURA_MAIOR = 90;
export const EFEITO_POCAO_FERRO = 10
export const EFEITO_POCAO_AGILIDADE = 30
export const EFEITO_POCAO_FURIA = 10

/** Tipos de efeito que um item pode aplicar durante a batalha. */
export const TIPOS_ITEM = Object.freeze({
    CURA: "cura",
    ATAQUE: "ataque",
    BUFF: "buff"
});

// Dano da magia de ataque: cresce com o nível do jogador (e ignora a defesa do inimigo).
// Fórmula: BASE + POR_NIVEL * nível. No nível 1 dá 35, igual ao valor antigo.
export const DANO_MAGIA_BASE = 27;
export const DANO_MAGIA_POR_NIVEL = 8;

export const ITENS = Object.freeze([
    Object.freeze({
        id: "magia-ataque",
        nome: "Magia de Ataque",
        descricao: `Causa ${DANO_MAGIA_BASE} + ${DANO_MAGIA_POR_NIVEL} × nível de dano direto no inimigo, ignorando completamente a defesa do alvo.`,
        sprite: "assets/sprites/magic-attack.png"
    }),
    
    Object.freeze({
        id: "porcao-agilidade",
        nome: "Poção de Agilidade",
        descricao: `Adiciona ${EFEITO_POCAO_AGILIDADE} de Velocidade na batalha, ampliando chances de esquiva e fuga.`,
        sprite : "assets/sprites/potion-speed.png"
    }),
    
    Object.freeze({
        id: "porcao-ferro",
        nome: "Poção de Ferro",
        descricao: `Concede ${EFEITO_POCAO_FERRO} de Força até o fim da batalha atual para golpes devastadores.`,
        sprite : "assets/sprites/potion-iron.png"
    }),

    Object.freeze({
        id: "porcao-cura",
        nome: "Poção de Cura",
        descricao: `Recupera +${CURA_PADRAO} pontos de vida.`,
        sprite : "assets/sprites/potion-hp.png"
    }),

    Object.freeze({
        id: "porcao-cura-maior",
        nome: "Poção de Cura Maior",
        descricao: `Recupera +${CURA_MAIOR} pontos de vida.`,
        sprite : "assets/sprites/potion-hp-big.png"
    }),

    Object.freeze({
        id: "porcao-furia",
        nome: "Poção de Fúria",
        descricao: `Concede +${EFEITO_POCAO_FURIA} de Força até o fim da batalha atual para golpes devastadores.`,
        sprite : "assets/sprites/potion-fury.png"
    })
]);
