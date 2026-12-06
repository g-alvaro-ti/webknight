import { abrirInventario, EVENTO_ITEM_SELECIONADO } from "./inventario.js";
import { jogador } from "./painel-jogador.js";

import { MotorBatalha } from "./motor-batalha.js";
import { ACAO_ATACAR, ACAO_DEFENDER, ACAO_FUGIR, 
    BATALHA_ATIVA, BATALHA_VITORIA, BATALHA_DERROTA, BATALHA_FUGA } from "./constants/batalha.js";

export const EVENTO_BATALHA_ENCERRADA = "webknight:batalha-encerrada";

// Vida que o jogador recupera após vencer uma batalha
const CURA_VITORIA = 5;

const ATRASO_TURNO_INIMIGO_MS = 1000;

let podeFugir = true;
let podeUsarItem = true;

// Inimigo do encontro atual, usado como alvo dos itens e para renderizar a batalha.
let inimigoAtual = null;

// Variável responsável de chamar os métodos das batalhas. (Guarda o motor da batalha atual)
let motorAtual = null;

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

function esperar(tempo){
    return new Promise(resolve => setTimeout(resolve, tempo));
}

function obterSpritesInimigo(inimigo = inimigoAtual) {
    return SPRITES_POR_CLASSE_IDLE[inimigo?.classeSprite] ?? DEMON;
}

/**
 * Executa a animação do jogador atacando e, caso não haja esquiva, o inimigo sofrendo dano.
 * @param {Inimigo} [inimigo=inimigoAtual] - Instância do inimigo na batalha.
 * @param {boolean} [esquivou=false] - Indica se o inimigo esquivou do ataque.
 * @returns {Promise<void>}
 */
export async function animarAtaqueJogador(inimigo = inimigoAtual, esquivou = false) {
    const spritesInimigo = obterSpritesInimigo(inimigo);
    
    tocarSomAtaque();
    
    await tocarSpriteBatalhaUmaVez("jogador", CAVALEIRO.ATAQUE);
    if (inimigo) {
        atualizarVidaInimigo(inimigo.vida, inimigo.vidaMax);
    }
    if (!esquivou) {
        await tocarSpriteBatalhaUmaVez("inimigo", spritesInimigo.HURT);
    }else{
        // Efeito sonoro pra indicar que esquivou
        tocarSomCorrer();
    }
}

/**
 * Executa a animação do inimigo atual atacando e, caso não haja esquiva, o jogador sofrendo dano.
 * @param {Inimigo} [inimigo=inimigoAtual] - Instância do inimigo na batalha.
 * @param {boolean} [esquivou=false] - Indica se o jogador esquivou do ataque.
 * @returns {Promise<void>}
 */
export async function animarAtaqueInimigo(inimigo = inimigoAtual, esquivou = false) {
    const spritesInimigo = obterSpritesInimigo(inimigo);
    
    tocarSomAtaque();
    
    await tocarSpriteBatalhaUmaVez("inimigo", spritesInimigo.ATAQUE);
    atualizarVidaJogador(jogador.vida, jogador.vidaMax);
    if (!esquivou) {
        await tocarSpriteBatalhaUmaVez("jogador", CAVALEIRO.HURT);
    }else{
        // Efeito sonoro pra indicar que esquivou
        tocarSomCorrer();
    }
}

async function executarContraAtaqueUI(ataqueInimigo, prefixo) {
    if (!ataqueInimigo?.executou) return;

    // Aguarda entre a ação do jogador e o turno do inimigo.
    await esperar(ATRASO_TURNO_INIMIGO_MS);

    const esquivou = Boolean(ataqueInimigo.esquivou);
    const mensagem = esquivou
        ? `${prefixo}, mas você esquivou!`
        : `${prefixo} e causou ${ataqueInimigo.dano} de dano!`;

    exibirMensagemBatalha(mensagem);
    await animarAtaqueInimigo(inimigoAtual, esquivou);
}

async function tratarVitoriaBatalha() {
    const vidaAntes = jogador.vida;
    jogador.vida += CURA_VITORIA;
    const vidaRecuperada = jogador.vida - vidaAntes;

    atualizarVidaJogador(jogador.vida, jogador.vidaMax);

    const xpGanho = inimigoAtual?.xpRecompensa ?? inimigoAtual?.experiencia_dropada ?? 0;
    const textoXp = xpGanho > 0 ? ` Você ganhou ${xpGanho} XP!` : "";
    const textoCura = vidaRecuperada > 0 ? ` Recuperou ${vidaRecuperada} de vida!` : "";

    exibirMensagemBatalha(`${inimigoAtual.nome} foi derrotado!${textoXp}${textoCura}`);

    await animarMorteInimigo();

    tocarSomVitoria();

    encerrarBatalha(BATALHA_VITORIA);
}

/**
 * Executa a animação de morte do jogador e congela no último frame.
 * @returns {Promise<boolean>}
 */
export function animarMorteJogador() {
    if (typeof pararMusicaMapa === "function") pararMusicaMapa();
    if (typeof tocarSomMorte === "function") tocarSomMorte();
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
    if (!motorAtual || motorAtual.estado !== BATALHA_ATIVA) return;

    alternarBotoesBatalha(false);

    const resultado = motorAtual.executarTurno(ACAO_ATACAR);

    if (!resultado.executou) {
        exibirMensagemBatalha("Não foi possível executar o ataque.");
        alternarBotoesBatalha(true);
        return;
    }

    const { dano, esquivou } = resultado.resultadoJogador;

    exibirMensagemBatalha(
        esquivou
            ? `${inimigoAtual.nome} esquivou do seu ataque!`
            : `Você atacou ${inimigoAtual.nome} e causou ${dano} de dano!`
    );

    // Anima o ataque do jogador
    await animarAtaqueJogador(inimigoAtual, esquivou);

    atualizarVidaInimigo(inimigoAtual.vida, inimigoAtual.vidaMax);

    // Se o inimigo morreu, ele não revida
    if (resultado.estado === BATALHA_VITORIA) {
        await tratarVitoriaBatalha();
        return;
    }

    // Anima o contra-ataque do inimigo
    await executarContraAtaqueUI(resultado.ataqueInimigo, `${inimigoAtual.nome} contra-atacou`);

    atualizarVidaJogador(jogador.vida, jogador.vidaMax);

    // Verifica se o jogador morreu
    if (resultado.estado === BATALHA_DERROTA) {
        exibirMensagemBatalha("Você foi derrotado!");

        await animarMorteJogador();

        encerrarBatalha(BATALHA_DERROTA);
        return;
    }

    alternarBotoesBatalha(true);
}

async function aoClicarDefender() {
    if (!motorAtual || motorAtual.estado !== BATALHA_ATIVA) return;

    alternarBotoesBatalha(false);

    const resultado = motorAtual.executarTurno(ACAO_DEFENDER);

    if (!resultado.executou) {
        exibirMensagemBatalha("Não foi possível defender.");
        alternarBotoesBatalha(true);
        return;
    }

    
    tocarSomDefesa();
    

    exibirMensagemBatalha("Você se defendeu!");

    await executarContraAtaqueUI(resultado.ataqueInimigo, `${inimigoAtual.nome} atacou`);

    atualizarVidaJogador(jogador.vida, jogador.vidaMax);
    atualizarVidaInimigo(inimigoAtual.vida, inimigoAtual.vidaMax);

    if (resultado.estado === BATALHA_DERROTA) {
        exibirMensagemBatalha("Você foi derrotado!");

        await animarMorteJogador();

        encerrarBatalha(BATALHA_DERROTA);
        return;
    }

    alternarBotoesBatalha(true);
}

async function aoClicarItem() {
    if (!motorAtual || motorAtual.estado !== BATALHA_ATIVA) return;
    console.log("Botão ITEM acionado.");
    abrirInventario(true);
}

async function aoClicarFugir() {
    if (!motorAtual || motorAtual.estado !== BATALHA_ATIVA) return;

    alternarBotoesBatalha(false);

    const resultado = motorAtual.executarTurno(ACAO_FUGIR);

    if (!resultado.executou) {
        exibirMensagemBatalha(
            resultado.resultadoJogador?.motivo || "Não foi possível fugir."
        );

        alternarBotoesBatalha(true);
        return;
    }

    // Fuga bem-sucedida
    if (resultado.estado === BATALHA_FUGA) {
        exibirMensagemBatalha("Você conseguiu fugir!");

        if (typeof tocarSomCorrer === "function") {
            tocarSomCorrer();
        }

        encerrarBatalha(BATALHA_FUGA);
        return;
    }

    // Fuga fracassada: o inimigo ataca
    exibirMensagemBatalha("Você não conseguiu fugir!");

    await executarContraAtaqueUI(
        resultado.ataqueInimigo,
        `${inimigoAtual.nome} atacou`
    );

    atualizarVidaJogador(jogador.vida, jogador.vidaMax);

    if (resultado.estado === BATALHA_DERROTA) {
        exibirMensagemBatalha("Você foi derrotado!");

        await animarMorteJogador();

        encerrarBatalha(BATALHA_DERROTA);
        return;
    }

    alternarBotoesBatalha(true);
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

    const containerInimigo = document.querySelector("#tela-batalha .batalha-inimigo");
    if (containerInimigo) {
        containerInimigo.classList.toggle("batalha-chefe", Boolean(inimigo.ehChefe));
    }

    exibirSpriteBatalha("jogador", CAVALEIRO.IDLE);
    exibirSpriteBatalha("inimigo", spritesInimigo.IDLE);

    atualizarNomeJogador(jogador.nome);
    atualizarNomeInimigo(inimigo.nome);

    atualizarVidaJogador(jogador.vida, jogador.vidaMax);
    atualizarVidaInimigo(inimigo.vida, inimigo.vidaMax);

    exibirMensagemBatalha(`${inimigo.nome} bloqueia o seu caminho! Escolha uma ação para este turno.`);

    permitirFuga(!inimigo.ehChefe);
    permitirUsarItem(jogador.inventario.length > 0);
    alternarBotoesBatalha(true);
}

/**
 * Inicia uma batalha com a instância do inimigo encontrado no mapa.
 * @param {Inimigo} inimigo - Instância do inimigo que o jogador encontrou.
 */
export function iniciarBatalha(inimigo) {
    if (!inimigo) return;

    definirInimigoBatalha(inimigo);

    motorAtual = new MotorBatalha(jogador, inimigo);

    prepararTelaBatalha(inimigo);

    exibirJogo(true);
    exibirBatalhaTurno(false);

    if (inimigo.ehChefe) {
        if (typeof tocarMusicaChefe === "function") tocarMusicaChefe();
    } else {
        if (typeof tocarMusicaBatalha === "function") tocarMusicaBatalha();
    }

    window.scrollTo(0, 0);
}

/**
 * Encerra a batalha atual, retorna à tela do mapa e notifica o encerramento.
 */
export async function encerrarBatalha(resultado = BATALHA_FUGA) {
    const overlayInventario = document.getElementById("inventario-overlay");

    if (overlayInventario) {
        overlayInventario.classList.remove("inventario-visivel");
    }

    // Dá um tempo para sair da tela de batalha.
    await esperar(2000);

    exibirBatalhaTurno(true);
    exibirJogo(false);

    if (resultado === BATALHA_DERROTA) {
        if (typeof pararMusicaMapa === "function") pararMusicaMapa();
    } else {
        if (typeof tocarMusicaMapa === "function") tocarMusicaMapa();
    }

    // Ao perder, encerra os buffs.
    // Vitória e fuga são tratadas pelo mapa/fases.
    if (resultado === BATALHA_DERROTA) {
        jogador.encerrarBuffs();
    }

    document.dispatchEvent(
        new CustomEvent(EVENTO_BATALHA_ENCERRADA, {
            detail: {
                resultado,
                inimigo: inimigoAtual
            }
        })
    );

    definirInimigoBatalha(null);
    motorAtual = null;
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
    if (botaoItem) {
        botaoItem.disabled = !podeUsarItem;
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

function batalha_eventos(acoesBotoes,evento){
    if(evento === "click"){
        acoesBotoes.forEach(([seletor, manipulador]) => {
            const botao = document.querySelector(`#tela-batalha ${seletor}`);
            if (botao) {
                botao.addEventListener(evento, manipulador);
            }
        });
    }
    if(evento == "keydown"){
        let acaoEmExecucao = false;
        document.addEventListener("keydown",async (evento) => {
            if (acaoEmExecucao || evento.repeat) return;

            const acao = acoesBotoes.find(
                ([seletor, manipulador, tecla]) => tecla === evento.code
            );
            if (acao) {
                acaoEmExecucao = true;
                const [seletor, manipulador] = acao;
                try{
                    await manipulador();
                }
                finally {
                    acaoEmExecucao = false;
                }
            }
        });
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const acoesBotoes = [
        [".batalha-btn-atacar", aoClicarAtacar,"Digit1"],
        [".batalha-btn-defender", aoClicarDefender,"Digit2"],
        [".batalha-btn-item", aoClicarItem,"Digit3"],
        [".batalha-btn-fugir", aoClicarFugir,"Digit4"]
    ];
    const clique = "click";
    const teclado = "keydown";
    batalha_eventos(acoesBotoes,clique);
    batalha_eventos(acoesBotoes,teclado);


    // Recebe o item selecionado e deixa o motor executar seu efeito e o turno.
    document.addEventListener(EVENTO_ITEM_SELECIONADO, async (evento) => {
        if (!motorAtual || motorAtual.estado !== BATALHA_ATIVA) return;

        alternarBotoesBatalha(false);

        const overlayInventario = document.getElementById("inventario-overlay");

        if (overlayInventario) {
            overlayInventario.classList.remove("inventario-visivel");
        }

        const resultado = motorAtual.executarTurnoItem(evento.detail?.item);

        if (!resultado.executou) {
            exibirMensagemBatalha(
                resultado.motivo || "Não foi possível usar o item."
            );

            alternarBotoesBatalha(true);
            return;
        }

        exibirMensagemBatalha(resultado.mensagemItem);

        permitirUsarItem(jogador.inventario.length > 0);

        atualizarVidaJogador(resultado.vidaJogadorAposItem ?? jogador.vida, jogador.vidaMax);
        atualizarVidaInimigo(inimigoAtual.vida, inimigoAtual.vidaMax);

        // Verifica se o item derrotou o inimigo.
        if (resultado.estado === BATALHA_VITORIA) {
            await tratarVitoriaBatalha();
            return;
        }

        // Anima o contra-ataque.
        await executarContraAtaqueUI(resultado.ataqueInimigo, `${inimigoAtual.nome} atacou`);

        atualizarVidaJogador(jogador.vida, jogador.vidaMax);

        // Verifica se o jogador foi derrotado.
        if (resultado.estado === BATALHA_DERROTA) {
            exibirMensagemBatalha("Você foi derrotado!");

            await animarMorteJogador();

            encerrarBatalha(BATALHA_DERROTA);
            return;
        }

        alternarBotoesBatalha(true);
    });
});
