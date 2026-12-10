<script setup>
// Una opción de las que se eligen en la ficha: color, talla, forma de venta,
// modo de compra del cuero, banda, color de un combo.
//
// Por dentro es un radio de verdad (<input type="radio">) escondido con sr-only
// y pintado con el hermano `peer`: así se navega con las flechas del teclado,
// los lee cualquier lector de pantalla y el grupo se comporta como un grupo,
// sin reimplementar nada de eso con divs y clics.
//
// Las agotadas se ven, tachadas y atenuadas, en vez de esconderse: que algo
// esté agotado es información útil para quien compra.
import { catalogo } from "../../models/catalogo.js";

defineProps({
    nombre: { type: String, required: true },
    valor: { type: [String, Number], required: true },
    etiqueta: { type: String, required: true },
    detalle: { type: String, default: "" },
    agotada: { type: Boolean, default: false },
    // null/undefined = sin punto de color (tallas, formas de venta, modos)
    color: { type: String, default: undefined },
    marcada: { type: Boolean, default: false },
});

defineEmits(["elegir"]);

const CLASE =
    "inline-flex min-h-11 items-center gap-2 rounded-lg border-2 border-elite-border bg-white px-3 py-1.5 text-elite-ink transition-colors peer-checked:border-elite-dark peer-checked:bg-elite-tint peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-elite-dark hover:border-elite-borderstrong dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text dark:peer-checked:border-elitenight-dark dark:peer-checked:bg-elitenight-tint";
</script>

<template>
    <label class="cursor-pointer">
        <input
            class="peer sr-only"
            type="radio"
            :name="nombre"
            :value="valor"
            :checked="marcada"
            @change="$emit('elegir')"
        />
        <span :class="[CLASE, { 'opacity-70': agotada }]">
            <span
                v-if="color !== undefined"
                aria-hidden="true"
                class="h-5 w-5 shrink-0 rounded-full border border-elite-borderstrong dark:border-elitenight-border"
                :style="{ background: catalogo.muestraColor(color) }"
            />
            <span :class="{ 'line-through': agotada }">{{ etiqueta }}</span>
            <span v-if="detalle" class="text-sm text-elite-text dark:text-elitenight-text">{{ detalle }}</span>
        </span>
    </label>
</template>
