
import {
    BATALHA_VITORIA, BATALHA_DERROTA, BATALHA_FUGA, BATALHA_ATIVA,
    ACAO_ATACAR, ACAO_DEFENDER, ACAO_FUGIR,
    CHANCE_ATORDOAR, MULT_ATORDOAR_CHEFE, TURNOS_ATORDOADO,
    CHANCE_INIMIGO_DEFENDER, CHANCE_INIMIGO_DEFENDER_VIDA_BAIXA, LIMITE_VIDA_BAIXA,
    ESPECIAL_CHEFE_A_CADA,
    INIMIGO_ATACOU, INIMIGO_DEFENDEU, INIMIGO_ATORDOADO,
    CHEFE_CARREGOU, CHEFE_ESPECIAL
} from "./constants/batalha.js";

/**
 * Calcula a chance de esquiva do defensor com base na diferença de velocidade.
 * A chance mínima é de 5% e a máxima é de 35%.
 *
 * Quanto maior a velocidade do defensor em relação ao atacante,
 * maior será a chance de esquiva.
 *
 * @param {Personagem} atacante
 * @param {Personagem} defensor
 * @returns {number} Chance de esquiva entre 0.05 e 0.35.
 */
export function calcularChanceEsquiva(atacante, defensor) {
    return Math.min(
        0.35,
        Math.max(0.05, 0.10 + (defensor.velocidade - atacante.velocidade) * 0.005)
    );
}

/**
 * Calcula a chance de fuga do jogador com base na diferença de velocidade.
 * A chance mínima é de 25% e a máxima é de 90%.
 *
 * Não é permitido fugir de inimigos chefes.
 *
 * @param {Jogador} jogador
 * @param {Inimigo} inimigo
 * @returns {number} Chance de fuga entre 0.25 e 0.90.
 */
export function calcularChanceFuga(jogador, inimigo) {
    if (inimigo?.ehChefe) return 0;

    return Math.min(
        0.90,
        Math.max(0.25, 0.50 + (jogador.velocidade - inimigo.velocidade) * 0.015)
    );
}

/**
 * Verifica aleatoriamente se o defensor consegue esquivar de um ataque.
 *
 * @param {Personagem} atacante
 * @param {Personagem} defensor
 * @returns {boolean} true caso consiga esquivar e false caso contrário.
 */
function tentarEsquiva(atacante, defensor) {
    return Math.random() < calcularChanceEsquiva(atacante, defensor);
}

/**
 * Controla o funcionamento da batalha entre o jogador e o inimigo.
 *
 * Responsável por executar ataques, defesas, fugas e utilização de itens,
 * além de controlar o estado da batalha e os turnos dos personagens.
 *
 * Também controla as novas mecânicas dos inimigos, como atordoamento,
 * defesa, carregamento e execução de ataques especiais dos chefes.
 */
export class MotorBatalha {

    #jogador;
    #inimigo;
    #estado;
    #defendendo;

    // Estados adicionais utilizados para controlar o comportamento dos inimigos.
    #turnosAtordoadoInimigo = 0;   // Quantidade de turnos em que o inimigo ainda ficará atordoado.
    #inimigoDefendendo = false;    // Indica se o inimigo está defendendo do próximo ataque do jogador.
    #chefeCarregando = false;      // Indica se o chefe está preparando um ataque especial.
    #acoesChefe = 0;               // Contabiliza as ações do chefe até o próximo ataque especial.

    /**
     * Inicializa o motor da batalha.
     *
     * Define o jogador, o inimigo e o estado inicial da batalha.
     * Também inicializa o controle de defesa do jogador.
     *
     * @param {Jogador} jogador
     * @param {Inimigo} inimigo
     */
    constructor(jogador, inimigo) {
        this.#jogador = jogador;
        this.#inimigo = inimigo;
        this.#estado = BATALHA_ATIVA;
        this.#defendendo = false;
    }

    /**
     * Executa o ataque do jogador contra o inimigo.
     *
     * Antes de causar dano, verifica se a batalha está ativa,
     * se o inimigo já foi derrotado e se ele consegue esquivar.
     *
     * Caso o inimigo esteja defendendo, recebe apenas metade do dano.
     * A defesa do inimigo é consumida neste ataque, mesmo que ele consiga esquivar.
     *
     * Se a vida do inimigo chegar a zero ou menos, a batalha termina em vitória.
     *
     * @returns {Object} Resultado do ataque, contendo o dano causado,
     * informações sobre esquiva, defesa e estado da batalha.
     */
    atacar() {
        if (this.#estado !== BATALHA_ATIVA) {
            return { executou: false, motivo: "Batalha encerrada." };
        }

        if (this.#inimigo.vida <= 0) {
            this.#estado = BATALHA_VITORIA;
            return { executou: false, motivo: "O inimigo já foi derrotado." };
        }

        // A defesa do inimigo vale somente para este ataque, acertando ou errando.
        const inimigoGuardava = this.#inimigoDefendendo;
        this.#inimigoDefendendo = false;

        // Verifica se o inimigo consegue esquivar do ataque do jogador.
        if (tentarEsquiva(this.#jogador, this.#inimigo)) {
            console.log(`${this.#inimigo.nome} esquivou do ataque!`);

            return {
                executou: true,
                esquivou: true,
                defendido: false,
                dano: 0,
                inimigoDerrotado: false,
                estado: this.#estado
            };
        }

        // Calcula o dano do jogador e aplica a redução caso o inimigo estivesse defendendo.
        const danoBase = this.#jogador.atacar(this.#inimigo);
        const dano = inimigoGuardava ? Math.ceil(danoBase / 2) : danoBase;

        this.#inimigo.vida -= dano;

        console.log(`Jogador deu ${dano} de dano!`);

        // Verifica se o inimigo foi derrotado após receber o dano.
        if (this.#inimigo.vida <= 0) {
            this.#estado = BATALHA_VITORIA;
        }

        return {
            executou: true,
            esquivou: false,
            defendido: inimigoGuardava,
            dano,
            inimigoDerrotado: this.#estado === BATALHA_VITORIA,
            estado: this.#estado
        };
    }

    /**
     * Executa a ação de defesa do jogador.
     *
     * Ativa a proteção do jogador, fazendo com que o próximo ataque recebido
     * tenha seu dano reduzido pela metade.
     *
     * Além disso, existe uma chance de atordoar o inimigo ao defender.
     * Caso consiga, o inimigo perderá seus próximos turnos.
     *
     * @returns {Object} Resultado da defesa, indicando se o inimigo foi atordoado.
     */
    defender() {
        if (this.#estado !== BATALHA_ATIVA) {
            return { executou: false, motivo: "Batalha encerrada." };
        }

        this.#defendendo = true;

        // Verifica se a defesa conseguiu atordoar o inimigo.
        const atordoou = this.#tentarAtordoarInimigo();

        console.log("Jogador defendeu!" + (atordoou ? " O inimigo ficou atordoado!" : ""));

        return {
            executou: true,
            atordoou,
            turnosAtordoado: atordoou ? this.#turnosAtordoadoInimigo : 0,
            estado: this.#estado
        };
    }

    /**
     * Tenta atordoar o inimigo quando o jogador utiliza a defesa.
     *
     * A chance de atordoamento é definida pelas constantes de batalha.
     * Chefes possuem um multiplicador que reduz ou modifica essa chance.
     *
     * Um inimigo que já está atordoado não pode acumular novos turnos
     * de atordoamento.
     *
     * Caso o atordoamento aconteça, também interrompe o carregamento
     * de um possível ataque especial do chefe.
     *
     * @returns {boolean} true caso o inimigo seja atordoado e false caso contrário.
     */
    #tentarAtordoarInimigo() {
        // Impede que os turnos de atordoamento sejam acumulados.
        if (this.#turnosAtordoadoInimigo > 0) return false;

        // Chefes possuem uma chance de atordoamento modificada.
        const multiplicador = this.#inimigo.ehChefe ? MULT_ATORDOAR_CHEFE : 1;

        // Sorteia se o atordoamento acontecerá.
        if (Math.random() >= CHANCE_ATORDOAR * multiplicador) return false;

        // Define a quantidade de turnos em que o inimigo ficará atordoado.
        this.#turnosAtordoadoInimigo = TURNOS_ATORDOADO;

        // Interrompe o carregamento do especial caso o inimigo seja um chefe.
        this.#chefeCarregando = false;

        return true;
    }

    /**
     * Executa a ação do inimigo contra o jogador.
     *
     * Antes de executar qualquer ação, verifica se a batalha está ativa,
     * se o inimigo foi derrotado e se o jogador ainda possui vida.
     *
     * O inimigo pode realizar diferentes ações:
     *
     * 1. Se estiver atordoado, perde seu turno.
     * 2. Se for um chefe, verifica se precisa carregar ou executar seu especial.
     * 3. Pode escolher defender em vez de atacar.
     * 4. Caso nenhuma das condições anteriores aconteça, realiza um ataque normal.
     *
     * @returns {Object} Resultado da ação executada pelo inimigo.
     */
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

        // Guarda se o jogador estava defendendo, pois a proteção vale apenas para este turno.
        const jogadorDefendendo = this.#defendendo;
        this.#defendendo = false;

        // A defesa anterior do inimigo também expira neste momento.
        this.#inimigoDefendendo = false;

        // 1) Caso esteja atordoado, o inimigo perde a vez.
        if (this.#turnosAtordoadoInimigo > 0) {
            this.#turnosAtordoadoInimigo--;

            return this.#resultadoInimigo(INIMIGO_ATORDOADO, {
                turnosAtordoadoRestantes: this.#turnosAtordoadoInimigo
            });
        }

        // 2) Caso seja um chefe, verifica se ele precisa carregar ou executar o especial.
        if (this.#inimigo.ehChefe) {
            const resultadoChefe = this.#turnoEspecialDoChefe(jogadorDefendendo);

            if (resultadoChefe) return resultadoChefe;
        }

        // 3) Verifica se o inimigo escolherá defender em vez de atacar.
        if (Math.random() < this.#chanceInimigoDefender()) {
            this.#inimigoDefendendo = true;

            console.log(`${this.#inimigo.nome} assumiu postura defensiva!`);

            return this.#resultadoInimigo(INIMIGO_DEFENDEU);
        }

        // 4) Caso nenhuma das condições anteriores aconteça, realiza um ataque normal.
        return this.#executarGolpe(INIMIGO_ATACOU, jogadorDefendendo);
    }

    /**
     * Calcula a chance de o inimigo escolher defender.
     *
     * A probabilidade depende da porcentagem de vida restante do inimigo.
     * Quando sua vida está abaixo do limite definido, utiliza uma chance
     * de defesa específica para situações de vida baixa.
     *
     * @returns {number} Chance de defesa do inimigo.
     */
    #chanceInimigoDefender() {
        // Verifica se a vida atual representa uma porcentagem abaixo do limite estabelecido.
        const vidaBaixa = this.#inimigo.vida / this.#inimigo.vidaMax < LIMITE_VIDA_BAIXA;

        // Retorna a chance correspondente à situação atual da vida do inimigo.
        return vidaBaixa
            ? CHANCE_INIMIGO_DEFENDER_VIDA_BAIXA
            : CHANCE_INIMIGO_DEFENDER;
    }

    /**
     * Controla o ciclo de carregamento e execução do ataque especial dos chefes.
     *
     * O chefe realiza ações normais até atingir a quantidade definida
     * pela constante ESPECIAL_CHEFE_A_CADA.
     *
     * Ao atingir essa quantidade, utiliza um turno para carregar o especial.
     * No turno seguinte, executa o ataque especial.
     *
     * Caso ainda não seja o momento de utilizar o especial, retorna null,
     * permitindo que o chefe continue com o comportamento de um inimigo comum.
     *
     * @param {boolean} jogadorDefendendo Indica se o jogador estava defendendo.
     * @returns {Object|null} Resultado da ação especial ou null caso não seja executada.
     */
    #turnoEspecialDoChefe(jogadorDefendendo) {
        // Se o chefe já estava carregando, executa o ataque especial.
        if (this.#chefeCarregando) {
            this.#chefeCarregando = false;

            return this.#executarGolpe(CHEFE_ESPECIAL, jogadorDefendendo);
        }

        // Contabiliza mais uma ação do chefe.
        this.#acoesChefe++;

        // Verifica se chegou o momento de carregar o próximo ataque especial.
        if (this.#acoesChefe % ESPECIAL_CHEFE_A_CADA === 0) {
            this.#chefeCarregando = true;

            console.log(`${this.#inimigo.nome} está carregando um ataque especial!`);

            return this.#resultadoInimigo(CHEFE_CARREGOU);
        }

        // Retorna null para permitir que o chefe execute uma ação comum neste turno.
        return null;
    }

    /**
     * Executa um golpe do inimigo contra o jogador.
     *
     * Existem dois tipos de golpe:
     *
     * - Ataque normal: pode ser esquivado pelo jogador e utiliza o método atacar().
     * - Ataque especial: utiliza o cálculo de dano especial do chefe e não pode ser esquivado.
     *
     * A defesa do jogador reduz pela metade o dano recebido, inclusive no ataque especial.
     *
     * Caso a vida do jogador chegue a zero ou menos, a batalha termina em derrota.
     *
     * @param {string} acao Tipo de ação executada pelo inimigo.
     * @param {boolean} jogadorDefendendo Indica se o jogador estava defendendo.
     * @returns {Object} Resultado do golpe, contendo dano, esquiva e estado da batalha.
     */
    #executarGolpe(acao, jogadorDefendendo) {
        // Identifica se o golpe executado é um ataque especial.
        const especial = acao === CHEFE_ESPECIAL;

        // Apenas ataques normais permitem que o jogador esquive.
        if (!especial && tentarEsquiva(this.#inimigo, this.#jogador)) {
            console.log("Jogador esquivou do ataque!");

            return this.#resultadoInimigo(acao, { esquivou: true });
        }

        // Calcula o dano de acordo com o tipo de ataque.
        const danoOriginal = especial
            ? this.#inimigo.calcularDanoEspecial()
            : this.#inimigo.atacar(this.#jogador);

        // Defender reduz pela metade o dano recebido.
        const dano = jogadorDefendendo
            ? Math.ceil(danoOriginal / 2)
            : danoOriginal;

        this.#jogador.vida -= dano;

        console.log(`Inimigo deu ${dano} de dano!`);

        // Verifica se o jogador foi derrotado após receber o dano.
        if (this.#jogador.vida <= 0) {
            this.#estado = BATALHA_DERROTA;
        }

        return this.#resultadoInimigo(acao, {
            dano,
            especial,
            jogadorDerrotado: this.#estado === BATALHA_DERROTA
        });
    }

    /**
     * Padroniza os objetos retornados pelas ações do inimigo.
     *
     * Define os campos básicos de resultado, evitando que cada ação
     * precise criar um objeto completamente diferente.
     *
     * O parâmetro extra permite adicionar informações específicas
     * de cada ação, como quantidade de turnos atordoado ou dano causado.
     *
     * O operador spread (...extra) insere as propriedades adicionais
     * no objeto de retorno, podendo sobrescrever os valores padrão.
     *
     * @param {string} acao Tipo de ação executada pelo inimigo.
     * @param {Object} extra Informações adicionais sobre a ação.
     * @returns {Object} Objeto padronizado com o resultado da ação.
     */
    #resultadoInimigo(acao, extra = {}) {
        return {
            executou: true,
            acao,
            esquivou: false,
            dano: 0,
            especial: false,
            jogadorDerrotado: false,
            estado: this.#estado,
            ...extra
        };
    }

    /**
     * Tenta realizar a fuga do jogador.
     *
     * Não permite fugir de inimigos chefes.
     * Para os demais inimigos, calcula a chance de fuga com base na velocidade
     * do jogador e do inimigo.
     *
     * Caso a fuga seja bem-sucedida, altera o estado da batalha para BATALHA_FUGA.
     *
     * @returns {Object} Resultado da tentativa de fuga, contendo o sucesso,
     * a chance calculada e o estado da batalha.
     */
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

    /**
     * Executa um turno completo da batalha.
     *
     * Recebe a ação escolhida pelo jogador, executa a ação correspondente
     * e, caso a batalha continue ativa, permite que o inimigo realize sua ação.
     *
     * A vitória ou fuga encerram o turno antes da ação do inimigo.
     *
     * @param {string} acao Ação escolhida pelo jogador.
     * @returns {Object} Resultado do turno, contendo a ação do jogador,
     * a ação do inimigo e o estado atual da batalha.
     */
    executarTurno(acao) {
        if (this.#estado !== BATALHA_ATIVA) {
            return {
                executou: false,
                motivo: "Batalha encerrada.",
                estado: this.#estado
            };
        }

        let resultadoJogador;

        // Executa a ação escolhida pelo jogador.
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

        // Caso a ação do jogador não seja executada, não ocorre o turno do inimigo.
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

        // O inimigo só realiza sua ação se a batalha ainda estiver ativa.
        const ataqueInimigo = this.atacarJogador();

        return {
            executou: true,
            resultadoJogador,
            ataqueInimigo,
            estado: this.#estado
        };
    }

    /**
     * Executa o uso de um item durante a batalha.
     *
     * O jogador valida, aplica e consome o item por meio do método usarItem().
     * Caso o item seja utilizado corretamente, o inimigo realiza sua ação
     * em seguida, desde que ainda esteja vivo.
     *
     * Também guarda a vida do jogador logo após o uso do item e antes
     * do contra-ataque, permitindo que a interface atualize os valores
     * em duas etapas.
     *
     * Se o item derrotar o inimigo, a batalha termina em vitória
     * e o inimigo não realiza seu contra-ataque.
     *
     * @param {Object} item Item selecionado pelo jogador.
     * @returns {Object} Resultado do uso do item, contendo a mensagem,
     * a vida do jogador após o uso e a ação do inimigo.
     */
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

        // Guarda a vida do jogador após o item e antes do contra-ataque.
        const vidaJogadorAposItem = this.#jogador.vida;

        // Verifica se o item de ataque derrotou o inimigo.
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

        // O inimigo realiza sua ação após o uso do item.
        const ataqueInimigo = this.atacarJogador();

        return {
            executou: true,
            mensagemItem,
            vidaJogadorAposItem,
            ataqueInimigo,
            estado: this.#estado
        };
    }

    /**
     * Retorna o jogador que participa da batalha.
     *
     * @returns {Jogador} Jogador da batalha.
     */
    get jogador() {
        return this.#jogador;
    }

    /**
     * Retorna o inimigo que participa da batalha.
     *
     * @returns {Inimigo} Inimigo da batalha.
     */
    get inimigo() {
        return this.#inimigo;
    }

    /**
     * Retorna o estado atual da batalha.
     *
     * @returns {string} Estado atual da batalha.
     */
    get estado() {
        return this.#estado;
    }

    /**
     * Informa se o jogador está defendendo.
     *
     * @returns {boolean} true caso esteja defendendo.
     */
    get defendendo() {
        return this.#defendendo;
    }

    /**
     * Retorna a quantidade de turnos restantes de atordoamento do inimigo.
     *
     * Utilizado pela interface para atualizar o indicador visual de atordoamento.
     *
     * @returns {number} Quantidade de turnos restantes.
     */
    get turnosAtordoadoInimigo() {
        return this.#turnosAtordoadoInimigo;
    }

    /**
     * Informa se o inimigo está defendendo.
     *
     * Utilizado pela interface para atualizar o indicador visual de defesa.
     *
     * @returns {boolean} true caso o inimigo esteja defendendo.
     */
    get inimigoDefendendo() {
        return this.#inimigoDefendendo;
    }

    /**
     * Informa se o chefe está carregando um ataque especial.
     *
     * Utilizado pela interface para indicar visualmente a preparação do especial.
     *
     * @returns {boolean} true caso o chefe esteja carregando o especial.
     */
    get chefeCarregando() {
        return this.#chefeCarregando;
    }
}

// Exporta os estados da batalha e as ações disponíveis para utilização
// em outros módulos do sistema.
export {
    BATALHA_VITORIA,
    BATALHA_DERROTA,
    BATALHA_FUGA,
    BATALHA_ATIVA,
    ACAO_ATACAR,
    ACAO_DEFENDER,
    ACAO_FUGIR
};
