import { Personagem } from "./Personagem.js";

// A cada chefe já derrotado, inimigos e novos chefes ficam 25% mais fortes.
export const AUMENTO_POR_CHEFE = 0.35;

/** Classe inimigo que representa os oponentes do jogador no mapa. */
export class Inimigo extends Personagem {    

    #experiencia_dropada;

    constructor(nome, vida, forca, defesa, velocidade, tipo, experiencia_dropada) {
        super(nome, vida, forca, defesa, velocidade);
        this.tipo = tipo;
        this.#experiencia_dropada = experiencia_dropada;
    }

    get experiencia_dropada() {
        return this.#experiencia_dropada;
    }

    get xpRecompensa() {
        return this.#experiencia_dropada;
    }

    /**
     * Escala vida, força, defesa e XP do inimigo conforme a quantidade de chefes derrotados.
     *
     * @param {number} [chefesDerrotados=0] - Quantos chefes o jogador já derrotou.
     * @returns {this} A própria instância, para encadeamento.
     */
    aplicarEscalaChefes(chefesDerrotados = 0) {
        if (!Number.isFinite(chefesDerrotados) || chefesDerrotados <= 0) return this;

        const escala = 1 + AUMENTO_POR_CHEFE * chefesDerrotados;
        this.vidaMax = Math.round(this.vidaMax * escala);
        this.vida = this.vidaMax;
        this.forca = Math.round(this.forca * escala);
        this.defesa = Math.round(this.defesa * escala);
        this.#experiencia_dropada = Math.round(this.#experiencia_dropada * escala);
        return this;
    }

    atacar(alvo){
        return this.calcularDanoBasico(alvo);
    }
}