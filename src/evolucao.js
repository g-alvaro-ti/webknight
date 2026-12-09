import { sincronizarPainelJogador } from "./painel-jogador.js";

let Player;
let evolucoesPendentes = 0;
const VALOR_EVOLUCAO_PADRAO = 5;
const VALORES_EVOLUCAO = Object.freeze({
    vida: 20,
    forca: VALOR_EVOLUCAO_PADRAO,
    defesa: VALOR_EVOLUCAO_PADRAO,
    velocidade: 10
});

function atualizarValoresModalEvolucao(jogador) {
    const valores = {
        vida: jogador.vidaMax,
        forca: jogador.forca,
        defesa: jogador.defesa,
        velocidade: jogador.velocidade
    };

    Object.entries(valores).forEach(([atributo, valor]) => {
        const elementoValor = document.getElementById(`evolucao-valor-${atributo}`);
        if (elementoValor) {
            elementoValor.textContent = String(valor);
        }
    });
}

/**
 * Exibe o modal de evolução de atributos (Level Up) com os valores atuais.
 * @param {Jogador} jogador - Instância do jogador que subiu de nível.
 * @param {number} [quantidadeNiveis=1] - Quantidade de escolhas de evolução pendentes.
 */
export function exibirModalEvolucao(jogador, quantidadeNiveis = 1) {
    const modal = document.getElementById("modal-evolucao");
    if (!modal || !jogador || quantidadeNiveis <= 0) return;

    Player = jogador;
    evolucoesPendentes += quantidadeNiveis;
    atualizarValoresModalEvolucao(jogador);
    modal.hidden = false;
}

/**
 * Fecha o modal de evolução de atributos.
 */
function fecharModalEvolucao() {
    const modal = document.getElementById("modal-evolucao");
    if (modal) {
        modal.hidden = true;
    }
}

function evoluirAtributo(atributo) {
    if (!Player) return;

    const incremento = VALORES_EVOLUCAO[atributo] ?? VALOR_EVOLUCAO_PADRAO;
    Player.eleva_nivel(atributo, incremento, false);
    sincronizarPainelJogador();

    evolucoesPendentes = Math.max(0, evolucoesPendentes - 1);

    if (evolucoesPendentes > 0) {
        atualizarValoresModalEvolucao(Player);
        return;
    }

    fecharModalEvolucao();
}

document.addEventListener("DOMContentLoaded", () => {
    const acoesEvolucao = [
        ["#btn-evoluir-vida", "vida"],
        ["#btn-evoluir-forca", "forca"],
        ["#btn-evoluir-defesa", "defesa"],
        ["#btn-evoluir-velocidade", "velocidade"]
    ];

    acoesEvolucao.forEach(([seletor, atributo]) => {
        const botao = document.querySelector(seletor);
        if (botao) {
            botao.addEventListener("click", () => evoluirAtributo(atributo));
        }
    });
});
