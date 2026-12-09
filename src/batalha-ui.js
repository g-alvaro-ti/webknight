import { abrirInventario, EVENTO_ITEM_SELECIONADO } from "./inventario.js";
import { jogador } from "./painel-jogador.js";
import { TIPOS_ITEM } from "./constants/itens.js";

import { MotorBatalha } from "./motor-batalha.js";
import { ACAO_ATACAR, ACAO_DEFENDER, ACAO_FUGIR,
    BATALHA_ATIVA, BATALHA_VITORIA, BATALHA_DERROTA, BATALHA_FUGA,
    INIMIGO_ATACOU, INIMIGO_DEFENDEU, INIMIGO_ATORDOADO,
    CHEFE_CARREGOU, CHEFE_ESPECIAL } from "./constants/batalha.js";

export const EVENTO_BATALHA_ENCERRADA = "webknight:batalha-encerrada";

// Vida que o jogador recupera após vencer uma batalha
const CURA_VITORIA = 5;

const ATRASO_TURNO_INIMIGO_MS = 1000;

const ROTULOS_BUFFS = Object.freeze({
    forca: { nome: "Força", classe: "batalha-badge-buff-forca" },
    defesa: { nome: "Defesa", classe: "batalha-badge-buff-defesa" },
    velocidade: { nome: "Velocidade", classe: "batalha-badge-buff-velocidade" }
});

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
        tocarSomEsquiva();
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
        tocarSomEsquiva();
    }
}

function criarBadgeStatus(texto, classes = []) {
    const badge = document.createElement("span");
    badge.classList.add("batalha-status-badge", ...classes);
    badge.textContent = texto;
    return badge;
}

function agruparBuffsJogador() {
    const listaBuffs = Array.isArray(jogador.buffs) ? jogador.buffs : [];
    const totais = new Map();

    for (const buff of listaBuffs) {
        if (!buff?.atributo || !buff.quantidade) continue;
        totais.set(buff.atributo, (totais.get(buff.atributo) ?? 0) + buff.quantidade);
    }

    return totais;
}

export function atualizarStatusArena(overrides = {}) {
    const statusJogador = document.getElementById("batalha-status-jogador");
    const statusInimigo = document.getElementById("batalha-status-inimigo");

    if (statusJogador) {
        statusJogador.replaceChildren();

        if (overrides.jogadorEsquivou) {
            statusJogador.appendChild(
                criarBadgeStatus("ESQUIVOU", ["batalha-badge-esquiva"])
            );
        }

        const jogadorDefendendo = overrides.jogadorDefendendo ?? Boolean(motorAtual?.defendendo);
        if (jogadorDefendendo) {
            statusJogador.appendChild(criarBadgeStatus("Defendendo", ["batalha-badge-defesa"]));
        }

        const buffsAgrupados = agruparBuffsJogador();
        for (const [atributo, total] of buffsAgrupados.entries()) {
            const info = ROTULOS_BUFFS[atributo];
            if (!info || total <= 0) continue;
            statusJogador.appendChild(criarBadgeStatus(`+${total} ${info.nome}`, [info.classe]));
        }
    }

    if (statusInimigo) {
        statusInimigo.replaceChildren();

        if (overrides.inimigoEsquivou) {
            statusInimigo.appendChild(
                criarBadgeStatus("ESQUIVOU", ["batalha-badge-esquiva"])
            );
        }

        const turnosAtordoado = overrides.turnosAtordoadoInimigo
            ?? Number(motorAtual?.turnosAtordoadoInimigo ?? motorAtual?.turnosAtordoado ?? 0);
        if (turnosAtordoado > 0) {
            statusInimigo.appendChild(
                criarBadgeStatus(`Atordoado (${turnosAtordoado} rod.)`, ["batalha-badge-atordoado"])
            );
        }

        const inimigoDefendendo = overrides.inimigoDefendendo
            ?? Boolean(motorAtual?.inimigoDefendendo ?? motorAtual?.inimigo?.defendendo);
        if (inimigoDefendendo) {
            statusInimigo.appendChild(criarBadgeStatus("Defendendo", ["batalha-badge-defesa"]));
        }

        const chefeCarregando = overrides.chefeCarregando ?? Boolean(motorAtual?.chefeCarregando);
        if (chefeCarregando) {
            statusInimigo.appendChild(criarBadgeStatus("Carregando", ["batalha-badge-especial"]));
        }
    }
}

function limparEfeitosVisuaisArena() {
    document.querySelectorAll("#tela-batalha .batalha-efeito-overlay").forEach((el) => el.remove());
    document.querySelectorAll("#tela-batalha .batalha-base-sprite.batalha-tremer").forEach((el) => {
        el.classList.remove("batalha-tremer");
    });
}

export function tocarEfeitoVisual(combatente, classesEfeito, duracaoMs = 750, tremer = false) {
    const base = document.querySelector(`#tela-batalha .batalha-${combatente} .batalha-base-sprite`);
    if (!base) return Promise.resolve();

    base.querySelectorAll(".batalha-efeito-overlay").forEach((el) => el.remove());

    const listaClasses = Array.isArray(classesEfeito) ? classesEfeito : [classesEfeito];
    const overlay = document.createElement("div");
    overlay.classList.add("batalha-efeito-overlay", ...listaClasses.filter(Boolean));
    overlay.setAttribute("aria-hidden", "true");
    base.appendChild(overlay);

    if (tremer) {
        base.classList.remove("batalha-tremer");
        void base.offsetWidth;
        base.classList.add("batalha-tremer");
    }

    return new Promise((resolve) => {
        let finalizado = false;

        const concluir = () => {
            if (finalizado) return;
            finalizado = true;
            overlay.removeEventListener("animationend", concluir);
            clearTimeout(timer);
            overlay.remove();
            if (tremer) base.classList.remove("batalha-tremer");
            resolve();
        };

        overlay.addEventListener("animationend", concluir, { once: true });
        const timer = setTimeout(concluir, duracaoMs + 80);
    });
}

async function tocarEfeitoItem(item) {
    if (!item) return;

    if (item.tipo === TIPOS_ITEM.CURA) {
        await tocarEfeitoVisual("jogador", "efeito-cura", 750);
        return;
    }

    if (item.tipo === TIPOS_ITEM.BUFF) {
        const classes = ["efeito-buff"];
        if (item.atributo) classes.push(`efeito-buff-${item.atributo}`);
        await tocarEfeitoVisual("jogador", classes, 750);
        return;
    }

    if (item.tipo === TIPOS_ITEM.ATAQUE) {
        const spritesInimigo = obterSpritesInimigo(inimigoAtual);
        await Promise.all([
            tocarEfeitoVisual("inimigo", "efeito-magia", 750, true),
            tocarSpriteBatalhaUmaVez("inimigo", spritesInimigo.HURT)
        ]);
    }
}

async function executarContraAtaqueUI(ataqueInimigo, prefixo, { jaAtordoadoNesteTurno = false } = {}) {
    if (!ataqueInimigo?.executou) {
        atualizarStatusArena();
        return;
    }

    // Aguarda entre a ação do jogador e o turno do inimigo.
    await esperar(ATRASO_TURNO_INIMIGO_MS);

    const acao = ataqueInimigo.acao;

    if (acao === INIMIGO_ATORDOADO) {
        const restantes = ataqueInimigo.turnosAtordoadoRestantes ?? motorAtual?.turnosAtordoadoInimigo ?? 0;
        const textoRodadas = restantes > 0
            ? ` (${restantes} rodada${restantes === 1 ? "" : "s"} restante${restantes === 1 ? "" : "s"})`
            : "";

        exibirMensagemBatalha(`${inimigoAtual.nome} está atordoado e perdeu a vez!${textoRodadas}`);

        if (!jaAtordoadoNesteTurno && typeof tocarSomAtordoar === "function") {
            tocarSomAtordoar();
        }

        await tocarEfeitoVisual("inimigo", "efeito-atordoar", 750, true);
        atualizarStatusArena();
        return;
    }

    if (acao === INIMIGO_DEFENDEU) {
        if (typeof tocarSomDefesa === "function") tocarSomDefesa();
        exibirMensagemBatalha(`${inimigoAtual.nome} assumiu postura defensiva!`);
        atualizarStatusArena({ inimigoDefendendo: true });
        await tocarEfeitoVisual("inimigo", "efeito-escudo", 700);
        atualizarStatusArena();
        return;
    }

    if (acao === CHEFE_CARREGOU) {
        exibirMensagemBatalha(`${inimigoAtual.nome} está carregando ${inimigoAtual.nomeEspecial ?? "um ataque especial"}! Defenda-se ou atordoe-o!`);
        atualizarStatusArena({ chefeCarregando: true });
        await tocarEfeitoVisual("inimigo", "efeito-especial-chefe", 750);
        atualizarStatusArena();
        return;
    }

    const esquivou = Boolean(ataqueInimigo.esquivou);
    const ehEspecial = Boolean(ataqueInimigo.especial || acao === CHEFE_ESPECIAL);
    let mensagem;

    if (esquivou) {
        mensagem = ehEspecial
            ? `${inimigoAtual.nome} lançou um ataque especial, mas você esquivou!`
            : `${prefixo}, mas você esquivou!`;
    } else if (ehEspecial) {
        mensagem = `${(inimigoAtual.nomeEspecial ?? "ATAQUE ESPECIAL").toUpperCase()}! ${inimigoAtual.nome} golpeou com fúria e causou ${ataqueInimigo.dano} de dano!`;
    } else {
        mensagem = `${prefixo} e causou ${ataqueInimigo.dano} de dano!`;
    }

    exibirMensagemBatalha(mensagem);
    atualizarStatusArena({jogadorEsquivou: esquivou});

    if (ehEspecial) {
        await tocarEfeitoVisual("inimigo", "efeito-especial-chefe", 500);
        if (!esquivou) {
            await Promise.all([
                animarAtaqueInimigo(inimigoAtual, false),
                tocarEfeitoVisual("jogador", "efeito-dano-pesado", 600, true)
            ]);
        } else {
            await animarAtaqueInimigo(inimigoAtual, true);
        }
    } else {
        await animarAtaqueInimigo(inimigoAtual, esquivou);
    }

    atualizarStatusArena();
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

     const { dano, esquivou, defendido } = resultado.resultadoJogador;

    exibirMensagemBatalha(
        esquivou
            ? `${inimigoAtual.nome} esquivou do seu ataque!`
            : `Você atacou ${inimigoAtual.nome} e causou ${dano} de dano!${defendido ? " (a guarda dele reduziu o dano)" : ""}`
    );

    // Anima o ataque do jogador
    await animarAtaqueJogador(inimigoAtual, esquivou);

    atualizarVidaInimigo(inimigoAtual.vida, inimigoAtual.vidaMax);
    atualizarStatusArena({inimigoEsquivou: esquivou});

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

    const resJogador = resultado.resultadoJogador ?? {};
    const atordoou = Boolean(resJogador.atordoou || resJogador.atordoado);

    if (typeof tocarSomDefesa === "function") tocarSomDefesa();

    atualizarStatusArena({
        jogadorDefendendo: true,
        ...(atordoou ? {
            turnosAtordoadoInimigo: resJogador.turnosAtordoado ?? motorAtual?.turnosAtordoadoInimigo ?? 2
        } : {})
    });

    if (atordoou) {
        exibirMensagemBatalha(`Você se defendeu e atordoou ${inimigoAtual.nome}!`);
        if (typeof tocarSomAtordoar === "function") tocarSomAtordoar();
        await Promise.all([
            tocarEfeitoVisual("jogador", "efeito-escudo", 700),
            tocarEfeitoVisual("inimigo", "efeito-atordoar", 800, true)
        ]);
    } else {
        exibirMensagemBatalha("Você se defendeu!");
        await tocarEfeitoVisual("jogador", "efeito-escudo", 700);
    }

    await executarContraAtaqueUI(resultado.ataqueInimigo, `${inimigoAtual.nome} atacou`, {
        jaAtordoadoNesteTurno: atordoou
    });

    atualizarVidaJogador(jogador.vida, jogador.vidaMax);
    atualizarVidaInimigo(inimigoAtual.vida, inimigoAtual.vidaMax);
    atualizarStatusArena();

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
    atualizarStatusArena();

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

    limparEfeitosVisuaisArena();
    atualizarStatusArena();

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
    limparEfeitosVisuaisArena();
    atualizarStatusArena();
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

        const itemSelecionado = evento.detail?.item;
        const resultado = motorAtual.executarTurnoItem(itemSelecionado);

        if (!resultado.executou) {
            exibirMensagemBatalha(
                resultado.motivo || "Não foi possível usar o item."
            );

            alternarBotoesBatalha(true);
            return;
        }

        if (typeof tocarSomUsarItem === "function") {
            tocarSomUsarItem();
        } else if (typeof tocarSomItem === "function") {
            tocarSomItem();
        }

        exibirMensagemBatalha(resultado.mensagemItem);

        permitirUsarItem(jogador.inventario.length > 0);

        atualizarVidaJogador(resultado.vidaJogadorAposItem ?? jogador.vida, jogador.vidaMax);
        atualizarVidaInimigo(inimigoAtual.vida, inimigoAtual.vidaMax);
        atualizarStatusArena();

        await tocarEfeitoItem(itemSelecionado);

        // Verifica se o item derrotou o inimigo.
        if (resultado.estado === BATALHA_VITORIA) {
            await tratarVitoriaBatalha();
            return;
        }

        // Anima o contra-ataque.
        await executarContraAtaqueUI(resultado.ataqueInimigo, `${inimigoAtual.nome} atacou`);

        atualizarVidaJogador(jogador.vida, jogador.vidaMax);
        atualizarStatusArena();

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
