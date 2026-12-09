// js/entradas/carrito.js — entrada de Vite para carrito.html
import Encabezado from "../vue/componentes/Encabezado.vue";
import { montar } from "../vue/montar.js";
import { publicarGlobales } from "./_legado.js";

montar("#encabezado", Encabezado, { actual: null });

// Pendiente de migrar: carrito
publicarGlobales();
await import("../legado/carrito.js");
