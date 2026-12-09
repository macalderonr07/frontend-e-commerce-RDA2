// js/entradas/catalogo.js — entrada de Vite para catalogo.html
import Encabezado from "../vue/componentes/Encabezado.vue";
import { montar } from "../vue/montar.js";
import { publicarGlobales } from "./_legado.js";

montar("#encabezado", Encabezado, { actual: "catalogo" });

// Pendiente de migrar: catalogo
publicarGlobales();
await import("../legado/catalogo.js");
