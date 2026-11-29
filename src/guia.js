import { STATUS_INIMIGO } from "./constants/personagens.js";

const tela_boas_vindas = document.querySelector("#boas-vindas");
const container_inimigo = document.querySelector(".container-inimigo");
const btn_guia = document.querySelector("#btn-guia");
const btn_anterior = document.querySelector("#btn-anterior");
const btn_proximo = document.querySelector("#btn-proximo");
const btn_fechar = document.querySelector("#modal-guia .btn-fechar");
const contador = document.querySelector("#contador-inimigos");

const inimigos_list = Object.values(STATUS_INIMIGO)
const total_inimigos = inimigos_list.length;

let pagina_atual = 0;

function atualizar_guia() {
    if(pagina_atual === 0) {
        tela_boas_vindas.hidden = false;
        container_inimigo.hidden = true;
        container_inimigo.innerHTML = ""
        
        contador.textContent = 'Início'
        btn_anterior.disabled = true;
        btn_proximo.disabled = false;
    } else {
        tela_boas_vindas.hidden = true;
        container_inimigo.hidden = false;

        const inimigo = inimigos_list[pagina_atual - 1];
        const caminho_sprite = inimigo.sprite.replace("../", "./");

        container_inimigo.innerHTML = `
            <h2>${inimigo.nome}</h2>
            
            <div class="detalhe-inimigo">
                <div class="sprite" style="background-image: url('${caminho_sprite}');"></div><div>
                <h4 class="informacoes-inimigo">${inimigo.descricao}</h4>
                <div class="estatisticas">
                    <span>- Vida: ${inimigo.vida}</span>
                    <span>- Força: ${inimigo.forca}</span>
                    <span>- Ataque: ${inimigo.ataque}</span>
                    <span>- Defesa: ${inimigo.defesa}</span>
                </div>
            </div>
        `;

        contador.textContent = `${pagina_atual} / ${total_inimigos}`;
        btn_anterior.disabled = false;
        btn_proximo.disabled = (pagina_atual === total_inimigos)
    }
}

btn_fechar.addEventListener('click', () => {
    pagina_atual = 0;
    atualizar_guia();
})

btn_proximo.addEventListener("click", () => {
    if(pagina_atual < total_inimigos) {
        pagina_atual++;
        atualizar_guia();
    }
})

btn_anterior.addEventListener("click", () => {
    if(pagina_atual > 0) {
        pagina_atual--;
        atualizar_guia();
    }
})

btn_guia.addEventListener("click", () => {
    console.log(total_inimigos);
    atualizar_guia();
})