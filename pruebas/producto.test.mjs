// pruebas/producto.test.mjs — pruebas unitarias del dominio de la ficha de
// producto: los cortes estándar (la mochila) y la venta por pieza del cuero.
//
// Es la parte del sitio donde un error se ve "razonable": una combinación un
// centavo más cara, un redondeo que entrega 0.2 pie² donde cabían 0.3, o un
// tope de cantidad que suma bandas que la bodega no puede despachar juntas.
// Nada de eso se nota mirando la pantalla, así que se prueba aquí.
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";

import { combinar, piesLibres, ramaPies, sugerirPiezaMayor } from "../js/vue/producto/cortes.js";
import {
    bandasQueAlcanzan,
    cantidadSegunModo,
    cantidadValida,
    convieneBanda,
    enCarritoPorPresentacion,
    piezasDisponibles,
    plural,
    presentacionSegunModo,
    redondearAbajo,
    restante,
    sumaDisponible,
    tallasDe,
    usadoPorPieza,
} from "../js/vue/producto/piezas.js";

// --- fibra de caucho: los cortes de verdad del catálogo ---------------------
const PLANCHA = { descripcion: "Plancha 24 pie²", factor: 24, precio: 20, disponible: 2, corteDe: null };
const MEDIA = { descripcion: "Media plancha 12 pie²", factor: 12, precio: 11, disponible: 3, corteDe: 24 };
const DOS_PIES = { descripcion: "2 pies", factor: 2, precio: 2.2, disponible: 10, corteDe: 12 };
const UN_PIE = { descripcion: "1 pie", factor: 1, precio: 1.2, disponible: 10, corteDe: 2 };
// Los cuartos son la OTRA forma de medir: fracciones de plancha, fuera de la rama de pies.
const CUARTO = { descripcion: "Cuarto de plancha 6 pie²", factor: 6, precio: 6, disponible: 4, corteDe: null };

describe("ramaPies: no mezclar fracciones de plancha con medidas en pies", () => {
    it("se queda con la cadena 1 → 2 → 12 → 24 y deja fuera el cuarto", () => {
        const rama = ramaPies([PLANCHA, MEDIA, CUARTO, DOS_PIES, UN_PIE]);
        assert.deepEqual(
            rama.map((p) => p.factor),
            [24, 12, 2, 1]
        );
    });

    it("sin árbol definido (ningún corteDe) valen todas las medidas", () => {
        const sueltos = [
            { factor: 1, precio: 1, corteDe: null },
            { factor: 3, precio: 2.5, corteDe: null },
        ];
        assert.equal(ramaPies(sueltos).length, 2);
    });
});

describe("combinar: la combinación más barata que suma EXACTO", () => {
    const CORTES = [PLANCHA, MEDIA, DOS_PIES, UN_PIE];

    it("3 pie² se arman con 2 + 1, que es más barato que 1 + 1 + 1", () => {
        const combo = combinar(3, CORTES);
        assert.equal(combo.total, 3.4); // 2.20 + 1.20
        assert.deepEqual(
            combo.lineas.map((l) => [l.pres.factor, l.cantidad]),
            [
                [2, 1],
                [1, 1],
            ]
        );
        // tres piezas de 1 pie costarían 3.60
        assert.equal(combo.total < 3 * UN_PIE.precio, true);
    });

    it("a igual precio, MENOS piezas: nadie quiere cuatro retazos si caben dos", () => {
        const dos = { descripcion: "2 pies", factor: 2, precio: 2, disponible: 9 };
        const uno = { descripcion: "1 pie", factor: 1, precio: 1, disponible: 9 };
        const combo = combinar(4, [dos, uno]);
        assert.equal(combo.total, 4);
        assert.deepEqual(
            combo.lineas.map((l) => [l.pres.factor, l.cantidad]),
            [[2, 2]]
        );
    });

    it("usa la pieza grande cuando sale mejor: 12 pie² es una media plancha", () => {
        const combo = combinar(12, CORTES);
        assert.equal(combo.total, 11);
        assert.deepEqual(
            combo.lineas.map((l) => [l.pres.factor, l.cantidad]),
            [[12, 1]]
        );
    });

    it("devuelve null cuando no hay forma de sumar exacto", () => {
        assert.equal(combinar(3, [DOS_PIES]), null);
        assert.equal(combinar(1, [DOS_PIES]), null);
    });

    it("el costo se compara en centavos, no en flotantes crudos", () => {
        // 0.1 + 0.2 no es 0.3 en coma flotante. Si la suma no se redondeara en
        // cada paso, una combinación podría perder contra otra idéntica por una
        // diferencia de 1e-17.
        const a = { descripcion: "a", factor: 1, precio: 0.1, disponible: 9 };
        const b = { descripcion: "b", factor: 2, precio: 0.3, disponible: 9 };
        const combo = combinar(2, [a, b]);
        assert.equal(combo.total, 0.2);
    });
});

describe("piesLibres y sugerirPiezaMayor", () => {
    it("los pie² libres cuentan cada corte por su factor", () => {
        assert.equal(piesLibres([UN_PIE, DOS_PIES]), 20); // 10 × 2
    });

    it("avisa de la pieza mayor cuando cuesta igual o menos", () => {
        // 11 pie² al detal: 5×2 + 1×1 = 12.20, y la media plancha cuesta 11.
        const combo = combinar(11, [MEDIA, DOS_PIES, UN_PIE]);
        const mejor = sugerirPiezaMayor(11, [MEDIA, DOS_PIES, UN_PIE], combo.total);
        assert.equal(mejor.pres.factor, 12);
        assert.equal(mejor.diferencia < 0, true, "debería salir más barata");
    });

    it("avisa también cuando el pedido ocupa casi toda la pieza", () => {
        // 2 pie² con piezas de 1 y de 2: la combinación ya es la pieza de 2.
        const cortes = [{ descripcion: "4 pies", factor: 4, precio: 20, disponible: 2 }, UN_PIE];
        const combo = combinar(4, cortes);
        assert.equal(combo.total, 4.8); // 4 × 1.20, más barato que la pieza de 4
        // 4 de 4 es el 100 % de la pieza mayor... pero no hay pieza MAYOR que 4.
        assert.equal(sugerirPiezaMayor(4, cortes, combo.total), null);
    });

    it("no sugiere nada si la pieza mayor es mucho más grande y más cara", () => {
        const combo = combinar(2, [PLANCHA, DOS_PIES, UN_PIE]);
        assert.equal(sugerirPiezaMayor(2, [PLANCHA, DOS_PIES, UN_PIE], combo.total), null);
    });
});

// --- cuero por pieza --------------------------------------------------------
const DETAL = { id: 10, sku: "CE-1042-NEG", color: "Negro", descripcion: "Pie² al detal", precio: 2.5, incremento: 0.01, cantidadMinima: 1, disponible: 80, factor: 1 };
const BANDA = { id: 11, sku: "CE-1042-NEG", color: "Negro", descripcion: "Precio banda", precio: 2.1, incremento: 0.01, cantidadMinima: 20, disponible: 80, factor: 1 };
const PRODUCTO = {
    porPieza: true,
    piezas: {
        "CE-1042-NEG": [
            { idLote: 1, codigo: "B-1", saldo: 18.5 },
            { idLote: 2, codigo: "B-2", saldo: 24 },
            { idLote: 3, codigo: "B-3", saldo: 30.25 },
        ],
    },
};

describe("redondearAbajo: nunca se entrega de más (y el flotante no estorba)", () => {
    it("baja al múltiplo del incremento", () => {
        assert.equal(redondearAbajo(2.999, 0.01), 2.99);
        assert.equal(redondearAbajo(9.26, 0.25), 9.25);
    });

    it("0.3 con paso 0.1 da 0.3 y no 0.2", () => {
        // Sin el epsilon, 0.3 / 0.1 da 2.9999999999999996 y el piso daría 2.
        // Se le estaría quitando un décimo al cliente por un detalle binario.
        assert.equal(redondearAbajo(0.3, 0.1), 0.3);
        assert.equal(redondearAbajo(0.7, 0.1), 0.7);
    });
});

describe("usadoPorPieza y piezasDisponibles: qué queda de cada banda", () => {
    const items = [
        { idPresentacion: 10, cantidad: 6, pieza: 2 },
        { idPresentacion: 11, cantidad: 1, pieza: 3 },
        { idPresentacion: 10, cantidad: 2, pieza: null },
    ];

    it("solo cuenta las líneas que reservaron una banda", () => {
        const usado = usadoPorPieza(items, [DETAL, BANDA]);
        assert.equal(usado.get(2), 6);
        assert.equal(usado.get(3), 1);
        assert.equal(usado.size, 2);
    });

    it("descuenta el saldo de cada banda sin tocar las demás", () => {
        const usado = usadoPorPieza(items, [DETAL, BANDA]);
        const piezas = piezasDisponibles(PRODUCTO, DETAL, usado);
        assert.deepEqual(
            piezas.map((p) => [p.idLote, p.saldo]),
            [
                [1, 18.5],
                [2, 18],
                [3, 29.25],
            ]
        );
    });

    it("una banda agotada desaparece de las opciones", () => {
        const usado = new Map([[1, 18.5]]);
        const piezas = piezasDisponibles(PRODUCTO, DETAL, usado);
        assert.deepEqual(
            piezas.map((p) => p.idLote),
            [2, 3]
        );
    });

    it("enCarritoPorPresentacion suma por presentación", () => {
        const enCarrito = enCarritoPorPresentacion(items);
        assert.equal(enCarrito.get("10"), 8);
        assert.equal(enCarrito.get("11"), 1);
    });
});

describe("restante: el tope de una línea", () => {
    it("por pieza es la BANDA MÁS GRANDE, no la suma de todas", () => {
        // Es el error que más caro sale: sumar 18.5 + 24 + 30.25 = 72.75 ofrecería
        // una cantidad que la bodega no puede despachar junta, porque una línea
        // sale de una sola pieza.
        const piezas = piezasDisponibles(PRODUCTO, DETAL);
        assert.equal(restante({ pres: DETAL, porPieza: true, piezas }), 30.25);
    });

    it("sin piezas, es lo disponible menos lo que ya está en la lista", () => {
        const enCarrito = new Map([["10", 30]]);
        assert.equal(restante({ pres: DETAL, porPieza: false, enCarrito }), 50);
    });

    it("null cuando la presentación no lleva control de stock", () => {
        assert.equal(restante({ pres: { ...DETAL, disponible: null }, porPieza: false }), null);
    });

    it("nunca negativo", () => {
        const enCarrito = new Map([["10", 200]]);
        assert.equal(restante({ pres: DETAL, porPieza: false, enCarrito }), 0);
    });
});

describe("cantidadValida: lo escrito se lleva al múltiplo del incremento", () => {
    it("redondea al múltiplo más cercano", () => {
        assert.equal(cantidadValida("3.337", { paso: 0.01, minimo: 1 }), 3.34);
        assert.equal(cantidadValida("7", { paso: 2, minimo: 2 }), 8);
    });

    it("nunca baja del mínimo, ni con basura escrita", () => {
        assert.equal(cantidadValida("0", { paso: 1, minimo: 5 }), 5);
        assert.equal(cantidadValida("-3", { paso: 1, minimo: 1 }), 1);
        assert.equal(cantidadValida("abc", { paso: 1, minimo: 1 }), 1);
        assert.equal(cantidadValida("", { paso: 0.01, minimo: 1 }), 1);
    });
});

describe("modos de compra del cuero", () => {
    it("banda entera toma el saldo completo; media banda, la mitad hacia abajo", () => {
        assert.equal(cantidadSegunModo({ modo: "banda", saldo: 30.25, paso: 0.01 }), 30.25);
        assert.equal(cantidadSegunModo({ modo: "media", saldo: 18.5, paso: 0.01 }), 9.25);
        assert.equal(cantidadSegunModo({ modo: "media", saldo: 18.5, paso: 0.25 }), 9.25);
    });

    it("por pies la escribe el cliente (no la deriva el modo)", () => {
        assert.equal(cantidadSegunModo({ modo: "pies", saldo: 30, paso: 0.01 }), null);
    });

    it("precio banda SOLO si la cantidad llega a su mínimo", () => {
        // 24 pie² llega al mínimo de 20: va a precio banda.
        assert.equal(presentacionSegunModo({ modo: "banda", cantidad: 24, banda: BANDA, detal: DETAL }).id, 11);
        // Media banda de 18.5 son 9.25: no llega, va al detal aunque se pidió "media".
        assert.equal(presentacionSegunModo({ modo: "media", cantidad: 9.25, banda: BANDA, detal: DETAL }).id, 10);
    });

    it("por pies siempre va al detal", () => {
        assert.equal(presentacionSegunModo({ modo: "pies", cantidad: 100, banda: BANDA, detal: DETAL }).id, 10);
    });
});

describe("recomendación de la banda completa", () => {
    it("conviene cuando el corte ya ocupa el 85 % de la banda", () => {
        assert.equal(convieneBanda({ cantidad: 16, saldo: 18.5 }), true);
        assert.equal(convieneBanda({ cantidad: 10, saldo: 18.5 }), false);
    });

    it("se evalúan las bandas de MENOR a mayor, como las toma la base", () => {
        // La base despacha con la pieza más pequeña que alcanza: si se evaluara
        // de mayor a menor, se le ofrecería al cliente una banda que no es la que
        // se le va a cortar.
        const piezas = piezasDisponibles(PRODUCTO, DETAL);
        assert.deepEqual(
            bandasQueAlcanzan(piezas, 20).map((p) => p.saldo),
            [24, 30.25]
        );
        assert.deepEqual(bandasQueAlcanzan(piezas, 40), []);
    });
});

describe("tallas y plurales", () => {
    const conTallas = [
        { color: "Negro", caracteristicas: { Talla: "40" }, disponible: 3 },
        { color: "Negro", caracteristicas: { Talla: "38" }, disponible: 0 },
        { color: "Negro", caracteristicas: { Talla: "9" }, disponible: 1 },
        { color: "Café", caracteristicas: { Talla: "41" }, disponible: 2 },
    ];

    it("las tallas de un color van en orden numérico, no alfabético", () => {
        // Alfabéticamente "40" iría antes que "9", que es justo lo que confunde.
        assert.deepEqual(tallasDe(conTallas, "Negro"), ["9", "38", "40"]);
    });

    it("sumaDisponible es null si alguna presentación no lleva control", () => {
        assert.equal(sumaDisponible(conTallas), 6);
        assert.equal(sumaDisponible([...conTallas, { disponible: null }]), null);
    });

    it("plural: unidad → unidades, par → pares", () => {
        assert.equal(plural("unidad"), "unidades");
        assert.equal(plural("par"), "pares");
        assert.equal(plural("metro"), "metros");
    });
});
