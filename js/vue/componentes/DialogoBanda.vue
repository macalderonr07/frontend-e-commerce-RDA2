<script setup>
// "¿Mejor la banda completa?" — se abre al agregar un corte por pie² que ya
// ocupa casi toda una banda. El cálculo de SI conviene está en el dominio
// (producto/piezas.js); aquí se le explica al cliente y se le deja decidir.
//
// Es un <dialog> de verdad con showModal(): el navegador se encarga de atrapar
// el foco, de cerrarlo con Escape y de marcar el resto de la página como
// inerte. Reimplementar eso a mano siempre sale peor.
//
// El veredicto se dice en texto, no con un color: "te ahorras $3.20" o "por
// $1.10 más llevas 4 pie² adicionales". Quien decide necesita el número.
import { computed, onMounted, useTemplateRef } from "vue";

const props = defineProps({
    // { pieza, cantidad, detal, presBanda, unidad }
    propuesta: { type: Object, required: true },
});

const emitir = defineEmits(["responder"]);

const dialogo = useTemplateRef("dialogo");

const formato = (n) => String(Math.round(n * 100) / 100);
const dinero = (n) => `$${n.toFixed(2)}`;

const costoCorte = computed(() => props.propuesta.cantidad * props.propuesta.detal.precio);
const costoBanda = computed(() => props.propuesta.pieza.saldo * props.propuesta.presBanda.precio);
const diferencia = computed(() => costoBanda.value - costoCorte.value);
const extra = computed(() => props.propuesta.pieza.saldo - props.propuesta.cantidad);

onMounted(() => {
    dialogo.value?.showModal();
});

// Cerrar con Escape cuenta como "no": el cliente se queda con su corte.
function alCerrar() {
    emitir("responder", dialogo.value?.returnValue === "banda");
}
</script>

<template>
    <dialog
        ref="dialogo"
        class="w-[min(28rem,92vw)] rounded-lg border border-elite-border bg-white p-6 text-elite-text shadow-xl backdrop:bg-black/50 dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text"
        @close="alCerrar"
    >
        <h2 class="mb-3 mt-0 text-xl font-bold text-elite-dark dark:text-elitenight-dark">¿Mejor la banda completa?</h2>

        <p class="mb-2">
            Tu corte de {{ formato(propuesta.cantidad) }} {{ propuesta.unidad }} saldría de la banda de
            {{ formato(propuesta.pieza.saldo) }} {{ propuesta.unidad }} y la dejaría en solo
            {{ formato(extra) }} {{ propuesta.unidad }}.
        </p>

        <p class="mb-2">
            La banda completa a precio banda cuesta {{ dinero(costoBanda) }} ({{ dinero(propuesta.presBanda.precio) }}/{{
                propuesta.unidad
            }}); tu corte al detal, {{ dinero(costoCorte) }} ({{ dinero(propuesta.detal.precio) }}/{{ propuesta.unidad }}).
        </p>

        <p class="mb-4 font-semibold">
            {{
                diferencia <= 0
                    ? `Te ahorras ${dinero(Math.abs(diferencia))} y te llevas ${formato(extra)} ${propuesta.unidad} más.`
                    : `Por ${dinero(diferencia)} más te llevas ${formato(extra)} ${propuesta.unidad} adicionales a mejor precio por ${propuesta.unidad}.`
            }}
        </p>

        <div class="flex flex-wrap justify-end gap-3">
            <button
                type="button"
                class="inline-flex min-h-11 items-center rounded-lg border-2 border-elite-borderstrong bg-white px-4 font-bold text-elite-ink dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text"
                @click="dialogo.close('corte')"
            >
                Mantener {{ formato(propuesta.cantidad) }} {{ propuesta.unidad }}
            </button>
            <button
                type="button"
                class="inline-flex min-h-11 items-center rounded-lg bg-accion px-4 font-bold text-accion-texto dark:bg-accion-noche dark:text-accion-nochetexto"
                @click="dialogo.close('banda')"
            >
                Llevar la banda completa ({{ formato(propuesta.pieza.saldo) }} {{ propuesta.unidad }})
            </button>
        </div>
    </dialog>
</template>
