// ============================================================
// fases.js — Fases de chefe (item 7 do trabalho)
//
// O que este módulo faz:
//  - decide se o próximo cenário é de chefe (a cada 5 transições, regra da Narrativa);
//  - cria o Chefe daquela fase (mais forte a cada chefe derrotado);
//  - deixa o mapa da fase com um único inimigo: o chefe;
//  - bloqueia a saída enquanto o chefe estiver vivo;
//  - recebe os resultados das batalhas (aoVencerBatalha / aoFugirDaBatalha).
//
// Quem chama o quê está no Guia de integração.
// ============================================================

import { Chefe } from "./classes/Chefe.js";
import { obterNarrativa } from "./prompt.js";
import { fimDeJogo } from "./fim-de-jogo.js";
import { jogador } from "./painel-jogador.js";
import { exibirModalEvolucao } from "./evolucao.js";

// Deixe false enquanto a batalha não estiver pronta: sem ela o chefe não pode ser derrotado
// e a saída do mapa ficaria bloqueada para sempre.
const FASE_DE_CHEFE_ATIVA = true;

// Legenda da matriz do mapa (a mesma usada no prompt.js).
const PISO = 0;
const INIMIGO = 3;
const JOGADOR = 4;

// Estado da fase atual. Reiniciado a cada troca de mapa (definirProximaFase).
let faseAtual = { ehChefe: false, chefe: null, chefeDerrotado: false };

// ------------------------------------------------------------
// CONSULTAS
// ------------------------------------------------------------

export function obterFaseAtual() {
    return faseAtual;
}

// Retorna os dados da fase atual para persistência no Firebase.
export function exportarFaseAtual() {
    return {
        ehChefe: Boolean(faseAtual.ehChefe),
        chefeDerrotado: Boolean(faseAtual.chefeDerrotado),
        regiao: faseAtual.chefe?.regiao ?? null
    };
}

// Restaura o estado de chefe salvo no Firebase ao continuar uma jornada.
export function restaurarFaseAtual(dadosFase, regiaoFallback = "Floresta", chefesDerrotados = 0) {
    if (!dadosFase?.ehChefe) {
        reiniciarFaseAtual();
        return faseAtual;
    }

    const regiao = dadosFase.regiao || regiaoFallback;
    faseAtual = {
        ehChefe: true,
        chefe: new Chefe(regiao, chefesDerrotados),
        chefeDerrotado: Boolean(dadosFase.chefeDerrotado)
    };

    return faseAtual;
}

// Limpa o estado de chefe quando uma nova jornada começa.
export function reiniciarFaseAtual() {
    faseAtual = {
        ehChefe: false,
        chefe: null,
        chefeDerrotado: false
    };
}

export function faseEhChefe() {
    return faseAtual.ehChefe;
}

export function obterChefeAtual() {
    return faseAtual.chefe;
}

// A saída só fica livre se a fase não for de chefe ou se o chefe já foi derrotado.
export function saidaLiberada() {
    return !faseAtual.ehChefe || faseAtual.chefeDerrotado;
}

// ------------------------------------------------------------
// PREPARAÇÃO DA FASE
// ------------------------------------------------------------

// Decide se o cenário que vai ser carregado é de chefe e guarda o resultado.
// Chamar UMA vez, no começo da troca de mapa, ANTES de pedir o mapa e a narrativa.
export function definirProximaFase(regiao) {
    const narrativa = obterNarrativa();
    const ehChefe = FASE_DE_CHEFE_ATIVA && Boolean(narrativa?.proximoCenarioSeraChefe);

    faseAtual = {
        ehChefe,
        chefe: ehChefe ? new Chefe(regiao, narrativa.chefesDerrotados) : null,
        chefeDerrotado: false
    };

    return faseAtual;
}

// Deixa só um inimigo no mapa (o chefe), o mais distante do jogador.
// Se o mapa veio sem inimigos, coloca o chefe no piso mais distante.
// Não altera a matriz original: devolve uma cópia.
export function prepararMapaDeChefe(matriz) {
    const copia = matriz.map(linha => [...linha]);

    let posJogador = null;
    const inimigos = [];
    const pisos = [];

    copia.forEach((linha, i) => linha.forEach((valor, j) => {
        if (valor === JOGADOR) posJogador = { i, j };
        else if (valor === INIMIGO) inimigos.push({ i, j });
        else if (valor === PISO) pisos.push({ i, j });
    }));

    const distancia = (c) => posJogador ? Math.abs(c.i - posJogador.i) + Math.abs(c.j - posJogador.j) : 0;
    const maisLonge = (lista) => lista.reduce((a, b) => (distancia(b) > distancia(a) ? b : a));

    const candidatos = inimigos.length > 0 ? inimigos : pisos;
    if (candidatos.length === 0) return copia;

    const posChefe = maisLonge(candidatos);

    inimigos.forEach(({ i, j }) => { copia[i][j] = PISO; });
    copia[posChefe.i][posChefe.j] = INIMIGO;

    return copia;
}

// Chamar logo DEPOIS de gerarMapa(): destaca o chefe no mapa e mostra o nome dele.
export function aplicarVisualChefe() {
    const chefe = faseAtual.chefe;
    if (!chefe) return;

    // "scale" é uma propriedade separada do "transform", então não briga com o movimento do sprite.
    const sprite = document.querySelector('.jogo-mapa-container [data-tipo="inimigo"] .sprite-animado');
    if (sprite) {
        sprite.style.scale = "1.5";
        sprite.style.filter = "drop-shadow(0 0 6px #ff2a2a)";
        sprite.style.zIndex = "5";
    }

    const local = document.querySelector(".jogo-localizacao");
    if (local) local.textContent = `${chefe.regiao} — CHEFE: ${chefe.nome}`;
}

// ------------------------------------------------------------
// AVISOS NA TELA
// ------------------------------------------------------------

function mostrarAviso(texto, duracaoMs = 2500) {
    const tela = document.querySelector("#tela-jogo");
    if (!tela) return;

    document.getElementById("aviso-fase")?.remove();

    const aviso = document.createElement("div");
    aviso.id = "aviso-fase";
    aviso.textContent = texto;
    Object.assign(aviso.style, {
        position: "fixed",
        top: "16px",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: "100",
        padding: "10px 18px",
        background: "rgba(0, 0, 0, 0.85)",
        color: "#D9C65B",
        border: "3px solid #D9C65B",
        fontSize: "14px",
        textAlign: "center"
    });

    tela.appendChild(aviso);
    setTimeout(() => aviso.remove(), duracaoMs);
}

export function avisarSaidaBloqueada() {
    mostrarAviso("O chefe bloqueia a saída! Derrote-o para continuar.");
}

// ------------------------------------------------------------
// RESULTADOS DA BATALHA (o motor da batalha chama estas funções)
// ------------------------------------------------------------

// Dados que a tela de batalha precisa para o inimigo do encontro.
// Chefe: sem fuga e com mensagem própria.
export function obterConfigBatalha(inimigo) {
    const ehChefe = Boolean(inimigo?.ehChefe);

    return {
        ehChefe,
        permitirFuga: !ehChefe,
        mensagemInicial: ehChefe
            ? `${inimigo.nome} bloqueia o seu caminho! Não há como fugir desta batalha.`
            : "Um inimigo bloqueia o seu caminho! Escolha uma ação para este turno."
    };
}

// O jogador venceu a batalha. Atualiza os contadores da Narrativa (que alimentam a pontuação)
// e, se era o chefe, libera a saída.
export function aoVencerBatalha(inimigo) {
    const narrativa = obterNarrativa();
    narrativa?.registrarBatalhaVencida();

    jogador.encerrarBuffs();

    const xpGanho = inimigo?.xpRecompensa ?? inimigo?.experiencia_dropada ?? 0;
    const niveisGanhos = jogador.ganharExperiencia(xpGanho);
    const itemDropado = jogador.sortearDrop(inimigo);

    if (inimigo?.ehChefe) {
        narrativa?.registrarChefeDerrotado();
        faseAtual.chefeDerrotado = true;

        if (typeof tocarSomVitoria === "function") tocarSomVitoria();
        const textoXp = xpGanho > 0 ? ` +${xpGanho} XP.` : "";
        mostrarAviso(`CHEFE DERROTADO!${textoXp} A saída está livre.`, 3500);
    } else {
        narrativa?.registrarInimigoDerrotado();

        const partesAviso = [];
        if (xpGanho > 0) partesAviso.push(`+${xpGanho} XP!`);
        if (itemDropado) partesAviso.push(`${itemDropado.nome} foi para o inventário.`);
        if (partesAviso.length > 0) mostrarAviso(partesAviso.join(" "));
    }

    if (niveisGanhos > 0) {
        exibirModalEvolucao(jogador, niveisGanhos);
    }
}

// O jogador fugiu da batalha.
export function aoFugirDaBatalha() {
    obterNarrativa()?.registrarBatalhaFugida();
    jogador.encerrarBuffs();
}

// ------------------------------------------------------------
// ATALHOS PARA TESTAR NO CONSOLE (podem ser apagados depois da entrega)
//   webknightTeste.forcarProximoChefe()  -> o próximo cenário (ao chegar na saída) será de chefe
//   webknightTeste.derrotarChefe()       -> simula a vitória sobre o chefe e libera a saída
//   webknightTeste.fimDeJogo()           -> abre a tela de derrota
// ------------------------------------------------------------
window.webknightTeste = {
    forcarProximoChefe() {
        const narrativa = obterNarrativa();
        if (!narrativa) {
            console.warn("Inicie o jogo (botão JOGAR) antes de usar este atalho.");
            return;
        }

        if (narrativa.ehInicio) narrativa.registrarTrecho("A jornada começou.");
        for (let i = 0; i < 10 && !narrativa.proximoCenarioSeraChefe; i++) {
            narrativa.registrarTransicao();
        }

        console.log("O próximo cenário será de chefe: vá até a saída do mapa.");
    },

    derrotarChefe() {
        if (!faseAtual.chefe) {
            console.warn("Esta fase não tem chefe.");
            return;
        }
        aoVencerBatalha(faseAtual.chefe);
    },

    fimDeJogo
};