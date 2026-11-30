import { Inimigo } from "./Inimigo.js";

export class Orc extends Inimigo {
    constructor() {
        super("Orc", 40, 12, 6, 12, "comum", 25);
        this.classeSprite = "orc-idle";
    }
}
