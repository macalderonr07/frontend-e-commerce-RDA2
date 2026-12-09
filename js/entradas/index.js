// js/entradas/index.js — entrada de Vite para index.html
import { publicarGlobales } from "./_legado.js";

publicarGlobales();
await import("../legado/encabezado.js");
await import("../legado/menu.js");
await import("../legado/inicio.js");
