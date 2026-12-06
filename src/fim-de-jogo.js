// ============================================================
// fim-de-jogo.js — Tela de derrota, pontuação e placar (item 7 do trabalho)
//
// Uso: o motor da batalha chama fimDeJogo() quando a vida do jogador chega a zero.
// O conteúdo da #tela-fim é criado aqui (mesmo padrão de painel-jogador.js e inventario.js)
// e o visual fica em assets/css/tela-fim.css.
//
// O placar é guardado no localStorage. Quando o Firebase entrar, só salvarPontuacao()
// e lerPlacar() precisam mudar.
// ============================================================

import { obterNarrativa } from "./prompt.js";
import { jogador } from "./painel-jogador.js";
import * as mapaJogo from "./mapa.js";
import { obterUsuarioAtual, limparProgressoFirebase } from "./firebase.js";

// ---- Pontuação: premia risco (chefes) e sobrevivência (cenários), não andar à toa ----
const PONTOS = Object.freeze({
    INIMIGO: 100,   // por inimigo comum derrotado
    CHEFE: 500,     // por chefe derrotado
    CENARIO: 50,    // por cenário atravessado
    FUGA: -10       // por batalha em que fugiu
});

const CHAVE_PLACAR = "webknight:placar";
const TAMANHO_PLACAR = 10;      // linhas exibidas na tela
const MAX_ENTRADAS = 100;       // quantas pontuações ficam guardadas

let jogoEncerrado = false;

// PONTUAÇÃO E PLACAR

export function calcularPontuacao(narrativa) {
    if (!narrativa) return 0;

    const total = narrativa.inimigosDerrotados * PONTOS.INIMIGO
                + narrativa.chefesDerrotados * PONTOS.CHEFE
                + narrativa.transicoes * PONTOS.CENARIO
                + narrativa.batalhasFugidas * PONTOS.FUGA;

    return Math.max(0, total);
}

function lerPlacar() {
    try {
        const dados = JSON.parse(localStorage.getItem(CHAVE_PLACAR));
        return Array.isArray(dados) ? dados : [];
    } catch {
        return [];
    }
}

// Maior pontuação primeiro; em empate, quem chegou antes fica na frente.
function ordenar(lista) {
    return [...lista].sort((a, b) => b.pontuacao - a.pontuacao || a.id - b.id);
}

export function obterPlacar() {
    return ordenar(lerPlacar()).slice(0, TAMANHO_PLACAR);
}

// Guarda a pontuação desta partida e devolve o que a tela precisa mostrar.
export function salvarPontuacao(nome, pontuacao) {
    const todas = lerPlacar();
    const recordeAnterior = Math.max(0, ...todas.filter(e => e.nome === nome).map(e => e.pontuacao));

    // O id só serve para desempatar (quem chegou antes fica na frente); a parte aleatória evita ids iguais.
    const entrada = { id: Date.now() + Math.random(), nome, pontuacao };
    todas.push(entrada);

    const ordenadas = ordenar(todas).slice(0, MAX_ENTRADAS);
    try {
        localStorage.setItem(CHAVE_PLACAR, JSON.stringify(ordenadas));
    } catch {
        // sem armazenamento disponível: o placar só vale para esta partida
    }

    return {
        entrada,
        posicao: ordenadas.indexOf(entrada) + 1, // 0 = ficou fora do placar guardado
        recorde: Math.max(recordeAnterior, pontuacao),
        novoRecorde: pontuacao > recordeAnterior,
        placar: ordenadas.slice(0, TAMANHO_PLACAR)
    };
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
                    <span class="fim-valor" id="fim-pontuacao-recorde">0</span>
                </div>
            </div>
            <p class="fim-novo-recorde" id="fim-novo-recorde" hidden>★ NOVO RECORDE! ★</p>

            <ul class="fim-resumo" id="fim-resumo"></ul>

            <h2 class="fim-placar-titulo">PLACAR</h2>
            <ol class="fim-placar" id="fim-placar"></ol>
            <p class="fim-posicao" id="fim-posicao"></p>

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

function criarLinhaPlacar(posicao, entrada, ehAtual) {
    const linha = document.createElement("li");
    linha.classList.add("fim-placar-item");
    if (ehAtual) linha.classList.add("fim-placar-atual");

    for (const texto of [`#${posicao}`, entrada.nome, entrada.pontuacao]) {
        const celula = document.createElement("span");
        celula.textContent = String(texto);
        linha.appendChild(celula);
    }

    return linha;
}

function renderizarTelaFim(narrativa, pontos, resultado) {
    definirTexto("fim-subtitulo", `${jogador.nome}, sua jornada termina aqui.`);
    definirTexto("fim-pontuacao-atual", pontos);
    definirTexto("fim-pontuacao-recorde", resultado.recorde);

    const aviso = document.getElementById("fim-novo-recorde");
    if (aviso) aviso.hidden = !resultado.novoRecorde;

    // Resumo da partida
    const resumo = document.getElementById("fim-resumo");
    if (resumo) {
        resumo.replaceChildren();

        const itens = [
            ["Cenários percorridos", narrativa?.transicoes ?? 0],
            ["Inimigos derrotados", narrativa?.inimigosDerrotados ?? 0],
            ["Chefes derrotados", narrativa?.chefesDerrotados ?? 0],
            ["Batalhas em que fugiu", narrativa?.batalhasFugidas ?? 0]
        ];

        for (const [rotulo, valor] of itens) {
            const li = document.createElement("li");
            const nomeItem = document.createElement("span");
            const valorItem = document.createElement("span");
            nomeItem.textContent = rotulo;
            valorItem.textContent = String(valor);
            li.append(nomeItem, valorItem);
            resumo.appendChild(li);
        }
    }

    // Placar: top 10, com a linha desta partida destacada.
    // Se ficou fora do top 10, a linha dela aparece depois de um separador.
    const lista = document.getElementById("fim-placar");
    if (lista) {
        lista.replaceChildren();

        resultado.placar.forEach((entrada, i) => {
            lista.appendChild(criarLinhaPlacar(i + 1, entrada, entrada === resultado.entrada));
        });

        const foraDoTop = resultado.posicao === 0 || resultado.posicao > TAMANHO_PLACAR;
        if (foraDoTop) {
            const separador = document.createElement("li");
            separador.classList.add("fim-placar-separador");
            separador.textContent = "...";
            lista.appendChild(separador);
            lista.appendChild(criarLinhaPlacar(resultado.posicao || "?", resultado.entrada, true));
        }
    }

    definirTexto("fim-posicao", resultado.posicao > 0 ? `Sua posição: ${resultado.posicao}º` : "");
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
    const resultado = salvarPontuacao(jogador.nome, pontos);

    const usuario = obterUsuarioAtual();
    if (usuario?.email) {
        limparProgressoFirebase(usuario.email).catch((erro) => {
            console.warn("Não foi possível limpar o progresso salvo no Firebase:", erro);
        });
    }

    renderizarTelaFim(narrativa, pontos, resultado);

    // Funções de script.js (scripts clássicos ficam disponíveis globalmente)
    exibirJogo(true);
    exibirBatalhaTurno(true);
    exibirTelaFinal(false);

    window.scrollTo(0, 0);
}

criarTelaFim();