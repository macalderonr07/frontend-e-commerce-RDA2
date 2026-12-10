<script setup>
// Tarjetas de "Explora por línea": las categorías principales (las que no son
// subcategoría, cosa que garantiza la vista v_categoria_web).
//
// Se arman SIEMPRE con los datos y nunca a mano: con la base salen de sus
// categorías principales y crecen solas cuando se agrega una línea; sin API se
// derivan del catálogo local con la misma regla que la vista (la imagen del
// primer producto como portada). Las tarjetas del HTML son el respaldo para
// quien no ejecuta JavaScript.
import { computed } from "vue";

const props = defineProps({
    categorias: { type: Array, required: true },
    productos: { type: Array, required: true },
});

const lineas = computed(() =>
    props.categorias.map((categoria) => {
        const propios = props.productos.filter((p) => p.categoria === categoria.slug);
        return {
            slug: categoria.slug,
            nombre: categoria.nombre,
            imagen: categoria.imagen ?? propios.find((p) => p.imagen)?.imagen ?? null,
            subcategorias:
                categoria.subcategorias ??
                [...new Set(propios.map((p) => p.subcategoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")),
            cantidad: propios.length,
        };
    })
);

const enProductos = (cantidad) => (cantidad === 1 ? "1 producto" : `${cantidad} productos`);
</script>

<template>
    <li v-for="linea in lineas" :key="linea.slug" class="categoria" :data-cat="linea.slug">
        <a :href="`catalogo.html?cat=${encodeURIComponent(linea.slug)}`">
            <span class="categoria-foto" aria-hidden="true">
                <img v-if="linea.imagen" :src="linea.imagen" alt="" loading="lazy" />
            </span>
            <div class="categoria-texto">
                <span class="categoria-detalle">{{ linea.subcategorias.join(" · ") }}</span>
                <h3>{{ linea.nombre }}</h3>
                <span class="categoria-cantidad">
                    <span data-cantidad>{{ enProductos(linea.cantidad) }}</span>
                    <span aria-hidden="true">→</span>
                </span>
            </div>
        </a>
    </li>
</template>
