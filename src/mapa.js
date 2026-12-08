import { notificarMudancaMapa, sincronizarPainelJogador, atualizarPainelJogador, atualizarContadorChefe, obterLocalizacaoAtual, jogador } from "./painel-jogador.js";
import { ITENS } from "./constants/itens.js"; 
import { criarItem } from "./classes/Item.js";
import { iniciarBatalha, EVENTO_BATALHA_ENCERRADA } from "./batalha-ui.js";
import {cenario_aleatorio,lista_regiao,solicitarNovaNarrativa,solicitarNovoMapa,obterNarrativa } from "./prompt.js";
import { definirProximaFase, prepararMapaDeChefe, aplicarVisualChefe, saidaLiberada, 
    avisarSaidaBloqueada, faseEhChefe, obterChefeAtual, aoVencerBatalha, aoFugirDaBatalha,
    reiniciarFaseAtual, exportarFaseAtual
} from "./fases.js";
import { obterUsuarioAtual, obterNomeUsuario, salvarProgressoFirebase } from "./firebase.js";
import { Orc } from "./classes/Orc.js";
import { Troll } from "./classes/Troll.js";
import { Vorax } from "./classes/Vorax.js";
import { Trigon } from "./classes/Trigon.js";
import { BATALHA_VITORIA, BATALHA_DERROTA, BATALHA_FUGA } from "./constants/batalha.js";
import { fimDeJogo } from "./fim-de-jogo.js";

const mapaContainer = document.querySelector(".jogo-mapa-container");

//Constantes para o funcionamento do movimento do jogador.
let jogadorElemento = null;
let jogadorPosicao  = { linha: 0, coluna: 0 };
let direcaoAtual = "baixo";  
let timerAndar   = null;

// Posição inicial do jogador no mapa atual.
let posicaoInicialMapa = { linha: 0, coluna: 0 };

// Última posição segura do jogador, pra onde ele recua depois de uma fuga.
let posicaoAnteriorJogador = { linha: 0, coluna: 0 };

// Passos em que o jogador atravessa inimigos sem começar batalha após fugir.
const PASSOS_FURTIVO = 3;
let passosSemBatalha = 0;

// Dados do primeiro mapa, utilizados quando a jornada é reiniciada.
let matrizPrimeiroMapa = null;
let regiaoPrimeiroMapa = null;

// Controla se o jogador já recebeu sua primeira recuperação.
let jogadorJaFoiDerrotado = false;

//Constantes para o funcionamento do geramento de itens.
let itemNoMapa = null;
let coracaoNoMapa = null;
let ultimoItemId = null;

const CORACAO_MAPA = Object.freeze({
    id: "coracao-vida",
    nome: "Coração",
    sprite: "assets/sprites/heart-icon-16px.png",
    cura: 25
});

// Estado dos inimigos presentes no mapa (posição + elemento do sprite),
// mantido aqui pra não perder eles a cada tela gerada
const inimigos = [];

const INIMIGO_POR_REGIAO = Object.freeze({
    Floresta: () => new Orc(),
    Cidade:   () => new Troll(),
    Ruina:    () => new Vorax(),
    Montanha: () => new Trigon()
});

// Cria a instância real de Inimigo do bioma atual, aplicando a escala de chefes derrotados.
function criarInimigoDoBioma(regiao) {
    if (faseEhChefe()) return obterChefeAtual();

    const criar = INIMIGO_POR_REGIAO[regiao] ?? INIMIGO_POR_REGIAO.Floresta;
    const chefesDerrotados = obterNarrativa()?.chefesDerrotados ?? 0;
    return criar().aplicarEscalaChefes(chefesDerrotados);
}
// Função para injetar uma imagem estática em uma célula específica
export function adicionarCamada(celula, caminhoImagem, ordemZ = 1) {
    const img = document.createElement("img");
    img.src = caminhoImagem;
    img.classList.add("camada-sprite");
    img.style.zIndex = ordemZ;
    celula.appendChild(img);
    return img;
}

// Função pra injetar uma spritesheet (definida em sprites.css) em uma célula
export function adicionarSpriteAnimado(celula, classeSprite, ordemZ = 1) {
    const sprite = document.createElement("div");

    sprite.classList.add(
        "camada-sprite",
        "sprite-animado",
        classeSprite
    );

    sprite.style.zIndex = ordemZ;

    celula.appendChild(sprite);

    return sprite;
}

// Move o sprite entre células deixando um fantasma translúcido na célula de origem
export function moverSpriteComRastro(sprite, celulaOrigem, celulaDestino, dx = 0, dy = 0) {
    const fantasma = sprite.cloneNode(false);
    fantasma.classList.remove("sprite-passo-transicao");
    fantasma.classList.add("rastro-fantasma");
    fantasma.style.transform = "";
    fantasma.style.zIndex = 1;
    fantasma.style.setProperty("--move-dx", dx);
    fantasma.style.setProperty("--move-dy", dy);

    fantasma.addEventListener("animationend", () => fantasma.remove(), { once: true });
    setTimeout(() => { if (fantasma.isConnected) fantasma.remove(); }, 500);

    celulaOrigem.removeChild(sprite);
    celulaOrigem.appendChild(fantasma);
    celulaDestino.appendChild(sprite);

    sprite.classList.remove("sprite-passo-transicao");
    sprite.style.transform = `translate(calc(${-dx} * var(--cell-size) * 0.3), calc(${-dy} * var(--cell-size) * 0.3))`;
    void sprite.offsetWidth;
    sprite.classList.add("sprite-passo-transicao");
    sprite.style.transform = "translate(0, 0)";
}

const mapa = [];

export function gerarMapaVazio(){
    for (let i = 0; i < CONFIG_MAPA.COLUNAS; i++) {
        mapa[i] = [];

        for (let j = 0; j < CONFIG_MAPA.LINHAS; j++) {
            const celula = document.createElement("div");
            celula.classList.add("mapa-celula");
            
            celula.dataset.linha = i;
            celula.dataset.coluna = j;
            mapa[i][j] = celula;
            mapaContainer.appendChild(celula);
        }
    }
}

export function gerarMapa(matriz_mapa, tipo_cenario) {
    // Limpa o mapa anterior
    mapaContainer.innerHTML = [];

    // Limpa a matriz de elementos HTML
    mapa.length = 0;

    // Limpa o estado dos inimigos do mapa anterior
    inimigos.length = 0;

    jogadorElemento = null;
    jogadorPosicao  = { linha: 0, coluna: 0 };  

    // Obtém as cores e o sprite de inimigo correspondentes à região
    const cores = CORES_REGIOES[tipo_cenario];
    const classeInimigo = INIMIGOS_REGIOES[tipo_cenario] || "demon-idle";

    if (!cores) {
        console.error("Cenário desconhecido:", tipo_cenario);
        return;
    }

    // Percorre a matriz recebida do Gemini
    for (let i = 0; i < matriz_mapa.length; i++) {

        mapa[i] = [];

        for (let j = 0; j < matriz_mapa[i].length; j++) {

            const valor = matriz_mapa[i][j];

            const celula = document.createElement("div");
            celula.classList.add("mapa-celula");

            celula.dataset.linha = i;
            celula.dataset.coluna = j;

            // Define a aparência conforme o valor da matriz
            switch (valor) {
                case 0: // Piso
                    celula.style.backgroundColor = cores[0];
                    celula.dataset.tipo = "piso"

                    // Coloca uma cor mais escura em pisos aleatórios, com 2 tons diferentes
                    let chance_textura = Math.floor(Math.random() * 5);

                    if(chance_textura == 1){
                        adicionarCamada(celula, ASSETS_MAPA.TEXTURE_1, 2);
                    }else if(chance_textura == 2){
                        adicionarCamada(celula, ASSETS_MAPA.TEXTURE_2, 2);
                    }

                    break;
                case 1: // Saída
                    celula.style.backgroundColor = cores[1];
                    celula.dataset.tipo = "saida"

                    break;
                case 2: // Parede
                    celula.style.backgroundColor = cores[2];
                    celula.dataset.tipo = "parede"
                    
                    // Adicionando um objeto decorativo
                    // adicionarCamada(celula, OBJECT_TREE, 2);
                    break;
                case 3: // Inimigo
                    celula.style.backgroundColor = cores[3];
                    celula.dataset.tipo = "inimigo"

                    const instancia = criarInimigoDoBioma(tipo_cenario);
                    const classeSprite = instancia?.classeSprite || classeInimigo;
                    const spriteInimigo = adicionarSpriteAnimado(celula, classeSprite, 2);

                    // Guarda o inimigo com sua posição e elemento,
                    // pra poder movimentá-lo sem recriar o sprite depois
                    inimigos.push({
                        linha: i,
                        coluna: j,
                        elemento: spriteInimigo,
                        instancia,
                        classeSprite
                    });

                    break;
                case 4: // Jogador
                    celula.style.backgroundColor = cores[4];
                    celula.dataset.tipo = "piso"

                    jogadorElemento = adicionarSpriteAnimado(celula, "cavaleiro-idle", 2)
                    jogadorPosicao  = { linha: i, coluna: j };
                    break;
                default:
                    console.error(`Valor inválido na posição [${i}][${j}]:`, valor);
                    celula.style.backgroundColor = "#FF00FF";
                    break;
            }

            // Adiciona a célula na matriz, pra poder ser acessada depois
            mapa[i][j] = celula;
            mapaContainer.appendChild(celula);
        }
    }

    // Guarda o primeiro mapa da jornada.
    if (!matrizPrimeiroMapa) {
        matrizPrimeiroMapa = matriz_mapa.map(linha => [...linha]);
        regiaoPrimeiroMapa = tipo_cenario;
    }

    // Guarda o ponto inicial do jogador neste mapa.
    posicaoInicialMapa = { ...jogadorPosicao };

    // Mapa novo começa sem recuo pendente e sem furtividade.
    posicaoAnteriorJogador = { ...jogadorPosicao };
    encerrarFurtividade();
    
    //Gera o item no mapa.
    gerarItem();
    gerarItem(true);

    // Notifica o painel que o mapa foi totalmente gerado,
    // atualizando a região exibida e incrementando o contador de mapas visitados.
    if (typeof notificarMudancaMapa === "function") notificarMudancaMapa(tipo_cenario);

    // Atualiza a indicação de localização na tela do jogo
    const elLocalizacao = document.querySelector(".jogo-localizacao");
    if (elLocalizacao) elLocalizacao.textContent = tipo_cenario;

    // Atualiza/toca a música do cenário quando a tela do jogo estiver visível
    if (typeof gerenciadorAudio !== "undefined") {
        const telaJogo = document.querySelector("#tela-jogo");
        if (telaJogo && !telaJogo.hidden) {
            tocarMusicaMapa(tipo_cenario);
        } else {
            gerenciadorAudio.cenarioAtual = tipo_cenario;
        }
    }
}

// Teste para sempre carregar a página com um mapa padrão,
// com piso, paredes, jogador, inimigos e saída
// pra evitar de usar a API o tempo todo durante o desenvolvimento
let mapaTestePadrao = true
// Pro cenário ser aleatório toda vez que recarregar a página
let cenarioAleatorio = false

if(mapaTestePadrao == true){
    const matrizTeste = [[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[0,4,0,2,2,0,0,0,0,2,2,0,3,0,0],[0,0,0,2,2,0,2,2,0,2,2,0,0,0,0],[0,0,0,0,0,0,2,2,0,0,0,0,0,0,0],[0,2,2,0,0,0,0,0,0,0,0,2,2,0,0],[0,2,2,0,3,0,0,0,0,0,0,2,2,0,0],[0,0,0,0,0,0,2,2,0,0,0,0,0,0,0],[0,0,0,2,2,0,2,2,0,2,2,0,0,0,0],[0,3,0,2,2,0,0,0,0,2,2,0,1,0,0],[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]]
    if(cenarioAleatorio){
        gerarMapa(matrizTeste, cenario_aleatorio(lista_regiao))
    }else{
        gerarMapa(matrizTeste, "Floresta")
    }
}

export function moverJogador(dx, dy) {
    if (carregandoMapa) return false;

    const telaJogo = document.querySelector("#tela-jogo");
    if (!telaJogo || telaJogo.hidden) return false;

    const modalEvolucao = document.getElementById("modal-evolucao");
    if (modalEvolucao && !modalEvolucao.hidden) return false;

    const modalDiario = document.getElementById("modal-diario");
    if (modalDiario && !modalDiario.hidden) return false;

    if (!jogadorElemento) return false;

    const novaLinha  = jogadorPosicao.linha  + dy;
    const novaColuna = jogadorPosicao.coluna + dx;

    if (novaLinha  < 0 || novaLinha  >= CONFIG_MAPA.LINHAS)  return false;
    if (novaColuna < 0 || novaColuna >= CONFIG_MAPA.COLUNAS) return false;

    const celulaDestino = mapa[novaLinha][novaColuna];

    if (celulaDestino.dataset.tipo === "parede") return false;

    const eraInimigo = celulaDestino.dataset.tipo === "inimigo";
    const eraSaida   = celulaDestino.dataset.tipo === "saida";

    // O passo em curso ainda é protegido; o contador só cai depois dele.
    const furtivo = passosSemBatalha > 0;

    if (dy < 0) direcaoAtual = "cima";
    if (dy > 0) direcaoAtual = "baixo";
    if (dx < 0) direcaoAtual = "esquerda";
    if (dx > 0) direcaoAtual = "direita";

    // Guarda de onde o jogador saiu, pra ele poder voltar caso precise fugir.
    registrarPosicaoSegura();

    const celulaAtual = mapa[jogadorPosicao.linha][jogadorPosicao.coluna];
    moverSpriteComRastro(jogadorElemento, celulaAtual, celulaDestino, dx, dy);

    jogadorPosicao = { linha: novaLinha, coluna: novaColuna };

    if (furtivo) gastarPassoFurtivo();

    // Se o jogador pisou no item do mapa, ele é coletado
    verificarColetaItem();

    if (typeof tocarSomAndar === "function") tocarSomAndar();

    jogadorElemento.classList.remove("cavaleiro-idle");
    jogadorElemento.classList.remove(
        "cavaleiro-walk-baixo",
        "cavaleiro-walk-cima",
        "cavaleiro-walk-esquerda",
        "cavaleiro-walk-direita"
    );
    jogadorElemento.classList.add("cavaleiro-walk", `cavaleiro-walk-${direcaoAtual}`);


    clearTimeout(timerAndar);
    timerAndar = setTimeout(() => {
        if (!jogadorElemento) return;

 
        jogadorElemento.classList.remove(
            "cavaleiro-walk",
            "cavaleiro-walk-baixo",
            "cavaleiro-walk-cima",
            "cavaleiro-walk-esquerda",
            "cavaleiro-walk-direita"
        );
        jogadorElemento.classList.add("cavaleiro-idle");
    }, 200);

    // Verifica encontros antes de mover os inimigos para não deslocar o inimigo já pisado
    if (eraInimigo && !furtivo) {
        detectarEncontroInimigo(novaLinha, novaColuna, celulaDestino);
        return true;
    }

    if (eraSaida) {
        detectarSaida(novaLinha, novaColuna);
        if (carregandoMapa) return true;
    }

    // Todos os inimigos tentam se movimentar após o jogador se mover
    moverInimigos();

    return true;
}

// Verifica se a célula destino pode ser ocupada por um inimigo,
// bloqueando paredes, os limites do mapa, outros inimigos e o próprio jogador
function podeMoverInimigo(linha, coluna) {
    if (linha  < 0 || linha  >= CONFIG_MAPA.LINHAS)  return false;
    if (coluna < 0 || coluna >= CONFIG_MAPA.COLUNAS) return false;

    const tipoCelula = mapa[linha][coluna].dataset.tipo;
    if (tipoCelula === "parede" || tipoCelula === "inimigo" || tipoCelula === "saida") return false;

    // O inimigo pode pisar na célula do jogador
    if (linha === jogadorPosicao.linha && coluna === jogadorPosicao.coluna) return true;

    return true;
}

// Sorteia um movimento aleatório pra cada inimigo do mapa,
// com chance de permanecer parado, e já move o sprite pra célula destino
export function moverInimigos() {
    for (const inimigo of inimigos) {
        // Chance de permanecer parado neste turno
        if (Math.random() < CONFIG_MAPA.CHANCE_INIMIGO_PARADO) continue;

        // Calcula a distância entre o inimigo e o jogador
        const diferencaLinha = jogadorPosicao.linha - inimigo.linha;
        const diferencaColuna = jogadorPosicao.coluna - inimigo.coluna;

        // Descobre quais direções aproximam o inimigo do jogador
        const direcoesValidas = [];

        if (diferencaLinha < 0) {
            direcoesValidas.push({ dx: 0, dy: -1 });
        }

        if (diferencaLinha > 0) {
            direcoesValidas.push({ dx: 0, dy: 1 });
        }

        if (diferencaColuna < 0) {
            direcoesValidas.push({ dx: -1, dy: 0 });
        }

        if (diferencaColuna > 0) {
            direcoesValidas.push({ dx: 1, dy: 0 });
        }

        // Remove direções que levam a paredes ou outros inimigos
        const movimentosPossiveis = direcoesValidas.filter(({ dx, dy }) =>
            podeMoverInimigo(
                inimigo.linha + dy,
                inimigo.coluna + dx
            )
        );

        if (movimentosPossiveis.length === 0) continue;

        // Escolhe aleatoriamente uma das direções possíveis
        const { dx, dy } = movimentosPossiveis[
            Math.floor(Math.random() * movimentosPossiveis.length)
        ];

        const novaLinha  = inimigo.linha  + dy;
        const novaColuna = inimigo.coluna + dx;

        const celulaAtual   = mapa[inimigo.linha][inimigo.coluna];
        const celulaDestino = mapa[novaLinha][novaColuna];

        const alcancaJogador =
            novaLinha === jogadorPosicao.linha && novaColuna === jogadorPosicao.coluna;

        // Guarda onde o jogador está antes de o inimigo encostar nele.
        if (alcancaJogador) registrarPosicaoSegura();

        moverSpriteComRastro(inimigo.elemento, celulaAtual, celulaDestino, dx, dy);

        // A célula que o inimigo saiu volta a ser piso e o destino passa a ser inimigo
        celulaAtual.dataset.tipo   = "piso";
        celulaDestino.dataset.tipo = "inimigo";

        // Atualiza o estado do inimigo pra próxima movimentação
        inimigo.linha  = novaLinha;
        inimigo.coluna = novaColuna;

        // Enquanto o jogador está furtivo, o inimigo pode encostar sem começar batalha
        if (!alcancaJogador || passosSemBatalha > 0) continue;

        detectarEncontroInimigo(novaLinha, novaColuna, mapa[novaLinha][novaColuna]);
        return;
    }
}

const teclasPressionadas = {};      // timestamp de cada tecla (0 = solta)
const filaInputs         = [];      // fila pra não perder toques rápidos

let ultimoTempoMovimento = 0;

// Diagonal: prioriza a tecla pressionada MAIS RECENTEMENTE
export function calcularDirecaoSegurada() {
    const ativa = (t) => (teclasPressionadas[t] || 0) > 0;

    const cima     = ativa("w") || ativa("arrowup");
    const baixo    = ativa("s") || ativa("arrowdown");
    const esquerda = ativa("a") || ativa("arrowleft");
    const direita  = ativa("d") || ativa("arrowright");

    let dx = 0, dy = 0;
    if (cima && !baixo)       dy = -1;
    if (baixo && !cima)       dy =  1;
    if (esquerda && !direita) dx = -1;
    if (direita && !esquerda) dx =  1;

    if (dx !== 0 && dy !== 0) {
        const tsH = Math.max(
            dx < 0 ? (teclasPressionadas.a          || 0) : 0,
            dx < 0 ? (teclasPressionadas.arrowleft  || 0) : 0,
            dx > 0 ? (teclasPressionadas.d          || 0) : 0,
            dx > 0 ? (teclasPressionadas.arrowright || 0) : 0
        );
        const tsV = Math.max(
            dy < 0 ? (teclasPressionadas.w          || 0) : 0,
            dy < 0 ? (teclasPressionadas.arrowup    || 0) : 0,
            dy > 0 ? (teclasPressionadas.s          || 0) : 0,
            dy > 0 ? (teclasPressionadas.arrowdown  || 0) : 0
        );
        if (tsH >= tsV) dy = 0;
        else            dx = 0;
    }

    return { dx, dy };
}

function tentarMover() {
    if (carregandoMapa) return;
    if (!jogadorElemento) return;

    const agora = Date.now();
    if (agora - ultimoTempoMovimento < CONFIG_MAPA.DELAY_MOVIMENTO_MS) return;

    // 1) Fila de toques rápidos
    while (filaInputs.length > 0) {
        const input = filaInputs.shift();
        if (agora - input.criadoEm > CONFIG_MAPA.EXPIRACAO_INPUT_MS) continue;

        // ✅ só paga cooldown se moveu de fato
        if (moverJogador(input.dx, input.dy)) {
            ultimoTempoMovimento = agora;
        }
        return;
    }

    // 2) Teclas fisicamente seguradas
    const { dx, dy } = calcularDirecaoSegurada();
    if (dx !== 0 || dy !== 0) {
        if (moverJogador(dx, dy)) {
            ultimoTempoMovimento = agora;
        }
    }
}

// Tecla pressionada
document.addEventListener("keydown", (evento) => {
    const tag = evento.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    const tecla = evento.key.toLowerCase();
    const dir =  TECLAS_MOVIMENTO[tecla];
    if (!dir) return;

    evento.preventDefault();

    // Ignora auto-repeat do sistema operacional
    if ((teclasPressionadas[tecla] || 0) > 0) return;

    teclasPressionadas[tecla] = Date.now();

    if (filaInputs.length < CONFIG_MAPA.MAX_FILA_INPUTS) {
        filaInputs.push({ dx: dir.dx, dy: dir.dy, criadoEm: Date.now() });
    }

    tentarMover();
});

// Tecla solta
document.addEventListener("keyup", (evento) => {
    const tag = evento.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    const tecla = evento.key.toLowerCase();
    if (!TECLAS_MOVIMENTO[tecla]) return;

    teclasPressionadas[tecla] = 0;
    evento.preventDefault();
});

// Loop contínuo (para segurar tecla)
setInterval(tentarMover, 16);

// Controles direcionais na tela (D-Pad) para telas menores / touch
function inicializarDPad() {
    const botoesDPad = document.querySelectorAll("#dpad-controles .dpad-btn");
    if (!botoesDPad.length) return;

    botoesDPad.forEach((botao) => {
        let timerRepeticao = null;

        const pararRepeticao = () => {
            if (timerRepeticao !== null) {
                clearInterval(timerRepeticao);
                timerRepeticao = null;
            }
            botao.classList.remove("ativa");
        };

        const acionarDirecao = () => {
            const dx = Number(botao.dataset.dx) || 0;
            const dy = Number(botao.dataset.dy) || 0;
            const agora = Date.now();
            if (agora - ultimoTempoMovimento < CONFIG_MAPA.DELAY_MOVIMENTO_MS) return;

            if (moverJogador(dx, dy)) {
                ultimoTempoMovimento = agora;
            }
        };

        botao.addEventListener("pointerdown", (evento) => {
            evento.preventDefault();
            pararRepeticao();
            botao.classList.add("ativa");
            acionarDirecao();
            timerRepeticao = setInterval(acionarDirecao, CONFIG_MAPA.DELAY_MOVIMENTO_MS);
        });

        botao.addEventListener("pointerup", pararRepeticao);
        botao.addEventListener("pointercancel", pararRepeticao);
        botao.addEventListener("pointerleave", pararRepeticao);
    });
}

inicializarDPad();


// Adicionando spritesheets
// adicionarSpriteAnimado(mapa[0][0], "cavaleiro-idle", 2)
// adicionarSpriteAnimado(mapa[0][2], "demon-idle", 2)
// Adicionando imagens paradas
// adicionarCamada(mapa[1][0], SPRITE_PLAYER, 2);
// adicionarCamada(mapa[1][2], SPRITE_DEMON, 2);

// ============================================================
// Pessoa 8 (Breno Oliveira) — Detecção de encontros e troca de mapas
// ============================================================

let carregandoMapa = false;

// Trava/destrava o movimento do jogador (usado pela tela de derrota)
export function travarMapa(estado) {
    carregandoMapa = estado;
}

// Remove do mapa o inimigo que estava na mesma célula do jogador ao encerrar a batalha
export function removerInimigoNoLocalDoJogador() {
    const { linha, coluna } = jogadorPosicao;
    const indice = inimigos.findIndex(
        (inimigo) => inimigo.linha === linha && inimigo.coluna === coluna
    );

    if (indice !== -1) {
        const [inimigoRemovido] = inimigos.splice(indice, 1);
        inimigoRemovido.elemento?.remove();
    }

    const celula = mapa[linha]?.[coluna];
    if (celula && celula.dataset.tipo === "inimigo") {
        celula.dataset.tipo = "piso";
    }
}

// Verifica se a célula tem um inimigo em cima.
function celulaOcupadaPorInimigo(linha, coluna) {
    return inimigos.some(inimigo => inimigo.linha === linha && inimigo.coluna === coluna);
}

// Piso livre: onde o jogador consegue ficar sem esbarrar em ninguém.
function celulaLivre(linha, coluna) {
    const celula = mapa[linha]?.[coluna];
    if (!celula || celula.dataset.tipo !== "piso") return false;

    return !celulaOcupadaPorInimigo(linha, coluna);
}

function vizinhosLivres({ linha, coluna }) {
    return DIRECOES_INIMIGO
        .map(({ dx, dy }) => ({ linha: linha + dy, coluna: coluna + dx }))
        .filter(({ linha, coluna }) => celulaLivre(linha, coluna));
}

// Guarda a última célula segura do jogador, usada como ponto de recuo.
function registrarPosicaoSegura() {
    const { linha, coluna } = jogadorPosicao;
    if (!celulaLivre(linha, coluna)) return;

    posicaoAnteriorJogador = { linha, coluna };
}

// Ponto de recuo: a posição anterior ou, se o inimigo tomou a célula,
// um piso livre logo ao redor dela.
function posicaoDeRecuo() {
    const candidatas = [
        posicaoAnteriorJogador,
        ...vizinhosLivres(posicaoAnteriorJogador),
        ...vizinhosLivres(jogadorPosicao)
    ];

    return candidatas.find(({ linha, coluna }) => celulaLivre(linha, coluna)) ?? null;
}

// Devolve o jogador pra posição segura anterior, deixando o inimigo pra trás.
function recuarAposFuga() {
    if (!jogadorElemento) return;

    const destino = posicaoDeRecuo();
    if (!destino) return;

    const celulaAtual   = mapa[jogadorPosicao.linha]?.[jogadorPosicao.coluna];
    const celulaDestino = mapa[destino.linha][destino.coluna];

    // A célula abandonada continua sendo do inimigo que ficou nela.
    if (celulaAtual && celulaAtual !== celulaDestino) {
        celulaAtual.dataset.tipo = celulaOcupadaPorInimigo(
            jogadorPosicao.linha,
            jogadorPosicao.coluna
        ) ? "inimigo" : "piso";
    }

    jogadorElemento.remove();
    celulaDestino.appendChild(jogadorElemento);

    jogadorPosicao = { ...destino };

    // Se o recuo parou em cima de um item, ele é coletado.
    verificarColetaItem();

    // Limpa movimentos que poderiam ter ficado na fila.
    filaInputs.length = 0;

    Object.keys(teclasPressionadas).forEach(tecla => {
        teclasPressionadas[tecla] = 0;
    });
}

// Liga o efeito de furtividade e libera os próximos passos sem batalha.
function ativarFurtividade() {
    passosSemBatalha = PASSOS_FURTIVO;
    jogadorElemento?.classList.add("jogador-furtivo");
}

function encerrarFurtividade() {
    passosSemBatalha = 0;
    jogadorElemento?.classList.remove("jogador-furtivo");
}

// Cada passo dado gasta um passo de furtividade.
function gastarPassoFurtivo() {
    passosSemBatalha -= 1;
    if (passosSemBatalha <= 0) encerrarFurtividade();
}

// Devolve o jogador ao ponto inicial sem mover ou remover os inimigos.
function retornarAoPontoInicial() {
    if (!jogadorElemento) return;

    const celulaAtual = mapa[jogadorPosicao.linha]?.[jogadorPosicao.coluna];

    const celulaInicial = mapa[posicaoInicialMapa.linha]?.[posicaoInicialMapa.coluna];

    if (!celulaInicial) return;

    // Restaura a célula ocupada pelo jogador.
    if (celulaAtual && celulaAtual !== celulaInicial) {
        celulaAtual.dataset.tipo = celulaOcupadaPorInimigo(
            jogadorPosicao.linha,
            jogadorPosicao.coluna
        ) ? "inimigo" : "piso";
    }

    // Move o sprite do jogador para a posição inicial.
    jogadorElemento.remove();
    celulaInicial.appendChild(jogadorElemento);

    celulaInicial.dataset.tipo = "piso";

    jogadorPosicao = { ...posicaoInicialMapa };

    // Limpa movimentos que poderiam ter ficado na fila.
    filaInputs.length = 0;

    Object.keys(teclasPressionadas).forEach(tecla => {
        teclasPressionadas[tecla] = 0;
    });
}

// Reinicia a jornada após a segunda derrota.
function reiniciarJornada() {
    // Limpa o estado de chefe antes de recriar o primeiro mapa, evitando reutilizar o chefe e manter a saída bloqueada.
    reiniciarFaseAtual();

    // Remove todos os itens do jogador.
    jogador.limparInventario();

    // Encerra possíveis buffs.
    jogador.encerrarBuffs();

    // Recupera a vida para começar uma nova jornada.
    jogador.vida = jogador.vidaMax;

    // Permite uma nova recuperação na próxima tentativa.
    jogadorJaFoiDerrotado = false;

    // Recria o primeiro mapa da jornada.
    if (matrizPrimeiroMapa) {
        gerarMapa(
            matrizPrimeiroMapa.map(linha => [...linha]),
            regiaoPrimeiroMapa
        );
        atualizarPainelJogador(null, { regiao: regiaoPrimeiroMapa, mapasVisitados: 1 });
    }

    // Atualiza os atributos apresentados no painel.
    sincronizarPainelJogador();

    const aviso = document.querySelector(".jogo-narrativa");

    if (aviso) {
        aviso.textContent =
            "GAME OVER! Sua jornada foi reiniciada. Você perdeu todos os itens e voltou ao primeiro mapa.";
    }
}

// Regra de derrota:
//  false = qualquer derrota encerra o jogo (tela de fim de jogo, com pontuação e placar);
//  true  = a primeira derrota é perdoada (volta ao início com 1 de vida, mantendo os itens)
//          e a segunda encerra o jogo.
const SEGUNDA_CHANCE_ATIVA = false;

document.addEventListener(EVENTO_BATALHA_ENCERRADA, (evento) => {
    const resultado = evento.detail?.resultado;

    if (resultado === BATALHA_VITORIA) {

        // Registra a vitória, aplica recompensas e atualiza as fases.
        aoVencerBatalha(evento.detail?.inimigo);

        // Remove o inimigo derrotado do mapa.
        removerInimigoNoLocalDoJogador();

    } else if (resultado === BATALHA_FUGA) {

        // Registra a fuga.
        aoFugirDaBatalha();

        // Recua pra onde estava e some por alguns passos.
        recuarAposFuga();
        ativarFurtividade();

    } else if (resultado === BATALHA_DERROTA) {

        jogador.encerrarBuffs();

        if (SEGUNDA_CHANCE_ATIVA && !jogadorJaFoiDerrotado) {

            // PRIMEIRA DERROTA (perdoada)
            jogadorJaFoiDerrotado = true;

            // O jogador continua com apenas 1 ponto de vida.
            jogador.vida = 1;

            // Retorna ao início do mapa.
            retornarAoPontoInicial();

            const narrativa = document.querySelector(".jogo-narrativa");

            if (narrativa) {
                narrativa.textContent =
                    "Você foi derrotado, mas conseguiu se recuperar! Voltou ao início do mapa com 1 ponto de vida. Seus itens foram preservados.";
            }

        } else {

            // FIM DE JOGO: abre a tela de derrota com pontuação e placar.
            fimDeJogo();

            // Importante: sai aqui. Se continuasse, o travarMapa(false) lá embaixo
            // destravaria o movimento logo depois de a tela de fim ter travado.
            return;
        }
    }

    // Atualiza os atributos exibidos no painel do jogador.
    sincronizarPainelJogador();

    // Libera novamente a movimentação.
    travarMapa(false);
});

// 1. Detectar quando o jogador entra em uma célula com inimigo
// 2. Busca a instância correspondente no array `inimigos` e inicia a batalha passando-a como parâmetro
export function detectarEncontroInimigo(linha, coluna, celula) {
    const inimigoNoMapa = inimigos.find(
        (inimigo) => inimigo.linha === linha && inimigo.coluna === coluna
    ) ?? null;

    console.log(`Encontro com inimigo em [${linha}, ${coluna}]`, inimigoNoMapa);
    if (typeof tocarSomInimigo === "function") tocarSomInimigo();

    if (inimigoNoMapa) {
        travarMapa(true);
        filaInputs.length = 0;
        Object.keys(teclasPressionadas).forEach((tecla) => {
            teclasPressionadas[tecla] = 0;
        });

        // Aguarda 1 segundo no mapa antes de abrir a interface de batalha.
        setTimeout(() => {
            filaInputs.length = 0;
            // Entrega a instância do inimigo do encontro para iniciar a batalha
            iniciarBatalha(inimigoNoMapa.instancia);
        }, 1000);
    }

    return inimigoNoMapa;
}

// 3. Detectar quando o jogador alcança a saída
export function detectarSaida(linha, coluna) {
    console.log(`Saída alcançada em [${linha}, ${coluna}]`);
    trocarDeMapa();
}

// Pega os dados atuais do jogo e chama o Firebase pra salvar o progresso
async function salvarProgressoAtual(regiaoAtual) {
    const usuario = obterUsuarioAtual();
    if (!usuario?.email) return;

    try {
        await salvarProgressoFirebase(usuario.email, {
            nome: obterNomeUsuario(usuario) || jogador.nome,
            regiaoAtual,
            jogador: jogador.exportarEstado(),
            narrativa: obterNarrativa()?.exportar() ?? null,
            faseAtual: exportarFaseAtual()
        });
    } catch (erro) {
        console.warn("Não foi possível salvar o progresso no Firebase:", erro);
    }
}

export async function trocarDeMapa() {
    if (carregandoMapa) return;

    // NOVO: se a fase é de chefe e ele ainda está vivo, a saída fica bloqueada
    if (!saidaLiberada()) {
        avisarSaidaBloqueada();
        return;
    }

    carregandoMapa = true;

    // Esvazia fila de movimentos para evitar passos residuais durante o carregamento
    filaInputs.length = 0;

    const localizacaoAtual = obterLocalizacaoAtual();
    const cenarioAtual = localizacaoAtual.regiao || "Floresta";

    const proximoCenario = (typeof obterProximoCenario === "function")
        ? obterProximoCenario(cenarioAtual)
        : cenario_aleatorio(lista_regiao);

    // NOVO: decide se o próximo cenário é de chefe (ANTES de pedir mapa e narrativa)
    const fase = definirProximaFase(proximoCenario);

    const numeroProximoMapa = (localizacaoAtual.mapasVisitados || 1) + 1;

    let mapaAtualizado = false;
    let regiaoSalva = proximoCenario;

    try {
        console.log(`Carregando mapa ${numeroProximoMapa} (${proximoCenario})`);

        // Feedback imediato na tela
        const elNarrativa = document.querySelector(".jogo-narrativa");
        if (elNarrativa) {
            elNarrativa.textContent = `Avançando para ${proximoCenario}... Carregando novo mapa e narrativa...`;
        }

        // Dispara narrativa em paralelo, mas atualiza o mapa assim que ele (ou o padrão) responder
        const promessaNarrativa = solicitarNovaNarrativa(proximoCenario, numeroProximoMapa);
        const dadosMapa = await solicitarNovoMapa(proximoCenario);

        // NOVO: na fase de chefe, o mapa fica só com o chefe
        const matriz = fase.ehChefe ? prepararMapaDeChefe(dadosMapa.matriz_mapa) : dadosMapa.matriz_mapa;
        gerarMapa(matriz, dadosMapa.tipo_cenario);
        if (fase.ehChefe) aplicarVisualChefe();   // NOVO: chefe maior, com brilho, e nome na região
        mapaAtualizado = true;
        regiaoSalva = dadosMapa.tipo_cenario;

        const novaNarrativa = await promessaNarrativa;
        if (elNarrativa && novaNarrativa) {
            elNarrativa.textContent = novaNarrativa;
        }
        atualizarContadorChefe();

        await salvarProgressoAtual(regiaoSalva);

        console.log(`Novo mapa carregado: ${dadosMapa.tipo_cenario}`);
    } catch (erro) {
        console.error("Erro durante a troca de mapas:", erro);
        if (!mapaAtualizado && typeof obterMapaPadrao === "function") {
            const mapaPadrao = obterMapaPadrao(proximoCenario);
            atualizarTelaComNovoMapa(mapaPadrao.matriz_mapa, mapaPadrao.tipo_cenario);
            regiaoSalva = mapaPadrao.tipo_cenario;
        }
        // Salva o progresso no Firebase
        await salvarProgressoAtual(regiaoSalva);
    } finally {
        carregandoMapa = false;
    }
}

export function atualizarTelaComNovoMapa(matrizMapa, tipoCenario, novaNarrativa) {
    // 1. Gera o novo mapa visualmente na tela (recria as células e posiciona o jogador)
    // notificarMudancaMapa() é acionada internamente em gerarMapa(), incrementando mapasVisitados
    // e preservando os atributos do jogador no painel lateral
    gerarMapa(matrizMapa, tipoCenario);

    // 2. Atualiza a narrativa na tela
    const elNarrativa = document.querySelector(".jogo-narrativa");
    if (elNarrativa && novaNarrativa) {
        elNarrativa.textContent = novaNarrativa;
    }

    console.log(`Novo mapa carregado: ${tipoCenario}`);
}

//FUNÇÃO PARA SORTEAR UM ITEM. (EVITA REPETIR DO MAPA ANTERIOR).
function sortear_item()
{
    let opcoes = ITENS;

    //Essa parte do código permite que o último item escolhido não se repita
    if (ITENS.length > 1)
    {
        opcoes = ITENS.filter(item => item.id != ultimoItemId);
    }

    //Essas duas linhas fazem o sorteio aleatório para o proximo item.
    let posicao = Math.floor(Math.random() * opcoes.length);
    let item = opcoes[posicao];

    ultimoItemId = item.id;

    return item;
}


function celulaLivreParaItem(linha, coluna)
{
    if (linha < 0 || linha >= mapa.length) return false;
    if (coluna < 0 || coluna >= mapa[linha].length) return false;
    if (mapa[linha][coluna].dataset.tipo !== "piso") return false;
    if (linha === jogadorPosicao.linha && coluna === jogadorPosicao.coluna) return false;
    if (itemNoMapa && itemNoMapa.linha === linha && itemNoMapa.coluna === coluna) return false;
    if (coracaoNoMapa && coracaoNoMapa.linha === linha && coracaoNoMapa.coluna === coluna) return false;
    return true;
}

function obterQuadrante(linha, coluna)
{
    const meioLinha = Math.floor(mapa.length / 2);
    const meioColuna = Math.floor((mapa[0]?.length ?? 0) / 2);
    return {
        v: linha < meioLinha ? 0 : 1,
        h: coluna < meioColuna ? 0 : 1
    };
}

function encontrarPosicaoSaida()
{
    for (let i = 0; i < mapa.length; i++)
    {
        for (let j = 0; j < mapa[i].length; j++)
        {
            if (mapa[i][j].dataset.tipo === "saida")
            {
                return { linha: i, coluna: j };
            }
        }
    }
    return null;
}

function escolherPosicaoCoracao()
{
    const saida = encontrarPosicaoSaida();
    const livres = [];
    const livresOposto = [];

    let quadOposto = null;
    let opostoIgualJogador = true;

    if (saida)
    {
        const quadSaida = obterQuadrante(saida.linha, saida.coluna);
        quadOposto = { v: 1 - quadSaida.v, h: 1 - quadSaida.h };
        const quadJogador = obterQuadrante(jogadorPosicao.linha, jogadorPosicao.coluna);
        opostoIgualJogador = quadOposto.v === quadJogador.v && quadOposto.h === quadJogador.h;
    }

    for (let i = 0; i < mapa.length; i++)
    {
        for (let j = 0; j < mapa[i].length; j++)
        {
            if (!celulaLivreParaItem(i, j)) continue;
            const pos = { linha: i, coluna: j };
            livres.push(pos);

            if (quadOposto && !opostoIgualJogador)
            {
                const quad = obterQuadrante(i, j);
                if (quad.v === quadOposto.v && quad.h === quadOposto.h)
                {
                    livresOposto.push(pos);
                }
            }
        }
    }

    const candidatos = livresOposto.length > 0 ? livresOposto : livres;
    if (candidatos.length === 0) return null;

    return candidatos[Math.floor(Math.random() * candidatos.length)];
}

//Função para gerar item no mapa (ou coração, quando ehCoracao = true).
function gerarItem(ehCoracao = false)
{
    if (ehCoracao) coracaoNoMapa = null;
    else itemNoMapa = null;

    let posicao = null;

    if (ehCoracao)
    {
        posicao = escolherPosicaoCoracao();
        if (!posicao) return;
    }
    else
    {
        // Ordem anti-horária a partir da direita: direita, cima, esquerda, baixo.
        const direcoes = [
            { dLinha: 0, dColuna: 1 },
            { dLinha: -1, dColuna: 0 },
            { dLinha: 0, dColuna: -1 },
            { dLinha: 1, dColuna: 0 }
        ];

        if (inimigos.length > 0)
        {
            const inicio = Math.floor(Math.random() * inimigos.length);
            for (let k = 0; k < inimigos.length && !posicao; k++)
            {
                const inimigo = inimigos[(inicio + k) % inimigos.length];
                for (const { dLinha, dColuna } of direcoes)
                {
                    const linha = inimigo.linha + dLinha;
                    const coluna = inimigo.coluna + dColuna;
                    if (celulaLivreParaItem(linha, coluna))
                    {
                        posicao = { linha, coluna };
                        break;
                    }
                }
            }
        }

        if (!posicao)
        {
            const livres = [];
            //Pega todos os pisos livres.
            for(let i = 0; i < mapa.length; i++)
            {
                for(let j = 0; j < mapa[i].length; j++)
                {
                    if (!celulaLivreParaItem(i, j)) continue;
                    livres.push({linha: i, coluna: j});
                }
            }

            if (livres.length === 0) return;
            posicao = livres[Math.floor(Math.random() * livres.length)];
        }
    }

    const dadosItem = ehCoracao ? CORACAO_MAPA : sortear_item();

    const elemento = adicionarCamada(mapa[posicao.linha][posicao.coluna], dadosItem.sprite, 2);

    elemento.classList.add("item-mapa");

    const registro = { dadosItem, linha: posicao.linha, coluna: posicao.coluna, elemento };
    if (ehCoracao) coracaoNoMapa = registro;
    else itemNoMapa = registro;
}

// Chamada a cada passo do jogador: se ele está em cima do item ou do coração, coleta
function verificarColetaItem()
{
    if (itemNoMapa !== null && itemNoMapa.linha === jogadorPosicao.linha && itemNoMapa.coluna === jogadorPosicao.coluna)
    {
        const item = itemNoMapa;
        itemNoMapa = null;
        coletarItem(item);
    }

    if (coracaoNoMapa !== null && coracaoNoMapa.linha === jogadorPosicao.linha && coracaoNoMapa.coluna === jogadorPosicao.coluna)
    {
        const coracao = coracaoNoMapa;
        coracaoNoMapa = null;
        coletarItem(coracao);
    }
}
// Remove o item do mapa e avisa o gancho do inventário
function coletarItem(item)
{
    //Elimina o item do mapa, evitando que o jogador colete duas vezes.
    item.elemento.classList.add("item-coletado");
    setTimeout(() => item.elemento.remove(), 250);

    tocarSomItem(); //Opção melhor, chamar a função que já existe em audio.js

    aposColetarItem(item.dadosItem);
}

// Guarda o item coletado no inventário do jogador ou aplica cura do coração.
function aposColetarItem(dadosItem)
{
    if (dadosItem.cura)
    {
        jogador.vida += dadosItem.cura;
        sincronizarPainelJogador();
        return;
    }

    const item = criarItem(dadosItem.id);

    jogador.adicionarItem(item);

    console.log("Item coletado:", item.nome);
}


