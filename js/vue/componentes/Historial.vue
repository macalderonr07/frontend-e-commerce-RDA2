<script setup>
// Historial de cotizaciones enviadas, guardado en IndexedDB de ESTE navegador.
//
// "Volver a pedir" repone una cotización completa con una sola acción: es el
// caso de uso real de un taller que pide lo mismo cada mes (SOAR/chunking).
//
// Cuando el pedido existe en la base (tiene token), su estado lo dice la
// TIENDA, no este navegador: se consulta al pintar. Si la consulta falla, la
// línea se queda sin estado en vez de mostrar uno inventado.
import { onMounted, ref } from "vue";
import { carrito } from "../../models/carrito.js";

const props = defineProps({
    pedidos: { type: Array, required: true },
    error: { type: String, default: "" },
    estado: { type: String, default: "" },
});

defineEmits(["volverAPedir"]);

const estados = ref(new Map()); // tokenPedido -> texto del estado

const moneda = (valor) => `$${valor.toFixed(2)}`;
const fechaLarga = (iso) => new Date(iso).toLocaleString("es-EC", { dateStyle: "medium", timeStyle: "short" });

const medioDe = (pedido) => (pedido.medio === "whatsapp" ? "WhatsApp" : "correo");

const origenDe = (pedido) => {
    if (pedido.numeroCotizacion) return ` (cotización ${pedido.numeroCotizacion})`;
    if (pedido.idPedido) return ` (pedido web #${pedido.idPedido})`;
    return ` (enviado por ${medioDe(pedido)})`;
};

const productosDe = (pedido) => (pedido.items.length === 1 ? "1 producto" : `${pedido.items.length} productos`);

onMounted(async () => {
    if (!carrito.estadoPedido) return;
    for (const pedido of props.pedidos) {
        if (!pedido.tokenPedido) continue;
        estados.value.set(pedido.tokenPedido, "Consultando el estado en la tienda…");
        try {
            const estado = await carrito.estadoPedido(pedido.tokenPedido);
            const comprobante = estado.comprobanteVenta ? ` · comprobante ${estado.comprobanteVenta}` : "";
            estados.value.set(pedido.tokenPedido, `Estado en la tienda: ${estado.estadoNombre}${comprobante}`);
        } catch {
            estados.value.delete(pedido.tokenPedido);
        }
    }
});
</script>

<template>
    <section v-if="pedidos.length > 0 || error" class="mt-10" aria-labelledby="titulo-historial">
        <h2 id="titulo-historial" class="text-xl font-bold">Historial de cotizaciones enviadas</h2>

        <p id="estadoHistorial" class="mb-3 font-semibold empty:hidden" role="status" aria-live="polite">{{ estado }}</p>
        <p v-if="error" id="avisoHistorial" class="mb-0" role="alert">{{ error }}</p>

        <ul id="listaHistorial" class="flex flex-col gap-2">
            <li
                v-for="pedido in pedidos"
                :key="pedido.fecha"
                class="flex flex-wrap items-center gap-3 rounded-lg border border-elite-border p-3 text-sm dark:border-elitenight-border"
            >
                <p class="m-0 flex-1">
                    <time :datetime="pedido.fecha">{{ fechaLarga(pedido.fecha) }}</time>
                    {{ pedido.nombre ? ` — ${pedido.nombre}` : "" }} — {{ productosDe(pedido) }} —
                    <strong>{{ moneda(pedido.total ?? 0) }}</strong>{{ origenDe(pedido) }}
                    <span v-if="estados.get(pedido.tokenPedido)" class="mt-1 block text-sm">{{
                        estados.get(pedido.tokenPedido)
                    }}</span>
                </p>

                <button
                    type="button"
                    class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-elite-borderstrong bg-white px-4 font-bold text-elite-ink transition-colors hover:bg-elite-tint dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text dark:hover:bg-elitenight-tint"
                    :aria-label="`Volver a pedir la cotización del ${fechaLarga(pedido.fecha)}`"
                    @click="$emit('volverAPedir', pedido)"
                >
                    Volver a pedir
                </button>
            </li>
        </ul>
    </section>
</template>
