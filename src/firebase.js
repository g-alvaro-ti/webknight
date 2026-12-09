import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    updateProfile,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
    getFirestore,
    doc,
    setDoc,
    getDoc,
    deleteDoc,
    collection,
    getDocs,
    query,
    orderBy,
    limit,
    where,
    getCountFromServer
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyB2vf5FZMi6lg2FdwSy4gUk2rKceV4zWeo",
    authDomain: "webknight.firebaseapp.com",
    projectId: "webknight",
    storageBucket: "webknight.firebasestorage.app",
    messagingSenderId: "782317252421",
    appId: "1:782317252421:web:c242e6bdabfb7bc50d982c",
    measurementId: "G-V48WRFPVM7"
};

//              Funções do Auth

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export const TAMANHO_MIN_NOME = 3;
export const TAMANHO_MAX_NOME = 20;
const REGEX_NOME_PERMITIDO = /^[\p{L}\p{N} _-]+$/u;
const REGEX_TEM_LETRA = /\p{L}/u;

function normalizarEmail(email) {
    return String(email ?? "").trim().toLowerCase();
}

export function normalizarNomeUsuario(nome) {
    return String(nome ?? "").trim().replace(/\s+/g, " ");
}

export function validarNomeUsuario(nome) {
    const nomeLimpo = normalizarNomeUsuario(nome);

    if (!nomeLimpo) {
        return { valido: false, nome: nomeLimpo, erro: "Digite um nome para cadastrar sua conta." };
    }
    if (nomeLimpo.length < TAMANHO_MIN_NOME) {
        return {
            valido: false,
            nome: nomeLimpo,
            erro: `O nome deve ter pelo menos ${TAMANHO_MIN_NOME} caracteres.`
        };
    }
    if (nomeLimpo.length > TAMANHO_MAX_NOME) {
        return {
            valido: false,
            nome: nomeLimpo,
            erro: `O nome deve ter no máximo ${TAMANHO_MAX_NOME} caracteres.`
        };
    }
    if (!REGEX_NOME_PERMITIDO.test(nomeLimpo)) {
        return {
            valido: false,
            nome: nomeLimpo,
            erro: "O nome pode conter apenas letras, números, espaços, '-' e '_'."
        };
    }
    if (!REGEX_TEM_LETRA.test(nomeLimpo)) {
        return {
            valido: false,
            nome: nomeLimpo,
            erro: "O nome deve conter pelo menos uma letra."
        };
    }

    return { valido: true, nome: nomeLimpo, erro: "" };
}

export function traduzirErroAuth(erro) {
    const codigo = erro?.code || "";
    switch (codigo) {
        case "auth/invalid-display-name":
            return erro?.message || "Nome inválido. Verifique o nome digitado.";
        case "auth/invalid-email":
            return "E-mail inválido. Verifique o endereço digitado.";
        case "auth/email-already-in-use":
            return "Este e-mail já está cadastrado. Tente entrar na sua conta.";
        case "auth/weak-password":
            return "A senha precisa ter pelo menos 6 caracteres.";
        case "auth/invalid-credential":
        case "auth/wrong-password":
        case "auth/user-not-found":
            return "E-mail ou senha incorretos.";
        case "auth/too-many-requests":
            return "Muitas tentativas seguidas. Aguarde um instante e tente novamente.";
        case "auth/network-request-failed":
            return "Sem conexão com a internet para autenticar.";
        default:
            return "Não foi possível autenticar. Tente novamente.";
    }
}

export function obterUsuarioAtual() {
    return auth.currentUser;
}

export function obterNomeUsuario(usuario = auth.currentUser) {
    if (!usuario) return "";
    const nome = usuario.displayName?.trim();
    if (nome) return nome;
    return usuario.email ? usuario.email.split("@")[0] : "Aventureiro";
}

export function observarAutenticacao(callback) {
    return onAuthStateChanged(auth, callback);
}

export async function cadastrarComEmail(email, senha, nome) {
    const emailLimpo = normalizarEmail(email);
    const validacaoNome = validarNomeUsuario(nome);

    if (!validacaoNome.valido) {
        const erro = new Error(validacaoNome.erro);
        erro.code = "auth/invalid-display-name";
        throw erro;
    }

    const credencial = await createUserWithEmailAndPassword(auth, emailLimpo, senha);
    await updateProfile(credencial.user, { displayName: validacaoNome.nome });
    return credencial.user;
}

export async function entrarComEmail(email, senha, nomeOpcional = "") {
    const emailLimpo = normalizarEmail(email);
    // Se for passado um nome, retira espaços em branco dele. Se não for, deixa uma string vazia
    const nomeLimpo = String(nomeOpcional ?? "").trim();

    const credencial = await signInWithEmailAndPassword(auth, emailLimpo, senha);
    if (nomeLimpo && !credencial.user.displayName) {
        await updateProfile(credencial.user, { displayName: nomeLimpo });
    }
    return credencial.user;
}

export async function sairDaConta() {
    await signOut(auth);
}

//              Funções do Firestore

// Nome da coleção no Firestore onde fica salvo o progresso em andamento
const COLECAO_PROGRESSO = "progressos";

/**
 * Salva o progresso da jornada em andamento no Firestore, indexado pelo e-mail do jogador.
 *
 * @param {string} email
 * @param {object} estado
 */
export async function salvarProgressoFirebase(email, estado) {
    const emailLimpo = normalizarEmail(email);
    if (!emailLimpo || !estado) return;

    const ref = doc(db, COLECAO_PROGRESSO, emailLimpo);
    const payload = {
        email: emailLimpo,
        nome: estado.nome ?? estado.jogador?.nome ?? "",
        regiaoAtual: estado.regiaoAtual ?? "Floresta",
        ultimaAtualizacao: Date.now(),
        jogador: estado.jogador ?? null,
        narrativa: estado.narrativa ?? null,
        faseAtual: estado.faseAtual ?? { ehChefe: false, chefeDerrotado: false, regiao: null }
    };

    await setDoc(ref, payload);
}

/**
 * Carrega o progresso salvo no Firestore para o e-mail informado, ou null se não existir.
 *
 * @param {string} email
 * @returns {Promise<object|null>}
 */
export async function carregarProgressoFirebase(email) {
    const emailLimpo = normalizarEmail(email);
    if (!emailLimpo) return null;

    const ref = doc(db, COLECAO_PROGRESSO, emailLimpo);
    const snapshot = await getDoc(ref);
    return snapshot.exists() ? snapshot.data() : null;
}

/**
 * Remove o progresso ativo quando o jogador morre ou inicia um novo jogo.
 *
 * @param {string} email
 */
export async function limparProgressoFirebase(email) {
    const emailLimpo = normalizarEmail(email);
    if (!emailLimpo) return;

    const ref = doc(db, COLECAO_PROGRESSO, emailLimpo);
    await deleteDoc(ref);
}

//              Placar global (coleção "placar")

// Cada documento guarda só { nome, pontuacao } e usa o uid do jogador como ID.
// Foi utilizado o uid (e não o e-mail) para o e-mail dos jogadores não ficar visível no placar.
const COLECAO_PLACAR = "placar";

/**
 * Guarda a pontuação do jogador no placar global, mas só se for maior que o recorde dele.
 *
 * @param {import("firebase/auth").User} usuario - Usuário logado (precisa ter uid).
 * @param {string} nome - Nome exibido no placar.
 * @param {number} pontuacao - Pontuação da partida que acabou de terminar.
 * @returns {Promise<{recorde: number, novoRecorde: boolean}|null>} null se não houver usuário logado.
 */
export async function salvarRecordeGlobal(usuario, nome, pontuacao) {
    if (!usuario?.uid) return null;

    const ref = doc(db, COLECAO_PLACAR, usuario.uid);
    const snapshot = await getDoc(ref);

    const recordeAnterior = snapshot.exists() ? Number(snapshot.data().pontuacao) || 0 : 0;
    const novoRecorde = pontuacao > recordeAnterior;

    // Só escreve na primeira vez do jogador ou quando ele bate o próprio recorde.
    if (!snapshot.exists() || novoRecorde) {
        await setDoc(ref, { nome, pontuacao: Math.max(pontuacao, recordeAnterior) });
    }

    return { recorde: Math.max(pontuacao, recordeAnterior), novoRecorde };
}

/**
 * Busca as maiores pontuações do placar global, da maior para a menor.
 *
 * @param {number} [tamanho=10] - Quantas linhas trazer.
 * @returns {Promise<Array<{id: string, nome: string, pontuacao: number}>>}
 */
export async function carregarPlacarGlobal(tamanho = 10) {
    const consulta = query(
        collection(db, COLECAO_PLACAR),
        orderBy("pontuacao", "desc"),
        limit(tamanho)
    );
    const snapshot = await getDocs(consulta);

    return snapshot.docs.map((documento) => ({
        id: documento.id,
        nome: documento.data().nome ?? "Aventureiro",
        pontuacao: documento.data().pontuacao ?? 0
    }));
}

/**
 * Calcula a posição de uma pontuação no placar global
 * (1 + quantos jogadores têm pontuação maior).
 *
 * @param {number} pontuacao
 * @returns {Promise<number>}
 */
export async function obterPosicaoGlobal(pontuacao) {
    const consulta = query(collection(db, COLECAO_PLACAR), where("pontuacao", ">", pontuacao));
    const resultado = await getCountFromServer(consulta);
    return resultado.data().count + 1;
}

/**
 * Busca uma página do placar global, da maior pontuação para a menor.
 * Para pedir a página seguinte, passe o "cursor" devolvido pela chamada anterior.
 *
 * @param {number} [tamanho=10] - Quantas linhas por página.
 * @param {object|null} [aposDocumento=null] - Cursor da página anterior (null = primeira página).
 * @returns {Promise<{entradas: Array<{id: string, nome: string, pontuacao: number}>, cursor: object|null, temMais: boolean}>}
 */
export async function carregarPaginaPlacar(tamanho = 10, aposDocumento = null) {
    const restricoes = [orderBy("pontuacao", "desc")];
    if (aposDocumento) restricoes.push(startAfter(aposDocumento));

    // Pede um documento a mais só para descobrir se existe próxima página
    restricoes.push(limit(tamanho + 1));

    const snapshot = await getDocs(query(collection(db, COLECAO_PLACAR), ...restricoes));

    const temMais = snapshot.docs.length > tamanho;
    const documentos = snapshot.docs.slice(0, tamanho);

    return {
        entradas: documentos.map((documento) => ({
            id: documento.id,
            nome: documento.data().nome ?? "Aventureiro",
            pontuacao: documento.data().pontuacao ?? 0
        })),
        cursor: documentos[documentos.length - 1] ?? null,
        temMais
    };
}