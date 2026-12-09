// js/entradas/producto.js — entrada de Vite para producto.html
import Encabezado from "../vue/componentes/Encabezado.vue";
import { montar } from "../vue/montar.js";
import Producto from "../vue/paginas/Producto.vue";

montar("#encabezado", Encabezado, { actual: null });
montar("#producto", Producto);
