import { STATUS_INIMIGO } from "./constants/personagens.js";

const tela_boas_vindas = document.querySelector("#boas-vindas");
const tela_instrucoes = document.querySelector("#instrucoes");
const container_inimigo = document.querySelector(".container-inimigo");
const btn_guia = document.querySelector("#btn-guia");
const btn_anterior = document.querySelector("#btn-anterior");
const btn_proximo = document.querySelector("#btn-proximo");
const btn_fechar = document.querySelector("#modal-guia .btn-fechar");
const contador = document.querySelector("#contador-inimigos");

const inimigos_list = Object.values(STATUS_INIMIGO);
const total_inimigos = inimigos_list.length;
const total_paginas = total_inimigos + 1;

let pagina_atual = 0;

function atualizar_guia() {
    if (pagina_atual === 0) {
        tela_boas_vindas.hidden = false;
        tela_instrucoes.hidden = true;
        container_inimigo.hidden = true;
        container_inimigo.innerHTML = "";

        contador.textContent = "Início";
        btn_anterior.disabled = true;
        btn_proximo.disabled = false;
    } else if (pagina_atual === 1) {
        tela_boas_vindas.hidden = true;
        tela_instrucoes.hidden = false;
        container_inimigo.hidden = true;
        container_inimigo.innerHTML = "";

        contador.textContent = "Instruções";
        btn_anterior.disabled = false;
        btn_proximo.disabled = (pagina_atual === total_paginas);
    } else {
        tela_boas_vindas.hidden = true;
        tela_instrucoes.hidden = true;
        container_inimigo.hidden = false;

        const indice_inimigo = pagina_atual - 2;
        const inimigo = inimigos_list[indice_inimigo];
        const caminho_sprite = inimigo.sprite.replace("../", "./");
        const frames = inimigo.frames || 1;
        const estilo_sprite = frames > 1
            ? `background-image: url('${caminho_sprite}'); background-size: ${frames * 350}px 350px; background-position: -157px center;`
            : `background-image: url('${caminho_sprite}');`;

        container_inimigo.innerHTML = `
            <h2>${inimigo.nome}</h2>
            
            <div class="detalhe-inimigo">
                <div class="sprite" style="${estilo_sprite}"></div>
                <div>
                    <h4 class="informacoes-inimigo">${inimigo.descricao}</h4>
                    <div class="estatisticas">
                        <span>- Vida: ${inimigo.vida}</span>
                        <span>- Força: ${inimigo.forca}</span>
                        <span>- Defesa: ${inimigo.defesa}</span>
                        <span>- Velocidade: ${inimigo.velocidade}</span>
                    </div>
                </div>
            </div>
        `;

        contador.textContent = `${indice_inimigo + 1} / ${total_inimigos}`;
        btn_anterior.disabled = false;
        btn_proximo.disabled = (pagina_atual === total_paginas);
    }
}

btn_fechar.addEventListener("click", () => {
    pagina_atual = 0;
    atualizar_guia();
});

btn_proximo.addEventListener("click", () => {
    if (pagina_atual < total_paginas) {
        pagina_atual++;
        atualizar_guia();
    }
});

btn_anterior.addEventListener("click", () => {
    if (pagina_atual > 0) {
        pagina_atual--;
        atualizar_guia();
    }
});

btn_guia.addEventListener("click", () => {
    pagina_atual = 0;
    atualizar_guia();
});