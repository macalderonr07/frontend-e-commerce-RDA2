<script setup>
// "Combos con este producto" (ej. 1 m de cierre + 2 llaves).
//
// Un combo es una RECETA de presentaciones que vive en la base: al agregarlo
// entra como sus líneas reales, con su precio vigente y su validación de stock,
// en una sola transacción. Por eso solo existe con API: sin base no hay recetas
// que respetar, y la sección no aparece.
//
// El color se elige aquí, entre los que tienen existencias en TODOS los
// componentes del combo (eso lo calcula la API, no el navegador).
import { onMounted, ref } from "vue";
import OpcionChip from "./OpcionChip.vue";
import { carrito } from "../../models/carrito.js";
import { catalogo } from "../../models/catalogo.js";

const props = defineProps({
    codigoProducto: { type: String, required: true },
    colorEnFicha: { type: String, default: null },
});

const combos = ref([]);
const elegido = ref(new Map()); // código de combo -> opción de color
const estado = ref({ texto: "", esError: false });

const dinero = (n) => `$${n.toFixed(2)}`;

const detalleDe = (combo) =>
    combo.componentes
        .map((c) => `${c.nombre}: ${c.cantidad === 1 ? "" : `${c.cantidad} × `}${c.presentacion.toLowerCase()}`)
        .join(" + ");

onMounted(async () => {
    // Sin API no hay combos: agregarCombo no existe y no se pide nada.
    if (!carrito.agregarCombo) return;
    try {
        const lista = await catalogo.combosDe(props.codigoProducto);
        for (const combo of lista) {
            // Arranca con el color que se está mirando en la ficha, si el combo
            // lo tiene con existencias.
            const inicial =
                combo.colores.find((c) => c.color === props.colorEnFicha && c.disponible > 0) ??
                combo.colores.find((c) => c.disponible > 0) ??
                combo.colores[0];
            elegido.value.set(combo.codigo, inicial);
        }
        combos.value = lista;
    } catch {
        /* sin combos: la ficha sigue igual */
    }
});

async function agregar(combo) {
    const opcion = elegido.value.get(combo.codigo);
    try {
        await carrito.agregarCombo(combo.codigo, opcion.color, 1);
        estado.value = {
            texto: `Se agregó ${combo.nombre} (${opcion.color.toLowerCase()}) a tu lista de cotización.`,
            esError: false,
        };
    } catch (error) {
        estado.value = { texto: error.mensaje ?? "No se pudo agregar el combo.", esError: true };
    }
}
</script>

<template>
    <section
        v-if="combos.length > 0"
        id="seccionCombos"
        class="mt-6 rounded-lg border border-elite-border p-4 dark:border-elitenight-border"
        aria-labelledby="tituloCombos"
    >
        <h2 id="tituloCombos" class="mb-3 mt-0 text-lg font-bold text-elite-dark dark:text-elitenight-dark">
            Combos con este producto
        </h2>

        <ul class="m-0 flex list-none flex-col gap-3 p-0">
            <li v-for="combo in combos" :key="combo.codigo" class="flex flex-col gap-2">
                <p class="m-0 font-semibold">{{ combo.nombre }}</p>
                <p class="m-0 text-sm">{{ detalleDe(combo) }}</p>

                <fieldset class="m-0 border-0 p-0">
                    <legend class="sr-only">Color del {{ combo.nombre }}</legend>
                    <div class="flex flex-wrap gap-2">
                        <OpcionChip
                            v-for="opcion in combo.colores"
                            :key="opcion.color"
                            :nombre="`colorCombo-${combo.codigo}`"
                            :valor="opcion.color"
                            :etiqueta="opcion.color"
                            :detalle="opcion.disponible < 1 ? '(agotado)' : ''"
                            :agotada="opcion.disponible < 1"
                            :color="opcion.color"
                            :marcada="elegido.get(combo.codigo)?.color === opcion.color"
                            @elegir="elegido.set(combo.codigo, opcion)"
                        />
                    </div>
                </fieldset>

                <div class="flex flex-wrap items-center gap-3">
                    <span class="font-bold text-elite-cuero dark:text-elitenight-cuero"
                        >{{ dinero(elegido.get(combo.codigo)?.precio ?? 0) }} el combo</span
                    >
                    <button
                        type="button"
                        class="inline-flex min-h-11 items-center rounded-lg bg-accion px-4 font-bold text-accion-texto transition-colors hover:brightness-90 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-accion-noche dark:text-accion-nochetexto"
                        :data-combo="combo.codigo"
                        :disabled="(elegido.get(combo.codigo)?.disponible ?? 0) < 1"
                        :aria-label="`Agregar ${combo.nombre} en color ${elegido.get(combo.codigo)?.color} a la cotización`"
                        @click="agregar(combo)"
                    >
                        {{
                            (elegido.get(combo.codigo)?.disponible ?? 0) < 1
                                ? `Agotado en ${elegido.get(combo.codigo)?.color.toLowerCase()}`
                                : "Agregar combo"
                        }}
                    </button>
                </div>
            </li>
        </ul>

        <p
            class="mb-0 mt-3 text-sm empty:hidden"
            :class="estado.esError ? 'text-error dark:text-error-dark' : 'text-elite-dark dark:text-elitenight-dark'"
            role="status"
            aria-live="polite"
        >
            {{ estado.texto }}
        </p>
    </section>
</template>
