// js/entradas/carrito.js — entrada de Vite para carrito.html
import Carrito from "../vue/paginas/Carrito.vue";
import Encabezado from "../vue/componentes/Encabezado.vue";
import { montar } from "../vue/montar.js";

montar("#encabezado", Encabezado, { actual: null });
montar("#carrito", Carrito);
