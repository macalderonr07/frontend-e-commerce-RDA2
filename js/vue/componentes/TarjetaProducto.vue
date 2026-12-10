<script setup>
// Tarjeta de producto de la rejilla del catálogo.
//
// El botón tiene TRES estados, como en cualquier tienda, y la diferencia
// importa para no mentirle a quien compra:
//  - agotado: botón deshabilitado que lo dice;
//  - varias opciones (colores o presentaciones): lleva a la ficha a elegir, no
//    agrega "algo" al azar;
//  - una sola opción con stock: agrega esa presentación directo.
import { computed, onBeforeUnmount, ref } from "vue";
import { catalogo } from "../../models/catalogo.js";

const props = defineProps({
    producto: { type: Object, required: true },
    oculta: { type: Boolean, default: false },
    enlace: { type: String, required: true },
    // El nivel del titulo depende de DONDE se usa la tarjeta: en el catalogo
    // cuelga del h1 de la pagina (h2), y bajo "Productos relacionados" cuelga de
    // ese h2 (h3). Fijarlo en el componente rompia la jerarquia en uno de los
    // dos sitios, y quien navega por encabezados usa esa jerarquia como indice.
    nivel: { type: String, default: "h2" },
});

const emitir = defineEmits(["agregar"]);

// Token semántico "accion" (public/js/tailwind-config.js), el mismo de la ficha
// de producto, para que la acción principal se vea igual en todo el sitio
// (auditoría IHC, H6).
const CLASES_AGREGAR =
    "add-carrito relative z-10 inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-lg bg-accion px-3 text-sm font-bold text-accion-texto transition-colors hover:brightness-90 active:brightness-75 dark:bg-accion-noche dark:text-accion-nochetexto";
const CLASES_AGREGADO =
    "add-carrito relative z-10 inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-lg bg-elite-lime px-3 text-sm font-bold text-elite-ink transition-colors";

const opciones = computed(() => props.producto.presentaciones);
const vendibles = computed(() => opciones.value.filter((x) => x.disponible !== 0));
const agotado = computed(() => props.producto.agotado || vendibles.value.length === 0);
const hayQueElegir = computed(() => !agotado.value && opciones.value.length > 1);

const colores = computed(() => [...new Set(opciones.value.map((x) => x.color).filter(Boolean))]);
const agotadoElColor = (color) => opciones.value.filter((x) => x.color === color).every((x) => x.disponible === 0);

const confirmado = ref(false);
let temporizador = null;

function agregar() {
    emitir("agregar", vendibles.value[0].id);
    // Retroalimentación inmediata (WCAG 4.1.3). El cambio de texto a "Agregado"
    // ya lo anuncia por sí solo; el color es un refuerzo, no la única señal.
    confirmado.value = true;
    window.clearTimeout(temporizador);
    temporizador = window.setTimeout(() => {
        confirmado.value = false;
    }, 1400);
}

onBeforeUnmount(() => window.clearTimeout(temporizador));

const moneda = (valor) => `$${valor.toFixed(2)}`;
</script>

<template>
    <li :hidden="oculta">
        <article
            class="tarjeta-producto relative flex h-full flex-col overflow-hidden rounded-lg border border-elite-border bg-white shadow-[0_1px_3px_rgba(26,26,26,0.12)] dark:border-elitenight-border dark:bg-elitenight-bg"
            :data-categoria="producto.categoria"
        >
            <figure class="relative m-0 bg-elite-tint dark:bg-elitenight-tint">
                <!-- Proporción fija 4:3 y recorte centrado: fotos verticales y
                     horizontales ocupan lo mismo y la rejilla no se desalinea.
                     El srcset hace que el teléfono baje la de 400 px (IHC, H8). -->
                <img
                    :src="producto.imagen"
                    :srcset="producto.srcset || null"
                    :sizes="producto.srcset ? '(min-width: 60em) 22rem, (min-width: 30em) 50vw, 100vw' : null"
                    :alt="producto.alt"
                    class="aspect-[4/3] w-full object-cover"
                    width="400"
                    height="300"
                    loading="lazy"
                />
                <figcaption class="sr-only">{{ producto.nombre }}</figcaption>
                <!-- La insignia va SOBRE la foto y no en el cuerpo: así no empuja
                     el precio y el botón hacia abajo solo en algunas tarjetas. -->
                <span
                    v-if="producto.novedad"
                    class="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-elite-lime px-3 py-0.5 text-sm font-bold text-elite-ink shadow before:content-['●'] before:text-[0.7em]"
                    >Nuevo ingreso</span
                >
            </figure>

            <div class="flex flex-1 flex-col gap-1.5 p-5">
                <component :is="nivel" class="mb-0 text-base font-semibold">
                    <a
                        class="text-elite-dark no-underline after:absolute after:inset-0 after:content-[''] dark:text-elitenight-dark"
                        :href="`producto.html?id=${encodeURIComponent(producto.id)}`"
                        >{{ producto.nombre }}</a
                    >
                </component>
                <p class="m-0 text-sm text-elite-text dark:text-elitenight-text">
                    {{ producto.id }} · {{ producto.presentacion }}
                </p>

                <!-- Colores como en una tienda: puntos de muestra y conteo. Los
                     agotados se ven atenuados; el detalle está en la ficha. -->
                <p
                    v-if="colores.length > 1"
                    class="m-0 flex items-center gap-1.5 text-sm text-elite-text dark:text-elitenight-text"
                >
                    <span
                        v-for="color in colores"
                        :key="color"
                        aria-hidden="true"
                        class="h-3.5 w-3.5 rounded-full border border-elite-borderstrong dark:border-elitenight-border"
                        :class="{ 'opacity-30': agotadoElColor(color) }"
                        :style="{ background: catalogo.muestraColor(color) }"
                    />
                    {{ ` ${colores.length} colores` }}
                </p>

                <!-- Precio y botón anclados al fondo (mt-auto): con h-full, las
                     tarjetas de una fila miden lo mismo y los botones quedan a la
                     misma altura aunque el nombre ocupe una, dos o tres líneas. -->
                <div class="mt-auto flex flex-col gap-2 pt-2">
                    <p class="m-0 font-bold text-elite-cuero dark:text-elitenight-cuero">
                        {{ moneda(producto.precio) }}
                        <s
                            v-if="producto.precioSinOferta"
                            class="ml-2 text-sm font-normal text-elite-text dark:text-elitenight-text"
                            >{{ moneda(producto.precioSinOferta) }}</s
                        >
                    </p>

                    <button
                        v-if="agotado"
                        type="button"
                        disabled
                        :class="`${CLASES_AGREGAR} cursor-not-allowed opacity-60`"
                        :aria-label="`Agotado: ${producto.nombre}`"
                    >
                        <span class="texto-boton-carrito">Agotado</span>
                    </button>

                    <a
                        v-else-if="hayQueElegir"
                        :href="enlace"
                        :class="`${CLASES_AGREGAR} no-underline`"
                        :aria-label="`Elegir color: ${producto.nombre}`"
                    >
                        <span class="texto-boton-carrito">Elegir color</span>
                    </a>

                    <button
                        v-else
                        type="button"
                        :class="confirmado ? CLASES_AGREGADO : CLASES_AGREGAR"
                        :aria-label="`Agregar a la cotización: ${producto.nombre}`"
                        @click="agregar"
                    >
                        <!-- Ícono propio en vez del emoji 🛒, que cada sistema dibuja distinto. -->
                        <svg
                            v-if="!confirmado"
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
                            <rect x="5" y="4" width="14" height="17" rx="2" />
                            <path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3" />
                        </svg>
                        <span class="texto-boton-carrito">{{
                            confirmado ? "✓ Agregado" : "Agregar a la cotización"
                        }}</span>
                    </button>
                </div>
            </div>
        </article>
    </li>
</template>
