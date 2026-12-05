import {
    observarAutenticacao,
    obterNomeUsuario,
    cadastrarComEmail,
    entrarComEmail,
    sairDaConta,
    traduzirErroAuth
} from "./firebase.js";
import { jogador, sincronizarPainelJogador } from "./painel-jogador.js";
import { STATUS_JOGADOR } from "./constants/personagens.js";

function inicio(){

}

let modalJogar = null;
let modoCadastro = false;

export function exibirTelaInicial(estado) {
    const telaInicial = document.querySelector("#tela-inicial");
    if (telaInicial) telaInicial.hidden = estado;
}

export function exibirJogo(estado){
    const jogo = document.querySelector("#tela-jogo");
    if (jogo) jogo.hidden = estado
}

export function exibirBatalhaTurno(estado){
    const batalhaTurno = document.querySelector("#tela-batalha");
    if (batalhaTurno) batalhaTurno.hidden = estado
}

export function exibirTelaFinal(estado){
    const telaFinal = document.querySelector("#tela-fim");
    if (telaFinal) telaFinal.hidden = estado
}

// Fecha o modal de jogar e faz a troca da tela inicial pra tela do jogo
export function entrarNoJogo(){
    const modal = document.querySelector("#modal-jogar");
    if (modal) modal.hidden = true;

    // Esconde a tela inicial
    exibirTelaInicial(true);

    // Mostra a tela do jogo
    exibirJogo(false);

    // Inicia a música de fundo do cenário atual
    if (typeof tocarMusicaMapa === "function") tocarMusicaMapa();

    // Garante que a tela do jogo comece visível do topo
    window.scrollTo(0, 0);
}

// Mantém acesso global para os outros scripts do jogo
window.exibirTelaInicial = exibirTelaInicial;
window.exibirJogo = exibirJogo;
window.exibirBatalhaTurno = exibirBatalhaTurno;
window.exibirTelaFinal = exibirTelaFinal;
window.entrarNoJogo = entrarNoJogo;

function atualizarBarraUsuario(usuario) {
    const elUsuario = document.querySelector("#usuario-logado");
    const btnLogin = document.querySelector("#btn-login");
    const btnLogout = document.querySelector("#btn-logout");

    if (usuario) {
        const nome = obterNomeUsuario(usuario);
        if (elUsuario) {
            elUsuario.textContent = `Olá, ${nome}`;
            elUsuario.hidden = false;
        }
        if (btnLogin) btnLogin.hidden = true;
        if (btnLogout) btnLogout.hidden = false;

        jogador.nome = nome;
    } else {
        if (elUsuario) {
            elUsuario.textContent = "";
            elUsuario.hidden = true;
        }
        if (btnLogin) btnLogin.hidden = false;
        if (btnLogout) btnLogout.hidden = true;

        jogador.nome = STATUS_JOGADOR.nome;
    }

    sincronizarPainelJogador();
}

// Inicialização das telas
document.addEventListener("DOMContentLoaded", () => {

    exibirJogo(true);
    exibirBatalhaTurno(true);
    exibirTelaFinal(true);

    // Garante que a página abra sempre na tela inicial, sem rolagem residual
    window.scrollTo(0, 0);

    // Observa o estado de autenticação ao carregar a página ou trocar de conta
    observarAutenticacao((usuario) => {
        atualizarBarraUsuario(usuario);
    });

    // Evento do botão iniciar
    modalJogar = document.querySelector("#modal-jogar");
    const botaoIniciar = document.querySelector("#btn-iniciar");

    if (botaoIniciar) {
        botaoIniciar.addEventListener("click", () => {
            const erroSemChave = document.querySelector("#erro-sem-chave");
            if (erroSemChave) erroSemChave.hidden = true;

            // Mostra o modal com as opções antes de entrar no jogo
            modalJogar.hidden = false;

        });
    }

    // login logout
    const btnLogin = document.querySelector("#btn-login");
    const btnLogout = document.querySelector("#btn-logout");

    const modalLogin = document.querySelector("#modal-login");
    const modalLogout = document.querySelector("#modal-logout");

    const formLogin = document.querySelector("#form-login");
    const btnAbaLogin = document.querySelector("#btn-aba-login");
    const btnAbaCadastro = document.querySelector("#btn-aba-cadastro");
    const tituloModalLogin = document.querySelector("#titulo-modal-login");
    const campoLoginNome = document.querySelector("#campo-login-nome");
    const inputLoginEmail = document.querySelector("#login-email");
    const inputLoginNome = document.querySelector("#login-nome");
    const inputLoginSenha = document.querySelector("#login-senha");
    const loginErro = document.querySelector("#login-erro");
    const btnSubmitLogin = document.querySelector("#btn-submit-login");

    const btnCancelarLogout = document.querySelector("#btn-cancelar-logout");
    const btnConfirmarLogout = document.querySelector("#btn-confirmar-logout");

    function definirModoLogin(cadastro) {
        modoCadastro = cadastro;
        if (loginErro) {
            loginErro.hidden = true;
            loginErro.textContent = "";
        }
        if (btnAbaLogin) btnAbaLogin.classList.toggle("ativa", !cadastro);
        if (btnAbaCadastro) btnAbaCadastro.classList.toggle("ativa", cadastro);
        if (tituloModalLogin) tituloModalLogin.textContent = cadastro ? "CADASTRAR" : "LOGIN";
        if (btnSubmitLogin) btnSubmitLogin.textContent = cadastro ? "CADASTRAR" : "ENTRAR";
        if (campoLoginNome) campoLoginNome.hidden = !cadastro;
        if (inputLoginNome) inputLoginNome.required = cadastro;
    }

    if (btnAbaLogin) btnAbaLogin.addEventListener("click", () => definirModoLogin(false));
    if (btnAbaCadastro) btnAbaCadastro.addEventListener("click", () => definirModoLogin(true));

    // Abre o modal de login
    btnLogin.addEventListener("click", () => {
        definirModoLogin(false);
        modalLogin.hidden = false;
    });

    // Abre o modal de logout
    btnLogout.addEventListener("click", () => {
        modalLogout.hidden = false;
    });

    // Fecha os modais pelos botões X
    document.querySelectorAll("[data-fechar]").forEach(botao => {
        botao.addEventListener("click", () => {
            const modal = document.getElementById(botao.dataset.fechar);
            modal.hidden = true;
        });
    });

    // Fecha o modal de logout ao cancelar
    btnCancelarLogout.addEventListener("click", () => {
        modalLogout.hidden = true;
    });

    // Confirmação logout
    btnConfirmarLogout.addEventListener("click", async () => {
        btnConfirmarLogout.disabled = true;
        try {
            await sairDaConta();
            modalLogout.hidden = true;
        } catch (erro) {
            console.error("Erro ao sair da conta:", erro);
        } finally {
            btnConfirmarLogout.disabled = false;
        }
    });

    // Fecha o modal ao clicar fora do conteúdo
    document.querySelectorAll(".modal-overlay").forEach(modal => {
        modal.addEventListener("click", (evento) => {
            if (evento.target === modal) {
                modal.hidden = true;
            }
        });
    });

    // Fecha os modais pressionando ESC
    document.addEventListener("keydown", (evento) => {
        if (evento.key === "Escape") {
            document.querySelectorAll(".modal-overlay").forEach(modal => {
                modal.hidden = true;
            });
        }
    });

    // Envia login ou cadastro para o Firebase Authentication
    formLogin.addEventListener("submit", async (evento) => {
        evento.preventDefault();

        const email = inputLoginEmail?.value.trim() ?? "";
        const nome = inputLoginNome?.value.trim() ?? "";
        const senha = inputLoginSenha?.value ?? "";

        if (loginErro) {
            loginErro.hidden = true;
            loginErro.textContent = "";
        }
        if (btnSubmitLogin) btnSubmitLogin.disabled = true;

        try {
            const usuario = modoCadastro
                ? await cadastrarComEmail(email, senha, nome)
                : await entrarComEmail(email, senha, nome);

            atualizarBarraUsuario(usuario);
            formLogin.reset();
            modalLogin.hidden = true;
        } catch (erro) {
            console.error("Erro na autenticação:", erro);
            if (loginErro) {
                loginErro.textContent = traduzirErroAuth(erro);
                loginErro.hidden = false;
            }
        } finally {
            if (btnSubmitLogin) btnSubmitLogin.disabled = false;
        }
    });

    const btn_guia = document.querySelector("#btn-guia");
    const modal_guia = document.querySelector("#modal-guia");
    
    btn_guia.addEventListener("click", () => {
        modal_guia.hidden = false;
    })
});