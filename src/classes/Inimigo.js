import { Personagem } from "./Personagem.js";

/** Classe inimigo que representa os oponentes do jogador no mapa. */
export class Inimigo extends Personagem {    

    #experiencia_dropada;
    #vidaMax;

    constructor(nome, vida, forca, defesa, velocidade, tipo, experiencia_dropada) {
        super(nome, vida, forca, defesa, velocidade);
        this.#vidaMax = vida;
        this.tipo = tipo;
        this.#experiencia_dropada = experiencia_dropada;
    }

    get vidaMax() {
        return this.#vidaMax;
    }

    set vidaMax(vidaMax) {
        if (vidaMax < 0) this.#vidaMax = 0;
        else this.#vidaMax = vidaMax;
    }

    get vida() {
        return super.vida;
    }

    set vida(vida) {
        if (vida > this.#vidaMax) super.vida = this.#vidaMax;
        else super.vida = vida;
    }

    get experiencia_dropada() {
        return this.#experiencia_dropada;
    }

    get xpRecompensa() {
        return this.#experiencia_dropada;
    }

    atacar(alvo) {}
}