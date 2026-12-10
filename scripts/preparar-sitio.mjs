// Escribe en dist/ la configuración del despliegue. Lo corre el workflow de
// Actions DESPUÉS del build y después de que todas las verificaciones pasaron;
// también lo usa Netlify (ver netlify.toml).
//
// Antes este guion armaba _site/ a mano y parcheaba las cinco páginas para
// inyectar la URL de la API. Ya no hace falta ninguna de las dos cosas: el
// build arma dist/ (con public/ copiado tal cual), y la URL vive en un solo
// archivo, js/config.js, que las páginas cargan antes que los módulos. Así hay
// UN lugar que sabe la configuración, en vez de cinco parches de texto que se
// rompían al cambiar una etiqueta.
import { readFileSync, writeFileSync } from "node:fs";

const DIST = "dist";
const CONFIG = `${DIST}/js/config.js`;

// Se LEE directamente en vez de preguntar si existe y leer despues: eran dos
// operaciones donde cabe una, y entre la pregunta y la lectura el archivo puede
// cambiar (CodeQL lo marca como js/file-system-race). De paso el error cubre
// tambien el caso de que exista y no se pueda leer.
let base;
try {
    base = readFileSync(CONFIG, "utf8");
} catch (error) {
    // El error original va como `cause`: el mensaje explica que hacer y la
    // causa conserva el ENOENT (o el permiso) para cuando no sea lo obvio.
    throw new Error(`No se pudo leer ${CONFIG}: corre primero "npm run build"`, { cause: error });
}

const urlValida = (nombre, valor) => {
    if (!/^https:\/\/[^\s"'<>]+$/.test(valor)) {
        throw new Error(`${nombre} debe ser una URL https sin comillas ni espacios`);
    }
    return valor;
};

// La API de la tienda. Sin ella la tienda funciona igual: lee
// data/catalogo.json y guarda el carrito en localStorage.
const API = (process.env.CE_API_URL ?? "").trim();
// La administración (enlace del encabezado). Sin ella queda la que trae el HTML.
const ADMIN = (process.env.CE_ADMIN_URL ?? "").trim();

const lineas = [base.trimEnd(), ""];

if (API) {
    lineas.push(`window.CE_API_URL = ${JSON.stringify(urlValida("CE_API_URL", API))};`);
    console.log(`✔ API configurada: ${API}`);
} else {
    console.log("• Sin CE_API_URL: la tienda publicada usa data/catalogo.json");
}

if (ADMIN) {
    lineas.push(`window.CE_ADMIN_URL = ${JSON.stringify(urlValida("CE_ADMIN_URL", ADMIN))};`);
    console.log(`✔ Administración: ${ADMIN}`);
}

writeFileSync(CONFIG, `${lineas.join("\n")}\n`);
console.log(`✔ ${CONFIG} listo`);
