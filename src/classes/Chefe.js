import { Inimigo } from "./Inimigo.js";

// Status base de cada chefe, antes do ajuste de dificuldade.
// Valores para balancear com o jogador (referência: STATUS_JOGADOR tem vida 80, força 18, defesa 10).
export const CHEFES_POR_REGIAO = Object.freeze({
    Floresta: Object.freeze({ nome: "Guardião da Floresta", vida: 200, forca: 22, defesa: 12, velocidade: 10 }),
    Cidade:   Object.freeze({ nome: "Rei dos Becos",        vida: 220, forca: 24, defesa: 11, velocidade: 12 }),
    Ruina:    Object.freeze({ nome: "Lich das Ruínas",      vida: 190, forca: 26, defesa: 10, velocidade: 10 }),
    Montanha: Object.freeze({ nome: "Dragão de Gelo",       vida: 240, forca: 24, defesa: 14, velocidade: 8 })
});

// A cada chefe já derrotado, o próximo fica 25% mais forte.
const AUMENTO_POR_CHEFE = 0.25;

// Experiência base dada ao derrotar o chefe (bem acima da de um inimigo comum).
const XP_BASE_CHEFE = 120;

/** Chefe de fim de fase: um Inimigo muito mais forte, que dá mais experiência e não permite fuga. */
export class Chefe extends Inimigo {
    /**
     * @param {string} regiao - Região do cenário (Floresta, Cidade, Ruina, Montanha). Define nome e status base.
     * @param {number} chefesDerrotados - Quantos chefes o jogador já derrotou (aumenta a dificuldade).
     */
    constructor(regiao, chefesDerrotados = 0) {
        const base = CHEFES_POR_REGIAO[regiao] ?? CHEFES_POR_REGIAO.Floresta;
        const escala = 1 + AUMENTO_POR_CHEFE * chefesDerrotados;

        super(
            base.nome,
            Math.round(base.vida * escala),
            Math.round(base.forca * escala),
            Math.round(base.defesa * escala),
            base.velocidade,
            "chefe",
            Math.round(XP_BASE_CHEFE * escala)
        );

        this.regiao = regiao;
    }

    // Usado pela batalha: chefe não permite fuga e dá recompensa maior.
    get ehChefe() {
        return true;
    }
}