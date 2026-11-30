import { Inimigo } from "./Inimigo.js";

export class Trigon extends Inimigo {
    constructor() {
        super("Trigon", 75, 20, 12, 25, "comum", 60);
        this.classeSprite = "demon-idle";
    }
}