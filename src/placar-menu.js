// ============================================================
// placar-menu.js — Botão PLACAR da tela inicial
//
// Abre um modal com o placar global (coleção "placar" do Firestore), paginado:
// carrega 10 jogadores por vez e o botão "CARREGAR MAIS" busca os próximos.
// Assim todos os jogadores podem ser vistos sem ler a coleção inteira de uma vez.
// As funções de rede ficam em firebase.js; aqui só existe a parte da tela.
// O visual das linhas reaproveita as classes de assets/css/tela-fim.css.
// ============================================================

import { carregarPaginaPlacar, obterUsuarioAtual } from "./firebase.js";

const TAMANHO_PAGINA = 10;

const botaoPlacar = document.querySelector("#btn-placar");
const modalPlacar = document.querySelector("#modal-placar");
const listaPlacar = document.querySelector("#placar-menu-lista");
const statusPlacar = document.querySelector("#placar-menu-status");
const botaoMais = document.querySelector("#placar-menu-mais");

// Estado da paginação (reiniciado toda vez que o modal é aberto)
let cursor = null;          // último documento da página já exibida
let proximaPosicao = 1;     // posição que a próxima linha vai receber (continua entre páginas)
let carregando = false;     // evita pedidos repetidos se o usuário clicar várias vezes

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

// Busca uma página e a coloca no fim da lista. Serve para a primeira página e para as seguintes.
async function carregarProximaPagina() {
    if (carregando) return;
    carregando = true;
    botaoMais.disabled = true;
    statusPlacar.textContent = "";

    try {
        const pagina = await carregarPaginaPlacar(TAMANHO_PAGINA, cursor);

        // Na primeira página, tira o "Carregando..." antes de colocar as linhas
        if (cursor === null) listaPlacar.replaceChildren();

        if (pagina.entradas.length === 0 && cursor === null) {
            listaPlacar.appendChild(criarLinhaAviso("Nenhuma pontuação registrada ainda."));
        }

        // Se o jogador estiver logado e aparecer nesta página, a linha dele fica destacada
        const idJogador = obterUsuarioAtual()?.uid;

        for (const entrada of pagina.entradas) {
            listaPlacar.appendChild(criarLinhaPlacar(proximaPosicao++, entrada, entrada.id === idJogador));
        }

        cursor = pagina.cursor;
        botaoMais.hidden = !pagina.temMais;
    } catch (erro) {
        console.warn("Não foi possível carregar o placar global:", erro);

        if (cursor === null) {
            // Falhou já na primeira página: a lista inteira vira a mensagem de erro
            listaPlacar.replaceChildren(criarLinhaAviso("Não foi possível carregar o placar global."));
        } else {
            // Falhou numa página seguinte: mantém o que já foi carregado e deixa tentar de novo
            statusPlacar.textContent = "Não foi possível carregar mais jogadores. Tente novamente.";
            botaoMais.hidden = false;
        }
    } finally {
        carregando = false;
        botaoMais.disabled = false;
    }
}

// Abre o modal sempre a partir da primeira página, para o placar nunca ficar desatualizado
function abrirPlacar() {
    cursor = null;
    proximaPosicao = 1;
    botaoMais.hidden = true;
    statusPlacar.textContent = "";
    listaPlacar.replaceChildren(criarLinhaAviso("Carregando placar global..."));
    modalPlacar.hidden = false;

    carregarProximaPagina();
}

if (botaoPlacar && modalPlacar && listaPlacar && statusPlacar && botaoMais) {
    botaoPlacar.addEventListener("click", abrirPlacar);
    botaoMais.addEventListener("click", carregarProximaPagina);
}