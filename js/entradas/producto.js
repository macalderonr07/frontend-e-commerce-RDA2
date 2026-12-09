// js/entradas/producto.js — entrada de Vite para producto.html
import Encabezado from "../vue/componentes/Encabezado.vue";
import { montar } from "../vue/montar.js";
import { publicarGlobales } from "./_legado.js";

montar("#encabezado", Encabezado, { actual: null });

// Pendiente de migrar: producto
publicarGlobales();
await import("../legado/producto.js");
