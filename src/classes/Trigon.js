import { Inimigo } from "./Inimigo.js";

export class Trigon extends Inimigo {
    constructor() {
        super("Trigon", 50, 12, 8, 25, "comum", 20);
    }
}