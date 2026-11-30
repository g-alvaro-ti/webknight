import { Inimigo } from "./Inimigo.js";

export class Vorax extends Inimigo {
    constructor() {
        super("Vorax", 50, 12, 8, 25, "comum", 40);
        this.classeSprite = "monster-idle";
    }

}