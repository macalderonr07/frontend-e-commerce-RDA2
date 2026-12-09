// js/models/catalogo.js
// MODELO del catalogo: convierte lo que publica la API (o data/catalogo.json)
// en la forma que usan las paginas. Cada producto trae sus "presentaciones",
// que es lo que de verdad se vende segun el modelo de la base (variante =
// color, presentacion = forma de venta), cada una con su id, su precio con IVA
// y sus existencias.
import { POR_PAGINA, URL_API, pedir } from "../core/api.js";

async function productosDeLaApi() {
  const productos = [];
  for (let pagina = 1; ; pagina += 1) {
    const respuesta = await pedir(`${URL_API}/productos?limit=${POR_PAGINA}&page=${pagina}`);
    productos.push(...respuesta.data);
    if (pagina >= respuesta.meta.totalPages) return productos;
  }
}

// Las descripciones de la base vienen en ASCII ("Pie2"): se muestran bonitas
const nombrePresentacion = (texto) => (texto ?? "").replace(/\bPie2\b/g, "Pie²");

// Producto de la API -> forma que usan las páginas (la de data/catalogo.json + presentaciones)
function adaptarProductoApi(p) {
  const alt = `Foto de ${p.nombre}`;
  return {
    id: p.codigo,
    nombre: p.nombre,
    categoria: p.linea.codigo,
    subcategoria: p.subcategoria,
    unidad: p.unidad, // { codigo, nombre }: unidad en la que se lleva el inventario
    presentacion: nombrePresentacion(p.presentacion),
    precio: p.precio,
    precioSinOferta: p.precioSinOferta,
    colores: p.colores,
    uso: p.uso ?? "",
    imagen: p.imagenUrl,
    alt,
    imagenes: p.imagenUrl ? [{ src: p.imagenUrl, alt }] : [],
    novedad: p.novedad,
    fechaIngreso: p.fechaIngreso,
    stockTotal: p.stockTotal,
    agotado: p.agotado,
    // Venta por pieza (cuero): cada lote es una pieza física (banda) y una
    // línea sale de una sola pieza. "piezas" solo viene en el detalle:
    // { "CE-1043-01": [{ codigo, saldo }, ...] } de menor a mayor.
    // Cortes estándar (fibra de caucho): piezas de medida fija que la base corta
    // de la plancha al pedir. No usan el módulo de bandas: se venden por cantidad.
    cortesEstandar: p.cortesEstandar === true,
    porPieza: p.porPieza === true && p.cortesEstandar !== true,
    piezas: p.piezas ?? null,
    marca: p.marca ?? null, // opcional
    // Descuento por volumen: [{ desde, porcentaje, unidad }] (lo aplica la base al pedir)
    descuentosVolumen: p.descuentosVolumen ?? [],
    presentaciones: p.presentaciones.map((x) => ({
      id: x.idPresentacion,
      sku: x.sku,
      color: x.color,
      caracteristicas: x.caracteristicas, // { Color: "Negro", ... } de la base
      descripcion: nombrePresentacion(x.descripcion),
      precio: x.precioFinal,
      precioSinOferta: x.oferta ? x.precio : null,
      oferta: x.oferta,
      disponible: x.disponible,
      cantidadMinima: x.cantidadMinima,
      // la cantidad va en múltiplos de esto (cuero por pie²: 0.01; lo demás: 1)
      incremento: x.incremento ?? 1,
      factor: x.factor ?? 1,
      corteDe: x.corteDe ?? null, // fibra: de que pieza sale este corte (dos ramas: fracciones y pies)
    })),
  };
}

// Sin API: cada color del JSON pasa a ser una presentación con id "CODIGO::Color".
// No hay existencias reales (disponible = null: no se limita la cantidad).
function adaptarProductoLocal(p) {
  return {
    ...p,
    unidad: null, // el JSON no trae unidad de medida
    stockTotal: null,
    agotado: false,
    presentaciones: (p.colores.length > 0 ? p.colores : [null]).map((color) => ({
      id: color ? `${p.id}::${color}` : p.id,
      sku: null,
      color,
      caracteristicas: color ? { Color: color } : {},
      descripcion: p.presentacion,
      precio: p.precio,
      precioSinOferta: null,
      oferta: null,
      disponible: null,
      cantidadMinima: 1,
    })),
  };
}

let promesaCatalogo = null; // una sola carga por página aunque varios scripts la pidan

function cargar() {
  if (promesaCatalogo) return promesaCatalogo;
  const local = pedir("data/catalogo.json");
  if (!URL_API) {
    promesaCatalogo = local.then((datos) => ({
      ...datos,
      productos: datos.productos.map(adaptarProductoLocal),
      origen: "local",
    }));
  } else {
    promesaCatalogo = Promise.all([local, pedir(`${URL_API}/categorias`), productosDeLaApi()]).then(
      ([datos, categorias, productos]) => ({
        empresa: datos.empresa,
        // Solo categorías PRINCIPALES (la base excluye las subcategorías)
        categorias: categorias.data.map((c) => ({
          slug: c.codigo,
          nombre: c.nombre,
          subcategorias: c.subcategorias,
          productos: c.productos,
          imagen: c.imagenUrl,
        })),
        productos: productos.map(adaptarProductoApi),
        origen: "api",
      })
    );
  }
  // Si falla, la próxima llamada lo vuelve a intentar
  promesaCatalogo.catch(() => {
    promesaCatalogo = null;
  });
  return promesaCatalogo;
}

// Muestra visual de cada color del catálogo (fondo CSS del círculo junto al
// nombre). Es decorativa: el nombre del color siempre se muestra en texto.
const MUESTRAS = {
  negro: "#1a1a1a", "café": "#6b4423", miel: "#c8902e", camel: "#c19a6b", blanco: "#ffffff",
  natural: "#e8d8b8", beige: "#e3cfa8", "ámbar": "#ffbf00", plateado: "#c0c0c0", dorado: "#d4af37",
  acero: "#8a9199", "madera y acero": "linear-gradient(135deg, #8b5a2b 50%, #8a9199 50%)",
  transparente: "repeating-conic-gradient(#d9d9d9 0 25%, #ffffff 0 50%) 0 0 / 8px 8px",
};
const muestraColor = (color) => MUESTRAS[(color ?? "").toLowerCase()] ?? "#9ca3af";

// Detalle de un producto (GET /productos/:codigo). Solo con API: trae lo que
// el listado no incluye, como las piezas físicas de los productos por pieza.
async function detalle(id) {
  if (!URL_API) return null;
  const respuesta = await pedir(`${URL_API}/productos/${encodeURIComponent(id)}`);
  return respuesta?.data ? adaptarProductoApi(respuesta.data) : null;
}

// Combos que incluyen un producto (GET /combos?producto=). Solo con API: un
// combo es una receta de presentaciones de la base; sin API no hay combos.
async function combosDe(codigoProducto) {
  if (!URL_API) return [];
  const respuesta = await pedir(`${URL_API}/combos?producto=${encodeURIComponent(codigoProducto)}`);
  return (respuesta?.data ?? []).map((c) => ({
    ...c,
    componentes: c.componentes.map((x) => ({ ...x, presentacion: nombrePresentacion(x.presentacion) })),
  }));
}


export const catalogo = { cargar, detalle, combosDe, muestraColor, urlApi: URL_API, controlaStock: Boolean(URL_API) };
export { nombrePresentacion, cargar, muestraColor };
