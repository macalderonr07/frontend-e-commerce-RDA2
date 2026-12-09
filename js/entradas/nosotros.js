// js/entradas/nosotros.js — entrada de Vite para nosotros.html
// Esta página es estática: solo necesita el encabezado (la insignia del
// carrito y el enlace a la administración) y el menú.
import { publicarGlobales } from "./_legado.js";

publicarGlobales();
await import("../legado/encabezado.js");
await import("../legado/menu.js");
