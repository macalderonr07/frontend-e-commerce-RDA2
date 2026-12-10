// js/entradas/catalogo.js — entrada de Vite para catalogo.html
import Encabezado from "../vue/componentes/Encabezado.vue";
import { montar } from "../vue/montar.js";
import Catalogo from "../vue/paginas/Catalogo.vue";

montar("#encabezado", Encabezado, { actual: "catalogo" });
montar("#catalogo", Catalogo);
