// js/entradas/nosotros.js — entrada de Vite para nosotros.html
//
// Esta página ya está migrada del todo: su contenido es texto fijo (quiénes
// somos, cómo comprar en persona) y lo único dinámico era el encabezado.
import Encabezado from "../vue/componentes/Encabezado.vue";
import { montar } from "../vue/montar.js";

montar("#encabezado", Encabezado, { actual: "nosotros" });
