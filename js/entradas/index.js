// js/entradas/index.js — entrada de Vite para index.html
import Encabezado from "../vue/componentes/Encabezado.vue";
import { montar } from "../vue/montar.js";
import { publicarGlobales } from "./_legado.js";

montar("#encabezado", Encabezado, { actual: "inicio" });

// Pendiente de migrar: inicio
publicarGlobales();
await import("../legado/inicio.js");
