// js/vue/producto/cortes.js
// DOMINIO de los cortes estándar (la fibra de caucho en planchas), sin DOM y
// sin Vue.
//
// EL PROBLEMA REAL: la fibra no se corta a medida. Se vende en piezas de medida
// fija —plancha (24 pie²), media plancha (12), cuarto (6), 2 pies y 1 pie— y el
// cliente pide "3 pies", que no es ninguna de ellas. Hay que armarle la
// combinación MÁS BARATA que sume exacto (2 + 1), y avisarle si una pieza
// mayor le sale igual o casi.
//
// Esto está aquí separado porque es puro cálculo y se puede equivocar en
// silencio: una combinación un centavo más cara, o con tres piezas donde
// caben dos, se ve perfectamente razonable en pantalla.

/**
 * La rama de PIES del árbol de cortes: la pieza de 1 pie y las que la
 * contienen (2 pies → ½ plancha → plancha), siguiendo `corteDe`.
 *
 * Los cuartos y octavos son la OTRA forma de medir (fracciones de plancha) y no
 * se mezclan: combinar "¼ de plancha" con "2 pies" daría una suma correcta en
 * pie² pero imposible de cortar en bodega.
 */
export function ramaPies(lista) {
    const porFactor = new Map(lista.map((p) => [p.factor, p]));
    const nodos = new Set();
    let actual = Math.min(...lista.map((p) => p.factor).filter((f) => Number.isInteger(f)));
    while (Number.isFinite(actual) && porFactor.has(actual) && !nodos.has(actual)) {
        nodos.add(actual);
        actual = porFactor.get(actual).corteDe ?? NaN;
    }
    // Sin árbol definido (ningún corteDe), todas las medidas valen.
    return lista.some((p) => p.corteDe) ? lista.filter((p) => nodos.has(p.factor)) : lista;
}

/**
 * Combinación de cortes que suma EXACTO n al mínimo costo; a igual costo, la de
 * menos piezas (nadie quiere cuatro retazos si puede llevar dos).
 *
 * Es una mochila sin límite de repeticiones, resuelta con programación
 * dinámica: los factores son enteros y pocos, así que son n × cortes pasos. El
 * costo se redondea a centavos en cada paso para que la comparación no falle
 * por el redondeo binario de los flotantes (0.1 + 0.2 no es 0.3).
 *
 * Devuelve null cuando no hay forma de sumar exacto.
 */
export function combinar(n, cortes) {
    const costo = new Array(n + 1).fill(Infinity);
    const piezas = new Array(n + 1).fill(Infinity);
    const desde = new Array(n + 1).fill(null);
    costo[0] = 0;
    piezas[0] = 0;

    for (let m = 1; m <= n; m++) {
        for (const c of cortes) {
            if (c.factor > m || costo[m - c.factor] === Infinity) continue;
            const total = Math.round((costo[m - c.factor] + c.precio) * 100) / 100;
            const cuantas = piezas[m - c.factor] + 1;
            if (total < costo[m] || (total === costo[m] && cuantas < piezas[m])) {
                costo[m] = total;
                piezas[m] = cuantas;
                desde[m] = c;
            }
        }
    }

    if (costo[n] === Infinity) return null;

    const conteo = new Map();
    for (let m = n; m > 0; m -= desde[m].factor) conteo.set(desde[m], (conteo.get(desde[m]) ?? 0) + 1);
    return { lineas: [...conteo].map(([pres, cantidad]) => ({ pres, cantidad })), total: costo[n] };
}

/** Cuántos pie² libres hay en total, contando cada corte por su factor. */
export const piesLibres = (cortes) => cortes.reduce((s, c) => Math.max(s, c.disponible * c.factor), 0);

/**
 * ¿Conviene avisar de una pieza mayor? Se avisa cuando cuesta lo mismo o menos
 * que la combinación, o cuando el pedido ya ocupa casi toda la pieza (desde
 * `umbral`): si alguien pide 11 de una media plancha de 12, le interesa saberlo.
 */
export function sugerirPiezaMayor(n, cortes, totalCombo, umbral = 0.85) {
    const mayor = [...cortes].reverse().find((c) => c.factor > n);
    if (!mayor) return null;
    if (!(mayor.precio <= totalCombo || n / mayor.factor >= umbral)) return null;
    return { pres: mayor, diferencia: Math.round((mayor.precio - totalCombo) * 100) / 100 };
}
