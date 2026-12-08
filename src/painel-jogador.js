import { Jogador } from "./classes/Jogador.js";
import { STATUS_JOGADOR } from "./constants/personagens.js";

let obter_narrativa = null;
let fase_Chefe = null;
let obterFaseAtual = null;
let transicoesChefe = 5;
let promessaModulos = null;

function carregarModulosAuxiliares() {
    if (!promessaModulos) {
        promessaModulos = Promise.all([
            import("./prompt.js"),
            import("./fases.js"),
            import("./classes/Narrativa.js")
        ]).then(([promptMod, fasesMod, narrativaMod]) => {
            obter_narrativa = promptMod.obterNarrativa;
            fase_Chefe = fasesMod.faseEhChefe;
            obterFaseAtual = fasesMod.obterFaseAtual;
            transicoesChefe = narrativaMod.TRANSICOES_ATE_CHEFE ?? 5;
        });
    }
    return promessaModulos;
}
// ============================================================
// painel-jogador.js  —  src/painel_informacoes/
// Painel lateral esquerdo + colapso em telas pequenas.
// ============================================================

// ---- Dados de exemplo (serão substituídos pela classe Jogador futuramente) ----
export let jogador = new Jogador(
    STATUS_JOGADOR.nome,
    STATUS_JOGADOR.vida,
    STATUS_JOGADOR.forca,
    STATUS_JOGADOR.defesa,
    STATUS_JOGADOR.velocidade,
    STATUS_JOGADOR.nivel,
    0
);
const dadosJogador = {
    vida: { atual: jogador.vida, max: jogador.vidaMax },
    forca: { atual: jogador.forca, max: jogador.forca },
    defesa: { atual: jogador.defesa, max: jogador.defesa },
    velocidade: { atual: jogador.velocidade, max: jogador.velocidade },
    nivel: jogador.nivel,
    experiencia: { atual: jogador.experiencia_atual, max: jogador.max_experiencia }
};

// ---- Dados de localização de exemplo ----
const dadosLocalizacao = {
    regiao: "Floresta",
    mapasVisitados: 1
};

// ============================================================
// CRIAÇÃO DOS ELEMENTOS
// ============================================================

function criarPainelJogador() {
    const telaJogo = document.querySelector("#tela-jogo");
    if (!telaJogo) return;

    // ---- Botão minimalista de expandir (só visível em telas pequenas) ----
    const btnToggle = document.createElement("button");
    btnToggle.id = "painel-btn-toggle";
    btnToggle.title = "Abrir informações do jogador";
    btnToggle.textContent = "❯";
    btnToggle.addEventListener("click", expandirPainel);
    telaJogo.appendChild(btnToggle);

    // ---- Painel lateral ----
    const painel = document.createElement("div");
    painel.id = "painel-jogador";
    // Começa oculto; ajustarLayoutPainel() decide se o exibe ou não
    painel.classList.add("painel-oculto");

    painel.innerHTML = `
        <!-- Botão de recolher (visível apenas em telas pequenas) -->
        <button id="painel-btn-colapsar" title="Recolher painel">❮</button>

        <!-- Card: Atributos do jogador -->
        <div class="painel-card" id="painel-card-atributos">
            <div class="painel-titulo" id="painel-titulo-jogador">⚔ Jogador · Nv. 1</div>

            <div class="painel-atributo">
                <div class="painel-atributo-label">❤ Vida</div>
                <div class="painel-barra-fundo">
                    <div class="painel-barra-preenchimento painel-barra-vida" id="barra-vida"></div>
                </div>
                <div class="painel-atributo-valor" id="valor-vida"></div>
            </div>

            <div class="painel-atributo">
                <div class="painel-atributo-label">⚔ Força</div>
                <div class="painel-barra-fundo">
                    <div class="painel-barra-preenchimento painel-barra-forca" id="barra-forca"></div>
                </div>
                <div class="painel-atributo-valor" id="valor-forca"></div>
            </div>

            <div class="painel-atributo">
                <div class="painel-atributo-label">🛡 Defesa</div>
                <div class="painel-barra-fundo">
                    <div class="painel-barra-preenchimento painel-barra-defesa" id="barra-defesa"></div>
                </div>
                <div class="painel-atributo-valor" id="valor-defesa"></div>
            </div>

            <div class="painel-atributo">
                <div class="painel-atributo-label">💨 Velocidade</div>
                <div class="painel-barra-fundo">
                    <div class="painel-barra-preenchimento painel-barra-velocidade" id="barra-velocidade"></div>
                </div>
                <div class="painel-atributo-valor" id="valor-velocidade"></div>
            </div>

            <div class="painel-atributo">
                <div class="painel-atributo-label">★ Experiência</div>
                <div class="painel-barra-fundo">
                    <div class="painel-barra-preenchimento painel-barra-experiencia" id="barra-experiencia"></div>
                </div>
                <div class="painel-atributo-valor" id="valor-experiencia"></div>
            </div>
        </div>

        <!-- Card: Localização -->
        <div class="painel-card" id="painel-card-localizacao">
            <div class="painel-titulo">🗺 Localização</div>
            <div class="painel-localizacao-info">
                <div class="painel-info-linha">
                    <span class="painel-info-chave">Região</span>
                    <span class="painel-info-valor" id="painel-regiao">—</span>
                </div>
                <div class="painel-info-linha">
                    <span class="painel-info-chave">Mapas</span>
                    <span class="painel-info-valor" id="painel-mapas-visitados">—</span>
                </div>
                <div class="painel-chefe-contador" id="painel-chefe-contador">Chefe em: 5 cenários</div>
            </div>
        </div>

        <button type="button" id="painel-btn-diario" class="painel-btn-diario" title="Abrir diário da jornada">📖 Diário</button>
    `;

    telaJogo.appendChild(painel);

    // Vincula o botão de recolher após o painel existir no DOM
    document.getElementById("painel-btn-colapsar").addEventListener("click", colapsarPainel);
    document.getElementById("painel-btn-diario").addEventListener("click", abrirModalDiario);
    inicializarModalDiario();
}

// ============================================================
// EXPANDIR / RECOLHER
// ============================================================

function expandirPainel() {
    const painel = document.getElementById("painel-jogador");
    const btnToggle = document.getElementById("painel-btn-toggle");
    const btnColapsar = document.getElementById("painel-btn-colapsar");
    if (!painel) return;

    painel.classList.remove("painel-oculto");
    btnToggle.classList.remove("visivel");
    btnColapsar.classList.add("visivel");
}

function colapsarPainel() {
    const painel = document.getElementById("painel-jogador");
    const btnToggle = document.getElementById("painel-btn-toggle");
    const btnColapsar = document.getElementById("painel-btn-colapsar");
    if (!painel) return;

    painel.classList.add("painel-oculto");
    btnToggle.classList.add("visivel");
    btnColapsar.classList.remove("visivel");
}

// ============================================================
// AJUSTE RESPONSIVO
// Acima de BREAKPOINT_PAINEL → painel sempre visível, sem botões.
// Abaixo de BREAKPOINT_PAINEL → painel pode colidir com o mapa;
//   colapsa para o botão minimalista e o usuário controla.
// ============================================================

// Largura mínima da seção para o painel não sobrepor o mapa centralizado.
// Mapa: 736px. Painel: ~185px a partir da esquerda.
// Espaço à esquerda do mapa = (sectionWidth - 736) / 2 >= 185 + 10px gap → ~1130px.
const BREAKPOINT_PAINEL = 1130;

// Rastreia se a tela era grande no ciclo anterior (detecta transição grande→pequena)
let _eraGrande = null;

function ajustarLayoutPainel() {
    const painel = document.getElementById("painel-jogador");
    const btnToggle = document.getElementById("painel-btn-toggle");
    const btnColapsar = document.getElementById("painel-btn-colapsar");
    const telaJogo = document.querySelector("#tela-jogo");
    if (!painel || !btnToggle || !btnColapsar || !telaJogo) return;

    const telaPequena = telaJogo.clientWidth < BREAKPOINT_PAINEL;

    if (!telaPequena) {
        // Tela grande: painel sempre visível, sem botões de toggle
        painel.classList.remove("painel-oculto");
        btnToggle.classList.remove("visivel");
        btnColapsar.classList.remove("visivel");
        _eraGrande = true;
    } else {
        // Tela pequena:
        // — Se acabou de encolher (transição grande→pequena), auto-colapsa
        if (_eraGrande === true) {
            painel.classList.add("painel-oculto");
        }

        // Sincroniza visibilidade dos botões com o estado do painel
        const oculto = painel.classList.contains("painel-oculto");
        btnToggle.classList.toggle("visivel", oculto);
        btnColapsar.classList.toggle("visivel", !oculto);

        _eraGrande = false;
    }
}

// Observa mudanças de tamanho no #tela-jogo
const _resizeObserverPainel = new ResizeObserver(ajustarLayoutPainel);
const _telaJogoEl = document.querySelector("#tela-jogo");
if (_telaJogoEl) _resizeObserverPainel.observe(_telaJogoEl);

// ============================================================
// ATUALIZAÇÃO DE DADOS
// ============================================================

// ---- Atualiza os atributos do jogador no painel ----
function atualizarAtributosJogador(dados) {
    const titulo = document.getElementById("painel-titulo-jogador");
    if (titulo && dados.nivel !== undefined) {
        titulo.textContent = `⚔ ${jogador.nome} · Nv. ${dados.nivel}`;
    }

    const atributos = ["vida", "forca", "defesa", "velocidade", "experiencia"];

    atributos.forEach(attr => {
        if (!dados[attr]) return;

        const { atual, max } = dados[attr];
        const porcentagem = max > 0 ? Math.min(100, Math.max(0, (atual / max) * 100)) : 0;

        const barra = document.getElementById(`barra-${attr}`);
        const valor = document.getElementById(`valor-${attr}`);

        if (barra) barra.style.width = `${porcentagem}%`;
        if (valor) valor.textContent = `${atual} / ${max}`;
    });
}

// ---- Atualiza o contador regressivo até o próximo Chefe ----
export function atualizarContadorChefe() {
    const chefe_html = document.getElementById("painel-chefe-contador");
    if (!chefe_html) return;

    let isChefe = false;
    let chefeDerrotado = false;
    let transicoes = 0;

    if (fase_Chefe && obterFaseAtual &&obter_narrativa) {
        isChefe = Boolean(fase_Chefe());
        chefeDerrotado = Boolean(obterFaseAtual()?.chefeDerrotado);
        transicoes =obter_narrativa()?.transicoes ?? 0;
    }

    chefe_html.classList.remove("chefe-ativo", "chefe-derrotado");

    if (isChefe) {
        if (chefeDerrotado) {
            chefe_html.textContent = "Chefe derrotado!";
            chefe_html.classList.add("chefe-derrotado");
        } else {
            chefe_html.textContent = "FASE DE CHEFE!";
            chefe_html.classList.add("chefe-ativo");
        }
        return;
    }

    const faltam = transicoesChefe - (transicoes % transicoesChefe);
    chefe_html.textContent = faltam === 1
        ? "Chefe em: 1 cenário"
        : `Chefe em: ${faltam} cenários`;
}

// ---- Modal de Diário (histórico da Narrativa) ----
async function abrirModalDiario() {
    const modal = document.getElementById("modal-diario");
    const lista = document.getElementById("diario-lista");
    if (!modal || !lista) return;

    await carregarModulosAuxiliares();
    const historico =obter_narrativa?.()?.historico ?? [];

    lista.innerHTML = "";

    if (historico.length === 0) {
        const vazio = document.createElement("p");
        vazio.className = "diario-vazio";
        vazio.textContent = "Nenhum trecho registrado ainda nesta jornada.";
        lista.appendChild(vazio);
    } else {
        historico.forEach((trecho, indice) => {
            const item = document.createElement("div");
            item.className = "diario-item";

            const num = document.createElement("span");
            num.className = "diario-indice";
            num.textContent = `#${indice + 1}`;

            const texto = document.createElement("p");
            texto.className = "diario-texto";
            texto.textContent = trecho;

            item.appendChild(num);
            item.appendChild(texto);
            lista.appendChild(item);
        });
    }

    modal.hidden = false;
}

function fecharModalDiario() {
    const modal = document.getElementById("modal-diario");
    if (modal) modal.hidden = true;
}

function inicializarModalDiario() {
    const modal = document.getElementById("modal-diario");
    const btnFechar = document.getElementById("btn-fechar-diario");
    if (!modal) return;

    if (btnFechar) {
        btnFechar.addEventListener("click", fecharModalDiario);
    }

    modal.addEventListener("click", (evento) => {
        if (evento.target === modal) fecharModalDiario();
    });

    document.addEventListener("keydown", (evento) => {
        if (evento.key === "Escape" && !modal.hidden) {
            fecharModalDiario();
        }
    });
}

// ---- Atualiza a localização no painel ----
function atualizarLocalizacao(dados) {
    const Regiao = document.getElementById("painel-regiao");
    const Mapas = document.getElementById("painel-mapas-visitados");

    if (Regiao && dados.regiao !== undefined)
        Regiao.textContent = dados.regiao;

    if (Mapas && dados.mapasVisitados !== undefined)
        Mapas.textContent = dados.mapasVisitados;

    atualizarContadorChefe();
}

// ---- Função principal: atualiza TODO o painel de uma vez ----
// Chame sempre que jogador ou localização mudarem.
// Parâmetros opcionais; se omitidos, usa os dados internos de exemplo.
export function atualizarPainelJogador(novosDadosJogador, novosDadosLocalizacao) {
    if (novosDadosJogador) Object.assign(dadosJogador, novosDadosJogador);
    if (novosDadosLocalizacao) Object.assign(dadosLocalizacao, novosDadosLocalizacao);

    atualizarAtributosJogador(dadosJogador);
    atualizarLocalizacao(dadosLocalizacao);
}

/**
 * Sincroniza o painel lateral diretamente com os atributos atuais da instância `jogador`.
 */
export function sincronizarPainelJogador() {
    atualizarPainelJogador({
        vida: { atual: jogador.vida, max: jogador.vidaMax },
        forca: { atual: jogador.forca, max: jogador.forca },
        defesa: { atual: jogador.defesa, max: jogador.defesa },
        velocidade: { atual: jogador.velocidade, max: jogador.velocidade },
        nivel: jogador.nivel,
        experiencia: { atual: jogador.experiencia_atual, max: jogador.max_experiencia }
    });
}

// ---- Retorna uma cópia da localização atual ----
export function obterLocalizacaoAtual() {
    return { ...dadosLocalizacao };
}

// ---- Notifica o painel quando um novo mapa é gerado ----
// Deve ser chamada por gerarMapa() em mapa.js
export function notificarMudancaMapa(novaRegiao) {
    dadosLocalizacao.mapasVisitados += 1;
    if (novaRegiao) dadosLocalizacao.regiao = novaRegiao;
    atualizarLocalizacao(dadosLocalizacao);
}

// ============================================================
// INICIALIZAÇÃO
// ============================================================
criarPainelJogador();
atualizarPainelJogador();
ajustarLayoutPainel(); // aplica o layout correto já no carregamento
document.addEventListener("DOMContentLoaded", () => {
    carregarModulosAuxiliares().then(atualizarContadorChefe);
});
