// js/vue/montar.js
// Monta un componente en el hueco que le dejó la página.
//
// La tienda son cinco páginas de verdad, no una SPA: aquí no hay router que
// decida qué pintar. Cada página trae su HTML —el que leen los buscadores y el
// que se ve sin JavaScript— y Vue se monta en las partes que son dinámicas.
// Por eso el montaje recibe un selector: puede haber varias raíces en la misma
// página, cada una con su propio ciclo de vida.
import { createApp } from "vue";

export function montar(selector, componente, props = {}) {
    const hueco = document.querySelector(selector);
    if (!hueco) {
        // Que falte el hueco es un error de la página, no algo que haya que
        // tragarse en silencio: sin esto, la pantalla queda vacía sin motivo
        // aparente y cuesta encontrar por qué.
        console.error(`montar(): no existe ${selector} en ${document.title}`);
        return null;
    }
    const app = createApp(componente, props);
    app.mount(hueco);
    return app;
}
