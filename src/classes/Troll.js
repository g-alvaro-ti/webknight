import { Inimigo } from "./Inimigo.js";

export class Troll extends Inimigo {
    constructor() {
        super("Troll", 55, 14, 8, 10, "comum", 30);
        this.classeSprite = "troll-idle";
    }
}
