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
    deleteDoc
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

function normalizarEmail(email) {
    return String(email ?? "").trim().toLowerCase();
}

export function traduzirErroAuth(erro) {
    const codigo = erro?.code || "";
    switch (codigo) {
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
    const nomeLimpo = String(nome ?? "").trim();

    const credencial = await createUserWithEmailAndPassword(auth, emailLimpo, senha);
    if (nomeLimpo) {
        await updateProfile(credencial.user, { displayName: nomeLimpo });
    }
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