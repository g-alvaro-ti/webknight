import { Inimigo } from "./Inimigo.js";

export class Vorax extends Inimigo {
    constructor() {
        super("Vorax", 35, 11, 6, 22, "comum", 30);
        this.classeSprite = "monster-idle";
    }

}