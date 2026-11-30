import { abrirInventario, EVENTO_ITEM_USADO } from "./inventario.js";
import { jogador } from "./painel-jogador.js";

export const EVENTO_BATALHA_ENCERRADA = "webknight:batalha-encerrada";

let podeFugir = true;
let podeUsarItem = true;

// Inimigo do encontro atual, usado como alvo dos itens e para renderizar a batalha.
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

const SPRITES_POR_CLASSE_IDLE = Object.freeze({
    [DEMON.IDLE]: DEMON,
    [ORC.IDLE]: ORC,
    [TROLL.IDLE]: TROLL,
    [MONSTER.IDLE]: MONSTER
});

function obterSpritesInimigo(inimigo = inimigoAtual) {
    return SPRITES_POR_CLASSE_IDLE[inimigo?.classeSprite] ?? DEMON;
}

/**
 * Executa a animação do jogador atacando e o inimigo atual sofrendo dano.
 * @param {Inimigo} [inimigo=inimigoAtual] - Instância do inimigo na batalha.
 * @returns {Promise<void>}
 */
export async function animarAtaqueJogador(inimigo = inimigoAtual) {
    const spritesInimigo = obterSpritesInimigo(inimigo);
    await tocarSpriteBatalhaUmaVez("jogador", CAVALEIRO.ATAQUE);
    await tocarSpriteBatalhaUmaVez("inimigo", spritesInimigo.HURT);
}

/**
 * Executa a animação do inimigo atual atacando e o jogador sofrendo dano.
 * @param {Inimigo} [inimigo=inimigoAtual] - Instância do inimigo na batalha.
 * @returns {Promise<void>}
 */
export async function animarAtaqueInimigo(inimigo = inimigoAtual) {
    const spritesInimigo = obterSpritesInimigo(inimigo);
    await tocarSpriteBatalhaUmaVez("inimigo", spritesInimigo.ATAQUE);
    await tocarSpriteBatalhaUmaVez("jogador", CAVALEIRO.HURT);
}

/**
 * Executa a animação de morte do jogador e congela no último frame.
 * @returns {Promise<boolean>}
 */
export function animarMorteJogador() {
    return tocarSpriteBatalhaECongelar("jogador", CAVALEIRO.DEATH);
}

/**
 * Executa a animação de morte do inimigo atual e congela no último frame.
 * @param {Inimigo} [inimigo=inimigoAtual] - Instância do inimigo na batalha.
 * @returns {Promise<boolean>}
 */
export function animarMorteInimigo(inimigo = inimigoAtual) {
    const spritesInimigo = obterSpritesInimigo(inimigo);
    return tocarSpriteBatalhaECongelar("inimigo", spritesInimigo.DEATH);
}

// Funções dos botões de batalha
// Temporário:  Possui apenas o comportamento básico de animação/fuga até a Pessoa 5
//              implementar a lógica completa da batalha em batalha.js.
async function aoClicarAtacar() {
    console.log("Botão ATACAR acionado.");
    alternarBotoesBatalha(false);
    try {
        await animarAtaqueJogador();
    } finally {
        if (inimigoAtual) alternarBotoesBatalha(true);
    }
}

async function aoClicarDefender() {
    console.log("Botão DEFENDER acionado.");
    alternarBotoesBatalha(false);
    try {
        await animarAtaqueInimigo();
    } finally {
        if (inimigoAtual) alternarBotoesBatalha(true);
    }
}

async function aoClicarItem() {
    console.log("Botão ITEM acionado.");
    abrirInventario(inimigoAtual, true);
}

async function aoClicarFugir() {
    console.log("Botão FUGIR acionado.");
    alternarBotoesBatalha(false);
    if (typeof tocarSomCorrer === "function") tocarSomCorrer();
    encerrarBatalha();
}

/**
 * Define o inimigo do encontro atual, usado como alvo dos itens de ataque.
 *
 * @param {Inimigo|null} inimigo - Inimigo que o jogador está enfrentando.
 */
export function definirInimigoBatalha(inimigo) {
    inimigoAtual = inimigo ?? null;
}

/**
 * Retorna a instância do inimigo da batalha atual.
 * @returns {Inimigo|null}
 */
export function obterInimigoBatalha() {
    return inimigoAtual;
}

/**
 * Prepara a interface da tela de batalha usando os dados e sprites do jogador e do inimigo atual.
 * @param {Inimigo} [inimigo=inimigoAtual] - Instância do inimigo do encontro.
 */
export function prepararTelaBatalha(inimigo = inimigoAtual) {
    if (!inimigo) return;

    const spritesInimigo = obterSpritesInimigo(inimigo);

    exibirSpriteBatalha("jogador", CAVALEIRO.IDLE);
    exibirSpriteBatalha("inimigo", spritesInimigo.IDLE);

    atualizarNomeJogador(jogador.nome);
    atualizarNomeInimigo(inimigo.nome);

    atualizarVidaJogador(jogador.vida, jogador.vidaMax);
    atualizarVidaInimigo(inimigo.vida, inimigo.vidaMax);

    exibirMensagemBatalha(`${inimigo.nome} bloqueia o seu caminho! Escolha uma ação para este turno.`);

    permitirFuga(true);
    permitirUsarItem(true);
    alternarBotoesBatalha(true);
}

/**
 * Inicia uma batalha com a instância do inimigo encontrado no mapa.
 * @param {Inimigo} inimigo - Instância do inimigo que o jogador encontrou.
 */
export function iniciarBatalha(inimigo) {
    if (!inimigo) return;

    definirInimigoBatalha(inimigo);
    prepararTelaBatalha(inimigo);

    exibirJogo(true);
    exibirBatalhaTurno(false);
    window.scrollTo(0, 0);
}

/**
 * Encerra a batalha atual, retorna à tela do mapa e notifica o encerramento.
 */
export function encerrarBatalha() {
    const overlayInventario = document.getElementById("inventario-overlay");
    if (overlayInventario) {
        overlayInventario.classList.remove("inventario-visivel");
    }

    definirInimigoBatalha(null);

    exibirBatalhaTurno(true);
    exibirJogo(false);

    document.dispatchEvent(new CustomEvent(EVENTO_BATALHA_ENCERRADA));
}

/**
 * Escreve uma mensagem na caixa de texto da tela de batalha.
 * @param {string} mensagem - Texto a ser exibido na caixa de diálogo
 */
export function exibirMensagemBatalha(mensagem) {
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

export function atualizarNomeJogador(nome) {
    atualizarNomeCombatente("jogador", nome);
}

export function atualizarNomeInimigo(nome) {
    atualizarNomeCombatente("inimigo", nome);
}

export function atualizarVidaJogador(vidaAtual, vidaMax) {
    atualizarVidaCombatente("jogador", vidaAtual, vidaMax);
}

export function atualizarVidaInimigo(vidaAtual, vidaMax) {
    atualizarVidaCombatente("inimigo", vidaAtual, vidaMax);
}

/**
 * Define se o botão de fugir pode ficar ativo na batalha atual.
 * Deve ser desativado quando o jogador lutar contra um chefe.
 * @param {boolean} permitido
 */
export function permitirFuga(permitido) {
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
export function permitirUsarItem(permitido) {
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
export function alternarBotoesBatalha(habilitado) {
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

    // Mostra na caixa de texto da batalha o efeito do item usado no inventário e atualiza as barras de vida
    document.addEventListener(EVENTO_ITEM_USADO, (evento) => {
        exibirMensagemBatalha(evento.detail.mensagem);
        atualizarVidaJogador(jogador.vida, jogador.vidaMax);
        if (inimigoAtual) {
            atualizarVidaInimigo(inimigoAtual.vida, inimigoAtual.vidaMax);
        }
    });
});
