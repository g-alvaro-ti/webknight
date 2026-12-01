import { Vorax } from "../classes/Vorax.js";
import { Orc } from "../classes/Orc.js";
import { Trigon } from "../classes/Trigon.js";
import { Troll } from "../classes/Troll.js";

const vorax = new Vorax();
const orc = new Orc();
const trigon = new Trigon();
const troll = new Troll();

export const STATUS_JOGADOR = Object.freeze({
    nome: "Aventureiro",
    vida: 10000,
    forca: 1800,
    defesa: 10,
    velocidade: 20,
    nivel: 1
});

export const STATUS_INIMIGO = Object.freeze({
    VORAX: Object.freeze({
        nome: vorax.nome,
        sprite: "../assets/sprites/Vorax_A_Idle1.png",
        frames: 1,
        descricao: "Engolidor de cavaleiros",
        vida: vorax.vida,
        forca: vorax.forca,
        defesa: vorax.defesa,
        velocidade: vorax.velocidade
    }),

    ORC: Object.freeze({
        nome: orc.nome,
        sprite: "../assets/sprites/Orc_Idle.png",
        frames: 6,
        descricao: "Guerreiro feroz das florestas",
        vida: orc.vida,
        forca: orc.forca,
        defesa: orc.defesa,
        velocidade: orc.velocidade
    }),

    TRIGON: Object.freeze({
        nome: trigon.nome,
        sprite: "../assets/sprites/Trigon_A_Idle1.png",
        frames: 1,
        descricao: "Demônio da noite",
        vida: trigon.vida,
        forca: trigon.forca,
        defesa: trigon.defesa,
        velocidade: trigon.velocidade
    }),

    TROLL: Object.freeze({
        nome: troll.nome,
        sprite: "../assets/sprites/Troll_Idle.png",
        frames: 6,
        descricao: "Brutamontes das ruas abandonadas",
        vida: troll.vida,
        forca: troll.forca,
        defesa: troll.defesa,
        velocidade: troll.velocidade
    })
});