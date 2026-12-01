import { Inimigo } from "./Inimigo.js";

export class Orc extends Inimigo {
    constructor() {
        super("Orc", 35, 11, 6, 12, "comum", 25);
        this.classeSprite = "orc-idle";
    }
}
