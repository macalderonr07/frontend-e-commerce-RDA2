<script setup>
// Galería de la ficha: imagen principal con proporción fija y miniaturas.
//
// Accesibilidad, que es casi todo lo que tiene esta pieza:
//  - cada miniatura es un <button> con su propio nombre ("Ver imagen 2 de 4:
//    ..."), no un div con clic;
//  - el pie de foto es aria-live, así que al cambiar de imagen se anuncia cuál
//    se está viendo (si no, el cambio sería invisible para quien no la ve);
//  - aria-pressed dice qué miniatura está activa, y el borde es solo refuerzo
//    visual (WCAG 1.4.1: el estado no se indica únicamente con color);
//  - las flechas del teclado recorren las miniaturas y van cambiando la imagen,
//    que es lo que uno espera de una galería.
import { computed, ref, useTemplateRef } from "vue";

const props = defineProps({
    producto: { type: Object, required: true },
});

const imagenes = computed(() =>
    props.producto.imagenes?.length > 0
        ? props.producto.imagenes
        : [{ src: props.producto.imagen, alt: props.producto.alt }]
);
const total = computed(() => imagenes.value.length);
const actual = ref(0);
const botones = useTemplateRef("botones");

const pie = computed(() =>
    total.value > 1 ? `Imagen ${actual.value + 1} de ${total.value}: ${props.producto.nombre}` : props.producto.nombre
);

function alTeclear(evento, indice) {
    const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[evento.key];
    if (!paso) return;
    evento.preventDefault();
    const siguiente = (indice + paso + total.value) % total.value;
    actual.value = siguiente;
    botones.value?.[siguiente]?.focus();
}
</script>

<template>
    <figure id="figuraPrincipal" class="m-0">
        <div
            class="overflow-hidden rounded-lg border border-elite-border bg-elite-tint dark:border-elitenight-border dark:bg-elitenight-tint"
        >
            <img
                id="imagenPrincipal"
                class="aspect-[4/3] w-full object-contain"
                :src="imagenes[actual].src"
                :alt="imagenes[actual].alt"
                width="800"
                height="600"
            />
        </div>
        <figcaption id="pieImagen" class="mt-1.5 text-sm text-elite-text dark:text-elitenight-text" aria-live="polite">
            {{ pie }}
        </figcaption>
    </figure>

    <ul v-if="total > 1" class="mt-3 grid grid-cols-3 gap-2 s30:grid-cols-4" aria-label="Imágenes del producto">
        <li v-for="(imagen, i) in imagenes" :key="imagen.src">
            <button
                ref="botones"
                type="button"
                class="block min-h-11 w-full overflow-hidden rounded-lg border-4 bg-elite-tint p-0 dark:bg-elitenight-tint"
                :class="
                    i === actual ? 'border-elite-dark dark:border-elitenight-dark' : 'border-transparent'
                "
                :aria-label="`Ver imagen ${i + 1} de ${total}: ${imagen.alt}`"
                :aria-pressed="String(i === actual)"
                @click="actual = i"
                @keydown="alTeclear($event, i)"
            >
                <img class="aspect-[4/3] w-full object-cover" :src="imagen.src" alt="" width="200" height="150" loading="lazy" />
            </button>
        </li>
    </ul>
</template>
