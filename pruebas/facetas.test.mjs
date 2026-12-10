// pruebas/facetas.test.mjs — pruebas unitarias de las reglas de los filtros
// del catálogo (js/vue/facetas.js), con node:test.
//
// Estas reglas son el caso claro de algo que se equivoca EN SILENCIO: un conteo
// mal calculado se ve perfectamente razonable en pantalla, y nadie nota que
// "Negro (3)" debería decir 2. Por eso están separadas del componente y se
// prueban con datos armados a mano.
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";

import {
    colorSegunFiltros,
    construirGrupos,
    contarOpciones,
    cumple,
    dependenDeCategoria,
    normalizar,
    presentacionesQueCumplen,
} from "../js/vue/facetas.js";

// --- catálogo de prueba, con la forma que entrega el modelo -----------------
const presentacion = (id, { color, descripcion, disponible = 10, ...extra }) => ({
    id,
    color,
    descripcion,
    disponible,
    caracteristicas: { ...(color ? { Color: color } : {}), ...extra },
});

const CUERO = {
    id: "CE-1042",
    nombre: "Cuero graso natural",
    categoria: "cueros",
    marca: "Curtiduría Tungurahua",
    unidad: { codigo: "PIE2", nombre: "Pie²" },
    presentaciones: [
        presentacion(1, { color: "Negro", descripcion: "Banda", Grosor: "1.2 mm" }),
        presentacion(2, { color: "Café", descripcion: "Banda", Grosor: "1.2 mm" }),
        presentacion(3, { color: "Negro", descripcion: "Media banda", Grosor: "1.8 mm" }),
    ],
};

const HILO = {
    id: "CE-5001",
    nombre: "Hilo de nylon",
    categoria: "hilos",
    marca: null,
    unidad: { codigo: "CONO", nombre: "Cono" },
    presentaciones: [
        presentacion(4, { color: "Negro", descripcion: "Cono 500 m" }),
        presentacion(5, { color: "Blanco", descripcion: "Cono 500 m", disponible: 0 }),
    ],
};

const SUELA = {
    id: "CE-3005",
    nombre: "Suela de caucho",
    categoria: "suelas",
    marca: "Curtiduría Tungurahua",
    unidad: { codigo: "PAR", nombre: "Par" },
    presentaciones: [presentacion(6, { descripcion: "Par 38" })],
};

const DATOS = {
    productos: [CUERO, HILO, SUELA],
    categorias: [
        { slug: "cueros", nombre: "Cueros" },
        { slug: "hilos", nombre: "Hilos" },
        { slug: "suelas", nombre: "Suelas" },
    ],
};

const grupos = construirGrupos(DATOS);
const grupo = (clave) => grupos.find((g) => g.clave === clave);
const seleccion = (pares = {}) => new Map(Object.entries(pares).map(([k, v]) => [k, new Set(v)]));
const pasan = (activos, termino = "") =>
    DATOS.productos.filter((p) => cumple(p, grupos, activos, termino)).map((p) => p.id);

describe("normalizar: buscar sin que estorben las tildes", () => {
    it("quita tildes y baja a minúsculas", () => {
        assert.equal(normalizar("Curtiduría"), "curtiduria");
        assert.equal(normalizar("PIE²"), "pie²");
        assert.equal(normalizar("Café"), "cafe");
    });

    it("acepta números sin reventar (los ids de la base son números)", () => {
        assert.equal(normalizar(1042), "1042");
    });
});

describe("construirGrupos: los filtros salen de los datos, no de una lista fija", () => {
    it("arma categoría, marca, unidad, las características y la presentación", () => {
        assert.deepEqual(
            grupos.map((g) => g.clave),
            ["categoria", "marca", "unidad", "atr-color", "atr-grosor", "presentacion"]
        );
    });

    it("un atributo nuevo en la base aparece como filtro solo", () => {
        // Es la razón de que esto sea genérico: nadie tiene que tocar el código
        // para que "Talla" se pueda filtrar el día que exista.
        const conTalla = construirGrupos({
            ...DATOS,
            productos: [{ ...SUELA, presentaciones: [presentacion(7, { descripcion: "Par 38", Talla: "38" })] }],
        });
        assert.equal(
            conTalla.some((g) => g.titulo === "Talla"),
            true
        );
    });

    it("no se arma un grupo vacío: sin marcas, no hay filtro de marca", () => {
        const sinMarcas = construirGrupos({ ...DATOS, productos: [{ ...HILO, marca: null }] });
        assert.equal(
            sinMarcas.some((g) => g.clave === "marca"),
            false
        );
    });

    it("las opciones van en orden alfabético español", () => {
        assert.deepEqual(
            grupo("atr-color").opciones.map((o) => o.valor),
            ["Blanco", "Café", "Negro"]
        );
    });

    it("la marca es independiente de la categoría; la unidad no", () => {
        assert.equal(grupo("marca").independiente, true);
        assert.equal(grupo("unidad").independiente, undefined);
        assert.deepEqual(
            dependenDeCategoria(grupos).map((g) => g.clave),
            ["unidad", "atr-color", "atr-grosor", "presentacion"]
        );
    });
});

describe("cumple: entre grupos se exige todo; dentro de un grupo, cualquiera", () => {
    it("sin filtros pasan todos", () => {
        assert.deepEqual(pasan(seleccion()), ["CE-1042", "CE-5001", "CE-3005"]);
    });

    it("dos opciones del MISMO grupo son una o la otra", () => {
        assert.deepEqual(pasan(seleccion({ categoria: ["cueros", "hilos"] })), ["CE-1042", "CE-5001"]);
    });

    it("dos grupos distintos se exigen a la vez", () => {
        assert.deepEqual(pasan(seleccion({ categoria: ["cueros"], "atr-color": ["Negro"] })), ["CE-1042"]);
        assert.deepEqual(pasan(seleccion({ categoria: ["cueros"], "atr-color": ["Blanco"] })), []);
    });

    it("un producto sin marca no aparece al filtrar por una marca", () => {
        assert.deepEqual(pasan(seleccion({ marca: ["Curtiduría Tungurahua"] })), ["CE-1042", "CE-3005"]);
    });

    it("la búsqueda es por nombre, sin tildes, y no por código", () => {
        assert.deepEqual(pasan(seleccion(), normalizar("cafe")), []);
        assert.deepEqual(pasan(seleccion(), normalizar("CUERO")), ["CE-1042"]);
        assert.deepEqual(pasan(seleccion(), normalizar("ce-1042")), []);
    });
});

describe("filtros de presentación: tienen que cumplirse en la MISMA presentación", () => {
    it("Negro + Media banda deja el cuero, porque esa presentación existe", () => {
        assert.deepEqual(pasan(seleccion({ "atr-color": ["Negro"], presentacion: ["Media banda"] })), ["CE-1042"]);
    });

    it("Café + Media banda NO deja nada, aunque el producto tenga café y tenga media banda", () => {
        // Este es el error clásico al escribir estos filtros: comprobar cada
        // condición contra el producto entero en vez de contra una misma
        // presentación. Daría "CE-1042" y sería mentira: no existe media banda
        // café.
        assert.deepEqual(pasan(seleccion({ "atr-color": ["Café"], presentacion: ["Media banda"] })), []);
    });

    it("presentacionesQueCumplen devuelve exactamente las que encajan", () => {
        const activos = seleccion({ "atr-color": ["Negro"] });
        assert.deepEqual(
            presentacionesQueCumplen(CUERO, grupos, activos).map((x) => x.id),
            [1, 3]
        );
    });

    it("al contar un grupo, ese grupo no se filtra por sí mismo", () => {
        // Si se filtrara, cada opción contaría solo lo ya marcado y todas las
        // demás saldrían en 0: las facetas dejarían de servir para explorar.
        const activos = seleccion({ "atr-color": ["Negro"] });
        assert.deepEqual(
            presentacionesQueCumplen(CUERO, grupos, activos, grupo("atr-color")).map((x) => x.id),
            [1, 2, 3]
        );
    });
});

describe("contarOpciones: el número que se ve al lado de cada casilla", () => {
    it("cuenta productos, no presentaciones", () => {
        // El cuero tiene DOS presentaciones negras; en la faceta cuenta 1, porque
        // lo que se lista son productos.
        const conteo = contarOpciones(grupo("atr-color"), {
            productos: DATOS.productos,
            grupos,
            activos: seleccion(),
            termino: "",
        });
        assert.equal(conteo.get("Negro"), 2); // cuero e hilo
        assert.equal(conteo.get("Café"), 1);
        assert.equal(conteo.get("Blanco"), 1);
    });

    it("cuenta con los OTROS filtros aplicados", () => {
        const conteo = contarOpciones(grupo("atr-color"), {
            productos: DATOS.productos,
            grupos,
            activos: seleccion({ categoria: ["cueros"] }),
            termino: "",
        });
        assert.equal(conteo.get("Negro"), 1);
        assert.equal(conteo.get("Blanco"), 0, "el blanco es del hilo, que la categoría ya descartó");
    });

    it("una opción en 0 es justo lo que hay que poder ver antes de marcarla", () => {
        const conteo = contarOpciones(grupo("presentacion"), {
            productos: DATOS.productos,
            grupos,
            activos: seleccion({ categoria: ["hilos"] }),
            termino: "",
        });
        assert.equal(conteo.get("Cono 500 m"), 1);
        assert.equal(conteo.get("Banda"), 0);
    });

    it("la búsqueda también entra en el conteo", () => {
        const conteo = contarOpciones(grupo("categoria"), {
            productos: DATOS.productos,
            grupos,
            activos: seleccion(),
            termino: normalizar("hilo"),
        });
        assert.equal(conteo.get("hilos"), 1);
        assert.equal(conteo.get("cueros"), 0);
    });
});

describe("colorSegunFiltros: con qué color se abre la ficha", () => {
    it("filtrando por un color, la ficha abre en ESE color", () => {
        assert.equal(colorSegunFiltros(CUERO, grupos, seleccion({ "atr-color": ["Café"] })), "Café");
    });

    it("sin filtros no se fuerza ningún color", () => {
        // Si no, "Elegir color" abriría siempre en el primero y parecería que el
        // filtro no se respetó.
        assert.equal(colorSegunFiltros(CUERO, grupos, seleccion()), null);
    });

    it("si el filtro no descarta nada, tampoco se fuerza", () => {
        const todos = seleccion({ "atr-color": ["Negro", "Café"], presentacion: ["Banda", "Media banda"] });
        assert.equal(colorSegunFiltros(CUERO, grupos, todos), null);
    });
});
