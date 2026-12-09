// js/vue/catalogo-acciones.js
// CONTROLADOR del catálogo: junta el modelo (catalogo, carrito, almacen) con
// las reglas del dominio (facetas.js) y expone a la vista solo estado y
// acciones. Las pantallas no llaman a la API ni a localStorage: llaman aquí.
import { computed, reactive, ref, watch } from "vue";
import { almacen } from "../core/almacen.js";
import { carrito } from "../models/carrito.js";
import { catalogo } from "../models/catalogo.js";
import { colorSegunFiltros, construirGrupos, contarOpciones, cumple, dependenDeCategoria, normalizar } from "./facetas.js";

export function usarCatalogo() {
    const productos = ref([]);
    const categorias = ref([]);
    const grupos = ref([]);
    const cargando = ref(true);
    const errorCarga = ref(false);
    const busqueda = ref("");
    const aviso = reactive({ texto: "", esError: false });
    // Qué está marcado, por grupo. Es un arreglo por clave porque es lo que las
    // casillas enlazan con v-model: la vista no tiene que leer .checked de
    // ningún elemento.
    const seleccion = reactive({});

    const termino = computed(() => normalizar(busqueda.value.trim()));

    const activos = computed(
        () => new Map(grupos.value.map((g) => [g.clave, new Set(seleccion[g.clave] ?? [])]))
    );

    const hayCategoria = computed(() => (seleccion.categoria ?? []).length > 0);

    const visibles = computed(() => {
        const pasa = new Set();
        for (const producto of productos.value) {
            if (cumple(producto, grupos.value, activos.value, termino.value)) pasa.add(producto.id);
        }
        return pasa;
    });

    const conteos = computed(() => {
        const todo = new Map();
        for (const grupo of grupos.value) {
            todo.set(
                grupo.clave,
                contarOpciones(grupo, {
                    productos: productos.value,
                    grupos: grupos.value,
                    activos: activos.value,
                    termino: termino.value,
                })
            );
        }
        return todo;
    });

    /** Un grupo se ve si alguna de sus opciones lleva a algo (o está marcada). */
    const opcionesVisibles = (grupo) => {
        const conteo = conteos.value.get(grupo.clave) ?? new Map();
        const puestos = new Set(seleccion[grupo.clave] ?? []);
        // Una opción marcada se sigue viendo aunque quede en 0: si no, no habría
        // forma de desmarcarla.
        return grupo.opciones.filter((o) => (conteo.get(o.valor) ?? 0) > 0 || puestos.has(o.valor));
    };

    const grupoSeVe = (grupo) => {
        if (opcionesVisibles(grupo).length === 0) return false;
        if (grupo.clave === "categoria" || grupo.independiente) return true;
        return hayCategoria.value;
    };

    const contarOpcion = (grupo, valor) => conteos.value.get(grupo.clave)?.get(valor) ?? 0;

    const resumen = computed(() =>
        visibles.value.size === 1 ? "1 producto encontrado" : `${visibles.value.size} productos encontrados`
    );

    /** Destino de "Elegir color": la ficha, en el color que coincide con los filtros. */
    const enlaceDeProducto = (producto) => {
        const color = colorSegunFiltros(producto, grupos.value, activos.value);
        const parametros = new URLSearchParams({ id: producto.id, ...(color ? { color } : {}) });
        return `producto.html?${parametros}`;
    };

    function limpiar() {
        for (const grupo of grupos.value) seleccion[grupo.clave] = [];
        busqueda.value = "";
    }

    // Un filtro que no se ve no puede seguir actuando: al quedarse sin
    // categoría, los grupos que dependen de ella se limpian además de
    // esconderse.
    watch(hayCategoria, (tiene) => {
        if (tiene) return;
        for (const grupo of dependenDeCategoria(grupos.value)) seleccion[grupo.clave] = [];
    });

    // Se guarda en sessionStorage (no localStorage): el filtro es parte de la
    // navegación de ESTA visita, no algo que deba sobrevivir a cerrar la pestaña.
    watch(
        [() => JSON.stringify(seleccion), busqueda],
        () => {
            if (cargando.value) return;
            const facetas = Object.fromEntries(grupos.value.map((g) => [g.clave, [...(seleccion[g.clave] ?? [])]]));
            almacen.filtros
                .guardar({ busqueda: busqueda.value.trim(), categorias: facetas.categoria ?? [], facetas })
                .catch(() => {});
        },
        { deep: true }
    );

    function anunciar(texto, esError = false) {
        aviso.texto = texto;
        aviso.esError = esError;
    }

    async function agregar(producto, idPresentacion) {
        try {
            await carrito.agregar(idPresentacion, 1);
            anunciar(`Se agregó ${producto.nombre} a tu lista de cotización.`);
            return true;
        } catch (error) {
            anunciar(error.mensaje ?? "No se pudo agregar a la lista.", true);
            return false;
        }
    }

    async function cargar() {
        const parametros = new URLSearchParams(window.location.search);
        const categoriaInicial = parametros.get("cat");
        try {
            const [datos, guardados] = await Promise.all([
                catalogo.cargar(),
                almacen.filtros.obtener().catch(() => null),
            ]);
            productos.value = datos.productos;
            categorias.value = datos.categorias;
            grupos.value = construirGrupos(datos);
            for (const grupo of grupos.value) seleccion[grupo.clave] = [];

            // La URL manda sobre lo guardado si trae una categoría: alguien que
            // llega desde "Explora por línea" espera ver ESA línea, no el filtro
            // que dejó puesto antes.
            if (categoriaInicial) {
                seleccion.categoria = [categoriaInicial];
            } else if (guardados) {
                busqueda.value = guardados.busqueda ?? "";
                // "facetas" es el formato de ahora; "categorias", el de antes.
                const facetas = guardados.facetas ?? { categoria: guardados.categorias ?? [] };
                for (const grupo of grupos.value) {
                    const valores = facetas[grupo.clave] ?? [];
                    const existentes = new Set(grupo.opciones.map((o) => o.valor));
                    seleccion[grupo.clave] = valores.filter((v) => existentes.has(v));
                }
            }
        } catch (error) {
            console.error("No se pudo cargar el catálogo:", error);
            errorCarga.value = true;
        } finally {
            cargando.value = false;
        }
    }

    return {
        productos,
        grupos,
        cargando,
        errorCarga,
        busqueda,
        seleccion,
        aviso,
        visibles,
        resumen,
        hayCategoria,
        opcionesVisibles,
        grupoSeVe,
        contarOpcion,
        enlaceDeProducto,
        limpiar,
        agregar,
        cargar,
    };
}
