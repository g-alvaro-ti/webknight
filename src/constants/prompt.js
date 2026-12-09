export const CELULAS_MAPA = Object.freeze({
    PISO: 0,
    SAIDA: 1,
    PAREDE: 2,
    INIMIGO: 3,
    JOGADOR: 4
});

export const REGIOES = Object.freeze({
    FLORESTA: "Floresta",
    CIDADE: "Cidade",
    RUINA: "Ruina",
    MONTANHA: "Montanha"
});

export const LISTA_REGIOES = Object.freeze(Object.values(REGIOES));

export const CONFIG_GEMINI = Object.freeze({
    URL_BASE: "https://generativelanguage.googleapis.com/v1beta/models",
    MODELOS: Object.freeze([
        "gemini-3.5-flash-lite",
        "gemini-3.1-flash-lite",
        "gemini-3.6-flash",
        "gemini-3-flash-preview",
        "gemini-3.8-flash"
    ]),
    TIMEOUT_MAPA_MS: 15000, // Tempo máximo de espera pela API; passou disso, usa o fallback.
    TIMEOUT_NARRATIVA_MS: 15000, // Tempo máximo de espera pela API; passou disso, usa o fallback.
    TEMPERATURA_NARRATIVA: 0.9
});

// Textos de abertura padrão, usados quando a história não é gerada pelo Gemini
export const NARRATIVAS_PADRAO = Object.freeze({
    [REGIOES.FLORESTA]: "Você acordou em uma FLORESTA escura, sem saber como chegou ali. Ao seu redor, você vê árvores altas e sombras misteriosas. De repente, você ouve um rugido distante e percebe que não está sozinho.",
    [REGIOES.CIDADE]: "Você desperta no meio de uma CIDADE abandonada. Prédios em silêncio, ruas vazias e olhos que você sente observando por trás das janelas. Algo se move no fim da avenida.",
    [REGIOES.RUINA]: "Você caminha por RUÍNAS de pedra rachadas pelo tempo. Ecos de um império esquecido cercam o caminho, e o barulho de passos que não são os seus chega de dentro das cavernas.",
    [REGIOES.MONTANHA]: "O vento gélido da MONTANHA corta seu rosto enquanto você escala o caminho estreito. Abaixo, o abismo. Acima, criaturas se movem entre as rochas, esperando um passo em falso seu."
});

// Modelos de mapa padrão para cada cenário (fallback caso não haja chave de API ou conexão)
export const MAPAS_PADRAO = Object.freeze({
    [REGIOES.FLORESTA]: Object.freeze([
        [
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,4,0,2,2,0,0,0,0,2,2,0,3,0,0],
            [0,0,0,2,2,0,2,2,0,2,2,0,0,0,0],
            [0,0,0,0,0,0,2,2,0,0,0,0,0,0,0],
            [0,2,2,0,0,0,0,0,0,0,0,2,2,0,0],
            [0,2,2,0,3,0,0,0,0,0,0,2,2,0,0],
            [0,0,0,0,0,0,2,2,0,0,0,0,0,0,0],
            [0,0,0,2,2,0,2,2,0,2,2,0,0,0,0],
            [0,3,0,2,2,0,0,0,0,2,2,0,1,0,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
        ],
        [
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,0,0,0,2,0,3,0,0,0,2,0,0,1,0],
            [0,0,2,0,2,0,2,2,0,0,2,0,2,0,0],
            [0,0,2,0,0,0,0,0,0,2,2,0,2,0,0],
            [0,3,0,0,2,2,0,3,0,0,0,0,0,0,0],
            [0,0,2,0,2,2,0,0,0,2,0,2,2,0,0],
            [0,0,2,0,0,0,0,2,0,2,0,0,3,0,0],
            [0,0,0,2,2,0,0,2,0,0,0,2,0,0,0],
            [0,4,0,0,0,0,3,0,0,2,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
        ]
    ]),

    [REGIOES.CIDADE]: Object.freeze([
        [
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,0,0,2,0,0,0,2,0,0,0,2,0,1,0],
            [0,3,0,2,0,3,0,2,0,0,0,2,0,0,0],
            [0,0,0,0,0,0,0,0,0,2,0,0,0,0,0],
            [0,2,2,0,2,2,0,0,0,2,2,0,2,2,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,2,0,0,0,2,2,0,2,2,0,0,0,2,0],
            [0,2,0,3,0,0,0,0,0,0,0,3,0,2,0],
            [0,4,0,2,0,0,0,2,0,0,0,2,0,0,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
        ],
        [
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,4,0,0,0,2,0,0,0,2,0,3,0,0,0],
            [0,0,2,2,0,2,0,3,0,2,0,2,2,0,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,0,2,0,2,0,2,2,2,0,2,0,2,0,0],
            [0,3,2,0,2,0,0,0,0,0,2,0,2,3,0],
            [0,0,0,0,0,0,2,0,2,0,0,0,0,0,0],
            [0,2,2,0,3,0,2,0,2,0,3,0,2,2,0],
            [0,0,0,0,2,0,0,0,0,0,2,0,0,1,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
        ]
    ]),

    [REGIOES.RUINA]: Object.freeze([
        [
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,0,0,2,2,0,0,0,0,2,2,0,4,0,0],
            [0,3,0,2,2,0,2,2,0,2,2,0,0,0,0],
            [0,0,0,0,0,0,2,2,0,0,0,0,0,0,0],
            [0,2,2,0,0,0,0,0,0,0,0,2,2,0,0],
            [0,2,2,0,0,0,3,0,0,0,0,2,2,0,0],
            [0,0,0,0,0,0,2,2,0,0,0,0,0,0,0],
            [0,0,0,2,2,0,2,2,0,2,2,0,3,0,0],
            [0,1,0,2,2,0,0,0,0,2,2,0,0,0,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
        ],
        [
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,1,0,0,2,0,0,3,0,0,2,0,0,0,0],
            [0,0,2,0,2,0,2,2,2,0,2,0,2,3,0],
            [0,0,2,0,0,0,0,0,0,0,0,0,2,0,0],
            [0,0,0,0,2,2,0,3,0,2,2,0,0,0,0],
            [0,3,2,0,2,2,0,0,0,2,2,0,2,0,0],
            [0,0,2,0,0,0,0,2,0,0,0,0,2,0,0],
            [0,0,0,2,2,0,2,2,2,0,2,2,0,0,0],
            [0,0,3,0,0,0,0,0,0,0,0,0,0,4,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
        ]
    ]),

    [REGIOES.MONTANHA]: Object.freeze([
        [
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,1,0,0,0,2,0,0,0,2,0,0,0,0,0],
            [0,0,0,2,0,2,0,3,0,2,0,2,0,0,0],
            [0,2,0,2,0,0,0,0,0,0,0,2,0,2,0],
            [0,0,0,0,0,2,2,0,2,2,0,0,0,0,0],
            [0,0,3,0,0,2,2,0,2,2,0,0,3,0,0],
            [0,2,0,2,0,0,0,0,0,0,0,2,0,2,0],
            [0,0,0,2,0,2,0,0,0,2,0,2,0,0,0],
            [0,0,0,0,0,2,0,0,0,2,0,0,0,4,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
        ],
        [
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,4,0,0,2,0,0,0,0,0,2,0,0,3,0],
            [0,0,2,0,2,0,2,3,2,0,2,0,2,0,0],
            [0,0,2,0,0,0,2,0,2,0,0,0,2,0,0],
            [0,3,0,0,2,0,0,0,0,0,2,0,0,0,0],
            [0,0,2,2,0,0,2,0,2,0,0,2,2,0,0],
            [0,0,0,0,0,2,2,0,2,2,0,0,0,3,0],
            [0,2,0,2,0,0,0,0,0,0,0,2,0,2,0],
            [0,0,0,2,0,2,0,3,0,2,0,2,0,1,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
        ]
    ])
});