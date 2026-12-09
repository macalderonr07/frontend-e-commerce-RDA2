// js/entradas/index.js — entrada de Vite para index.html
import { catalogo } from "../models/catalogo.js";
import Carrusel from "../vue/componentes/Carrusel.vue";
import Cifras from "../vue/componentes/Cifras.vue";
import Encabezado from "../vue/componentes/Encabezado.vue";
import Lineas from "../vue/componentes/Lineas.vue";
import { montar } from "../vue/montar.js";

montar("#encabezado", Encabezado, { actual: "inicio" });

// Si el catálogo no carga NO se monta nada, y queda el respaldo del HTML: los
// enlaces a los últimos ingresos y las tarjetas de líneas. Es lo que el
// visitante necesita ver, en vez de una portada vacía.
try {
    const datos = await catalogo.cargar();
    montar("#carrusel", Carrusel, { productos: datos.productos });
    montar("#cifras", Cifras, { productos: datos.productos, categorias: datos.categorias });
    montar("#lineas", Lineas, { categorias: datos.categorias, productos: datos.productos });
} catch (error) {
    console.error("No se pudo cargar el catálogo en el inicio:", error);
}
