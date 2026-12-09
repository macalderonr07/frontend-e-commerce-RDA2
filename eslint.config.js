// eslint.config.js — análisis estático de la tienda (npm run lint)
//
// Se quedan las reglas que atrapan errores; las de formato, apagadas: esa
// discusión no vale automatizarla aquí. La más útil del conjunto es la de las
// directivas de Vue, porque un `v-fi` en vez de `v-if` no rompe el build: se
// ignora en silencio y la pantalla queda mal sin que nada avise.
import js from "@eslint/js";
import globals from "globals";
import vue from "eslint-plugin-vue";

const REGLAS = {
    eqeqeq: ["error", "smart"],
    "no-var": "error",
    "prefer-const": "error",
    // El guion bajo marca lo que no se usa a propósito.
    "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }],
    // El nombre de un componente de una sola palabra podría chocar con una
    // etiqueta HTML futura; aquí son de una palabra a propósito (Carrusel,
    // Cifras, Lineas) y van siempre dentro del marcado de una página.
    "vue/multi-word-component-names": "off",
    // El marcado lleva clases de Tailwind, que son muchas y largas: ordenar
    // atributos o contar cuántos caben por línea no aporta nada y solo mete
    // ruido en el informe.
    "vue/attributes-order": "off",
    "vue/max-attributes-per-line": "off",
    "vue/singleline-html-element-content-newline": "off",
    "vue/html-indent": "off",
    "vue/html-self-closing": "off",
    "vue/html-closing-bracket-newline": "off",
    "vue/multiline-html-element-content-newline": "off",
};

export default [
    { ignores: ["dist/**", "node_modules/**", "_site/**"] },

    js.configs.recommended,
    ...vue.configs["flat/recommended"],

    {
        // El código de la tienda corre en el navegador.
        files: ["js/**/*.js", "js/**/*.vue"],
        languageOptions: {
            ecmaVersion: 2024,
            sourceType: "module",
            globals: { ...globals.browser },
        },
        rules: REGLAS,
    },

    {
        // PUENTE TEMPORAL: los scripts de js/legado/ son los de antes de la
        // migración y leen los objetos globales que publica
        // js/entradas/_legado.js. Esta excepción se borra con el último archivo
        // de esa carpeta; mientras exista, deja claro qué queda por migrar.
        files: ["js/legado/**/*.js"],
        languageOptions: {
            globals: {
                ...globals.browser,
                AlmacenCE: "readonly",
                CatalogoCE: "readonly",
                CarritoCE: "readonly",
                ValidacionCE: "readonly",
            },
        },
    },

    {
        // tailwind-config.js configura el CDN de Tailwind, que expone `tailwind`
        // como global. Es un script clásico a propósito: tiene que correr antes
        // del primer pintado.
        files: ["public/js/*.js"],
        languageOptions: { globals: { ...globals.browser, tailwind: "readonly" } },
    },

    {
        // Los guiones de verificación y despliegue son de Node, y su salida ES
        // su informe: aquí console está bien.
        files: ["scripts/**/*.mjs", "pruebas/**/*.mjs"],
        languageOptions: {
            ecmaVersion: 2024,
            sourceType: "module",
            // Node para el guion, navegador para los cuerpos de page.evaluate(),
            // que corren DENTRO de Chromium aunque estén escritos en este archivo.
            globals: { ...globals.node, ...globals.browser },
        },
        rules: REGLAS,
    },
];
