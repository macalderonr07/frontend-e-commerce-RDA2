// Verificación estática del sitio (no abre navegador). La corre GitHub Actions antes
// de publicar; también se puede correr a mano: npm run verificar:estatico
//
// Comprueba:
//   1. Sintaxis de todo el JavaScript (node --check).
//   2. data/catalogo.json: estructura, ids únicos, categorías existentes, precios,
//      al menos 3 fotos por producto con texto alternativo, y que cada imagen exista.
//   3. Que cada src/href local de las páginas apunte a un archivo existente
//      (las rutas que empiezan con "/" salen de public/, que Vite copia tal cual).
//   4. Que cada página cargue UNA entrada de módulo que exista, y que los dos
//      scripts clásicos (tailwind-config y config) vayan antes.
//   5. Tokens de diseño en un solo archivo (public/js/tailwind-config.js), sin
//      paletas inline por página (auditoría IHC, H1 y H6).
//   6. Datos de contacto (teléfono, WhatsApp, correo, dirección, horario) iguales
//      al campo "empresa" de data/catalogo.json en todas las páginas y scripts
//      (auditoría IHC, H5), y peso anunciado del PDF igual al real (H13).
//
// Termina con código 1 si algo falla, así el job de Actions se marca en rojo y
// no se publica.

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const errores = [];
const ok = (mensaje) => console.log(`  ✔ ${mensaje}`);
const fallo = (mensaje) => errores.push(mensaje);
const seccion = (titulo) => console.log(`\n▶ ${titulo}`);

const PAGINAS = ["index.html", "catalogo.html", "producto.html", "carrito.html", "nosotros.html"];
// public/ se copia tal cual al sitio publicado: ahí viven el catálogo de
// respaldo, las fotos (que el propio JSON referencia por su ruta, así que no
// pueden llevar hash), robots.txt, sitemap.xml y js/config.js.
const PUBLICO = "public";
const CATALOGO_JSON = join(PUBLICO, "data", "catalogo.json");
/** Resuelve una ruta de las páginas: "/x" sale de public/, lo demás de la raíz. */
const resolverRuta = (ruta) => (ruta.startsWith("/") ? join(PUBLICO, ruta.slice(1)) : ruta);
/**
 * Resuelve una ruta del CATÁLOGO. Las del JSON son relativas a la raíz del
 * SITIO publicado ("assets/img/x.webp"), que en el repositorio es public/:
 * resolverlas contra la raíz del repositorio las daría todas por inexistentes.
 */
const enPublico = (ruta) => join(PUBLICO, (ruta ?? "").replace(/^\//, ""));

// ---------------------------------------------------------------- 1. JavaScript
seccion("Sintaxis de JavaScript");
// js/ ya tiene subcarpetas (core, models, entradas, legado). Los .vue no se
// pueden pasar por node --check —no son JavaScript, son componentes— y de ellos
// se encargan ESLint (npm run lint) y el build de Vite, que falla si no compilan.
function archivosPorExtension(directorio, extension) {
  const encontrados = [];
  for (const entrada of readdirSync(directorio, { withFileTypes: true })) {
    const ruta = join(directorio, entrada.name);
    if (entrada.isDirectory()) encontrados.push(...archivosPorExtension(ruta, extension));
    else if (entrada.name.endsWith(extension)) encontrados.push(ruta);
  }
  return encontrados;
}
const archivosJS = archivosPorExtension("js", ".js");
const archivosVue = archivosPorExtension("js", ".vue");
for (const archivo of archivosJS) {
  try {
    execFileSync(process.execPath, ["--check", archivo], { stdio: "pipe" });
  } catch (error) {
    fallo(`${archivo}: error de sintaxis\n${error.stderr}`);
  }
}
ok(`${archivosJS.length} archivos revisados (${archivosVue.length} componentes .vue los revisan ESLint y el build)`);

// ---------------------------------------------------------------- 2. Catálogo
seccion("Catálogo (data/catalogo.json)");
const MIN_FOTOS = 3;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
let catalogo = null;
try {
  catalogo = JSON.parse(readFileSync(CATALOGO_JSON, "utf8"));
} catch (error) {
  fallo(`data/catalogo.json: JSON inválido (${error.message})`);
}
if (catalogo) {
  const { categorias = [], productos = [] } = catalogo;
  const slugs = new Set();
  for (const c of categorias) {
    if (!c.slug || !c.nombre) fallo(`categoría sin slug o nombre: ${JSON.stringify(c)}`);
    if (slugs.has(c.slug)) fallo(`categoría repetida: ${c.slug}`);
    slugs.add(c.slug);
  }

  const ids = new Set();
  let fotos = 0;
  for (const p of productos) {
    const donde = `producto ${p.id ?? "(sin id)"}`;
    for (const campo of ["id", "nombre", "categoria", "subcategoria", "presentacion", "uso", "imagen", "alt"]) {
      if (typeof p[campo] !== "string" || !p[campo].trim()) fallo(`${donde}: falta el campo "${campo}"`);
    }
    if (ids.has(p.id)) fallo(`${donde}: id repetido`);
    ids.add(p.id);
    if (!/^CE-\d{4}$/.test(p.id ?? "")) fallo(`${donde}: el id debe tener el formato CE-0000 (va en la URL)`);
    if (!Number.isFinite(p.precio) || p.precio <= 0) fallo(`${donde}: precio inválido`);
    if (!slugs.has(p.categoria)) fallo(`${donde}: la categoría "${p.categoria}" no existe`);
    if (!Array.isArray(p.colores) || p.colores.length === 0) fallo(`${donde}: "colores" debe ser una lista no vacía`);
    if (typeof p.novedad !== "boolean") fallo(`${donde}: "novedad" debe ser true o false`);
    if (!FECHA.test(p.fechaIngreso ?? "")) fallo(`${donde}: "fechaIngreso" debe ser AAAA-MM-DD`);
    if (!existsSync(enPublico(p.imagen))) fallo(`${donde}: no existe la imagen principal ${p.imagen}`);
    for (const [, archivo] of (p.srcset ?? "").matchAll(/(\S+)\s+\d+w/g)) {
      if (!existsSync(enPublico(archivo))) fallo(`${donde}: el srcset apunta a ${archivo}, que no existe`);
    }

    const galeria = Array.isArray(p.imagenes) ? p.imagenes : [];
    if (galeria.length < MIN_FOTOS) fallo(`${donde}: tiene ${galeria.length} fotos, el mínimo es ${MIN_FOTOS}`);
    if (galeria[0]?.src !== p.imagen) fallo(`${donde}: la primera foto de la galería debe ser la imagen principal`);
    const srcs = new Set();
    galeria.forEach((foto, i) => {
      const f = `${donde}, foto ${i + 1}`;
      fotos += 1;
      if (!existsSync(enPublico(foto.src))) fallo(`${f}: no existe el archivo ${foto.src}`);
      if (srcs.has(foto.src)) fallo(`${f}: foto repetida ${foto.src}`);
      srcs.add(foto.src);
      if (!foto.alt?.trim()) fallo(`${f}: falta el texto alternativo (WCAG 1.1.1)`);
    });
  }
  for (const c of categorias) {
    if (!productos.some((p) => p.categoria === c.slug)) fallo(`categoría ${c.slug}: no tiene productos`);
  }
  ok(`${categorias.length} categorías, ${productos.length} productos, ${fotos} fotos`);
}

// ---------------------------------------------------------------- 3. Enlaces locales
seccion("Enlaces y recursos locales de las páginas");
let enlaces = 0;
for (const pagina of PAGINAS) {
  const html = readFileSync(pagina, "utf8");
  for (const [, ruta] of html.matchAll(/(?:src|href)="([^"#?:]+)(?:[?#][^"]*)?"/g)) {
    enlaces += 1;
    if (!existsSync(resolverRuta(ruta))) fallo(`${pagina}: apunta a "${ruta}", que no existe`);
  }
}
ok(`${enlaces} referencias revisadas en ${PAGINAS.length} páginas`);

// ---------------------------------------------------------------- 4. Orden de scripts
seccion("Carga de scripts por página");
// Antes aquí se comprobaba que storage.js fuera antes que sus consumidores, y
// que api.js fuera antes que los suyos. Eso dejó de poder romperse: ahora las
// dependencias son imports y el empaquetador las ordena. Lo que SÍ puede
// romperse es lo de abajo.
for (const pagina of PAGINAS) {
  const html = readFileSync(pagina, "utf8");
  const entradas = [...html.matchAll(/<script type="module" src="([^"]+)"/g)].map((m) => m[1]);
  if (entradas.length !== 1) {
    fallo(`${pagina}: tiene ${entradas.length} entradas de módulo y debe tener exactamente 1`);
    continue;
  }
  if (!existsSync(entradas[0])) fallo(`${pagina}: su entrada "${entradas[0]}" no existe`);
  // Los dos clásicos definen la paleta y la URL de la API, y los módulos se
  // ejecutan después (son diferidos), pero el orden en el documento tiene que
  // reflejarlo para quien lo lea.
  const posEntrada = html.indexOf('<script type="module"');
  for (const clasico of ["/js/tailwind-config.js", "/js/config.js"]) {
    const pos = html.indexOf(`src="${clasico}"`);
    if (pos === -1) fallo(`${pagina}: no carga ${clasico}`);
    else if (pos > posEntrada) fallo(`${pagina}: ${clasico} va después de la entrada de módulo`);
  }
  // Ningún script clásico puede volver a cargar la capa de datos a mano.
  for (const [, viejo] of html.matchAll(/<script src="js\/(storage|api|validacion)\.js"/g)) {
    fallo(`${pagina}: todavía carga js/${viejo}.js como script clásico`);
  }
}
ok(`las ${PAGINAS.length} páginas cargan una entrada de módulo, con la paleta y la configuración antes`);

// ---------------------------------------------------------------- 5. Tokens de diseño
seccion("Tokens de diseño compartidos");
for (const pagina of PAGINAS) {
  const html = readFileSync(pagina, "utf8");
  if (/tailwind\.config\s*=/.test(html)) fallo(`${pagina}: declara su propia paleta inline; usa /js/tailwind-config.js`);
  const cdn = html.indexOf("cdn.tailwindcss.com");
  const config = html.indexOf('src="/js/tailwind-config.js"');
  if (config === -1) fallo(`${pagina}: no carga /js/tailwind-config.js`);
  else if (cdn === -1 || config < cdn) fallo(`${pagina}: /js/tailwind-config.js debe ir después del CDN de Tailwind`);
}
ok(`las ${PAGINAS.length} páginas usan la misma paleta (public/js/tailwind-config.js)`);

// ---------------------------------------------------------------- 6. Datos de contacto
seccion("Datos de contacto: una sola fuente (empresa en public/data/catalogo.json)");
if (catalogo?.empresa) {
  const { telefono, correo, direccion, horario = [] } = catalogo.empresa;
  const digitos = telefono.replace(/\D/g, "");
  const calle = direccion.split(",")[0];
  // Los .vue entran a la fuerza: el teléfono y el WhatsApp viven ahora en
  // componentes (el encabezado, la ficha), así que si no se revisaran, un número
  // cambiado en el catálogo y no en el componente pasaría sin que nada avisara.
  const fuentes = [...PAGINAS, ...archivosJS, ...archivosVue];
  for (const archivo of fuentes) {
    const texto = readFileSync(archivo, "utf8");
    for (const [, numero] of texto.matchAll(/wa\.me\/(\d+)/g)) {
      if (numero !== digitos) fallo(`${archivo}: WhatsApp a ${numero}, pero empresa.telefono es ${telefono}`);
    }
    for (const [, destino] of texto.matchAll(/mailto:([^"?`$\s]+)/g)) {
      if (destino !== correo) fallo(`${archivo}: mailto a ${destino}, pero empresa.correo es ${correo}`);
    }
    for (const [, correoFijo] of texto.matchAll(/"([^"\s@:]+@[^"\s@]+\.[a-z]{2,})"/g)) {
      if (correoFijo !== correo) fallo(`${archivo}: correo fijo ${correoFijo}, pero empresa.correo es ${correo}`);
    }
    // Cualquier "tel:" de cualquier fuente, no solo de las páginas: el
    // teléfono del encabezado vive ahora en un componente .vue, y mientras esta
    // comprobación miraba solo los .html, un número cambiado ahí pasaba sin que
    // nada avisara.
    for (const [, numero] of texto.matchAll(/tel:([^"'\s]+)/g)) {
      if (numero !== telefono) fallo(`${archivo}: tel:${numero}, pero empresa.telefono es ${telefono}`);
    }

    if (archivo.endsWith(".html")) {
      for (const [, numero] of texto.matchAll(/"telephone":\s*"([^"]+)"/g)) {
        if (numero !== telefono) fallo(`${archivo}: datos estructurados con teléfono ${numero}`);
      }
      for (const [, calleLD] of texto.matchAll(/"streetAddress":\s*"([^"]+)"/g)) {
        if (calleLD !== calle) fallo(`${archivo}: datos estructurados con dirección "${calleLD}", se esperaba "${calle}"`);
      }
      if (/<address/.test(texto) && !texto.includes(calle)) fallo(`${archivo}: la dirección visible no es "${direccion}"`);
      for (const { dias, horas } of horario) {
        const [abre, cierra] = horas.split(/\s*–\s*/);
        for (const [, horasPagina] of texto.matchAll(new RegExp(`${dias}:\\s*([0-9:]+\\s*–\\s*[0-9:]+)`, "g"))) {
          if (horasPagina.replace(/\s/g, "") !== horas.replace(/\s/g, "")) {
            fallo(`${archivo}: horario "${dias}: ${horasPagina}", pero en el catálogo es "${horas}"`);
          }
        }
        for (const [, apertura, cierre] of texto.matchAll(/"opens":\s*"([^"]+)",\s*"closes":\s*"([^"]+)"/g)) {
          if (![abre, ...horario.map((h) => h.horas.split(/\s*–\s*/)[0])].includes(apertura)) {
            fallo(`${archivo}: datos estructurados abren a las ${apertura}`);
          }
          if (![cierra, ...horario.map((h) => h.horas.split(/\s*–\s*/)[1])].includes(cierre)) {
            fallo(`${archivo}: datos estructurados cierran a las ${cierre}`);
          }
        }
      }
    }
  }
  ok(`teléfono, WhatsApp, correo, dirección y horario coinciden en ${fuentes.length} archivos`);

  const bytesPDF = statSync(resolverRuta("/assets/catalogo.pdf")).size;
  const kbPDF = Math.max(1, Math.round(bytesPDF / 1024));
  for (const pagina of PAGINAS) {
    for (const [, kb] of readFileSync(pagina, "utf8").matchAll(/\(PDF, (\d+) KB\)/g)) {
      if (Number(kb) !== kbPDF) fallo(`${pagina}: anuncia el PDF con ${kb} KB, pero pesa ${kbPDF} KB (${bytesPDF} bytes)`);
    }
  }
  ok(`el peso anunciado del PDF coincide con el real (${kbPDF} KB)`);
}

// ---------------------------------------------------------------- Resultado
console.log("");
if (errores.length) {
  console.error(`✘ ${errores.length} problema(s):`);
  errores.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}
console.log("✔ Verificación estática sin problemas.");
