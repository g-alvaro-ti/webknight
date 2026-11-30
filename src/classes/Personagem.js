/** Classe abstrata para representar os personagens do jogo como os inimigos e o próprio jogador. */
export class Personagem {
    // Atributos privados para segurança.
    #nome
    #vida;
    #vidaMax;
    #forca;
    #defesa;
    #velocidade;

    constructor(nome, vida, forca, defesa, velocidade) {
        if(new.target == Personagem)
            throw new Error("Não é possível instânciar uma classe Abstrata");

        this.#nome = nome;
        this.#vida = Math.max(0, vida);
        this.#vidaMax = Math.max(0, vida);
        this.#forca = forca;
        this.#defesa = defesa;
        this.#velocidade = velocidade;
        
        // Cordenadas do mapa.
        this.x = 0;
        this.y = 0;
    }
    
    get nome() {
        return this.#nome;
    }

    set nome(nome) {
        this.#nome = nome;
    }
    
    get vida() {
        return this.#vida;
    }
    
    set vida(vida) {
        if (vida < 0) this.#vida = 0;
        else if (vida > this.#vidaMax) this.#vida = this.#vidaMax;
        else this.#vida = vida;
    }

    get vidaMax() {
        return this.#vidaMax;
    }

    set vidaMax(vidaMax) {
        if (vidaMax < 0) this.#vidaMax = 0;
        else this.#vidaMax = vidaMax;
        if (this.#vida > this.#vidaMax) this.#vida = this.#vidaMax;
    }
    
    get forca() {
        return this.#forca;
    }
    
    set forca(forca) {
        if(forca < 0) this.#forca = 0;
        else this.#forca = forca;
    }

    get defesa() {
        return this.#defesa;
    }
    
    set defesa(defesa) {
        if(defesa < 0) this.#defesa = 0;
        else this.#defesa = defesa;
    }
    
    get velocidade() {
        return this.#velocidade;
    }

    set velocidade(velocidade) {
        if(velocidade < 0) this.#velocidade = 0;
        else this.#velocidade = velocidade;
    }

    // Método para mover o personagem pelo mapa.
    mover(dx, dy) {
        this.x += dx * this.velocidade;
        this.y += dy * this.velocidade;
    }

    /**
     * Calcula o dano de um ataque básico contra o alvo, considerando metade da defesa dele.
     *
     * @param {Personagem} alvo - Personagem alvo do ataque.
     * @returns {number} Dano calculado (mínimo de 2).
     */
    calcularDanoBasico(alvo) {
        return Math.max(2, Math.round(this.forca - alvo.defesa * 0.5));
    }

    /** Método abstrato para realizar ataques a um alvo especifico. Todas as subclasses que extendem essa classe
     * devem implemetar esse método.
     * 
     * @param alvo personagem a ser atacado (Jogador, Inimigo).
    */
    atacar(alvo) {
        throw new Error("O método 'atacar()' deve ser implementado pelas subclasses");
    }

}