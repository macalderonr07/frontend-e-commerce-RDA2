// js/vue/facetas.js
// DOMINIO del catálogo: las reglas de los filtros por facetas, sin DOM y sin
// Vue. Están aquí separadas a propósito, porque son la parte que de verdad se
// puede equivocar en silencio —un conteo mal hecho se ve "razonable"— y así se
// pueden probar con pruebas unitarias (pruebas/facetas.test.mjs).
//
// EL MODELO, que es lo que explica todo lo demás: un PRODUCTO tiene
// PRESENTACIONES, y una presentación es lo que de verdad se vende (un color en
// una forma de venta, con su precio y su stock). Por eso hay filtros de dos
// niveles:
//
//  - nivel "producto": categoría, marca, unidad de medida;
//  - nivel "presentacion": las características (Color, Grosor...) y la
//    presentación misma.
//
// Entre grupos se exige TODO (Y); dentro de un grupo, CUALQUIERA de lo marcado
// (O). Y lo importante: los filtros de presentación tienen que cumplirse en una
// MISMA presentación. "Negro" + "Cono 500 m" exige que exista un cono negro, no
// que el producto tenga algo negro y además algún cono.

/** Sin tildes y en minúsculas, para buscar y para armar claves. */
export const normalizar = (texto) =>
    texto
        .toString()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase();

const compararEs = (a, b) => a.etiqueta.localeCompare(b.etiqueta, "es");

const valoresUnicos = (valores) => {
    const vistos = new Map();
    for (const { valor, etiqueta } of valores) {
        if (valor != null && !vistos.has(valor)) vistos.set(valor, { valor, etiqueta });
    }
    return [...vistos.values()];
};

/**
 * Arma los grupos de filtros a partir de los datos. Los grupos de
 * características salen de las presentaciones, así que el día que la base tenga
 * un atributo nuevo (Grosor, Talla...) aparece su filtro sin tocar el código.
 */
export function construirGrupos({ productos, categorias }) {
    const presentaciones = productos.flatMap((p) => p.presentaciones);
    const atributos = [...new Set(presentaciones.flatMap((x) => Object.keys(x.caracteristicas ?? {})))].sort((a, b) =>
        a.localeCompare(b, "es")
    );

    return [
        {
            clave: "categoria",
            titulo: "Categoría",
            nivel: "producto",
            valorDe: (p) => p.categoria,
            opciones: categorias.map((c) => ({ valor: c.slug, etiqueta: c.nombre })),
        },
        // La marca es opcional por producto (los que no tienen no aparecen al
        // filtrar por una) y NO depende de la categoría: tiene sentido buscar
        // "todo lo de una marca" en varias líneas.
        {
            clave: "marca",
            titulo: "Marca",
            nivel: "producto",
            independiente: true,
            valorDe: (p) => p.marca ?? null,
            opciones: valoresUnicos(productos.map((p) => ({ valor: p.marca, etiqueta: p.marca }))).sort(compararEs),
        },
        {
            clave: "unidad",
            titulo: "Unidad de medida",
            nivel: "producto",
            valorDe: (p) => p.unidad?.codigo ?? null,
            opciones: valoresUnicos(productos.map((p) => ({ valor: p.unidad?.codigo, etiqueta: p.unidad?.nombre }))).sort(
                compararEs
            ),
        },
        ...atributos.map((atributo) => ({
            clave: `atr-${normalizar(atributo).replace(/[^a-z0-9]+/g, "-")}`,
            titulo: atributo,
            nivel: "presentacion",
            valorDe: (x) => x.caracteristicas?.[atributo] ?? null,
            opciones: valoresUnicos(
                presentaciones.map((x) => ({ valor: x.caracteristicas?.[atributo], etiqueta: x.caracteristicas?.[atributo] }))
            ).sort(compararEs),
        })),
        {
            clave: "presentacion",
            titulo: "Presentación",
            nivel: "presentacion",
            valorDe: (x) => x.descripcion,
            opciones: valoresUnicos(presentaciones.map((x) => ({ valor: x.descripcion, etiqueta: x.descripcion }))).sort(
                compararEs
            ),
        },
    ].filter((grupo) => grupo.opciones.length > 0);
}

const marcados = (activos, grupo) => activos.get(grupo.clave) ?? new Set();

/**
 * Presentaciones del producto que cumplen los filtros de presentación activos.
 * `excluido` es el grupo que se está contando: al calcular sus opciones no debe
 * filtrarse por sí mismo, o cada opción contaría solo lo ya marcado.
 */
export function presentacionesQueCumplen(producto, grupos, activos, excluido = null) {
    return producto.presentaciones.filter((x) =>
        grupos.every((g) => {
            if (g === excluido || g.nivel !== "presentacion") return true;
            const puestos = marcados(activos, g);
            return puestos.size === 0 || puestos.has(g.valorDe(x));
        })
    );
}

/** ¿Este producto pasa los filtros y la búsqueda? */
export function cumple(producto, grupos, activos, termino, excluido = null) {
    // La búsqueda es SOLO por nombre, sin distinguir mayúsculas ni tildes: quien
    // busca "cuero" espera cueros, no todo lo que mencione la palabra en su
    // descripción.
    if (termino && !normalizar(producto.nombre).includes(termino)) return false;
    for (const g of grupos) {
        if (g === excluido || g.nivel !== "producto") continue;
        const puestos = marcados(activos, g);
        if (puestos.size > 0 && !puestos.has(g.valorDe(producto))) return false;
    }
    return presentacionesQueCumplen(producto, grupos, activos, excluido).length > 0;
}

/**
 * Cuántos productos quedarían al marcar cada opción de este grupo, con TODOS
 * los demás filtros aplicados. Es lo que convierte una lista de casillas en
 * facetas de verdad: se ve de antemano si una opción lleva a algo o a nada.
 */
export function contarOpciones(grupo, { productos, grupos, activos, termino }) {
    const candidatos = productos.filter((p) => cumple(p, grupos, activos, termino, grupo));
    const conteo = new Map();
    for (const opcion of grupo.opciones) {
        const cantidad = candidatos.filter((p) =>
            grupo.nivel === "producto"
                ? grupo.valorDe(p) === opcion.valor
                : presentacionesQueCumplen(p, grupos, activos, grupo).some((x) => grupo.valorDe(x) === opcion.valor)
        ).length;
        conteo.set(opcion.valor, cantidad);
    }
    return conteo;
}

/**
 * El color con el que debe abrirse la ficha desde "Elegir color": el de la
 * primera presentación que coincide con los filtros, y solo si los filtros
 * redujeron algo. Sin esto, filtrar por "Negro" y pulsar "Elegir color" abriría
 * la ficha en el primer color del producto, que puede no ser negro.
 */
export function colorSegunFiltros(producto, grupos, activos) {
    const coinciden = presentacionesQueCumplen(producto, grupos, activos, null);
    return coinciden.length < producto.presentaciones.length ? (coinciden[0]?.color ?? null) : null;
}

/**
 * Los grupos que dependen de la categoría: sin una categoría elegida no se
 * muestran, porque mezclar "Galón" con "Banda" o "Par" no dice nada. La marca
 * queda fuera de esta regla (es independiente).
 */
export const dependenDeCategoria = (grupos) => grupos.filter((g) => g.clave !== "categoria" && !g.independiente);
