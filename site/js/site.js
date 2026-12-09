"use strict";

/* ==========================================================
   DADOS DO SHOWCASE DE GAMEPLAY
   ========================================================== */
const SHOWCASE_MODOS = {
    mapa: {
        img: "../assets/repo/gif-mapa.gif",
        alt: "Jogador explorando o mapa de WebKnight",
        etiqueta: "TABULEIRO 10 × 15",
        titulo: "Movimentação Tática e Coleta",
        desc: "Caminhe pelos cenários gerados com obstáculos, inimigos patrulhando e itens espalhados pelo chão. Pisar em um item guarda-o imediatamente no seu inventário; alcançar a luz amarela no fim do mapa leva você para a próxima região.",
        itens: [
            "<strong>Controles:</strong> Teclas <code>WASD</code> ou Setas direcionais (fila de até 3 comandos).",
            "<strong>Saída Dourada:</strong> Bloqueada apenas em fases de Chefe até a vitória.",
            "<strong>Trilha Sonora Dinâmica:</strong> Música própria para cada bioma, batalha e chefe."
        ]
    },
    batalha: {
        img: "../assets/repo/gif-batalha.gif",
        alt: "Jogador enfrentando um Orc em batalha por turnos no WebKnight",
        etiqueta: "COMBATE POR TURNOS",
        titulo: "Ataque, Defesa, Itens e Fuga",
        desc: "Quando um inimigo alcança você, inicia-se o combate. Escolha entre golpear, defender (com 30% de chance de atordoar por 2 turnos), usar itens do inventário ou tentar fugir de monstros comuns.",
        itens: [
            "<strong>Esquiva Dinâmica:</strong> Diferença de velocidade ajusta a chance de esquiva (5% a 35%).",
            "<strong>Ataque Especial de Chefe:</strong> A cada 3 ações o chefe prepara um golpe de 1.6× que ignora defesa.",
            "<strong>Evolução de Nível:</strong> Ao acumular XP suficiente, escolha qual atributo melhorar."
        ]
    },
    menu: {
        tipo: "menu-preview",
        etiqueta: "ACESSO & PROGRESSO",
        titulo: "Menu Completo, Conta e Guia Integrado",
        desc: "Na tela inicial atual você acessa o LOGIN para salvar sua jornada na nuvem, além de quatro botões principais: JOGAR!, INTRODUÇÃO (guia e bestiário), PLACAR (ranking global) e CONFIGURAÇÕES (chaves da API do Gemini).",
        itens: [
            "<strong>Jogar & Continuar:</strong> Escolha entre criar nova jornada (Gemini ou Padrão) ou retomar o save salvo.",
            "<strong>Introdução & Placar:</strong> Consulte instruções, atributos dos monstros e os melhores jogadores.",
            "<strong>Configurações de API:</strong> Cadastre múltiplas chaves Gemini com rodízio automático."
        ]
    }
};

/* ==========================================================
   DADOS DAS REGIÕES E CHEFES (fiel a Chefe.js e mapa.js)
   ========================================================== */
const REGIOES_DADOS = {
    Floresta: {
        nome: "Floresta",
        cores: ["#558c3b", "#344D2D", "#D9C65B"],
        lore: "Árvores colossais e sombras úmidas cercam cada clareira. O som de passos nas folhas secas anuncia que orcs patrulham a névoa.",
        chefe: "General da Floresta",
        especial: "Fúria da Floresta",
        spriteClasse: "orc-idle",
        stats: { vida: 100, forca: 16, defesa: 8, velocidade: 18 }
    },
    Cidade: {
        nome: "Cidade",
        cores: ["#858585", "#454545", "#D9C65B"],
        lore: "Ruas de pedra abandonadas e janelas quebradas escondem trolls brutamontes à espreita em cada beco escuro.",
        chefe: "Terror dos Escombros",
        especial: "Golpe Traiçoeiro",
        spriteClasse: "troll-idle",
        stats: { vida: 105, forca: 16, defesa: 9, velocidade: 16 }
    },
    Ruina: {
        nome: "Ruína",
        cores: ["#81765D", "#49443A", "#D9C65B"],
        lore: "Paredes antigas carregadas de magia esquecida tremem sob os passos ágeis de Vorax e criaturas arcanas.",
        chefe: "Lich das Ruínas",
        especial: "Maldição Arcana",
        spriteClasse: "vorax-idle",
        stats: { vida: 95, forca: 17, defesa: 7, velocidade: 22 }
    },
    Montanha: {
        nome: "Montanha",
        cores: ["#A6ADB5", "#59616B", "#D9C65B"],
        lore: "Ventos cortantes e neve densa marcam os picos mais altos, onde demônios Trigon e o Soberano da Neve aguardam.",
        chefe: "Soberano da Neve",
        especial: "Sopro Gélido",
        spriteClasse: "trigon-idle",
        stats: { vida: 105, forca: 17, defesa: 8, velocidade: 20 }
    }
};

/* ==========================================================
   SPRITES DO BESTIÁRIO (Idle <-> Attack)
   ========================================================== */
const BESTIARIO_CLASSES = {
    heroi:  { idle: "cavaleiro-idle", attack: "cavaleiro-attack" },
    orc:    { idle: "orc-idle",       attack: "orc-attack" },
    troll:  { idle: "troll-idle",     attack: "troll-attack" },
    vorax:  { idle: "vorax-idle",     attack: "vorax-attack" },
    trigon: { idle: "trigon-idle",    attack: "trigon-attack" }
};

document.addEventListener("DOMContentLoaded", () => {
    // 1. Menu mobile
    const navToggle = document.getElementById("nav-toggle");
    const navLinks = document.getElementById("nav-links");

    if (navToggle && navLinks) {
        navToggle.addEventListener("click", () => {
            const aberto = navLinks.classList.toggle("aberto");
            navToggle.setAttribute("aria-expanded", String(aberto));
        });

        navLinks.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", () => {
                navLinks.classList.remove("aberto");
                navToggle.setAttribute("aria-expanded", "false");
            });
        });
    }

    // 2. Showcase de Gameplay (abas)
    const tabs = document.querySelectorAll(".showcase-tab");
    const imgEl = document.getElementById("showcase-img");
    const menuPreviewEl = document.getElementById("showcase-menu-preview");
    const etiquetaEl = document.getElementById("showcase-etiqueta");
    const tituloEl = document.getElementById("showcase-titulo");
    const descEl = document.getElementById("showcase-desc");
    const listaEl = document.getElementById("showcase-lista");

    tabs.forEach((tab) => {
        tab.addEventListener("click", () => {
            const chave = tab.dataset.tab;
            const dados = SHOWCASE_MODOS[chave];
            if (!dados) return;

            tabs.forEach((btn) => {
                const ativo = btn === tab;
                btn.classList.toggle("ativa", ativo);
                btn.setAttribute("aria-selected", String(ativo));
            });

            const mostrarPreviewMenu = dados.tipo === "menu-preview";
            if (imgEl && menuPreviewEl) {
                imgEl.hidden = mostrarPreviewMenu;
                menuPreviewEl.hidden = !mostrarPreviewMenu;
                if (!mostrarPreviewMenu && dados.img) {
                    imgEl.src = dados.img;
                    imgEl.alt = dados.alt;
                }
            }

            etiquetaEl.textContent = dados.etiqueta;
            tituloEl.textContent = dados.titulo;
            descEl.textContent = dados.desc;
            listaEl.innerHTML = dados.itens.map((item) => `<li>${item}</li>`).join("");
        });
    });

    // 3. Seletor de Regiões e Chefes
    const regiaoBtns = document.querySelectorAll(".regiao-btn");
    const regiaoNome = document.getElementById("regiao-nome");
    const regiaoPaleta = document.getElementById("regiao-paleta");
    const regiaoLore = document.getElementById("regiao-lore");
    const chefeSprite = document.getElementById("chefe-sprite");
    const chefeNome = document.getElementById("chefe-nome");
    const chefeEspecial = document.getElementById("chefe-especial");
    const chefeStats = document.getElementById("chefe-stats");

    regiaoBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const chave = btn.dataset.regiao;
            const regiao = REGIOES_DADOS[chave];
            if (!regiao) return;

            regiaoBtns.forEach((b) => {
                const ativo = b === btn;
                b.classList.toggle("ativa", ativo);
                b.setAttribute("aria-selected", String(ativo));
            });

            regiaoNome.textContent = regiao.nome;
            regiaoLore.textContent = regiao.lore;
            chefeNome.textContent = regiao.chefe;
            chefeEspecial.textContent = regiao.especial;

            regiaoPaleta.innerHTML = [
                `<span title="Piso" style="background:${regiao.cores[0]};"></span>`,
                `<span title="Parede" style="background:${regiao.cores[1]};"></span>`,
                `<span title="Saída" style="background:${regiao.cores[2]};"></span>`
            ].join("");

            chefeSprite.className = `sprite-animado ${regiao.spriteClasse}`;

            chefeStats.innerHTML = [
                `<span>HP: <strong>${regiao.stats.vida}</strong></span>`,
                `<span>FOR: <strong>${regiao.stats.forca}</strong></span>`,
                `<span>DEF: <strong>${regiao.stats.defesa}</strong></span>`,
                `<span>VEL: <strong>${regiao.stats.velocidade}</strong></span>`
            ].join("");
        });
    });

    // 4. Alternar animação Idle / Attack no Bestiário
    document.querySelectorAll(".btn-animar").forEach((btn) => {
        btn.addEventListener("click", () => {
            const alvo = btn.dataset.alvo;
            const classes = BESTIARIO_CLASSES[alvo];
            const spriteEl = document.getElementById(`sprite-${alvo}`);
            if (!classes || !spriteEl) return;

            const atacando = btn.dataset.estado === "attack";
            const proximoEstado = atacando ? "idle" : "attack";

            spriteEl.classList.remove(classes.idle, classes.attack);
            spriteEl.classList.add(classes[proximoEstado]);

            btn.dataset.estado = proximoEstado;
            btn.textContent = proximoEstado === "attack" ? "Repouso" : "Atacar";
        });
    });
});
