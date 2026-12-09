// vite.config.js — la tienda pasa a construirse con Vite para poder escribir
// componentes Vue (SFC). Tres cosas que NO pueden cambiar:
//
//  - SIGUEN SIENDO CINCO PÁGINAS DE VERDAD, no una SPA. El catálogo de una
//    tienda tiene que ser indexable y cada producto tiene que poder compartirse
//    por su URL; con un router por hash eso se pierde. Por eso cada .html es
//    una entrada de Vite (build.rollupOptions.input) y Vue se monta DENTRO de
//    cada página, en la parte que es dinámica. El texto que importa para el
//    buscador (títulos, descripciones, datos de contacto, JSON-LD) se queda en
//    el HTML.
//  - Las rutas son relativas (base "./"): GitHub Pages sirve el sitio en
//    /frontend-e-commerce-RDA2/, no en la raíz del dominio.
//  - public/ se copia TAL CUAL: ahí viven data/catalogo.json (que el catálogo
//    pide en tiempo de ejecución), las fotos —que el propio JSON referencia por
//    su ruta, así que no pueden llevar hash—, robots.txt, sitemap.xml y
//    js/config.js, que es donde el despliegue escribe la URL de la API.
//    A los archivos de public/ se los referencia con "/" al inicio y Vite les
//    pone el base al construir.
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { resolve } from "node:path";

const pagina = (nombre) => resolve(import.meta.dirname, `${nombre}.html`);

export default defineConfig({
    base: "./",
    plugins: [vue()],
    build: {
        outDir: "dist",
        emptyOutDir: true,
        sourcemap: false,
        rollupOptions: {
            input: {
                index: pagina("index"),
                catalogo: pagina("catalogo"),
                producto: pagina("producto"),
                carrito: pagina("carrito"),
                nosotros: pagina("nosotros"),
            },
        },
    },
});
