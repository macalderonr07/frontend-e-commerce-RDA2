<script setup>
// Carrusel de novedades del inicio, siguiendo el patrón "Carousel" del
// WAI-ARIA APG. Lo delicado de esta pieza no es pintar: es que el movimiento
// automático no le quite el control a nadie.
//
//  - Botón de pausa SIEMPRE visible (WCAG 2.2.2: lo que se mueve solo tiene que
//    poder pararse).
//  - Si el sistema pide reducir el movimiento, no arranca solo. Punto.
//  - Mientras avanza solo, los cambios NO se anuncian (aria-live="off"): un
//    lector de pantalla leyendo cada 6 segundos es inusable. En pausa, cada
//    cambio manual sí se anuncia (aria-live="polite").
//  - Dos clases de pausa, y la diferencia importa: la TEMPORAL, mientras el
//    cursor o el foco están encima (nadie debería perder lo que está leyendo
//    porque la diapositiva cambió sola), y la del USUARIO, que es definitiva
//    hasta que vuelva a darle a reproducir.
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps({
    productos: { type: Array, required: true },
});

const MAXIMO = 6;
const INTERVALO_MS = 6000;
const SIZES = "(min-width: 48em) 50rem, 100vw";

const formateador = new Intl.DateTimeFormat("es-EC", { day: "numeric", month: "short", year: "numeric" });
const fecha = (iso) => formateador.format(new Date(`${iso}T00:00:00`));
const moneda = (valor) => `$${valor.toFixed(2)}`;

// Primero los marcados como novedad; si son pocos, se completa con los ingresos
// más recientes que tengan foto real (las ilustraciones no lucen a pantalla
// ancha).
const diapositivas = computed(() => {
    const porFecha = (a, b) => new Date(b.fechaIngreso) - new Date(a.fechaIngreso);
    const nuevos = props.productos.filter((p) => p.novedad).sort(porFecha);
    const recientes = props.productos.filter((p) => !p.novedad && !p.ilustracion).sort(porFecha);
    return [...nuevos, ...recientes].slice(0, MAXIMO);
});
const total = computed(() => diapositivas.value.length);

const actual = ref(0);
const temporizador = ref(null);
const pausadoPorUsuario = ref(false);
const reproduciendo = computed(() => temporizador.value !== null);

const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function mostrar(indice) {
    actual.value = (indice + total.value) % total.value;
}

function iniciar() {
    if (temporizador.value !== null || pausadoPorUsuario.value || sinMovimiento || total.value < 2) return;
    temporizador.value = window.setInterval(() => mostrar(actual.value + 1), INTERVALO_MS);
}

function detener() {
    if (temporizador.value === null) return;
    window.clearInterval(temporizador.value);
    temporizador.value = null;
}

function detenerPorUsuario() {
    pausadoPorUsuario.value = true;
    detener();
}

function irA(indice) {
    detenerPorUsuario();
    mostrar(indice);
}

function alternarPausa() {
    if (reproduciendo.value) {
        detenerPorUsuario();
        return;
    }
    pausadoPorUsuario.value = false;
    iniciar();
}

// La pausa temporal no toca pausadoPorUsuario: al salir el cursor o el foco,
// vuelve a andar, salvo que el usuario lo haya parado a propósito.
function alSalirElFoco(evento) {
    if (!evento.currentTarget.contains(evento.relatedTarget)) iniciar();
}

onMounted(iniciar);
onBeforeUnmount(detener);
</script>

<template>
    <div class="carrusel-marco" @mouseenter="detener" @mouseleave="iniciar" @focusin="detener" @focusout="alSalirElFoco">
        <div id="diapositivasNovedades" class="carrusel-diapositivas" :aria-live="reproduciendo ? 'off' : 'polite'">
            <article
                v-for="(producto, i) in diapositivas"
                :key="producto.id"
                class="diapositiva"
                role="group"
                aria-roledescription="diapositiva"
                :aria-label="`${i + 1} de ${total}: ${producto.nombre}`"
                :hidden="i !== actual"
            >
                <div class="diapositiva-foto">
                    <img
                        :src="producto.imagen"
                        :srcset="producto.srcset || null"
                        :sizes="producto.srcset ? SIZES : null"
                        :alt="producto.alt"
                        width="800"
                        height="450"
                        :loading="i > 0 ? 'lazy' : null"
                    />
                </div>

                <div class="diapositiva-texto">
                    <p class="mb-3 flex flex-wrap items-center gap-3 text-sm font-bold uppercase tracking-[0.12em]">
                        <span v-if="producto.novedad" class="rounded-full bg-elite-lime px-3 py-0.5 text-elite-ink"
                            >Nuevo</span
                        >
                        <span class="text-elite-border"
                            >Ingresó el <time :datetime="producto.fechaIngreso">{{ fecha(producto.fechaIngreso) }}</time></span
                        >
                    </p>

                    <h3 class="mb-2 text-2xl font-bold text-white md:text-4xl">{{ producto.nombre }}</h3>
                    <p class="mb-2 text-elite-tint">{{ producto.subcategoria }} · {{ producto.presentacion }}</p>
                    <p class="mb-4 text-white">{{ producto.uso }}.</p>

                    <ul class="mb-5 flex flex-wrap gap-2" aria-label="Colores disponibles">
                        <li
                            v-for="color in producto.colores"
                            :key="color"
                            class="rounded-full border border-white/40 px-3 py-0.5 text-sm text-white"
                        >
                            {{ color }}
                        </li>
                    </ul>

                    <div class="flex flex-wrap items-center gap-5">
                        <!-- El precio dice SIEMPRE de qué presentación es (la más barata con
                             stock): "$0.40 por metro" no se confunde con el precio del rollo. -->
                        <p class="m-0 text-3xl font-bold text-elitenight-cuero md:text-4xl">
                            {{ moneda(producto.precio) }}
                            <span class="ml-2 align-middle text-base font-semibold text-elite-tint md:text-lg"
                                >por {{ producto.presentacion.toLowerCase() }}</span
                            >
                        </p>
                        <a
                            class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-elite-lime px-6 py-2.5 font-bold text-elite-ink no-underline transition hover:text-elite-ink hover:brightness-90 focus-visible:text-elite-ink"
                            :href="`producto.html?id=${encodeURIComponent(producto.id)}`"
                            :aria-label="`Ver producto: ${producto.nombre}`"
                            >Ver producto <span aria-hidden="true">→</span></a
                        >
                    </div>
                </div>

                <span class="diapositiva-numero" aria-hidden="true">{{ String(i + 1).padStart(2, "0") }}</span>
            </article>
        </div>

        <template v-if="total > 1">
            <button
                type="button"
                class="carrusel-boton carrusel-pausa"
                :aria-label="reproduciendo ? 'Pausar el carrusel' : 'Reproducir el carrusel'"
                @click="alternarPausa"
            >
                <svg
                    aria-hidden="true"
                    focusable="false"
                    viewBox="0 0 24 24"
                    class="h-5 w-5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                >
                    <path v-if="reproduciendo" d="M8 5v14M16 5v14" />
                    <path v-else d="M7 5l12 7-12 7z" />
                </svg>
                {{ reproduciendo ? "Pausar" : "Reproducir" }}
            </button>

            <button type="button" class="carrusel-boton carrusel-anterior" aria-label="Novedad anterior" @click="irA(actual - 1)">
                <svg
                    aria-hidden="true"
                    focusable="false"
                    viewBox="0 0 24 24"
                    class="h-5 w-5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                >
                    <path d="M15 18l-6-6 6-6" />
                </svg>
            </button>

            <button
                type="button"
                class="carrusel-boton carrusel-siguiente"
                aria-label="Novedad siguiente"
                @click="irA(actual + 1)"
            >
                <svg
                    aria-hidden="true"
                    focusable="false"
                    viewBox="0 0 24 24"
                    class="h-5 w-5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                >
                    <path d="M9 18l6-6-6-6" />
                </svg>
            </button>
        </template>
    </div>

    <ul id="miniaturasNovedades" class="carrusel-miniaturas" aria-label="Elegir novedad">
        <li v-for="(producto, i) in diapositivas" :key="producto.id">
            <button
                type="button"
                :aria-label="`Ver novedad ${i + 1} de ${total}: ${producto.nombre}`"
                :aria-current="i === actual ? 'true' : null"
                @click="irA(i)"
            >
                <img :src="producto.imagen" :srcset="producto.srcset || null" :sizes="producto.srcset ? '11rem' : null" alt="" loading="lazy" />
                <span>{{ producto.nombre }}</span>
            </button>
        </li>
    </ul>
</template>
