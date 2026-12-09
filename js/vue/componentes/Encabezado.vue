<script setup>
// Encabezado de las cinco páginas. Antes eran 25 líneas de marcado repetidas
// cinco veces, más dos scripts que las manipulaban por id; ahora es un
// componente con la página actual como propiedad.
//
// Dos comportamientos viven aquí:
//  - el menú de celular (botón con aria-expanded/aria-controls, WCAG 4.1.2):
//    cierra con Escape devolviendo el foco al botón, cierra al tocar fuera y
//    cierra al pasar a escritorio, donde la lista se ve siempre;
//  - la insignia de la lista de cotización, que se mantiene al día escuchando
//    "ce:carrito-actualizado" —lo dispara el modelo en cada cambio— así que no
//    le importa qué página ni qué componente hizo el cambio.
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";
import { carrito } from "../../models/carrito.js";

// La plantilla lee `actual` directamente, así que no hace falta quedarse con
// lo que devuelve defineProps.
defineProps({
    // "inicio" | "catalogo" | "nosotros" | null (producto y carrito no están en el menú)
    actual: { type: String, default: null },
});

const TELEFONO = { href: "tel:+593987855906", texto: "098 785 5906" };

const abierto = ref(false);
const unidades = ref(0);
const pulso = ref(false);
const insignia = useTemplateRef("insignia");
const boton = useTemplateRef("boton");

const etiquetaCarrito = computed(() =>
    unidades.value === 1 ? "Lista de cotización, 1 producto" : `Lista de cotización, ${unidades.value} productos`
);

// La dirección de la administración: window.CE_ADMIN_URL (la escribe el
// despliegue) manda; en local, la administración de desarrollo; si no, la
// publicada, que es la que trae el HTML desde siempre.
const enLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const urlAdmin = window.CE_ADMIN_URL
    ? window.CE_ADMIN_URL
    : enLocal
      ? `${window.location.protocol}//${window.location.hostname}:8090/`
      : "https://macalderonr07.github.io/frontend-RDA2/";

function cerrar() {
    abierto.value = false;
}

function alternar() {
    abierto.value = !abierto.value;
}

function alTeclear(evento) {
    if (evento.key !== "Escape" || !abierto.value) return;
    cerrar();
    boton.value?.focus();
}

function alTocarFuera(evento) {
    if (!abierto.value) return;
    const dentro = evento.target.closest("#listaNav, #botonMenu");
    if (!dentro) cerrar();
}

const escritorio = window.matchMedia("(min-width: 48em)");
const alCambiarAncho = (consulta) => {
    if (consulta.matches) cerrar();
};

async function pintar(cantidad, conPulso) {
    unidades.value = cantidad;
    if (!conPulso) return;
    // La animación de la insignia no se reinicia sola si la clase ya está
    // puesta: hay que quitarla, forzar que el navegador recalcule, y volver a
    // ponerla. Dos cambios muy seguidos se ven como dos pulsos y no como uno.
    pulso.value = false;
    await Promise.resolve();
    void insignia.value?.offsetWidth;
    pulso.value = true;
}

const alActualizarse = (evento) => pintar(evento.detail.totalUnidades, true);

onMounted(() => {
    carrito
        .obtener()
        .then((c) => pintar(c.totalUnidades, false))
        .catch(() => pintar(0, false));
    document.addEventListener("ce:carrito-actualizado", alActualizarse);
    document.addEventListener("keydown", alTeclear);
    document.addEventListener("click", alTocarFuera);
    escritorio.addEventListener("change", alCambiarAncho);
});

onBeforeUnmount(() => {
    document.removeEventListener("ce:carrito-actualizado", alActualizarse);
    document.removeEventListener("keydown", alTeclear);
    document.removeEventListener("click", alTocarFuera);
    escritorio.removeEventListener("change", alCambiarAncho);
});
</script>

<template>
    <div class="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-5 px-4 py-2.5">
        <a class="inline-flex items-center gap-3 no-underline" href="index.html">
            <img
                class="h-14 w-14 shrink-0"
                src="/assets/img/logo-56.webp"
                srcset="/assets/img/logo-56.webp 1x, /assets/img/logo-112.webp 2x"
                alt=""
                width="56"
                height="56"
            />
            <span class="text-lg font-bold tracking-wide text-white">Comercial Elite</span>
        </a>

        <nav class="flex flex-wrap items-center gap-2" aria-label="Principal">
            <button
                id="botonMenu"
                ref="boton"
                type="button"
                class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-3 font-semibold text-white md:hidden"
                :aria-expanded="String(abierto)"
                aria-controls="listaNav"
                @click="alternar"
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
                    <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
                Menú
            </button>

            <ul
                id="listaNav"
                class="w-full flex-col gap-1 border-t border-white/15 pt-3 md:flex md:w-auto md:flex-row md:gap-2 md:border-0 md:pt-0"
                :class="abierto ? 'flex' : 'hidden'"
            >
                <li>
                    <a
                        class="flex min-h-11 items-center rounded-full px-4 no-underline"
                        :class="
                            actual === 'inicio'
                                ? 'bg-elite-lime font-bold text-elite-ink'
                                : 'font-semibold text-elite-lime hover:bg-white/10'
                        "
                        href="index.html"
                        :aria-current="actual === 'inicio' ? 'page' : null"
                        >Inicio</a
                    >
                </li>
                <li>
                    <a
                        class="flex min-h-11 items-center rounded-full px-4 no-underline"
                        :class="
                            actual === 'catalogo'
                                ? 'bg-elite-lime font-bold text-elite-ink'
                                : 'font-semibold text-elite-lime hover:bg-white/10'
                        "
                        href="catalogo.html"
                        :aria-current="actual === 'catalogo' ? 'page' : null"
                        >Catálogo</a
                    >
                </li>
                <li>
                    <a
                        class="flex min-h-11 items-center rounded-full px-4 no-underline"
                        :class="
                            actual === 'nosotros'
                                ? 'bg-elite-lime font-bold text-elite-ink'
                                : 'font-semibold text-elite-lime hover:bg-white/10'
                        "
                        href="nosotros.html"
                        :aria-current="actual === 'nosotros' ? 'page' : null"
                        >Nosotros</a
                    >
                </li>
                <li>
                    <a
                        id="enlaceAdmin"
                        class="flex min-h-11 items-center gap-1.5 rounded-full border border-elite-lime/60 px-4 font-semibold text-elite-lime no-underline hover:bg-white/10"
                        :href="urlAdmin"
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
                            <rect x="5" y="11" width="14" height="10" rx="2" />
                            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                        </svg>
                        Administración
                    </a>
                </li>
            </ul>
        </nav>

        <a
            id="enlaceCarrito"
            class="relative inline-flex min-h-11 items-center gap-1.5 font-semibold text-white no-underline hover:text-elite-lime"
            href="carrito.html"
            :aria-label="etiquetaCarrito"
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
                <rect x="5" y="4" width="14" height="17" rx="2" />
                <path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3" />
            </svg>
            Lista de cotización
            <span
                id="contadorCarrito"
                ref="insignia"
                class="ml-1 inline-flex min-h-6 min-w-6 items-center justify-center rounded-full bg-elite-lime px-1.5 text-sm font-bold text-elite-ink"
                :class="{ 'carrito-pulso': pulso }"
                aria-hidden="true"
                >{{ unidades }}</span
            >
        </a>

        <a
            class="inline-flex min-h-11 items-center gap-1.5 font-semibold text-white no-underline hover:text-elite-lime"
            :href="TELEFONO.href"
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
                <path
                    d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"
                />
            </svg>
            {{ TELEFONO.texto }}
        </a>
    </div>
</template>
