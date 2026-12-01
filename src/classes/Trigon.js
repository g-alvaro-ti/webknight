import { Inimigo } from "./Inimigo.js";

export class Trigon extends Inimigo {
    constructor() {
        super("Trigon", 45, 14, 7, 18, "comum", 35);
        this.classeSprite = "demon-idle";
    }
}