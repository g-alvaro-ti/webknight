// ============================================================
// fim-de-jogo.js — Tela de derrota, pontuação e placar (item 7 do trabalho)
//
// Uso: o motor da batalha chama fimDeJogo() quando a vida do jogador chega a zero.
// O conteúdo da #tela-fim é criado aqui (mesmo padrão de painel-jogador.js e inventario.js)
// e o visual fica em assets/css/tela-fim.css.
//
// Placar:
//  - jogador logado e com conexão -> placar GLOBAL no Firestore (coleção "placar", ver firebase.js);
//  - sem login, ou se o Firebase falhar -> placar LOCAL no localStorage (fallback).
// A tela aparece na hora; o placar é preenchido quando a resposta chega.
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

const TAMANHO_PLACAR = 10;                       // linhas exibidas na tela
const CHAVE_PLACAR_LOCAL = "webknight:placar";   // chave do placar de fallback no localStorage
const MAX_ENTRADAS_LOCAL = 100;                  // quantas pontuações o fallback guarda

let jogoEncerrado = false;

// PONTUAÇÃO E PERFIL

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

// Título de perfil, escolhido pelos contadores da Narrativa.
// A ordem importa: a primeira regra que bater vence (do título mais raro para o mais comum).
export function calcularTituloPerfil(narrativa) {
    if (!narrativa) return "Aventureiro Anônimo";

    const { chefesDerrotados, batalhasVencidas, batalhasFugidas, inimigosDerrotados, transicoes } = narrativa;

    // Derrotou pelo menos um chefe
    if (chefesDerrotados >= 1) return "Caçador de Chefes";

    // Fugiu de mais batalhas do que venceu
    if (batalhasFugidas > batalhasVencidas) return "Sobrevivente Furtivo";

    // Venceu muitos inimigos comuns
    if (inimigosDerrotados >= 5) return "Guerreiro Destemido";

    // Andou bastante, mas lutou pouco
    if (transicoes >= 3) return "Explorador Curioso";

    return "Aventureiro Novato";
}

// PLACAR LOCAL (fallback: sem login ou sem conexão com o Firebase)

function lerPlacarLocal() {
    try {
        const dados = JSON.parse(localStorage.getItem(CHAVE_PLACAR_LOCAL));
        return Array.isArray(dados) ? dados : [];
    } catch {
        return [];
    }
}

// Maior pontuação primeiro; em empate, quem chegou antes fica na frente.
function ordenarPlacarLocal(lista) {
    return [...lista].sort((a, b) => b.pontuacao - a.pontuacao || a.id - b.id);
}

// Guarda a pontuação desta partida e devolve o que a tela precisa mostrar.
function salvarPontuacaoLocal(nome, pontuacao) {
    const todas = lerPlacarLocal();
    const recordeAnterior = Math.max(0, ...todas.filter((e) => e.nome === nome).map((e) => e.pontuacao));

    // O id só serve para desempatar e para destacar a linha; a parte aleatória evita ids iguais.
    const entrada = { id: Date.now() + Math.random(), nome, pontuacao };
    todas.push(entrada);

    const ordenadas = ordenarPlacarLocal(todas).slice(0, MAX_ENTRADAS_LOCAL);
    try {
        localStorage.setItem(CHAVE_PLACAR_LOCAL, JSON.stringify(ordenadas));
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
            <p class="fim-perfil" id="fim-perfil"></p>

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

            <h2 class="fim-placar-titulo" id="fim-placar-titulo">PLACAR GLOBAL</h2>
            <ol class="fim-placar" id="fim-placar"></ol>
            <p class="fim-posicao" id="fim-posicao"></p>
            <p class="fim-posicao" id="fim-status"></p>

            <button type="button" class="fim-botao" id="btn-fim-menu">VOLTAR AO MENU</button>
            <a class="fim-botao fim-botao-avaliar" id="btn-fim-avaliar" href="https://forms.gle/VDCMqVyBEQLvZrxx5" target="_blank" rel="noopener noreferrer">AVALIE O JOGO!</a>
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

// Parte da tela que não depende da rede: perfil, pontuação desta partida e o detalhamento dela.
function renderizarTelaFim(narrativa, pontos) {
    definirTexto("fim-subtitulo", `${jogador.nome}, sua jornada termina aqui.`);
    definirTexto("fim-perfil", `Perfil: ${calcularTituloPerfil(narrativa)}`);
    definirTexto("fim-pontuacao-atual", pontos);
    definirTexto("fim-pontuacao-recorde", "...");
    definirTexto("fim-placar-titulo", "PLACAR GLOBAL");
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
        lista.replaceChildren(criarLinhaAviso("Carregando placar..."));
    }
}

// Desenha o top 10 (global ou local). Se o jogador ficou fora dele, a linha dele vem depois de um "...".
// "idDestaque" é o id da linha a destacar; "entradaDestaque" é a linha mostrada caso ela não esteja no top.
function renderizarPlacar(placar, idDestaque, entradaDestaque, posicao) {
    const lista = document.getElementById("fim-placar");
    if (!lista) return;

    lista.replaceChildren();

    if (placar.length === 0) {
        lista.appendChild(criarLinhaAviso("Nenhuma pontuação registrada ainda."));
        return;
    }

    placar.forEach((entrada, i) => {
        lista.appendChild(criarLinhaPlacar(i + 1, entrada, entrada.id === idDestaque));
    });

    const estaNoTop = placar.some((entrada) => entrada.id === idDestaque);
    if (entradaDestaque && !estaNoTop) {
        lista.appendChild(criarLinhaAviso("..."));
        lista.appendChild(criarLinhaPlacar(posicao || "?", entradaDestaque, true));
    }

    definirTexto("fim-posicao", posicao > 0 ? `Sua posição: ${posicao}º` : "");
}

// PLACAR: GLOBAL (Firebase) COM FALLBACK LOCAL

// Grava o recorde no Firestore, busca o top 10 e desenha. Qualquer falha de rede lança erro
// para quem chamou, que então usa o placar local.
async function mostrarPlacarGlobal(usuario, pontos) {
    const resultado = await salvarRecordeGlobal(usuario, jogador.nome, pontos);
    const placar = await carregarPlacarGlobal(TAMANHO_PLACAR);

    // Posição: se está no top 10, vem da própria lista; senão, conta quantos têm pontuação maior
    let posicao = placar.findIndex((entrada) => entrada.id === usuario.uid) + 1; // 0 = fora do top
    if (posicao === 0) posicao = await obterPosicaoGlobal(resultado.recorde);

    const entradaJogador = { id: usuario.uid, nome: jogador.nome, pontuacao: resultado.recorde };

    definirTexto("fim-placar-titulo", "PLACAR GLOBAL");
    definirTexto("fim-pontuacao-recorde", resultado.recorde);
    definirTexto("fim-status", "");

    const aviso = document.getElementById("fim-novo-recorde");
    if (aviso) aviso.hidden = !resultado.novoRecorde;

    renderizarPlacar(placar, usuario.uid, entradaJogador, posicao);
}

// Fallback: salva e mostra o placar do localStorage, explicando por que não é o global.
function mostrarPlacarLocal(pontos, motivo) {
    const resultado = salvarPontuacaoLocal(jogador.nome, pontos);

    definirTexto("fim-placar-titulo", "PLACAR LOCAL");
    definirTexto("fim-pontuacao-recorde", resultado.recorde);
    definirTexto("fim-status", motivo);

    const aviso = document.getElementById("fim-novo-recorde");
    if (aviso) aviso.hidden = !resultado.novoRecorde;

    renderizarPlacar(resultado.placar, resultado.entrada.id, resultado.entrada, resultado.posicao);
}

// Escolhe entre o placar global e o local. Roda depois de a tela já estar visível.
async function atualizarPlacar(pontos) {
    const usuario = obterUsuarioAtual();

    if (!usuario?.email) {
        mostrarPlacarLocal(pontos, "Você não está logado: a pontuação foi salva só neste navegador. Faça login para entrar no placar global.");
        return;
    }

    try {
        await mostrarPlacarGlobal(usuario, pontos);
    } catch (erro) {
        console.warn("Não foi possível usar o placar global; usando o placar local.", erro);
        mostrarPlacarLocal(pontos, "Sem conexão com o placar global: a pontuação foi salva só neste navegador.");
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

    // Sem await de propósito: o placar chega quando o Firebase responder
    atualizarPlacar(pontos);
}

criarTelaFim();