// ============================================================
// fim-de-jogo.js — Tela de derrota, pontuação e placar global (item 7 do trabalho)
//
// Uso: o motor da batalha chama fimDeJogo() quando a vida do jogador chega a zero.
// O conteúdo da #tela-fim é criado aqui (mesmo padrão de painel-jogador.js e inventario.js)
// e o visual fica em assets/css/tela-fim.css.
//
// O placar é global e fica no Firestore (coleção "placar", ver firebase.js).
// A tela aparece na hora; o placar é preenchido quando o Firebase responde.
// ============================================================

import { obterNarrativa } from "./prompt.js";
import { jogador } from "./painel-jogador.js";
import * as mapaJogo from "./mapa.js";
import {
    obterUsuarioAtual,
    limparProgressoFirebase,
    salvarRecordeGlobal,
    carregarPlacarGlobal,
    obterPosicaoGlobal
} from "./firebase.js";

// ---- Pontuação: premia risco (chefes) e sobrevivência (cenários), não andar à toa ----
const PONTOS = Object.freeze({
    INIMIGO: 100,   // por inimigo comum derrotado
    CHEFE: 500,     // por chefe derrotado
    CENARIO: 50,    // por cenário atravessado
    FUGA: -10       // por batalha em que fugiu
});

const TAMANHO_PLACAR = 10;      // linhas exibidas na tela

let jogoEncerrado = false;

// PONTUAÇÃO

// Quanto cada tipo de ação rendeu na partida. Serve para a pontuação total e para o resumo da tela.
export function detalharPontuacao(narrativa) {
    const itens = [
        { rotulo: "Inimigos derrotados",    quantidade: narrativa?.inimigosDerrotados ?? 0, pontosCada: PONTOS.INIMIGO },
        { rotulo: "Chefes derrotados",      quantidade: narrativa?.chefesDerrotados ?? 0,   pontosCada: PONTOS.CHEFE },
        { rotulo: "Cenários percorridos",   quantidade: narrativa?.transicoes ?? 0,         pontosCada: PONTOS.CENARIO },
        { rotulo: "Batalhas em que fugiu",  quantidade: narrativa?.batalhasFugidas ?? 0,    pontosCada: PONTOS.FUGA }
    ];

    return itens.map((item) => ({ ...item, pontos: item.quantidade * item.pontosCada }));
}

export function calcularPontuacao(narrativa) {
    if (!narrativa) return 0;

    const total = detalharPontuacao(narrativa).reduce((soma, item) => soma + item.pontos, 0);
    return Math.max(0, total);
}

// TELA

function criarTelaFim() {
    const tela = document.querySelector("#tela-fim");
    if (!tela) return;

    tela.innerHTML = `
        <div class="fim-container">
            <h1 class="fim-titulo">FIM DE JOGO</h1>
            <p class="fim-subtitulo" id="fim-subtitulo"></p>

            <div class="fim-pontuacao">
                <div class="fim-caixa">
                    <span class="fim-rotulo">PONTUAÇÃO</span>
                    <span class="fim-valor" id="fim-pontuacao-atual">0</span>
                </div>
                <div class="fim-caixa">
                    <span class="fim-rotulo">SEU RECORDE</span>
                    <span class="fim-valor" id="fim-pontuacao-recorde">...</span>
                </div>
            </div>
            <p class="fim-novo-recorde" id="fim-novo-recorde" hidden>★ NOVO RECORDE! ★</p>

            <ul class="fim-resumo" id="fim-resumo"></ul>

            <h2 class="fim-placar-titulo">PLACAR GLOBAL</h2>
            <ol class="fim-placar" id="fim-placar"></ol>
            <p class="fim-posicao" id="fim-posicao"></p>
            <p class="fim-posicao" id="fim-status"></p>

            <button type="button" class="fim-botao" id="btn-fim-menu">VOLTAR AO MENU</button>
        </div>
    `;

    // Recarregar a página reinicia todo o estado do jogo e volta à tela inicial.
    document.getElementById("btn-fim-menu").addEventListener("click", () => location.reload());
}

function definirTexto(id, valor) {
    const elemento = document.getElementById(id);
    if (elemento) elemento.textContent = String(valor);
}

function criarLinhaPlacar(posicao, entrada, ehDoJogador) {
    const linha = document.createElement("li");
    linha.classList.add("fim-placar-item");
    if (ehDoJogador) linha.classList.add("fim-placar-atual");

    for (const texto of [`#${posicao}`, entrada.nome, entrada.pontuacao]) {
        const celula = document.createElement("span");
        celula.textContent = String(texto);
        linha.appendChild(celula);
    }

    return linha;
}

// Linha de texto simples dentro do placar (usada para "...", "carregando" e mensagens de erro).
function criarLinhaAviso(texto) {
    const linha = document.createElement("li");
    linha.classList.add("fim-placar-separador");
    linha.textContent = texto;
    return linha;
}

// Parte da tela que não depende da rede: pontuação desta partida e o detalhamento dela.
function renderizarTelaFim(narrativa, pontos) {
    definirTexto("fim-subtitulo", `${jogador.nome}, sua jornada termina aqui.`);
    definirTexto("fim-pontuacao-atual", pontos);
    definirTexto("fim-pontuacao-recorde", "...");
    definirTexto("fim-posicao", "");
    definirTexto("fim-status", "");

    const aviso = document.getElementById("fim-novo-recorde");
    if (aviso) aviso.hidden = true;

    // Resumo da partida: quantidade de cada ação e quantos pontos ela rendeu
    const resumo = document.getElementById("fim-resumo");
    if (resumo) {
        resumo.replaceChildren();

        for (const item of detalharPontuacao(narrativa)) {
            const li = document.createElement("li");
            const nomeItem = document.createElement("span");
            const valorItem = document.createElement("span");

            nomeItem.textContent = `${item.rotulo}: ${item.quantidade}`;
            valorItem.textContent = item.pontos > 0 ? `+${item.pontos}` : String(item.pontos);

            li.append(nomeItem, valorItem);
            resumo.appendChild(li);
        }
    }

    const lista = document.getElementById("fim-placar");
    if (lista) {
        lista.replaceChildren(criarLinhaAviso("Carregando placar global..."));
    }
}

// Desenha o top 10 global. Se o jogador ficou fora do top 10, a linha dele vem depois de um "...".
function renderizarPlacar(placar, idJogador, entradaJogador, posicao) {
    const lista = document.getElementById("fim-placar");
    if (!lista) return;

    lista.replaceChildren();

    if (placar.length === 0) {
        lista.appendChild(criarLinhaAviso("Nenhuma pontuação registrada ainda."));
        return;
    }

    placar.forEach((entrada, i) => {
        lista.appendChild(criarLinhaPlacar(i + 1, entrada, entrada.id === idJogador));
    });

    const estaNoTop = placar.some((entrada) => entrada.id === idJogador);
    if (entradaJogador && !estaNoTop) {
        lista.appendChild(criarLinhaAviso("..."));
        lista.appendChild(criarLinhaPlacar(posicao, entradaJogador, true));
    }

    definirTexto("fim-posicao", posicao > 0 ? `Sua posição: ${posicao}º` : "");
}

// FIREBASE

// Grava o recorde (se for o caso) e busca o placar global. Roda depois de a tela já estar visível.
async function atualizarPlacarGlobal(pontos) {
    const usuario = obterUsuarioAtual();
    let recorde = null;

    // 1) Salva a pontuação no placar global (só jogadores logados têm um documento próprio)
    if (usuario) {
        try {
            const resultado = await salvarRecordeGlobal(usuario, jogador.nome, pontos);
            recorde = resultado.recorde;

            definirTexto("fim-pontuacao-recorde", recorde);

            const aviso = document.getElementById("fim-novo-recorde");
            if (aviso) aviso.hidden = !resultado.novoRecorde;
        } catch (erro) {
            console.warn("Não foi possível salvar a pontuação no placar global:", erro);
            definirTexto("fim-pontuacao-recorde", "—");
            definirTexto("fim-status", "Não foi possível salvar sua pontuação no placar global.");
        }
    } else {
        definirTexto("fim-pontuacao-recorde", "—");
        definirTexto("fim-status", "Faça login para registrar sua pontuação no placar global.");
    }

    // 2) Busca o top 10 e, se o jogador ficou de fora dele, a posição real dele
    try {
        const placar = await carregarPlacarGlobal(TAMANHO_PLACAR);

        let posicao = placar.findIndex((entrada) => entrada.id === usuario?.uid) + 1; // 0 = fora do top
        let entradaJogador = null;

        if (usuario && recorde !== null) {
            entradaJogador = { id: usuario.uid, nome: jogador.nome, pontuacao: recorde };
            if (posicao === 0) posicao = await obterPosicaoGlobal(recorde);
        }

        renderizarPlacar(placar, usuario?.uid, entradaJogador, posicao);
    } catch (erro) {
        console.warn("Não foi possível carregar o placar global:", erro);

        const lista = document.getElementById("fim-placar");
        if (lista) {
            lista.replaceChildren(criarLinhaAviso("Não foi possível carregar o placar global."));
        }
    }
}

// FIM DE JOGO

// Chamar quando a vida do jogador chegar a zero (em qualquer batalha, inclusive de chefe).
export function fimDeJogo() {
    if (jogoEncerrado) return;
    jogoEncerrado = true;

    // Trava o movimento (travarMapa é a função exportada pelo mapa.js; ver Guia de integração).
    mapaJogo.travarMapa?.(true);

    if (typeof pararMusicaMapa === "function") pararMusicaMapa();
    if (typeof tocarSomDerrota === "function") tocarSomDerrota();

    const narrativa = obterNarrativa();
    const pontos = calcularPontuacao(narrativa);

    const usuario = obterUsuarioAtual();
    if (usuario?.email) {
        limparProgressoFirebase(usuario.email).catch((erro) => {
            console.warn("Não foi possível limpar o progresso salvo no Firebase:", erro);
        });
    }

    // Mostra a tela imediatamente, sem esperar a rede
    renderizarTelaFim(narrativa, pontos);

    // Funções de script.js (scripts clássicos ficam disponíveis globalmente)
    exibirJogo(true);
    exibirBatalhaTurno(true);
    exibirTelaFinal(false);

    window.scrollTo(0, 0);

    // Sem await de propósito: o placar global chega quando o Firebase responder
    atualizarPlacarGlobal(pontos);
}

criarTelaFim();