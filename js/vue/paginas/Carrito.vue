<script setup>
// Página de la lista de cotización: CRUD completo sobre el carrito, resumen,
// historial y checkout.
//
// No hay pago en línea a propósito: es venta B2B por cotización, y el sitio
// termina su parte cuando el pedido queda registrado (con base) o cuando la
// persona confirma que envió el mensaje (sin base).
import { onMounted } from "vue";
import Checkout from "../componentes/Checkout.vue";
import Historial from "../componentes/Historial.vue";
import LineaCarrito from "../componentes/LineaCarrito.vue";
import { usarCarrito } from "../carrito-acciones.js";

const c = usarCarrito();
const {
    lista,
    vacia,
    resumenUnidades,
    historial,
    errorHistorial,
    estadoHistorial,
    avisoAlmacen,
    ultimaActualizacion,
    envioPendiente,
    estado,
    datos,
    errores,
    hayGuardado,
    moneda,
} = c;

onMounted(c.cargar);
</script>

<template>
    <!-- Si el navegador no puede guardar (cuota llena, modo privado estricto), se
         dice aquí: la lista sigue usable en memoria, pero no sobrevivirá a la
         próxima visita, y eso hay que avisarlo. -->
    <p
        v-show="avisoAlmacen"
        id="avisoAlmacenamiento"
        class="mt-3 rounded-lg border-2 border-error bg-error-tint p-4 font-semibold text-error dark:border-error-dark dark:bg-error-darktint dark:text-error-dark"
        role="alert"
    >
        {{ avisoAlmacen }}
    </p>

    <div class="grid items-start gap-8 s55:grid-cols-[1fr_20rem]">
        <div>
            <p v-show="vacia" id="carritoVacio">
                Tu lista de cotización está vacía. <a href="catalogo.html">Ver catálogo</a>.
            </p>

            <ul v-show="!vacia" id="listaCarrito" class="flex flex-col gap-4" aria-live="polite">
                <LineaCarrito
                    v-for="item in lista.items"
                    :key="`${item.idPresentacion}-${item.pieza ?? 0}`"
                    :item="item"
                    @cambiar="(cantidad) => c.cambiarCantidad(item, cantidad)"
                    @quitar="c.quitar(item)"
                />
            </ul>

            <p v-show="!vacia" class="mt-5">
                <button
                    id="botonVaciarCarrito"
                    type="button"
                    class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-error px-6 py-2.5 font-bold text-error transition-colors hover:bg-error-tint dark:border-error-dark dark:text-error-dark dark:hover:bg-error-darktint"
                    @click="c.vaciar"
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
                    Vaciar lista
                </button>
            </p>

            <Historial
                :pedidos="historial"
                :error="errorHistorial"
                :estado="estadoHistorial"
                @volver-a-pedir="c.volverAPedir"
            />
        </div>

        <aside class="flex flex-col gap-5">
            <div
                class="rounded-lg border-2 border-elite-cuero bg-elite-cuerotint p-5 dark:border-elitenight-cuero dark:bg-elitenight-cuerotint"
            >
                <p id="contadorItemsCarrito" class="mb-1.5 font-semibold">{{ resumenUnidades }}</p>
                <p class="mb-0 font-semibold">Total referencial</p>
                <!-- El total lo calcula quien resuelve el carrito (la API, con los
                     precios de la base), no este navegador. -->
                <p
                    id="totalCarrito"
                    class="mb-1.5 text-2xl font-bold text-elite-cuero dark:text-elitenight-cuero"
                    aria-live="polite"
                >
                    {{ moneda(lista.total) }}
                </p>
                <p
                    v-show="lista.ahorro > 0"
                    id="ahorroCarrito"
                    class="mb-1.5 text-sm font-semibold text-elite-dark dark:text-elitenight-dark"
                >
                    Incluye {{ moneda(lista.ahorro ?? 0) }} de descuento por volumen.
                </p>
                <p id="notaTotal" class="mb-0 text-sm">
                    IVA incluido. El valor final te lo confirma Comercial Elite al responder tu cotización.
                </p>
            </div>

            <p id="ultimaActualizacion" class="mb-0 text-sm">{{ ultimaActualizacion }}</p>

            <Checkout
                v-model:nombre="datos.nombre"
                v-model:apellidos="datos.apellidos"
                v-model:correo="datos.correo"
                v-model:telefono="datos.telefono"
                v-model:mensaje="datos.mensaje"
                v-model:recordar="datos.recordar"
                :errores="errores"
                :estado="estado"
                :hay-guardado="hayGuardado"
                :envio-pendiente="envioPendiente"
                @validar="c.validar"
                @enviar="c.enviar"
                @confirmar="c.confirmarEnvio"
                @conservar="c.conservarLista"
                @olvidar="c.olvidarDatos"
            />
        </aside>
    </div>
</template>
