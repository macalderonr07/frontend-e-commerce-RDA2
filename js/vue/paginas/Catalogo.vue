<script setup>
// Catálogo: la rejilla y los filtros por facetas, sin recargar la página
// (RF-02, RF-04, RNF-04).
//
// Las reglas de los filtros NO están aquí: están en js/vue/facetas.js, que no
// sabe de Vue ni de DOM y se prueba con pruebas unitarias. Esta pantalla pinta
// y recoge eventos; el controlador (catalogo-acciones.js) hace de puente.
//
// Las tarjetas se OCULTAN con el atributo hidden en vez de quitarse del
// documento. Es a propósito: así no se re-crean sesenta tarjetas en cada
// tecleo del buscador, y los conteos de las facetas se calculan sobre la misma
// lista estable.
import { onMounted } from "vue";
import TarjetaProducto from "../componentes/TarjetaProducto.vue";
import { usarCatalogo } from "../catalogo-acciones.js";

const {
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
} = usarCatalogo();

// El id histórico de las casillas de categoría (filtro-<slug>) lo usan los
// enlaces de "Explora por línea" y las pruebas; el resto va por índice.
const idCasilla = (grupo, opcion, indice) =>
    grupo.clave === "categoria" ? `filtro-${opcion.valor}` : `filtro-${grupo.clave}-${indice}`;

const limpiarYEnfocar = () => {
    limpiar();
    document.getElementById("buscador")?.focus();
};

onMounted(cargar);
</script>

<template>
    <details
        class="rounded-lg border border-elite-border bg-elite-tint p-5 max-[54.99em]:rounded-none max-[54.99em]:border-0 max-[54.99em]:bg-transparent max-[54.99em]:p-0 dark:border-elitenight-border dark:bg-elitenight-tint dark:max-[54.99em]:border-0 dark:max-[54.99em]:bg-transparent"
        open
    >
        <summary
            class="font-semibold [&::-webkit-details-marker]:hidden max-[54.99em]:inline-flex max-[54.99em]:min-h-11 max-[54.99em]:cursor-pointer max-[54.99em]:list-none max-[54.99em]:items-center max-[54.99em]:gap-1.5 max-[54.99em]:rounded-lg max-[54.99em]:border max-[54.99em]:border-elite-border max-[54.99em]:bg-elite-tint max-[54.99em]:px-5 max-[54.99em]:py-2 dark:max-[54.99em]:border-elitenight-border dark:max-[54.99em]:bg-elitenight-tint"
        >
            Filtrar productos
        </summary>
        <div
            class="max-[54.99em]:mt-3 max-[54.99em]:rounded-lg max-[54.99em]:border max-[54.99em]:border-elite-border max-[54.99em]:bg-elite-tint max-[54.99em]:p-5 dark:max-[54.99em]:border-elitenight-border dark:max-[54.99em]:bg-elitenight-tint"
        >
            <div class="mb-5">
                <label class="mb-1.5 block font-bold text-elite-dark dark:text-elitenight-dark" for="buscador"
                    >Buscar por nombre</label
                >
                <input
                    id="buscador"
                    v-model="busqueda"
                    class="min-h-11 w-full rounded-lg border-2 border-elite-borderstrong bg-white px-3 py-2 text-elite-text focus-visible:border-elite-dark dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text dark:focus-visible:border-elitenight-dark"
                    type="search"
                    name="buscador"
                    placeholder="Ej. cuero, suela, hilo…"
                    autocomplete="off"
                />
            </div>

            <fieldset
                v-for="grupo in grupos"
                v-show="grupoSeVe(grupo)"
                :key="grupo.clave"
                :id="grupo.clave === 'categoria' ? 'filtroCategoria' : `filtro-grupo-${grupo.clave}`"
                class="mb-5 border-0 p-0"
            >
                <legend class="mb-1.5 p-0 font-bold text-elite-dark dark:text-elitenight-dark">{{ grupo.titulo }}</legend>
                <div
                    v-for="(opcion, indice) in grupo.opciones"
                    v-show="opcionesVisibles(grupo).includes(opcion)"
                    :key="opcion.valor"
                    class="flex min-h-9 items-center gap-2"
                >
                    <input
                        :id="idCasilla(grupo, opcion, indice)"
                        v-model="seleccion[grupo.clave]"
                        class="h-5 w-5 accent-elite-dark dark:accent-elitenight-dark"
                        type="checkbox"
                        :name="grupo.clave"
                        :value="opcion.valor"
                    />
                    <label :for="idCasilla(grupo, opcion, indice)"
                        >{{ opcion.etiqueta }} ({{ contarOpcion(grupo, opcion.valor) }})</label
                    >
                </div>
            </fieldset>

            <!-- Unidad, características y presentación dependen de la categoría:
                 mezclar "Galón" con "Banda" o "Par" no dice nada. -->
            <p
                v-show="!hayCategoria && grupos.length > 1"
                id="ayudaFiltros"
                class="mb-5 text-sm text-elite-text dark:text-elitenight-text"
            >
                Elige una categoría para filtrar por unidad de medida, color y presentación.
            </p>

            <button
                id="botonLimpiar"
                type="button"
                class="mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-elite-borderstrong bg-white px-6 py-2.5 font-bold text-elite-ink no-underline transition-colors hover:bg-elite-tint dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text dark:hover:bg-elitenight-tint"
                @click="limpiarYEnfocar"
            >
                Limpiar filtros
            </button>
        </div>
    </details>

    <div>
        <p id="contadorResultados" class="mb-3 font-semibold" role="status" aria-live="polite">
            {{ cargando ? "Cargando catálogo…" : errorCarga ? "" : resumen }}
        </p>

        <p
            id="avisoCarritoGlobal"
            class="mb-3 empty:hidden font-semibold"
            :class="
                aviso.esError ? 'text-error dark:text-error-dark' : 'text-elite-dark dark:text-elitenight-dark'
            "
            :role="aviso.esError ? 'alert' : 'status'"
            aria-live="polite"
        >
            {{ aviso.texto }}
        </p>

        <ul
            id="rejillaProductos"
            class="grid grid-cols-1 gap-5 s30:grid-cols-2 s60:grid-cols-3"
            :aria-busy="cargando ? 'true' : null"
            :hidden="errorCarga"
        >
            <TarjetaProducto
                v-for="producto in productos"
                :key="producto.id"
                :producto="producto"
                :oculta="!visibles.has(producto.id)"
                :enlace="enlaceDeProducto(producto)"
                @agregar="(idPresentacion) => agregar(producto, idPresentacion)"
            />
        </ul>

        <p v-show="!cargando && !errorCarga && visibles.size === 0" id="sinResultados" class="mt-3">
            No encontramos productos con ese filtro.
            <button
                id="botonLimpiarAlterno"
                type="button"
                class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-elite-borderstrong bg-white px-6 py-2.5 font-bold text-elite-ink no-underline transition-colors hover:bg-elite-tint dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text dark:hover:bg-elitenight-tint"
                @click="limpiarYEnfocar"
            >
                Limpiar filtros
            </button>
        </p>

        <p v-show="errorCarga" id="errorCarga" class="mt-3" role="alert">
            No pudimos cargar el catálogo en este momento. Puedes
            <a href="/assets/catalogo.pdf">descargar el catálogo en PDF</a>
            o
            <a href="https://wa.me/593987855906?text=Hola%2C%20quiero%20el%20catálogo%20de%20Comercial%20Elite"
                >pedirlo por WhatsApp</a
            >.
        </p>
    </div>
</template>
