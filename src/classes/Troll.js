import { Inimigo } from "./Inimigo.js";

export class Troll extends Inimigo {
    constructor() {
        super("Troll", 45, 12, 8, 10, "comum", 30);
        this.classeSprite = "troll-idle";
    }
}
