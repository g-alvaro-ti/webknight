// ============================================================
// placar-menu.js — Botão PLACAR da tela inicial
//
// Abre um modal com o top 10 do placar global (coleção "placar" do Firestore).
// As funções de rede ficam em firebase.js; aqui só existe a parte da tela.
// O visual das linhas reaproveita as classes de assets/css/tela-fim.css.
// ============================================================

import { carregarPlacarGlobal, obterUsuarioAtual } from "./firebase.js";

const TAMANHO_PLACAR = 10;

const botaoPlacar = document.querySelector("#btn-placar");
const modalPlacar = document.querySelector("#modal-placar");
const listaPlacar = document.querySelector("#placar-menu-lista");

// Linha do placar: "#posição | nome | pontuação"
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

// Linha de texto simples ("Carregando...", erro, placar vazio)
function criarLinhaAviso(texto) {
    const linha = document.createElement("li");
    linha.classList.add("fim-placar-separador");
    linha.textContent = texto;
    return linha;
}

// Abre o modal e busca o placar no Firebase a cada abertura (assim ele nunca fica desatualizado)
async function abrirPlacar() {
    modalPlacar.hidden = false;
    listaPlacar.replaceChildren(criarLinhaAviso("Carregando placar global..."));

    try {
        const placar = await carregarPlacarGlobal(TAMANHO_PLACAR);

        if (placar.length === 0) {
            listaPlacar.replaceChildren(criarLinhaAviso("Nenhuma pontuação registrada ainda."));
            return;
        }

        // Se o jogador estiver logado e no top 10, a linha dele fica destacada
        const idJogador = obterUsuarioAtual()?.uid;

        listaPlacar.replaceChildren(
            ...placar.map((entrada, i) => criarLinhaPlacar(i + 1, entrada, entrada.id === idJogador))
        );
    } catch (erro) {
        console.warn("Não foi possível carregar o placar global:", erro);
        listaPlacar.replaceChildren(criarLinhaAviso("Não foi possível carregar o placar global."));
    }
}

if (botaoPlacar && modalPlacar && listaPlacar) {
    botaoPlacar.addEventListener("click", abrirPlacar);
}