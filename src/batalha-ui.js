import { abrirInventario, EVENTO_ITEM_USADO } from "./inventario.js";
import {jogador} from "./painel-jogador.js";
let podeFugir = true;
let podeUsarItem = true;

// Inimigo do encontro atual, usado como alvo dos itens de ataque.
let inimigoAtual = null;

// Catálogo das classes de animação (sprites.css) por entidade
// Cada animação específica é acessada digitando CAVALEIRO.IDLE, por exemplo
const CAVALEIRO = Object.freeze({
    IDLE: "cavaleiro-idle",
    ATAQUE: "cavaleiro-ataque01",
    HURT: "cavaleiro-hurt",
    DEATH: "cavaleiro-death"
});

const DEMON = Object.freeze({
    IDLE: "demon-idle",
    ATAQUE: "demon-ataque01",
    HURT: "demon-hurt",
    DEATH: "demon-death"
});

const ORC = Object.freeze({
    IDLE: "orc-idle",
    ATAQUE: "orc-ataque01",
    HURT: "orc-hurt",
    DEATH: "orc-death"
});

const TROLL = Object.freeze({
    IDLE: "troll-idle",
    ATAQUE: "troll-ataque01",
    HURT: "troll-hurt",
    DEATH: "troll-death"
});

const MONSTER = Object.freeze({
    IDLE: "monster-idle",
    ATAQUE: "monster-ataque02",
    HURT: "monster-hurt",
    DEATH: "monster-death"
});

const SPRITES_BATALHA = Object.freeze({
    CAVALEIRO,
    DEMON,
    ORC,
    TROLL,
    MONSTER
});

// Funções dos botões de batalha
// Temporário:  Só possui código pra testar animações dos sprites e o visual dos botões
//              Quando for fazer a lógica real de batalha, essas funções devem ser
//              apagadas daqui e movidas pro seu próprio arquivo .js
async function aoClicarAtacar() {
    console.log("Botão ATACAR acionado.");
    alternarBotoesBatalha(false);
    try {
        await tocarSpriteBatalhaUmaVez("jogador", CAVALEIRO.ATAQUE);
        await tocarSpriteBatalhaUmaVez("inimigo", DEMON.HURT);
    } finally {
        alternarBotoesBatalha(true);
    }
}

async function aoClicarDefender() {
    console.log("Botão DEFENDER acionado.");
    alternarBotoesBatalha(false);
    try {
        await tocarSpriteBatalhaUmaVez("inimigo", DEMON.ATAQUE);
        await tocarSpriteBatalhaUmaVez("jogador", CAVALEIRO.HURT);
    } finally {
        alternarBotoesBatalha(true);
    }
}

async function aoClicarItem() {
    console.log("Botão ITEM acionado.");
    abrirInventario(inimigoAtual, true);
}

async function aoClicarFugir() {
    console.log("Botão FUGIR acionado.");
    alternarBotoesBatalha(false);
    try {
        exibirMensagemBatalha("Você tentou fugir, mas o inimigo cercou seu caminho.")
        await tocarSpriteBatalhaUmaVez("inimigo", DEMON.ATAQUE);
        await tocarSpriteBatalhaUmaVez("jogador", CAVALEIRO.HURT);
        await tocarSpriteBatalhaECongelar("jogador", CAVALEIRO.DEATH);
    } finally {
        alternarBotoesBatalha(false);
    }
}

/**
 * Define o inimigo do encontro atual, usado como alvo dos itens de ataque.
 *
 * @param {Inimigo|null} inimigo - Inimigo que o jogador está enfrentando.
 */
export function definirInimigoBatalha(inimigo) {
    inimigoAtual = inimigo ?? null;
}

// Função pra futuramente pegar as classes do jogador e inimigo,
// e atualizar as informações/sprites usando seus dados.
// function prepararTelaBatalha({jogador, inimigo}){
function prepararTelaBatalha(){
    // Exibição de exemplo na tela de batalha usando as classes de sprites.css
    exibirSpriteBatalha(".batalha-jogador .batalha-base-sprite", CAVALEIRO.IDLE);
    exibirSpriteBatalha(".batalha-inimigo .batalha-base-sprite", DEMON.IDLE);

    atualizarNomeInimigo("Demonho")
    atualizarNomeJogador("Jogador")

    atualizarVidaJogador(40,100)
    atualizarVidaInimigo(180,240)

    exibirMensagemBatalha("Um inimigo bloqueia o seu caminho! Escolha uma ação para este turno.")

    alternarBotoesBatalha(true)
}

/**
 * Escreve uma mensagem na caixa de texto da tela de batalha.
 * @param {string} mensagem - Texto a ser exibido na caixa de diálogo
 */
function exibirMensagemBatalha(mensagem) {
    const caixaTexto = document.querySelector("#tela-batalha .batalha-caixa-texto");
    if (!caixaTexto) return;

    let paragrafo = caixaTexto.querySelector("p");
    if (!paragrafo) {
        paragrafo = document.createElement("p");
        caixaTexto.appendChild(paragrafo);
    }

    paragrafo.textContent = mensagem ?? "";
}

/**
 * Atualiza o nome exibido de um combatente ("jogador" ou "inimigo").
 * @param {"jogador"|"inimigo"} combatente
 * @param {string} nome
 */
function atualizarNomeCombatente(combatente, nome) {
    const elementoNome = document.querySelector(`#tela-batalha .batalha-${combatente} .batalha-nome`);
    if (!elementoNome) return;

    elementoNome.textContent = nome ?? "";
}

/**
 * Atualiza a barra e o texto de HP de um combatente ("jogador" ou "inimigo").
 * @param {"jogador"|"inimigo"} combatente
 * @param {number} vidaAtual
 * @param {number} vidaMax
 */
function atualizarVidaCombatente(combatente, vidaAtual, vidaMax) {
    const container = document.querySelector(`#tela-batalha .batalha-${combatente}`);
    if (!container) return;

    const preenchimento = container.querySelector(".batalha-hp-preenchimento");
    const textoHp = container.querySelector(".batalha-hp-texto");

    const maxSeguro = Math.max(0, Number(vidaMax) || 0);
    const atualSeguro = Math.max(0, Math.min(Number(vidaAtual) || 0, maxSeguro));
    const percentual = maxSeguro > 0 ? (atualSeguro / maxSeguro) * 100 : 0;

    if (preenchimento) {
        preenchimento.style.width = `${percentual}%`;
    }

    if (textoHp) {
        textoHp.textContent = `HP ${atualSeguro} / ${maxSeguro}`;
    }
}

function atualizarNomeJogador(nome) {
    atualizarNomeCombatente("jogador", nome);
}

function atualizarNomeInimigo(nome) {
    atualizarNomeCombatente("inimigo", nome);
}

function atualizarVidaJogador(vidaAtual, vidaMax) {
    atualizarVidaCombatente("jogador", vidaAtual, vidaMax);
}

function atualizarVidaInimigo(vidaAtual, vidaMax) {
    atualizarVidaCombatente("inimigo", vidaAtual, vidaMax);
}

/**
 * Define se o botão de fugir pode ficar ativo na batalha atual.
 * Deve ser desativado quando o jogador lutar contra um chefe.
 * @param {boolean} permitido
 */
function permitirFuga(permitido) {
    podeFugir = Boolean(permitido);
    const botaoFugir = document.querySelector("#tela-batalha .batalha-btn-fugir");
    if (botaoFugir && !podeFugir) {
        botaoFugir.disabled = true;
    }
}

/**
 * Define se o botão de usar item pode ficar ativo na batalha atual.
 * Deve ser desativado quando o jogador tiver com o inventário vazio.
 * @param {boolean} permitido
 */
function permitirUsarItem(permitido) {
    podeUsarItem = Boolean(permitido);
    const botaoItem = document.querySelector("#tela-batalha .batalha-btn-item");
    if (botaoItem && !podeUsarItem) {
        botaoItem.disabled = true;
    }
}

/**
 * Ativa ou desativa todos os botões de ação da tela de batalha,
 * respeitando se fugir e usar item estão permitidos.
 * @param {boolean} habilitado - `true` para reativar os botões, `false` para desativar
 */
function alternarBotoesBatalha(habilitado) {
    const botoes = document.querySelectorAll("#tela-batalha .batalha-acoes .batalha-btn");
    botoes.forEach((botao) => {
        if (!habilitado) {
            botao.disabled = true;
            return;
        }

        if (botao.classList.contains("batalha-btn-fugir")) {
            botao.disabled = !podeFugir;
        } else if (botao.classList.contains("batalha-btn-item")) {
            botao.disabled = !podeUsarItem;
        } else {
            botao.disabled = false;
        }
    });
}

document.addEventListener("DOMContentLoaded", () => {
    const acoesBotoes = [
        [".batalha-btn-atacar", aoClicarAtacar],
        [".batalha-btn-defender", aoClicarDefender],
        [".batalha-btn-item", aoClicarItem],
        [".batalha-btn-fugir", aoClicarFugir]
    ];

    acoesBotoes.forEach(([seletor, manipulador]) => {
        const botao = document.querySelector(`#tela-batalha ${seletor}`);
        if (botao) {
            botao.addEventListener("click", manipulador);
        }
    });

    // Mostra na caixa de texto da batalha o efeito do item usado no inventário
    document.addEventListener(EVENTO_ITEM_USADO, (evento) => {
        exibirMensagemBatalha(evento.detail.mensagem);
    });

    prepararTelaBatalha()
});
