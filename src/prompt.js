import {gerarMapa,adicionarSpriteAnimado} from "./mapa.js";
import { STATUS_JOGADOR} from "./constants/personagens.js";
import { jogador, sincronizarPainelJogador, atualizarPainelJogador } from "./painel-jogador.js";
import { obterFaseAtual, reiniciarFaseAtual, restaurarFaseAtual, prepararMapaDeChefe, aplicarVisualChefe } from "./fases.js";
import { CELULAS_MAPA, CONFIG_GEMINI, LISTA_REGIOES, REGIOES, MAPAS_PADRAO, NARRATIVAS_PADRAO } from "./constants/prompt.js";

export const lista_regiao = LISTA_REGIOES

let botaoModalGeminiSim = document.querySelector("#btn-modal-gemini-sim")
let botaoModalGeminiNao = document.querySelector("#btn-modal-gemini-nao")
let mensagemErroSemChave = document.querySelector("#erro-sem-chave")
let mensagemSucessoGemini = document.querySelector("#mensagem-sucesso")
let animacaoGemini = document.querySelector("#animacao-gemini")
let textoAnimacaoGemini = document.querySelector("#texto-animacao-gemini")

let usarGemini = false; // Flag para definir quando usar a ia ou não mesmo com a chave api importada.

const ultimoMapaPorRegiao = new Map();
let ultimoCenarioGerado = null;

// Impede a geração sem chave: mostra a mensagem de erro abaixo dos botões do modal
function temChaveCadastrada() {
    if (obterChavesGemini().length > 0) return true;

    mensagemErroSemChave.hidden = false;
    return false;
}

// Mostra/esconde a animação da logo do Gemini durante a geração
function exibirAnimacaoGemini(texto) {
    textoAnimacaoGemini.textContent = texto;
    animacaoGemini.hidden = false;
}

function esconderAnimacaoGemini() {
    animacaoGemini.hidden = true;
}

export function cenario_aleatorio(lista_regiao){
    const indice = Math.floor(Math.random() * lista_regiao.length);
    return lista_regiao[indice];
}

function sortearProximoCenario(cenarioReferencia = ultimoCenarioGerado) {
    if(!cenarioReferencia) {
        const cenarioSorteado = cenario_aleatorio(lista_regiao);
        ultimoCenarioGerado = cenarioSorteado;
        return cenarioSorteado;
    }

    const proximo = obterProximoCenario(cenarioReferencia);
    ultimoCenarioGerado = proximo;
    return proximo;
}

function gerar_prompt_mapa(cenario = sortearProximoCenario()){
    const prompt = `
    Gere um mapa para um jogo de RPG no cenário ${cenario}.

    Crie uma matriz numérica de 10 linhas e 15 colunas,
    seguindo esta legenda:
    ${CELULAS_MAPA.PISO} = Piso caminhável
    ${CELULAS_MAPA.SAIDA} = Saída
    ${CELULAS_MAPA.PAREDE} = Parede intransponível
    ${CELULAS_MAPA.INIMIGO} = Inimigo
    ${CELULAS_MAPA.JOGADOR} = Jogador

    REGRAS:
    - A matriz DEVE conter exatamente 1 jogador (${CELULAS_MAPA.JOGADOR}).
    - A matriz DEVE conter exatamente 1 saída (${CELULAS_MAPA.SAIDA}).
    - A matriz DEVE conter NO MÁXIMO 4 inimigos (${CELULAS_MAPA.INIMIGO}).
    - É PROIBIDO gerar um mapa sem inimigos.
    - É PROIBIDO gerar mais de um jogador.
    - É PROIBIDO gerar mais de uma saída.
    - O jogador, a saída e os inimigos devem ocupar posições distintas.
    - Todos os elementos devem ser posicionados em células caminháveis.
    - A quantidade de inimigos deve variar aleatoriamente, respeitando o espaço disponível.
    - Evite concentrar todos os inimigos em uma mesma região.
    - Não coloque paredes nas bordas da matriz. Coloque e distribua-as de forma criativa.

    A descrição deve ter no máximo 3 linhas e resumir
    objetivamente a distribuição do mapa, ajudando a definir
    a posição de obstáculos, inimigos e saída.
    Não escreva narrativas ou textos literários.

    Retorne somente um JSON válido Não utilize blocos Markdown,
    crases ou qualquer texto fora do JSON.
    {
        tipo_cenario : ${cenario},
        descricao : str,
        matriz_mapa : int[][],
        quantidade_inimigos : int
    }
    `
    return prompt;
}

function exibirMapaCarregamento() {
    const container = document.querySelector(".jogo-mapa-container");
    if (!container) return;

    container.innerHTML = "";
    if (typeof inimigos !== "undefined") inimigos.length = 0;
    if (typeof jogadorElemento !== "undefined") jogadorElemento = null;

    const linhaJogador = 4;
    const colunaJogador = 7;
    const linhaPontos = 6;
    const colunasPontos = [5, 7, 9];

    for (let i = 0; i < CONFIG_MAPA.LINHAS; i++) {
        for (let j = 0; j < CONFIG_MAPA.COLUNAS; j++) {
            const celula = document.createElement("div");
            celula.classList.add("mapa-celula");

            const ehPonto = i === linhaPontos && colunasPontos.includes(j);
            celula.style.backgroundColor = ehPonto ? "#FFFFFF" : "#31081f";

            if (i === linhaJogador && j === colunaJogador) {
                adicionarSpriteAnimado(celula, "cavaleiro-idle", 2);
            }

            container.appendChild(celula);
        }
    }
}

async function chamar_gemini(prompt) {
    exibirMapaCarregamento();

    return executarComFailover(async (API_KEY) => {
        let erro = null;
    
        for (const modelo of CONFIG_GEMINI.MODELOS) {
            const URL = `${CONFIG_GEMINI.URL_BASE}/${modelo}:generateContent`;
    
            try {
                const resposta = await fetch(URL, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "x-goog-api-key": API_KEY
                    },
                    signal: AbortSignal.timeout(CONFIG_GEMINI.TIMEOUT_MAPA_MS),
                    body: JSON.stringify({
                        contents: [
                            {
                                parts: [
                                    {
                                        text: prompt
                                    }
                                ]
                            }
                        ],
    
                        // Força o resultado do prompt ser JSON, com essa exata estrutura:
                        generationConfig: {
                            responseMimeType: "application/json",
                            responseSchema: {
                                type: "OBJECT",
                                properties: {
                                    tipo_cenario: {
                                        type: "STRING"
                                    },
                                    descricao: {
                                        type: "STRING"
                                    },
                                    matriz_mapa: {
                                        type: "ARRAY",
                                        items: {
                                            type: "ARRAY",
                                            items: {
                                                type: "INTEGER"
                                            }
                                        }
                                    },
                                    quantidade_inimigos: {
                                        type: "INTEGER"
                                    }
                                },
                                required: [
                                    "tipo_cenario",
                                    "descricao",
                                    "matriz_mapa",
                                    "quantidade_inimigos"
                                ]
                            }
                        }
                    })
                });
    
                await analizarStatusResposta(resposta, modelo);
    
                const dados = await resposta.json();
                const texto = dados.candidates?.[0]?.content?.parts
                    ?.map(parte => parte.text ?? "")
                    .join("");
                
                console.log("Sucesso");
                return texto || "O Gemini não retornou um texto.";
    
            } catch (error) {
                erro = error
                console.error("Erro ao chamar a API:", erro.message);

                if(verificarErroCota(erro))
                    throw erro;
            } 
        }
    
        console.error("Todos os modelos falharam:", erro?.message);
    
        throw erro;
    });

}

// Gera um mapa com o Gemini (cenario sorteado) e monta a nova tela do mapa.
// Retorna o resultado completo (tipo_cenario, descricao, matriz_mapa) pra
// alimentar a narrativa logo em seguida.
async function gerarMapaGemini(cenarioSorteado = sortearProximoCenario()) {
    console.log("Resultado do prompt:");

    const texto = gerar_prompt_mapa(cenarioSorteado);
    const resposta_prompt = await chamar_gemini(texto);

    console.log(resposta_prompt);

    const resultado = JSON.parse(resposta_prompt);
    if (!resultado || !mapaMatrizValida(resultado.matriz_mapa)) {
        throw new Error("Matriz de mapa inválida retornada pelo Gemini.");
    }

    const cenarioFinal = (typeof CORES_REGIOES !== "undefined" && CORES_REGIOES[resultado.tipo_cenario])
        ? resultado.tipo_cenario
        : cenarioSorteado;

    ultimoCenarioGerado = cenarioFinal;

    // Gera o mapa no HTML, com a função do mapa.js
    gerarMapa(
        resultado.matriz_mapa,
        cenarioFinal
    );

    atualizarPainelJogador(null, { regiao: cenarioFinal, mapasVisitados: 1 });

    return resultado;
}

// Geração padrão: sorteia o cenário, monta o mapa padrão local e
// exibe o texto de abertura correspondente. Tudo sem depender da API.
async function gerarMapaPadrao() {
    const cenario = sortearProximoCenario();
    const { matriz_mapa } = obterMapaPadrao(cenario);

    gerarMapa(matriz_mapa, cenario);
    exibirNarrativa(NARRATIVAS_PADRAO[cenario]);

    // registra o texto de abertura na Narrativa. Sem isso, a primeira troca de mapa
    // é tratada como "início da jornada" e o chefe chega um cenário atrasado.
    try {
        await garantirNarrativa();
        narrativa.registrarTrecho(NARRATIVAS_PADRAO[cenario]);
    } catch (erro) {
        console.warn("Não foi possível iniciar a Narrativa.", erro);
    }

    atualizarPainelJogador(null, { regiao: cenario, mapasVisitados: 1 });
}

// Caminho escolhido no modal do botão jogar: mapa e história gerados pelo Gemini.
// Em qualquer falha (sem chave, conexão ou resposta inválida), mostra o erro
// e permanece no modal: só entra no jogo se o Gemini gerar com sucesso.
botaoModalGeminiSim.addEventListener("click", async () => {
    mensagemErroSemChave.hidden = true;
    mensagemSucessoGemini.hidden = true;
    usarGemini = true

    if (!temChaveCadastrada()) return;

    botaoModalGeminiSim.disabled = true; // evita cliques repetidos enquanto a API responde
    botaoModalGeminiNao.disabled = true;
    exibirAnimacaoGemini("Gerando mapa e história...");

    try {
        // Gera primeiro o mapa, depois a história com base no cenário e
        // na descrição devolvidos pelo Gemini
        const resultadoMapa = await gerarMapaGemini();

        try {
            await solicitarNovaNarrativa(
                resultadoMapa.tipo_cenario,
                0,
                resultadoMapa.descricao || ""
            );
        } catch (erroNarrativa) {
            console.warn("Falha na narrativa do Gemini; usando texto padrão.", erroNarrativa);
            exibirNarrativa(NARRATIVAS_PADRAO[resultadoMapa.tipo_cenario]);
        }

        // Mapa e história prontos: fecha o modal e entra na tela do jogo
        entrarNoJogo();
    } catch (erro) {
        console.error("Erro ao gerar o mapa e a história com o Gemini:", erro);
        mensagemErroSemChave.textContent = "Não foi possível gerar o mapa e a história. Verifique sua conexão/chave e tente novamente.";
        mensagemErroSemChave.hidden = false;
    } finally {
        botaoModalGeminiSim.disabled = false;
        botaoModalGeminiNao.disabled = false;
        esconderAnimacaoGemini();
    }
});

// Caminho escolhido no modal do botão jogar: geração padrão, sem o Gemini.
// Mapa padrão local + texto de abertura padrão, tudo sem chamar a API.
botaoModalGeminiNao.addEventListener("click", async () => {
    mensagemErroSemChave.hidden = true;
    mensagemSucessoGemini.hidden = true;
    usarGemini = false;

    await gerarMapaPadrao();

    // Fecha o modal e entra na tela do jogo
    entrarNoJogo();
});

// ============================================================
// Pessoa 8 (Breno Oliveira) — Geração e solicitação de mapa
// ============================================================

// Modelos de mapa padrão para cada cenário (fallback caso não haja chave de API ou conexão)

/** Valida se a matriz possui dimensões válidas, jogador e saída. */
function mapaMatrizValida(matriz) {
    if (!Array.isArray(matriz) || matriz.length === 0) return false;
    let temJogador = false;
    let temSaida = false;
    for (const linha of matriz) {
        if (!Array.isArray(linha) || linha.length === 0) return false;
        if (linha.includes(CELULAS_MAPA.JOGADOR)) temJogador = true;
        if (linha.includes(CELULAS_MAPA.SAIDA)) temSaida = true;
    }
    return temJogador && temSaida;
}

/** Retorna uma cópia de um dos mapas padrão locais para o cenário informado. */
export function obterMapaPadrao(cenario) {
    const cenarioValido = MAPAS_PADRAO[cenario] ? cenario : REGIOES.FLORESTA;
    const mapasRegiao = MAPAS_PADRAO[cenarioValido];
    const ultimoIndice = ultimoMapaPorRegiao.get(cenarioValido);
    let indiceEscolhido = Math.floor(Math.random() * mapasRegiao.length);

    if(mapasRegiao.length > 1 && indiceEscolhido === ultimoIndice)
        indiceEscolhido = (indiceEscolhido + 1) % mapasRegiao.length;

    ultimoMapaPorRegiao.set(cenarioValido, indiceEscolhido);

    return {
        matriz_mapa: mapasRegiao[indiceEscolhido].map(linha => [...linha]),
        tipo_cenario: cenarioValido
    };
}

// Retorna o próximo cenário aleatório, preferencialmente diferente do cenário atual
function obterProximoCenario(cenarioAtual) {
    const opcoes = lista_regiao.filter(r => r !== cenarioAtual);
    if (opcoes.length === 0) return cenario_aleatorio(lista_regiao);
    const indice = Math.floor(Math.random() * opcoes.length);
    return opcoes[indice];
}

// Solicita um novo mapa: via Gemini (se houver chave cadastrada) ou via mapa padrão local
export async function solicitarNovoMapa(cenario) {
    const temChave = obterChavesGemini().length > 0;
    const usandoGemini = temChave && usarGemini;
    const cenarioAlvo = (!usandoGemini || !cenario || cenario === ultimoCenarioGerado) ? sortearProximoCenario(ultimoCenarioGerado) : cenario;

    if (usandoGemini) {
        try {
            console.log(`Gerando mapa para: ${cenario}`);
            const prompt = gerar_prompt_mapa(cenarioAlvo);
            const respostaPrompt = await chamar_gemini(prompt);
            const resultado = JSON.parse(respostaPrompt);

            if (resultado && mapaMatrizValida(resultado.matriz_mapa)) {
                const cenarioFinal = (typeof CORES_REGIOES !== "undefined" && CORES_REGIOES[resultado.tipo_cenario]) ? resultado.tipo_cenario : cenarioAlvo;

                ultimoCenarioGerado = cenarioFinal;

                return {
                    matriz_mapa: resultado.matriz_mapa,
                    tipo_cenario: cenarioFinal
                };
            }
        } catch (erro) {
            console.warn("Erro ao gerar mapa, usando mapa padrão.", erro);
        }
    }

    ultimoCenarioGerado = cenarioAlvo;

    // Fallback local se não houver chave ou requisição falhar
    return obterMapaPadrao(cenarioAlvo);
}

// ============================================================
// NARRATIVA (Guilherme) — continuidade entre cenários, chefe e fallback.
// O estado e os prompts ficam na classe Narrativa (src/classes/Narrativa.js);
// aqui ficam a chamada à API, a exibição na tela e a ligação com o resto do jogo.
// ============================================================

// Narrativa da partida atual (criada em iniciarNarrativa).
// Usa `var` para evitar TDZ na dependência circular com mapa.js durante a carga inicial.
var narrativa = null;

// Lida por fases.js e fim-de-jogo.js (contadores da narrativa)
export function obterNarrativa() {
    return narrativa;
}

// Cria a narrativa para o jogador. A classe é carregada com import() dinâmico porque os
// scripts do index.html são clássicos (sem type="module") e não aceitam "import" estático.
// "dadosSalvos" é o objeto vindo do Firebase (resultado de narrativa.exportar()), se houver.
export async function iniciarNarrativa(jogadorAlvo = jogador, dadosSalvos = null) {
    const { Narrativa } = await import("./classes/Narrativa.js");
    narrativa = new Narrativa(jogadorAlvo);
    if (dadosSalvos) narrativa.restaurar(dadosSalvos);
    return narrativa;
}

// Garante que a narrativa exista antes de gerar um texto.
async function garantirNarrativa() {
    if (narrativa)
        return narrativa;

    return iniciarNarrativa(jogador);
}

// Chamada ao Gemini que retorna TEXTO SIMPLES.
// (a chamar_gemini() do mapa força um schema JSON de mapa, então não serve aqui)
async function chamar_gemini_texto(prompt) {
    return executarComFailover(async (API_KEY) => {
        let erro = null;
    
        for (const modelo of CONFIG_GEMINI.MODELOS) {
            const url = `${CONFIG_GEMINI.URL_BASE}/${modelo}:generateContent`;
    
            try {
                const resposta = await fetch(url, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "x-goog-api-key": API_KEY
                    },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: prompt }] }],
                        generationConfig: {
                            temperature: 0.9,
                        }
                    }),
                    signal: AbortSignal.timeout(CONFIG_GEMINI.TIMEOUT_NARRATIVA_MS)
                });
    
                await analizarStatusResposta(resposta, modelo);
    
                const dados = await resposta.json();
                return dados.candidates?.[0]?.content?.parts
                    ?.map(parte => parte.text ?? "")
                    .join("") ?? "";
            } catch(error) {
                erro = error;
                console.warn(`Falha com o modelo ${modelo}:`, erro.message);

                if(verificarErroCota(erro))
                    throw erro;
            }
        }
        throw erro;
    });
}

/*
 * Essa função realiza a verificação da resposta recebida da api do gemini
 * para identificar possíveis erros.
 */
async function analizarStatusResposta(resposta, modelo) {
    if(resposta.ok)
        return;

    const detalhe = await resposta.text();
    const erro = new Error(`Erro HTTP ${resposta.status} (${modelo}): ${detalhe}`);
    erro.status = resposta.status;

    if (resposta.status === 503)
        console.warn(`Modelo ${modelo} indisponível (503).`);

    throw erro;
}

/**
 * Essa função tem como objetivo executar a chamada ao gemini passando uma chave API por vez
 * e trocar para a próxima se der erro de cota ou autenticação. 
 */
async function executarComFailover(requisicaoGemini) {
    const totalChaves = obterChavesGemini().length;

    if(totalChaves === 0)
        throw new Error("Erro: Nenhuma chave API informada!");

    let chave = proximaChaveGemini();
    let ultimoErro = null;

    for(let tentativa = 0; tentativa < totalChaves; tentativa++) {
        try {
            return await requisicaoGemini(chave);
        } catch (erro) {
            ultimoErro = erro;

            const trocar = verificarErroCota(erro) && tentativa < (totalChaves - 1);

            if(trocar)
                chave = avancarChaveGemini(true);
            else
                throw erro;
        }
    }
        
    throw ultimoErro;
}

// Mostra o texto na área de narrativa da tela (.jogo-narrativa).
export function exibirNarrativa(texto) {
    const elemento = document.querySelector(".jogo-narrativa");
    if (elemento) elemento.textContent = texto;
}

// Gera (ou recupera do fallback) a narrativa do cenário atual, guarda no histórico e exibe.
// Chame DEPOIS de gerar o mapa, passando tipo_cenario e descricao que o Gemini devolveu.
// forcarFallback: use true para pular a API e usar direto um texto de fallback.
// Retorna { texto, ehChefe, usouFallback, regiaoFallback }.
async function gerarNarrativa({ tipoCenario = "Floresta", descricaoMapa = "", forcarFallback = false } = {}) {
    if (!narrativa) throw new Error("Chame iniciarNarrativa(jogador) antes de gerarNarrativa().");

    // Todo cenário depois do primeiro conta como uma transição (e define se é chefe).
    if (!narrativa.ehInicio) narrativa.registrarTransicao();

    // Evita que o texto fixo do HTML (ou o anterior) apareça enquanto a IA responde.
    exibirNarrativa("O narrador está escrevendo...");

    const ehChefe = narrativa.proximoCenarioEhChefe;
    const nomeChefe = obterFaseAtual().chefe?.nome ?? "";
    let texto = "";
    let usouFallback = false;
    let regiaoFallback = null;

    try {
        if (forcarFallback || !usarGemini)
            throw new Error("Usando narrativa padrão.");

        let prompt;
        if (ehChefe)                 prompt = narrativa.gerarPromptChefe({ tipoCenario, descricaoMapa, nomeChefe });
        else if (narrativa.ehInicio) prompt = narrativa.gerarPromptInicial(tipoCenario, descricaoMapa);
        else                         prompt = narrativa.gerarPromptContinuacao({ tipoCenario, descricaoMapa });

        texto = narrativa.limparTexto(await chamar_gemini_texto(prompt));
        
        if (!texto)
            throw new Error("A API retornou uma narrativa vazia.");
    } catch (erro) {
        console.warn("Narrativa: usando texto de fallback.", erro);
        
        const fallback = narrativa.obterFallback(ehChefe, tipoCenario, nomeChefe);
       
        texto = fallback.texto;
        regiaoFallback = fallback.regiao;
        usouFallback = true;
    }

    narrativa.registrarTrecho(texto);
    exibirNarrativa(texto);

    return { texto, ehChefe, usouFallback, regiaoFallback };
}

// ------------------------------------------------------------

// Gera a narrativa do cenário atual e mostra na tela do jogo.
// "descricaoMapa" é a descricao que o Gemini devolve junto com o mapa (opcional).
// "mapasVisitados" não é mais usado: a Narrativa conta as transições sozinha.
export async function solicitarNovaNarrativa(cenario, mapasVisitados, descricaoMapa = "") {
    await garantirNarrativa();
    const { texto } = await gerarNarrativa({ tipoCenario: cenario, descricaoMapa });
    return texto;
}

/**
 * Restaura uma jornada salva no Firebase (jogador, inventário, narrativa, região e chefe).
 *
 * @param {object} dadosSalvos
 */
export async function continuarJornadaSalva(dadosSalvos) {
    if (!dadosSalvos) return;

    if (dadosSalvos.jogador) {
        jogador.restaurarEstado(dadosSalvos.jogador);
    }

    const narrativaRestaurada = await iniciarNarrativa(jogador, dadosSalvos.narrativa ?? null);
    const regiao = dadosSalvos.regiaoAtual || REGIOES.FLORESTA;
    const fase = restaurarFaseAtual(
        dadosSalvos.faseAtual,
        regiao,
        narrativaRestaurada?.chefesDerrotados ?? 0
    );

    const mapaBase = obterMapaPadrao(regiao);
    const matriz = (fase.ehChefe && !fase.chefeDerrotado)
        ? prepararMapaDeChefe(mapaBase.matriz_mapa)
        : mapaBase.matriz_mapa;

    gerarMapa(matriz, regiao);
    if (fase.ehChefe && !fase.chefeDerrotado) {
        aplicarVisualChefe();
    }

    sincronizarPainelJogador();
    atualizarPainelJogador(null, {
        regiao,
        mapasVisitados: (narrativaRestaurada?.transicoes ?? 0) + 1
    });

    const historico = narrativaRestaurada?.historico ?? [];
    const ultimoTrecho = historico.length > 0
        ? historico[historico.length - 1]
        : NARRATIVAS_PADRAO[regiao];
    exibirNarrativa(ultimoTrecho);
}

/**
 * Reinicia jogador, fase e narrativa antes de iniciar uma nova jornada.
 */
export async function reiniciarEstadoNovoJogo() {
    const nomeAtual = jogador.nome || STATUS_JOGADOR.nome;
    jogador.restaurarEstado({
        nome: nomeAtual,
        vida: STATUS_JOGADOR.vida,
        vidaMax: STATUS_JOGADOR.vida,
        forca: STATUS_JOGADOR.forca,
        defesa: STATUS_JOGADOR.defesa,
        velocidade: STATUS_JOGADOR.velocidade,
        nivel: STATUS_JOGADOR.nivel,
        experiencia_atual: 0,
        max_experiencia: 100,
        inventario: ["porcao-cura"]
    });

    // Reinicia o estado da lógica de alternar mapas.
    ultimoCenarioGerado = null;
    ultimoMapaPorRegiao.clear();

    reiniciarFaseAtual();
    await iniciarNarrativa(jogador, null);
    sincronizarPainelJogador();
}