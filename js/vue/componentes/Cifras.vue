<script setup>
// Las tres cifras de la franja del inicio. Salen del catálogo, no de un número
// escrito a mano, para que no queden desactualizadas cuando entre un producto
// nuevo (RF-05, RNF-04). El HTML trae las cifras del momento como respaldo para
// quien no ejecuta JavaScript, y este componente las reemplaza al montarse.
import { computed } from "vue";

const props = defineProps({
    productos: { type: Array, required: true },
    categorias: { type: Array, required: true },
});

const cifras = computed(() => [
    { etiqueta: "Productos", valor: props.productos.length, id: "cifraProductos" },
    { etiqueta: "Líneas", valor: props.categorias.length, id: "cifraLineas" },
    { etiqueta: "Novedades", valor: props.productos.filter((p) => p.novedad).length, id: "cifraNovedades" },
]);
</script>

<template>
    <div v-for="cifra in cifras" :key="cifra.id">
        <dt class="text-sm">{{ cifra.etiqueta }}</dt>
        <dd :id="cifra.id" class="m-0 text-3xl font-bold text-elite-dark dark:text-elitenight-dark">{{ cifra.valor }}</dd>
    </div>
</template>
