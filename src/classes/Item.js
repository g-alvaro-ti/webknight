import { ITENS } from "../constants/itens.js";

/** Tipos de efeito que um item pode aplicar durante a batalha. */
export const TIPOS_ITEM = Object.freeze({
    CURA: "cura",
    ATAQUE: "ataque",
    BUFF: "buff"
});

// Valor de cada poção de buff, aplicado até o fim da batalha atual.
const BUFFS = Object.freeze({
    "porcao-furia": Object.freeze({ atributo: "forca", quantidade: 10 }),
    "porcao-ferro": Object.freeze({ atributo: "defesa", quantidade: 10 }),
    "porcao-agilidade": Object.freeze({ atributo: "velocidade", quantidade: 30 })
});

const CURA_PADRAO = 45;
const CURA_MAIOR = 90;

// Dano da magia de ataque: cresce com o nível do jogador (e ignora a defesa do inimigo).
// Fórmula: BASE + POR_NIVEL * nível. No nível 1 dá 35, igual ao valor antigo.
export const DANO_MAGIA_BASE = 27;
export const DANO_MAGIA_POR_NIVEL = 8;

// Nome e sprite de cada item vêm do catálogo de constantes, indexado pelo id.
const CATALOGO = Object.freeze(
    Object.fromEntries(ITENS.map((item) => [item.id, item]))
);

/** Item de uso único: ao ser usado na batalha, aplica um efeito e é consumido. */
export class Item {
    // Atributos privados para segurança.
    #id;
    #nome;
    #sprite;
    #tipo;
    #descricao;

    /**
     * @param {string} id - Identificador do item no catálogo de constantes.
     * @param {string} tipo - Um dos valores de TIPOS_ITEM.
     * @param {string} descricao - Texto curto sobre o efeito do item.
     */
    constructor(id, tipo, descricao) {
        const dados = CATALOGO[id];

        if (!dados) throw new Error(`Item desconhecido: ${id}`);

        this.#id = dados.id;
        this.#nome = dados.nome;
        this.#sprite = dados.sprite;
        this.#tipo = tipo;
        this.#descricao = descricao;
    }

    get id() {
        return this.#id;
    }

    get nome() {
        return this.#nome;
    }

    get sprite() {
        return this.#sprite;
    }

    get tipo() {
        return this.#tipo;
    }

    get descricao() {
        return this.#descricao;
    }

    get consumivel() {
        return true;
    }

    /**
     * Aplica o efeito do item na batalha. Todas as subclasses devem implementar esse método.
     *
     * @param {Jogador} jogador - Personagem que está usando o item.
     * @param {Inimigo} [inimigo] - Alvo do efeito, necessário apenas nos itens de ataque.
     * @returns {string} Mensagem do efeito aplicado, ou string vazia quando o item não pode ser usado.
     */
    usar(jogador, inimigo) {
        throw new Error("O método 'usar()' deve ser implementado pelas subclasses");
    }
}

/** Poção de cura: devolve vida ao jogador, sem passar da vida máxima. */
export class PocaoDeCura extends Item {
    #cura;

    /**
     * @param {string} [id="porcao-cura"] - Id da poção no catálogo de constantes.
     * @param {number} [cura=CURA_PADRAO] - Quantidade de vida recuperada.
     */
    constructor(id = "porcao-cura", cura = CURA_PADRAO) {
        super(id, TIPOS_ITEM.CURA, `Recupera ${cura} pontos de vida.`);
        this.#cura = cura;
    }

    get cura() {
        return this.#cura;
    }

    usar(jogador) {
        const vidaAntes = jogador.vida;

        if (vidaAntes >= jogador.vidaMax) return "";

        jogador.vida = vidaAntes + this.#cura;

        return `Você usou ${this.nome} e recuperou ${jogador.vida - vidaAntes} de vida.`;
    }
}

/** Magia de ataque: causa dano direto no inimigo, ignorando a defesa dele. O dano cresce com o nível do jogador. */
export class MagiaDeAtaque extends Item {

    constructor() {
        super("magia-ataque", TIPOS_ITEM.ATAQUE, "Causa dano mágico que cresce com o seu nível.");
    }

    /**
     * Calcula o dano da magia para o nível atual do jogador.
     *
     * @param {Jogador} jogador - Personagem que está usando a magia.
     * @returns {number} Dano que a magia causaria agora.
    */
    calcularDano(jogador) {
        const nivel = Math.max(1, jogador?.nivel ?? 1);
        return DANO_MAGIA_BASE + DANO_MAGIA_POR_NIVEL * nivel;
    }

    /**
     * Descrição com o dano real para o nível atual (usada no tooltip do inventário).
     *
     * @param {Jogador} jogador - Jogador dono do item.
     * @returns {string}
    */
    descricaoPara(jogador) {
        return `Causa ${this.calcularDano(jogador)} de dano mágico.`;
    }

    usar(jogador, inimigo) {
        if (!inimigo || inimigo.vida <= 0) return "";

        const dano = this.calcularDano(jogador);
        const vidaAntes = inimigo.vida;
        inimigo.vida = vidaAntes - dano;

        return `${this.nome} atinge ${inimigo.nome} e causa ${vidaAntes - inimigo.vida} de dano.`;
    }
}

/** Poção de buff: aumenta um atributo do jogador até o fim da batalha atual. */
export class PocaoDeBuff extends Item {
    #atributo;
    #quantidade;

    /**
     * @param {string} id - Id da poção no catálogo (porcao-furia, porcao-ferro ou porcao-agilidade).
     */
    constructor(id) {
        const buff = BUFFS[id];

        if (!buff) throw new Error(`Poção de buff desconhecida: ${id}`);

        super(id, TIPOS_ITEM.BUFF, `Aumenta ${buff.atributo} em ${buff.quantidade} até o fim da batalha.`);

        this.#atributo = buff.atributo;
        this.#quantidade = buff.quantidade;
    }

    get atributo() {
        return this.#atributo;
    }

    get quantidade() {
        return this.#quantidade;
    }

    usar(jogador) {
        jogador.aplicarBuff(this.#atributo, this.#quantidade);

        return `Você usou ${this.nome}: +${this.#quantidade} de ${this.#atributo} até o fim da batalha.`;
    }
}

// Criadores de cada item disponível no jogo, usados pelo sorteio de drops.
const CRIADORES = Object.freeze({
    "porcao-cura": () => new PocaoDeCura(),
    "porcao-cura-maior": () => new PocaoDeCura("porcao-cura-maior", CURA_MAIOR),
    "magia-ataque": () => new MagiaDeAtaque(),
    "porcao-furia": () => new PocaoDeBuff("porcao-furia"),
    "porcao-ferro": () => new PocaoDeBuff("porcao-ferro"),
    "porcao-agilidade": () => new PocaoDeBuff("porcao-agilidade")
});

/** Ids de todos os itens que podem ser sorteados como drop. */
export const IDS_ITENS = Object.freeze(Object.keys(CRIADORES));

/**
 * Cria uma nova instância do item a partir do id do catálogo.
 *
 * @param {string} id - Identificador do item.
 * @returns {Item}
 */
export function criarItem(id) {
    const criar = CRIADORES[id];

    if (!criar) throw new Error(`Item desconhecido: ${id}`);

    return criar();
}
