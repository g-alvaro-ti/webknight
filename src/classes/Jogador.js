import { Personagem } from "./Personagem.js";
import { criarItem, IDS_ITENS } from "./Item.js";

// Chance de um inimigo comum derrubar um item; chefes sempre derrubam.
const CHANCE_DROP_INIMIGO_COMUM = 0.5;

// A poção de cura maior é exclusiva dos chefes, ficando de fora dos drops comuns.
const DROPS_COMUNS = Object.freeze(
    IDS_ITENS.filter((id) => id !== "porcao-cura-maior")
);

export class Jogador extends Personagem {
    // Atributo privado para segurança.
    #nivel;
    #experiencia_atual;
    #max_experiencia;
    #inventario;
    #buffs;

    constructor(nome, vida, forca, defesa, velocidade, nivel = 1,experiencia_atual = 0) {
        super(nome, vida, forca, defesa, velocidade);
        this.#nivel = Math.max(1, nivel);
        this.#experiencia_atual = experiencia_atual;
        this.#max_experiencia= 100;
        // Poção de cura inicial para testar o inventário desde a primeira batalha.
        this.#inventario = [criarItem("porcao-cura")];
        this.#buffs = [];
    }

    get nivel() {
        return this.#nivel;
    }

    set nivel(nivel) {
        if(nivel < 1){
            this.#nivel = 1;
        } 
        else{
            this.#nivel = nivel;
            this.#experiencia_atual = 0;
            this.#max_experiencia = this.#max_experiencia*1.5;
        } 
    }

    get experiencia_atual(){
        return this.#experiencia_atual;
    }

    set experiencia(experiencia_atual){
        this.#experiencia_atual = experiencia_atual;
    }

    verifica_nivel(){
        if(this.#experiencia_atual > this.#max_experiencia){
            
            return true;
        }else{
            return false;
        }
    }
    /**
    *@param{string} atributo_aumentado - O nome de um dos atributos da classe Personagem.
    *@param{number} quantidade_aumentada - Valor que a função set irá receber.
    */
    //O ideal é chamar essa função após o termino de cada batalha depois de verificar se o jogador pode 
    //subir de nivel e caso puder exibir uma tela onde ele escolherá qual atributo quer aumentar
    //via interface gráfica e colocar como parametro dessa função o nome do atributo escolhido.
    //A quantidade pode ser constante ou não.
    eleva_nivel(atributo_aumentado,quantidade_aumentada, incrementarNivel = true) {
        if (incrementarNivel) {
            this.#nivel = this.#nivel+1;
        }
        if (atributo_aumentado === "vida" || atributo_aumentado === "vidaMax") {
            this.vidaMax += quantidade_aumentada;
            this.vida += quantidade_aumentada;
            return;
        }
        this[atributo_aumentado] +=quantidade_aumentada;
    }
    get max_experiencia() {
        return this.#max_experiencia;
    }
     /**
     * Adiciona experiência ao jogador e verifica automaticamente
     * se ele pode subir de nível.
     *
     * @param {number} quantidade - Quantidade de experiência recebida.
     * @returns {number} Quantidade de níveis conquistados.
     */
    ganharExperiencia(quantidade) {
        if (typeof quantidade !== "number" || quantidade <= 0) {
            return 0;
        }
    
        this.#experiencia_atual += quantidade;
    
        let niveisConquistados = 0;
    
        while (this.#experiencia_atual >= this.#max_experiencia) {
            this.#experiencia_atual -= this.#max_experiencia;
    
            this.#nivel++;
            niveisConquistados++;
    
            // Aumenta a experiência necessária para o próximo nível.
            this.#max_experiencia = Math.ceil(this.#max_experiencia * 1.5);
        }
    
        return niveisConquistados;
    }
    /** Itens guardados no inventário, do primeiro ao último coletado. */
    get inventario() {
        return [...this.#inventario];
    }

    /**
     * Guarda um item no inventário.
     *
     * @param {Item} item - Item a ser adicionado.
     * @returns {Item} O próprio item adicionado.
     */
    adicionarItem(item) {
        this.#inventario.push(item);
        return item;
    }

    /**
     * Remove um item do inventário, pelo próprio item ou pelo id.
     *
     * @param {Item|string} itemOuId - Item ou id a ser removido.
     * @returns {boolean} `true` quando o item existia no inventário.
     */
    removerItem(itemOuId) {
        const indice = this.#inventario.findIndex(
            (item) => item === itemOuId || item.id === itemOuId
        );

        if (indice === -1) return false;

        this.#inventario.splice(indice, 1);
        return true;
    }

    /**
     * Remove todos os itens do inventário.
     * Usado quando o jogador perde a segunda batalha.
     */
    limparInventario() {
        this.#inventario = [];
    }

    /**
     * Usa um item do inventário e o consome quando o efeito é aplicado.
     *
     * @param {Item} item - Item do inventário a ser usado.
     * @param {Inimigo} [inimigo] - Alvo dos itens de ataque.
     * @returns {string} Mensagem do efeito aplicado, ou string vazia se o item não foi usado.
     */
    usarItem(item, inimigo) {
        if (!this.#inventario.includes(item)) return "";

        const mensagem = item.usar(this, inimigo);

        if (!mensagem) return "";

        this.removerItem(item);
        return mensagem;
    }

    /** Lista dos buffs ativos aplicados ao jogador na batalha atual. */
    get buffs() {
        return this.#buffs.map((buff) => ({ ...buff }));
    }

    /**
     * Aplica um buff, somando o valor ao atributo até o fim da batalha atual.
     *
     * @param {string} atributo - Nome do atributo afetado (forca, defesa ou velocidade).
     * @param {number} quantidade - Valor somado ao atributo.
     */
    aplicarBuff(atributo, quantidade) {
        this[atributo] += quantidade;
        this.#buffs.push({ atributo, quantidade });
    }

    /** Desfaz todos os buffs ativos, devolvendo os atributos ao valor original ao fim da batalha. */
    encerrarBuffs() {
        for (const buff of this.#buffs) {
            this[buff.atributo] -= buff.quantidade;
        }

        this.#buffs = [];
    }

    /**
     * Sorteia um item ao vencer uma batalha e guarda no inventário.
     * Inimigos comuns podem não derrubar nada; chefes sempre derrubam.
     *
     * @param {Inimigo} [inimigo] - Inimigo derrotado na batalha.
     * @returns {Item|null} Item sorteado, ou `null` quando não houve drop.
     */
    sortearDrop(inimigo) {
        const ehChefe = Boolean(inimigo?.ehChefe);

        if (!ehChefe && Math.random() >= CHANCE_DROP_INIMIGO_COMUM) return null;

        const idsDisponiveis = ehChefe ? IDS_ITENS : DROPS_COMUNS;
        const id = idsDisponiveis[Math.floor(Math.random() * idsDisponiveis.length)];

        return this.adicionarItem(criarItem(id));
    }

    atacar(alvo){
        return this.calcularDanoBasico(alvo);
    }

    /**
     * Retorna um dicionário com os dados do jogador para persistência no Firebase.
     */
    exportarEstado() {
        return {
            nome: this.nome,
            vida: this.vida,
            vidaMax: this.vidaMax,
            forca: this.forca,
            defesa: this.defesa,
            velocidade: this.velocidade,
            nivel: this.#nivel,
            experiencia_atual: this.#experiencia_atual,
            max_experiencia: this.#max_experiencia,
            inventario: this.#inventario.map((item) => item.id)
        };
    }

    /**
     * Restaura atributos, nível, experiência e inventário a partir dos dados salvos.
     *
     * @param {object} [dados={}]
     */
    restaurarEstado(dados = {}) {
        if (typeof dados.nome === "string" && dados.nome.trim()) {
            this.nome = dados.nome.trim();
        }
        if (typeof dados.vidaMax === "number") {
            this.vidaMax = dados.vidaMax;
        }
        if (typeof dados.vida === "number") {
            this.vida = dados.vida;
        }
        if (typeof dados.forca === "number") {
            this.forca = dados.forca;
        }
        if (typeof dados.defesa === "number") {
            this.defesa = dados.defesa;
        }
        if (typeof dados.velocidade === "number") {
            this.velocidade = dados.velocidade;
        }

        if (typeof dados.nivel === "number") {
            this.#nivel = Math.max(1, dados.nivel);
        }
        if (typeof dados.experiencia_atual === "number") {
            this.#experiencia_atual = Math.max(0, dados.experiencia_atual);
        }
        if (typeof dados.max_experiencia === "number") {
            this.#max_experiencia = Math.max(1, dados.max_experiencia);
        }

        this.#buffs = [];
        this.limparInventario();

        if (Array.isArray(dados.inventario)) {
            for (const id of dados.inventario) {
                try {
                    this.adicionarItem(criarItem(id));
                } catch (erro) {
                    console.warn("Item ignorado ao restaurar inventário:", id, erro);
                }
            }
        }
    }
}
