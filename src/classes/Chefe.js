import { Inimigo } from "./Inimigo.js";
import { MULT_DANO_ESPECIAL } from "../constants/batalha.js";

// Status base de cada chefe, antes do ajuste de dificuldade.
export const CHEFES_POR_REGIAO = Object.freeze({
    Floresta: Object.freeze({ nome: "General da Floresta", vida: 100, forca: 16, defesa: 8,  velocidade: 18 }),
    Cidade:   Object.freeze({ nome: "Terror dos Escombros",        vida: 105, forca: 16, defesa: 9,  velocidade: 16 }),
    Ruina:    Object.freeze({ nome: "Lich das Ruínas",      vida: 95,  forca: 17, defesa: 7,  velocidade: 22 }),
    Montanha: Object.freeze({ nome: "Soberano da Neve",       vida: 105, forca: 17, defesa: 8,  velocidade: 20 })
});

const SPRITE_CHEFE_POR_REGIAO = Object.freeze({
    Floresta: "orc-idle",
    Cidade:   "troll-idle",
    Ruina:    "monster-idle",
    Montanha: "demon-idle"
});

// Experiência base dada ao derrotar o chefe (bem acima da de um inimigo comum).
const XP_BASE_CHEFE = 150;

// Sprite do chefe na batalha e no mapa (o mesmo da região, igual ao dos inimigos comuns).
const CLASSE_SPRITE_POR_REGIAO = Object.freeze({
    Floresta: "orc-idle",
    Cidade:   "troll-idle",
    Ruina:    "monster-idle",
    Montanha: "demon-idle"
});

const ESPECIAL_POR_REGIAO = Object.freeze({
    Floresta: "Fúria da Floresta",
    Cidade:   "Golpe Traiçoeiro",
    Ruina:    "Maldição Arcana",
    Montanha: "Sopro Gélido"
});

/** Chefe de fim de fase: um Inimigo muito mais forte, que dá mais experiência e não permite fuga. */
export class Chefe extends Inimigo {
    /**
     * @param {string} regiao - Região do cenário (Floresta, Cidade, Ruina, Montanha). Define nome e status base.
     * @param {number} chefesDerrotados - Quantos chefes o jogador já derrotou (aumenta a dificuldade).
     */
    constructor(regiao, chefesDerrotados = 0) {
        const base = CHEFES_POR_REGIAO[regiao] ?? CHEFES_POR_REGIAO.Floresta;

        super(
            base.nome,
            base.vida,
            base.forca,
            base.defesa,
            base.velocidade,
            "chefe",
            XP_BASE_CHEFE
        );

        this.aplicarEscalaChefes(chefesDerrotados);
        this.regiao = regiao;
        this.classeSprite = SPRITE_CHEFE_POR_REGIAO[regiao] ?? SPRITE_CHEFE_POR_REGIAO.Floresta;
        this.regiao = regiao;
        this.classeSprite = CLASSE_SPRITE_POR_REGIAO[regiao] ?? "demon-idle";
    }

    // Usado pela batalha: chefe não permite fuga e dá recompensa maior.
    get ehChefe() {
        return true;
    }
    
    get nomeEspecial() {
        return ESPECIAL_POR_REGIAO[this.regiao] ?? "Golpe Devastador";
    }

    // Dano do ataque especial: força x multiplicador, ignorando a defesa do alvo.
    calcularDanoEspecial() {
        return Math.round(this.forca * MULT_DANO_ESPECIAL);
    }
}