// ============================================================
// inventario.js  —  src/
// Painel de inventário: overlay sobre o #tela-jogo com o grid
// de itens do jogador. Segue o mesmo padrão de painel-jogador.js.
// ============================================================

import { jogador } from "./painel-jogador.js";

// ---- Configurações ----
// Quantidade mínima de slots exibida no grid; cresce junto com o inventário.
const INVENTARIO_MINIMO_SLOTS = 21;

/** Evento disparado quando um item é usado, para a batalha exibir a mensagem. */
export const EVENTO_ITEM_SELECIONADO = "webknight:item-selecionado";

// Os itens são de uso exclusivo em batalha, então o inventário só libera o uso quando ela está ativa.
let emBatalha = false;

// ============================================================
// CRIAÇÃO DO BOTÃO (dentro do #painel-jogador existente)
// ============================================================

function criarBotaoInventario() {
    const painel = document.getElementById("painel-jogador");
    if (!painel) return;

    const btn = document.createElement("button");
    btn.id = "painel-btn-inventario";
    // Ícone Knapsack — Lorc (game-icons.net, CC BY 3.0)
    btn.innerHTML = `
        <svg class="painel-btn-inventario-icone" xmlns="http://www.w3.org/2000/svg"
             viewBox="0 0 512 512" fill="currentColor" aria-hidden="true">
          <path d="M230.125 18.156V247h49.313V18.156h-49.313zM78.812 21.438l-16 136.906c48.707 30.112 97.637 47.843 148.625 53.094V33.125c-44.244-1.822-88.46-5.89-132.625-11.688zm349.438.28c-43.398 6.814-86.784 10.647-130.125 11.97v175c46.732-7.458 95.816-24.375 148.438-50.844L428.25 21.72zm-1.938 166.532c-44.474 19.847-87.06 32.836-128.187 38.97V247h37.031v143.188h-37.031v8.718c0 34.41-20.516 56.084-43.25 56.28-22.734.2-43.438-21.34-43.438-56.28v-8.72l-27.656.002h-9.343V247h37.001v-17.188c-43.774-4.164-86.14-16.857-127.687-38.062 5.04 92.69 3.66 185.37-5.063 278.063 117.402 32.047 234.788 31.002 352.188 0-6.853-93.858-9.223-187.706-4.563-281.563zm-233.187 77.438V371.5H316.47V265.687H193.124zm20.47 18.156H296v67.5h-82.406v-67.5zm18.686 18.687v30.126h45.032V302.53h-45.03zm-2.155 87.658v8.718c0 28.23 13.32 37.692 24.594 37.594 11.27-.098 24.718-10.018 24.718-37.594v-8.72l-49.313.002z"/>
        </svg>
        <span>Inventário</span>`;
    btn.addEventListener("click", () => abrirInventario());

    // Adiciona APÓS o último filho do painel (card de localização)
    painel.appendChild(btn);
}

// ============================================================
// CRIAÇÃO DO OVERLAY DE INVENTÁRIO (dentro do #tela-jogo)
// ============================================================

function criarOverlayInventario() {
    if (document.getElementById("inventario-overlay")) return;

    const telaJogo = document.querySelector("#tela-jogo");

    // ---- Overlay (fundo escuro sobre a tela atual) ----
    const overlay = document.createElement("div");
    overlay.id = "inventario-overlay";

    // ---- Janela central ----
    const janela = document.createElement("div");
    janela.id = "inventario-janela";

    // ---- Cabeçalho ----
    const header = document.createElement("div");
    header.className = "inventario-header";

    const titulo = document.createElement("span");
    titulo.className = "inventario-titulo";
    // Mesmo ícone Knapsack no cabeçalho da janela
    titulo.innerHTML = `
        <svg class="inventario-titulo-icone" xmlns="http://www.w3.org/2000/svg"
             viewBox="0 0 512 512" fill="currentColor" aria-hidden="true">
          <path d="M230.125 18.156V247h49.313V18.156h-49.313zM78.812 21.438l-16 136.906c48.707 30.112 97.637 47.843 148.625 53.094V33.125c-44.244-1.822-88.46-5.89-132.625-11.688zm349.438.28c-43.398 6.814-86.784 10.647-130.125 11.97v175c46.732-7.458 95.816-24.375 148.438-50.844L428.25 21.72zm-1.938 166.532c-44.474 19.847-87.06 32.836-128.187 38.97V247h37.031v143.188h-37.031v8.718c0 34.41-20.516 56.084-43.25 56.28-22.734.2-43.438-21.34-43.438-56.28v-8.72l-27.656.002h-9.343V247h37.001v-17.188c-43.774-4.164-86.14-16.857-127.687-38.062 5.04 92.69 3.66 185.37-5.063 278.063 117.402 32.047 234.788 31.002 352.188 0-6.853-93.858-9.223-187.706-4.563-281.563zm-233.187 77.438V371.5H316.47V265.687H193.124zm20.47 18.156H296v67.5h-82.406v-67.5zm18.686 18.687v30.126h45.032V302.53h-45.03zm-2.155 87.658v8.718c0 28.23 13.32 37.692 24.594 37.594 11.27-.098 24.718-10.018 24.718-37.594v-8.72l-49.313.002z"/>
        </svg>
        Inventário`;

    const btnFechar = document.createElement("button");
    btnFechar.id = "inventario-btn-fechar";
    btnFechar.textContent = "❮ Fechar";
    btnFechar.title = "Fechar inventário";
    btnFechar.addEventListener("click", fecharInventario);
    document.addEventListener("keydown", evento =>{
        if (evento.code ===  "Escape" && !evento.repeat) {
            console.log("Esc");
            fecharInventario();
        }
    });

    header.appendChild(titulo);
    header.appendChild(btnFechar);

    // ---- Grid de slots ----
    const grid = document.createElement("div");
    grid.id = "inventario-grid";
    grid.className = "inventario-grid";

    // Usa o item do slot clicado
    grid.addEventListener("click", aoClicarSlot);

    // ---- Mensagem do último item usado ----
    const mensagem = document.createElement("p");
    mensagem.className = "inventario-mensagem";
    mensagem.hidden = true;

    // ---- Legenda ----
    const legenda = document.createElement("p");
    legenda.className = "inventario-legenda";
    legenda.textContent = `${INVENTARIO_MINIMO_SLOTS} slots`;

    // ---- Monta a janela ----
    janela.appendChild(header);
    janela.appendChild(grid);
    janela.appendChild(mensagem);
    janela.appendChild(legenda);
    overlay.appendChild(janela);

    // Anexa ao body (ou telaJogo como fallback) para que o overlay funcione tanto no jogo quanto na tela de batalha
    (document.body || telaJogo).appendChild(overlay);

    // Fecha ao clicar fora da janela (no fundo do overlay)
    overlay.addEventListener("click", (e) => {
        if (e.target === overlay) fecharInventario();
    });
}

// ============================================================
// ABRIR / FECHAR
// ============================================================

/**
 * Abre o inventário do jogador com os itens atuais.
 *
 * @param {Inimigo|null} [inimigo=null] - Inimigo da batalha atual, alvo dos itens de ataque.
 * @param {boolean} [batalhaAtiva=false] - Libera o uso dos itens, que são exclusivos de batalha.
 */
export function abrirInventario(batalhaAtiva = false) {
    const overlay = document.getElementById("inventario-overlay");
    if (!overlay) return;

    emBatalha = batalhaAtiva;
    atualizarGridInventario();

    const mensagem = overlay.querySelector(".inventario-mensagem");
    if (mensagem) {
        mensagem.textContent = "";
        mensagem.hidden = true;
    }

    overlay.classList.add("inventario-visivel");
}

function fecharInventario() {
    const overlay = document.getElementById("inventario-overlay");
    if (!overlay) return;
    overlay.classList.remove("inventario-visivel");
}

// Preenche o grid com os itens atuais do jogador.
function atualizarGridInventario() {
    const grid = document.getElementById("inventario-grid");
    if (!grid) return;

    const itens = jogador.inventario;
    const totalSlots = Math.max(INVENTARIO_MINIMO_SLOTS, itens.length);

    ajustarQuantidadeSlots(grid, totalSlots);

    const slots = grid.querySelectorAll(".inventario-slot");
    slots.forEach((slot, indice) => {
        slot.dataset.slotIndex = indice;
        desenharSlot(slot, itens[indice] ?? null, indice);
    });

    const legenda = document.querySelector(".inventario-legenda");
    if (legenda) legenda.textContent = `${itens.length} de ${totalSlots} slots`;
}

// Cria ou remove slots para o grid acompanhar a quantidade de itens.
function ajustarQuantidadeSlots(grid, total) {
    while (grid.children.length < total) {
        const slot = document.createElement("div");
        slot.className = "inventario-slot";
        grid.appendChild(slot);
    }

    while (grid.children.length > total) {
        grid.lastElementChild.remove();
    }
}

// Desenha o item no slot ou o ícone de slot vazio.
function desenharSlot(slot, item, indice) {
    slot.replaceChildren();
    slot.classList.toggle("tem-item", Boolean(item));
    slot.title = item ? `${item.nome} — ${item.descricaoPara?.(jogador) ?? item.descricao}` : `Slot ${indice + 1} — vazio`;

    if (!item) {
        const ico = document.createElement("span");
        ico.className = "inventario-slot-vazio";
        ico.setAttribute("aria-hidden", "true");
        slot.appendChild(ico);
        return;
    }

    const imagem = document.createElement("img");
    imagem.className = "inventario-slot-item";
    imagem.src = item.sprite;
    imagem.alt = item.nome;

    slot.appendChild(imagem);
}

// Usa o item guardado no slot clicado.
function aoClicarSlot(evento) {
    const slot = evento.target.closest(".inventario-slot");
    if (!slot) return;

    const item = jogador.inventario[Number(slot.dataset.slotIndex)];
    if (!item) return;

    usarItemDoInventario(item);
}

// Consome o item e mostra a mensagem do efeito no inventário e na batalha.
function usarItemDoInventario(item) {
    if (!emBatalha) {
        exibirMensagemInventario(`
            ${item.nome} - ${item.descricao}
        `);
        return;
    }

    // Informa à interface qual item foi selecionado.
    // A aplicação do efeito e o consumo ficam por conta do MotorBatalha.
    document.dispatchEvent(
        new CustomEvent(EVENTO_ITEM_SELECIONADO, {
            detail: { item }
        })
    );
}

function exibirMensagemInventario(texto) {
    const mensagem = document.querySelector("#inventario-overlay .inventario-mensagem");
    if (!mensagem) return;

    mensagem.textContent = texto;
    mensagem.hidden = false;
}

criarBotaoInventario();
criarOverlayInventario();
atualizarGridInventario();
