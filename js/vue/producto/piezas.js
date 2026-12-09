// js/vue/producto/piezas.js
// DOMINIO de la venta por pieza (el cuero) y de los límites de cantidad, sin
// DOM y sin Vue.
//
// EL MODELO, que es lo que hace delicada esta parte: cada banda de cuero es un
// lote con su área real, una línea de venta sale de UNA SOLA pieza (los
// retazos de piezas distintas no se juntan) y al despachar se toma la pieza más
// pequeña que alcanza. Lo que se muestra al cliente tiene que aplicar la MISMA
// regla que la base aplicará en el checkout, o le prometemos algo que después
// no se cumple.

/** Desde esta proporción de la banda conviene sugerir llevarla completa. */
export const UMBRAL_BANDA = 0.85;

const redondear3 = (n) => Math.round(n * 1000) / 1000;

/** Hacia ABAJO al múltiplo de `paso`: nunca se entrega de más. */
export const redondearAbajo = (n, paso) => redondear3(Math.floor(n / paso + 1e-9) * paso);

/** El incremento en que se vende una presentación (lo dice la base). */
export const pasoDe = (pres) => pres?.incremento ?? 1;

/**
 * Qué parte de cada banda ya está comprometida en la lista de cotización.
 * Se cuenta en la unidad base (por eso el factor de la presentación): una
 * banda tomada entera desaparece de las opciones y una cortada muestra lo que
 * le queda, SIN bloquear las demás bandas.
 */
export function usadoPorPieza(items, presentaciones) {
    const usado = new Map();
    for (const item of items) {
        if (!item.pieza) continue;
        const factor = presentaciones.find((x) => String(x.id) === String(item.idPresentacion))?.factor ?? 1;
        usado.set(item.pieza, (usado.get(item.pieza) ?? 0) + item.cantidad * factor);
    }
    return usado;
}

/** Cuánto hay de cada presentación en la lista, por id. */
export function enCarritoPorPresentacion(items) {
    const enCarrito = new Map();
    for (const item of items) {
        const clave = String(item.idPresentacion);
        enCarrito.set(clave, (enCarrito.get(clave) ?? 0) + item.cantidad);
    }
    return enCarrito;
}

/** Las bandas de una presentación con su saldo real, ya descontado lo usado. */
export function piezasDisponibles(producto, pres, usado = new Map()) {
    return (producto.piezas?.[pres.sku] ?? [])
        .map((p) => ({ ...p, saldo: redondear3(p.saldo - (usado.get(p.idLote) ?? 0)) }))
        .filter((p) => p.saldo > 0);
}

/**
 * Lo que todavía se puede agregar de una presentación. null = esta presentación
 * no lleva control de stock.
 *
 * Por pieza el tope NO es la suma de todas las bandas: es lo que le queda a la
 * banda más grande, porque una línea sale de una sola pieza. Sumarlas
 * ofrecería una cantidad que la bodega no puede despachar junta.
 */
export function restante({ pres, porPieza, piezas = [], enCarrito = new Map() }) {
    if (pres.disponible == null) return null;
    if (porPieza) {
        const mayor = Math.max(0, ...piezas.map((p) => p.saldo)) / (pres.factor ?? 1);
        return redondearAbajo(mayor, pasoDe(pres));
    }
    return Math.max(0, pres.disponible - (enCarrito.get(String(pres.id)) ?? 0));
}

/** Suma de existencias de una lista; null si alguna no lleva control. */
export const sumaDisponible = (lista) =>
    lista.some((p) => p.disponible == null) ? null : lista.reduce((s, p) => s + p.disponible, 0);

/**
 * Lleva lo escrito al múltiplo más cercano del incremento, sin bajar del
 * mínimo. Cada presentación se vende en múltiplos de su incremento: el cuero
 * por pie² admite cualquier decimal (0.01) y lo demás, enteros.
 */
export function cantidadValida(valor, { paso = 1, minimo = paso } = {}) {
    const piso = Math.max(minimo, paso);
    const numero = Number.parseFloat(valor);
    if (!Number.isFinite(numero) || numero <= 0) return piso;
    return Math.max(piso, redondear3(Math.round(numero / paso) * paso));
}

/**
 * La cantidad que corresponde al modo de compra, derivada del saldo de la banda
 * elegida. La media banda se redondea hacia ABAJO al incremento del cuero.
 */
export function cantidadSegunModo({ modo, saldo, paso }) {
    if (modo === "banda") return redondearAbajo(saldo, paso);
    if (modo === "media") return redondearAbajo(saldo / 2, paso);
    return null; // "pies": la escribe el cliente
}

/**
 * Con qué presentación se cobra: a precio banda solo si la cantidad llega a su
 * mínimo; si no, al detal. Es la regla que evita cobrar precio de banda por
 * media banda que no alcanza el mínimo.
 */
export function presentacionSegunModo({ modo, cantidad, banda, detal, actual }) {
    if (modo === "pies") return detal ?? actual;
    if (banda && cantidad >= (banda.cantidadMinima ?? 1)) return banda;
    return detal ?? actual;
}

/**
 * ¿Conviene ofrecerle la banda completa en vez de su corte? Solo si el corte ya
 * ocupa al menos `umbral` de esa banda: dejar una banda en un retazo
 * inservible es peor negocio para los dos.
 */
export const convieneBanda = ({ cantidad, saldo, umbral = UMBRAL_BANDA }) => cantidad >= umbral * saldo;

/**
 * Las bandas que alcanzan para el corte pedido, de menor a mayor: es el orden en
 * que la base las toma (la más pequeña que alcanza), así que es el orden en que
 * hay que evaluar la recomendación.
 */
export const bandasQueAlcanzan = (piezas, cantidad) =>
    piezas.filter((p) => p.saldo >= cantidad).sort((a, b) => a.saldo - b.saldo);

/** Las tallas de un color, en orden numérico cuando son números. */
export const tallaDe = (pres) => pres?.caracteristicas?.Talla ?? null;

export const tallasDe = (presentaciones, color) =>
    [...new Set(presentaciones.filter((p) => p.color === color).map(tallaDe).filter(Boolean))].sort(
        (a, b) => Number(a) - Number(b) || String(a).localeCompare(b, "es")
    );

/** Plural español simple, para el aviso de descuento por volumen. */
export const plural = (palabra) => (/[aeiouáéíóú]$/i.test(palabra) ? `${palabra}s` : `${palabra}es`);
