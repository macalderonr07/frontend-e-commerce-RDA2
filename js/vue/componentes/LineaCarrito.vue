<script setup>
// Una línea de la lista de cotización. Una línea es PRESENTACIÓN + PIEZA: dos
// bandas del mismo color son dos líneas distintas, porque cada una es una pieza
// física con su medida.
//
// El precio y el nombre no se guardan en el carrito: los resuelve el catálogo
// vigente en cada consulta. Así, si un producto cambia de precio o se retira,
// la lista lo refleja en vez de mostrar un dato caducado.
import { computed } from "vue";
import { excedeStock } from "../carrito-acciones.js";

const props = defineProps({
    item: { type: Object, required: true },
});

const emitir = defineEmits(["cambiar", "quitar"]);

const moneda = (valor) => `$${valor.toFixed(2)}`;

const nombreCompleto = computed(() => `${props.item.nombre}${props.item.color ? ` (${props.item.color})` : ""}`);

const enlace = computed(() => {
    const parametros = new URLSearchParams({
        id: props.item.codigo,
        ...(props.item.color ? { color: props.item.color } : {}),
    });
    return `producto.html?${parametros}`;
});

const detalle = computed(() =>
    [
        props.item.color && `Color: ${props.item.color}`,
        props.item.talla && `Talla: ${props.item.talla}`,
        props.item.presentacion,
        props.item.pieza && `Banda ${props.item.piezaCodigo ?? props.item.pieza}`,
        `${moneda(props.item.precioUnitario)} c/u`,
    ]
        .filter(Boolean)
        .join(" · ")
);

// Existencias de la base: solo se avisa cuando hay algo que decir.
const avisoStock = computed(() => {
    const { stock } = props.item;
    if (stock == null) return null;
    if (stock === 0) return { texto: "Agotado: quítalo o elige otro color.", grave: true };
    if (excedeStock(props.item)) return { texto: `Solo quedan ${stock}: baja la cantidad.`, grave: true };
    if (stock <= 5) return { texto: `¡Solo quedan ${stock}!`, grave: false };
    return null;
});

// Una banda elegida tiene su medida: no se suma ni se resta, solo se quita.
const fija = computed(() => Boolean(props.item.pieza));
const topeAlcanzado = computed(() => props.item.stock != null && props.item.cantidad >= props.item.stock);

const alEscribir = (evento) => {
    const cantidad = Math.max(0, Number.parseFloat(evento.target.value) || 0);
    emitir("cambiar", cantidad);
};
</script>

<template>
    <li class="flex flex-wrap items-center gap-3 rounded-lg border border-elite-border p-3 dark:border-elitenight-border">
        <!-- Línea de un producto que ya no está publicado: no se puede editar,
             solo quitar, y se dice por qué. -->
        <template v-if="!item.publicada">
            <p class="m-0 flex-1 text-sm text-error dark:text-error-dark">
                {{ item.nombre }}: ya no está a la venta en el catálogo.
            </p>
            <button
                type="button"
                class="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg border-2 border-error px-4 font-bold text-error transition-colors hover:bg-error-tint dark:border-error-dark dark:text-error-dark dark:hover:bg-error-darktint"
                :aria-label="`Eliminar ${item.nombre} de la lista`"
                @click="emitir('quitar')"
            >
                <svg
                    aria-hidden="true"
                    focusable="false"
                    viewBox="0 0 24 24"
                    class="h-5 w-5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                >
                    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6" />
                </svg>
                Eliminar
            </button>
        </template>

        <template v-else>
            <img :src="item.imagenUrl ?? ''" alt="" width="64" height="64" class="h-16 w-16 shrink-0 rounded-lg object-cover" />

            <div class="min-w-40 flex-1">
                <a :href="enlace" class="font-semibold text-elite-dark dark:text-elitenight-dark">{{ item.nombre }}</a>
                <p class="m-0 text-sm text-elite-text dark:text-elitenight-text">{{ detalle }}</p>
                <p
                    v-if="avisoStock"
                    class="m-0 text-sm font-semibold"
                    :class="avisoStock.grave ? 'text-error dark:text-error-dark' : 'text-elite-cuero dark:text-elitenight-cuero'"
                >
                    {{ avisoStock.texto }}
                </p>
            </div>

            <!-- Stepper −/+ en vez de un input pelado: el toque es un objetivo más
                 grande y obvio que los flechines nativos, y sigue siendo editable
                 a mano para quien prefiera teclear. -->
            <div class="flex items-stretch" role="group" :aria-label="`Cantidad de ${nombreCompleto}`">
                <button
                    type="button"
                    class="min-h-11 min-w-11 rounded-l-lg border-2 border-r-0 border-elite-borderstrong bg-white text-lg font-bold text-elite-ink disabled:cursor-not-allowed disabled:opacity-50 dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text"
                    :aria-label="`Restar una unidad de ${nombreCompleto}`"
                    :disabled="fija"
                    @click="emitir('cambiar', item.cantidad - 1)"
                >
                    <span aria-hidden="true">−</span>
                </button>
                <input
                    type="number"
                    min="1"
                    step="any"
                    :max="item.stock || null"
                    :value="item.cantidad"
                    :readonly="fija"
                    class="min-h-11 w-14 border-2 border-elite-borderstrong px-1 text-center text-elite-text dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text"
                    :aria-label="`Cantidad de ${nombreCompleto}`"
                    @change="alEscribir"
                />
                <button
                    type="button"
                    class="min-h-11 min-w-11 rounded-r-lg border-2 border-l-0 border-elite-borderstrong bg-white text-lg font-bold text-elite-ink disabled:cursor-not-allowed disabled:opacity-50 dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text"
                    :aria-label="`Sumar una unidad de ${nombreCompleto}`"
                    :disabled="fija || topeAlcanzado"
                    @click="emitir('cambiar', item.cantidad + 1)"
                >
                    <span aria-hidden="true">+</span>
                </button>
            </div>

            <p class="m-0 w-24 text-right font-bold text-elite-cuero dark:text-elitenight-cuero">
                <!-- Descuento por volumen: lo calcula la base sumando todas las
                     tallas y colores del producto. -->
                <s
                    v-if="item.descuento > 0 && item.descuentoVolumen"
                    class="block text-sm font-normal text-elite-text dark:text-elitenight-text"
                    >{{ moneda(item.subtotalLista) }}</s
                >
                {{ moneda(item.subtotal) }}
                <span
                    v-if="item.descuento > 0 && item.descuentoVolumen"
                    class="block text-xs font-semibold text-elite-dark dark:text-elitenight-dark"
                    >−{{ item.descuentoVolumen.porcentaje }} % por volumen</span
                >
            </p>

            <!-- Rojo y papelera: borrar es destructivo y tiene que distinguirse a
                 simple vista de los controles de edición, no solo por la palabra. -->
            <button
                type="button"
                class="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg border-2 border-error px-4 font-bold text-error transition-colors hover:bg-error-tint dark:border-error-dark dark:text-error-dark dark:hover:bg-error-darktint"
                :aria-label="`Eliminar ${nombreCompleto} de la lista`"
                @click="emitir('quitar')"
            >
                <svg
                    aria-hidden="true"
                    focusable="false"
                    viewBox="0 0 24 24"
                    class="h-5 w-5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                >
                    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6" />
                </svg>
                Eliminar
            </button>
        </template>
    </li>
</template>
