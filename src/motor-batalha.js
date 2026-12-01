import { BATALHA_VITORIA, BATALHA_DERROTA, BATALHA_FUGA, BATALHA_ATIVA, ACAO_ATACAR, ACAO_DEFENDER, ACAO_FUGIR } from "./constants/batalha.js";

/**
 * Calcula a chance de esquiva do defensor com base na diferença de velocidade (entre 5% e 35%).
 *
 * @param {Personagem} atacante
 * @param {Personagem} defensor
 * @returns {number}
 */
export function calcularChanceEsquiva(atacante, defensor) {
    return Math.min(
        0.35,
        Math.max(0.05, 0.10 + (defensor.velocidade - atacante.velocidade) * 0.005)
    );
}

/**
 * Calcula a chance de fuga do jogador com base na diferença de velocidade (entre 25% e 90%).
 *
 * @param {Jogador} jogador
 * @param {Inimigo} inimigo
 * @returns {number}
 */
export function calcularChanceFuga(jogador, inimigo) {
    if (inimigo?.ehChefe) return 0;

    return Math.min(
        0.90,
        Math.max(0.25, 0.50 + (jogador.velocidade - inimigo.velocidade) * 0.015)
    );
}

function tentarEsquiva(atacante, defensor) {
    return Math.random() < calcularChanceEsquiva(atacante, defensor);
}

export class MotorBatalha {

    #jogador;
    #inimigo;
    #estado;
    #defendendo;

    constructor(jogador, inimigo) {
        this.#jogador = jogador;
        this.#inimigo = inimigo;
        this.#estado = BATALHA_ATIVA;
        this.#defendendo = false;
    }

    atacar() {
        if (this.#estado !== BATALHA_ATIVA) {
            return { executou: false, motivo: "Batalha encerrada." };
        }

        if (this.#inimigo.vida <= 0) {
            this.#estado = BATALHA_VITORIA;
            return { executou: false, motivo: "O inimigo já foi derrotado." };
        }

        if (tentarEsquiva(this.#jogador, this.#inimigo)) {
            console.log(`${this.#inimigo.nome} esquivou do ataque!`);
            return {
                executou: true,
                esquivou: true,
                dano: 0,
                inimigoDerrotado: false,
                estado: this.#estado
            };
        }

        const dano = this.#jogador.atacar(this.#inimigo);
        this.#inimigo.vida -= dano;

        console.log(`Jogador deu ${dano} de dano!`);

        if (this.#inimigo.vida <= 0) {
            this.#estado = BATALHA_VITORIA;
        }

        return {
            executou: true,
            esquivou: false,
            dano,
            inimigoDerrotado: this.#estado === BATALHA_VITORIA,
            estado: this.#estado
        };
    }

    defender() {
        if (this.#estado !== BATALHA_ATIVA) {
            return { executou: false, motivo: "Batalha encerrada." };
        }

        this.#defendendo = true;
        console.log('Jogador defendeu!');
        return {
            executou: true,
            estado: this.#estado
        };
    }

    atacarJogador() {
        if (this.#estado !== BATALHA_ATIVA) {
            return { executou: false, motivo: "Batalha encerrada." };
        }

        if (this.#inimigo.vida <= 0) {
            this.#estado = BATALHA_VITORIA;
            return { executou: false, motivo: "O inimigo foi derrotado." };
        }

        if (this.#jogador.vida <= 0) {
            this.#estado = BATALHA_DERROTA;

            return {
                executou: false,
                motivo: "O jogador já foi derrotado."
            };
        }

        if (tentarEsquiva(this.#inimigo, this.#jogador)) {
            this.#defendendo = false;
            console.log("Jogador esquivou do ataque!");

            return {
                executou: true,
                esquivou: true,
                dano: 0,
                jogadorDerrotado: false,
                estado: this.#estado
            };
        }

        const danoOriginal = this.#inimigo.atacar(this.#jogador);

        // Defender reduz pela metade o dano recebido.
        const dano = this.#defendendo
            ? Math.ceil(danoOriginal / 2)
            : danoOriginal;

        this.#jogador.vida -= dano;

        console.log(`Inimigo deu ${dano} de dano!`);
        
        this.#defendendo = false;

        if (this.#jogador.vida <= 0) {
            this.#estado = BATALHA_DERROTA;
        }

        return {
            executou: true,
            esquivou: false,
            dano,
            jogadorDerrotado: this.#estado === BATALHA_DERROTA,
            estado: this.#estado
        };
    }

    fugir() {
        if (this.#estado !== BATALHA_ATIVA) {
            return { executou: false, motivo: "Batalha encerrada." };
        }

        if (this.#inimigo.ehChefe) {
            return {
                executou: false,
                sucesso: false,
                motivo: "Não é possível fugir de um chefe."
            };
        }

        const chanceFuga = calcularChanceFuga(this.#jogador, this.#inimigo);
        const sucesso = Math.random() < chanceFuga;

        if (sucesso) {
            this.#estado = BATALHA_FUGA;
        }

        return {
            executou: true,
            sucesso,
            chanceFuga,
            estado: this.#estado
        };
    }

    executarTurno(acao) {
        if (this.#estado !== BATALHA_ATIVA) {
            return {
                executou: false,
                motivo: "Batalha encerrada.",
                estado: this.#estado
            };
        }

        let resultadoJogador;

        switch (acao) {
            case ACAO_ATACAR:
                resultadoJogador = this.atacar();
                break;

            case ACAO_DEFENDER:
                resultadoJogador = this.defender();
                break;

            case ACAO_FUGIR:
                resultadoJogador = this.fugir();
                break;

            default:
                return {
                    executou: false,
                    motivo: "Ação inválida.",
                    estado: this.#estado
                };
        }

        if (!resultadoJogador.executou) {
            return {
                executou: false,
                resultadoJogador,
                estado: this.#estado
            };
        }

        // Vitória ou fuga encerram o turno antes do contra-ataque.
        if (
            this.#estado === BATALHA_VITORIA ||
            this.#estado === BATALHA_FUGA
        ) {
            return {
                executou: true,
                resultadoJogador,
                ataqueInimigo: null,
                estado: this.#estado
            };
        }

        // O inimigo só ataca se a batalha ainda estiver ativa.
        const ataqueInimigo = this.atacarJogador();

        return {
            executou: true,
            resultadoJogador,
            ataqueInimigo,
            estado: this.#estado
        };
    }

    executarTurnoItem(item) {
        if (this.#estado !== BATALHA_ATIVA) {
            return {
                executou: false,
                motivo: "Batalha encerrada.",
                estado: this.#estado
            };
        }

        if (!item) {
            return {
                executou: false,
                motivo: "Nenhum item foi selecionado.",
                estado: this.#estado
            };
        }

        // O jogador valida, aplica e consome o item.
        const mensagemItem = this.#jogador.usarItem(item, this.#inimigo);

        if (!mensagemItem) {
            return {
                executou: false,
                motivo: "Este item não pode ser usado agora.",
                estado: this.#estado
            };
        }

        // Guarda a vida do jogador logo após o item (antes do contra-ataque) para a UI atualizar em duas etapas.
        const vidaJogadorAposItem = this.#jogador.vida;

        // Um item de ataque pode derrotar o inimigo.
        if (this.#inimigo.vida <= 0) {
            this.#estado = BATALHA_VITORIA;

            return {
                executou: true,
                mensagemItem,
                vidaJogadorAposItem,
                ataqueInimigo: null,
                estado: this.#estado
            };
        }

        // O inimigo contra-ataca após o uso do item.
        const ataqueInimigo = this.atacarJogador();

        return {
            executou: true,
            mensagemItem,
            vidaJogadorAposItem,
            ataqueInimigo,
            estado: this.#estado
        };
    }

    get jogador() {
        return this.#jogador;
    }

    get inimigo() {
        return this.#inimigo;
    }

    get estado() {
        return this.#estado;
    }

    get defendendo() {
        return this.#defendendo;
    }
}

export {
    BATALHA_VITORIA,
    BATALHA_DERROTA,
    BATALHA_FUGA,
    BATALHA_ATIVA,
    ACAO_ATACAR,
    ACAO_DEFENDER,
    ACAO_FUGIR
};