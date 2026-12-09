<script setup>
// Formulario de solicitud de cotización.
//
// Tres decisiones que no son de estilo:
//  - WhatsApp es el botón SUBMIT, así que Enter en cualquier campo envía por el
//    medio principal (WCAG H32), igual que hacer clic;
//  - cada campo valida al salir de él (blur) y muestra su error al lado, con
//    aria-invalid y aria-describedby; el mensaje general NOMBRA los campos con
//    error en vez de decir "los marcados en rojo";
//  - la casilla de recordar datos está DESMARCADA por defecto y solo guarda
//    apellidos, correo y teléfono. Si hay algo guardado, aparece el botón para
//    borrarlo.
import { computed, nextTick, ref, watch } from "vue";

// Cada campo es un v-model propio en vez de un objeto `datos` que este
// componente modificaria por dentro. Es mas verboso en la plantilla de la
// pagina, y a cambio el flujo de datos se lee: lo que entra son valores y lo
// que sale son cambios, no un objeto compartido que cualquiera puede tocar.
const nombre = defineModel("nombre", { type: String, default: "" });
const apellidos = defineModel("apellidos", { type: String, default: "" });
const correo = defineModel("correo", { type: String, default: "" });
const telefono = defineModel("telefono", { type: String, default: "" });
const mensaje = defineModel("mensaje", { type: String, default: "" });
const recordar = defineModel("recordar", { type: Boolean, default: false });

const props = defineProps({
    errores: { type: Object, required: true },
    estado: { type: Object, required: true },
    hayGuardado: { type: Boolean, default: false },
    // { medio, moverFoco } cuando hay que preguntar si el mensaje salió
    envioPendiente: { type: Object, default: null },
});

const emitir = defineEmits(["validar", "enviar", "confirmar", "conservar", "olvidar"]);

const tituloConfirmacion = ref(null);

const BASE =
    "min-h-11 w-full rounded-lg border-2 px-3 py-2 text-elite-text focus-visible:border-elite-dark dark:text-elitenight-text dark:focus-visible:border-elitenight-dark";
const VALIDO = "border-elite-borderstrong bg-white dark:border-elitenight-border dark:bg-elitenight-bg";
const INVALIDO = "border-error bg-error-tint dark:border-error-dark dark:bg-error-darktint";

const clasesDe = (campo) => [BASE, props.errores[campo] ? INVALIDO : VALIDO];

const textoConfirmacion = computed(() =>
    props.envioPendiente?.medio === "whatsapp"
        ? "Abrimos WhatsApp con tu lista preparada para enviar. Si ya pulsaste enviar allí, confírmalo aquí; si no, tu lista se conserva."
        : "Abrimos tu programa de correo con la lista preparada para enviar. Si ya pulsaste enviar allí, confírmalo aquí; si no, tu lista se conserva."
);

// Al aparecer la pregunta se lleva el foco a su título, para que quien navega
// con teclado o lector de pantalla no se quede en el botón de un formulario que
// ya hizo lo suyo. Al volver de una recarga NO se mueve: nadie lo pidió.
watch(
    () => props.envioPendiente,
    async (pendiente) => {
        if (!pendiente?.moverFoco) return;
        await nextTick();
        tituloConfirmacion.value?.focus();
    }
);
</script>

<template>
    <form id="formularioCheckout" novalidate @submit.prevent="emitir('enviar', 'whatsapp')">
        <h2 class="text-xl font-bold">Solicitar cotización</h2>

        <p
            v-show="estado.visible"
            id="estadoCheckout"
            class="mb-5 rounded-lg border-2 p-4"
            :class="
                estado.esError
                    ? 'border-error bg-error-tint text-error dark:border-error-dark dark:bg-error-darktint dark:text-error-dark'
                    : 'border-elite-dark bg-elite-tint dark:border-elitenight-dark dark:bg-elitenight-tint'
            "
            role="alert"
        >
            {{ estado.texto }}
        </p>

        <div class="campo mb-5">
            <label class="mb-1.5 block font-bold" for="nombreCheckout">Nombre o empresa que cotiza</label>
            <input
                id="nombreCheckout"
                v-model="nombre"
                :class="clasesDe('nombre')"
                type="text"
                name="nombre"
                autocomplete="organization"
                required
                :aria-invalid="errores.nombre ? 'true' : null"
                aria-describedby="indicacionNombreCheckout errorNombreCheckout"
                @blur="emitir('validar', 'nombre')"
            />
            <span id="indicacionNombreCheckout" class="mt-1.5 block text-sm"
                >Por ejemplo: María o Calzado 2000 Cía. Ltda.</span
            >
            <span
                id="errorNombreCheckout"
                class="mt-1.5 block text-sm font-semibold text-error empty:hidden dark:text-error-dark"
                >{{ errores.nombre }}</span
            >
        </div>

        <div class="campo mb-5">
            <label class="mb-1.5 block font-bold" for="apellidosCheckout">
                Apellidos <span class="text-sm font-normal">(opcional si cotiza una empresa)</span>
            </label>
            <input
                id="apellidosCheckout"
                v-model="apellidos"
                :class="clasesDe('apellidos')"
                type="text"
                name="apellidos"
                autocomplete="family-name"
                :aria-invalid="errores.apellidos ? 'true' : null"
                aria-describedby="indicacionApellidosCheckout errorApellidosCheckout"
                @blur="emitir('validar', 'apellidos')"
            />
            <span id="indicacionApellidosCheckout" class="mt-1.5 block text-sm"
                >Nos ayuda a identificarte cuando te contactemos.</span
            >
            <span
                id="errorApellidosCheckout"
                class="mt-1.5 block text-sm font-semibold text-error empty:hidden dark:text-error-dark"
                >{{ errores.apellidos }}</span
            >
        </div>

        <div class="campo mb-5">
            <label class="mb-1.5 block font-bold" for="correoCheckout">Correo electrónico</label>
            <input
                id="correoCheckout"
                v-model="correo"
                :class="clasesDe('correo')"
                type="email"
                name="correo"
                autocomplete="email"
                required
                :aria-invalid="errores.correo ? 'true' : null"
                aria-describedby="errorCorreoCheckout"
                @blur="emitir('validar', 'correo')"
            />
            <span
                id="errorCorreoCheckout"
                class="mt-1.5 block text-sm font-semibold text-error empty:hidden dark:text-error-dark"
                >{{ errores.correo }}</span
            >
        </div>

        <div class="campo mb-5">
            <label class="mb-1.5 block font-bold" for="telefonoCheckout">
                Teléfono <span class="text-sm font-normal">(opcional)</span>
            </label>
            <input
                id="telefonoCheckout"
                v-model="telefono"
                :class="clasesDe('telefono')"
                type="tel"
                name="telefono"
                autocomplete="tel"
                placeholder="098 785 5906"
                :aria-invalid="errores.telefono ? 'true' : null"
                aria-describedby="indicacionTelefonoCheckout errorTelefonoCheckout"
                @blur="emitir('validar', 'telefono')"
            />
            <span id="indicacionTelefonoCheckout" class="mt-1.5 block text-sm"
                >Entre 7 y 10 dígitos. Puedes escribirlo con espacios, guiones o con +593.</span
            >
            <span
                id="errorTelefonoCheckout"
                class="mt-1.5 block text-sm font-semibold text-error empty:hidden dark:text-error-dark"
                >{{ errores.telefono }}</span
            >
        </div>

        <div class="campo mb-5">
            <label class="mb-1.5 block font-bold" for="mensajeCheckout">
                Mensaje u observaciones <span class="text-sm font-normal">(opcional)</span>
            </label>
            <textarea
                id="mensajeCheckout"
                v-model="mensaje"
                class="min-h-24 w-full rounded-lg border-2 border-elite-borderstrong bg-white px-3 py-2 text-elite-text focus-visible:border-elite-dark dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text dark:focus-visible:border-elitenight-dark"
                name="mensaje"
                rows="3"
                maxlength="200"
                aria-describedby="indicacionMensajeCheckout"
            ></textarea>
            <span id="indicacionMensajeCheckout" class="mt-1.5 block text-sm"
                >Por ejemplo: necesito factura, retiro en el local o una consulta sobre un producto. Hasta 200
                caracteres.</span
            >
        </div>

        <div class="mb-5 flex min-h-11 items-start gap-3">
            <input
                id="recordarDatosCheckout"
                v-model="recordar"
                class="mt-0.5 h-5 w-5 shrink-0 accent-elite-dark dark:accent-elitenight-dark"
                type="checkbox"
                name="recordar"
                aria-describedby="indicacionRecordarCheckout"
            />
            <div>
                <label class="font-semibold" for="recordarDatosCheckout">Recordar mis datos en este dispositivo</label>
                <span id="indicacionRecordarCheckout" class="block text-sm"
                    >Guarda solo tus apellidos, tu correo y tu teléfono en este navegador, para no volver a
                    escribirlos.</span
                >
                <!-- Mientras no exista la configuración de la cuenta, este es el
                     único lugar para borrar lo recordado: aparece solo si hay algo. -->
                <!-- Se oculta con el atributo hidden, no con v-if: el boton existe
                     siempre y solo cambia de visible a oculto. Con v-if desaparecia
                     del documento, que es otra cosa para quien lo observa (una
                     prueba, un lector de pantalla que ya lo tenia enfocado). -->
                <button
                    id="botonOlvidarDatos"
                    :hidden="!hayGuardado"
                    type="button"
                    class="mt-1 min-h-11 text-sm font-semibold text-elite underline underline-offset-2 dark:text-elitenight"
                    @click="emitir('olvidar')"
                >
                    Olvidar mis datos guardados
                </button>
            </div>
        </div>

        <div class="flex flex-col gap-3">
            <button
                id="botonEnviarWhatsApp"
                type="submit"
                class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-elite-lime px-6 py-2.5 font-bold text-elite-ink no-underline transition hover:brightness-90 active:brightness-75"
            >
                Enviar por WhatsApp
            </button>
            <button
                id="botonEnviarCorreo"
                type="button"
                class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-elite-borderstrong bg-white px-6 py-2.5 font-bold text-elite-ink no-underline transition-colors hover:bg-elite-tint dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text dark:hover:bg-elitenight-tint"
                @click="emitir('enviar', 'correo')"
            >
                Enviar por correo
            </button>
        </div>
    </form>

    <!-- Cierre del flujo DENTRO del sitio: el sitio no sabe si el mensaje salió
         de WhatsApp o del correo, así que se lo pregunta en vez de vaciar la
         lista por su cuenta. -->
    <section
        v-if="envioPendiente"
        id="confirmacionEnvio"
        class="rounded-lg border-2 border-elite-dark bg-elite-tint p-5 dark:border-elitenight-dark dark:bg-elitenight-tint"
        aria-labelledby="tituloConfirmacionEnvio"
    >
        <h2 id="tituloConfirmacionEnvio" ref="tituloConfirmacion" class="text-xl font-bold" tabindex="-1">
            ¿Enviaste tu lista de cotización?
        </h2>
        <p id="textoConfirmacionEnvio">{{ textoConfirmacion }}</p>
        <div class="flex flex-col gap-3">
            <button
                id="botonConfirmarEnvio"
                type="button"
                class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-elite-ink px-6 py-2.5 font-bold text-white transition hover:bg-elite-dark dark:bg-elitenight-dark dark:text-elitenight-ink dark:hover:brightness-90"
                @click="emitir('confirmar')"
            >
                Sí, ya la envié: vaciar la lista
            </button>
            <button
                id="botonConservarLista"
                type="button"
                class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-elite-borderstrong bg-white px-6 py-2.5 font-bold text-elite-ink transition-colors hover:bg-elite-tint dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text dark:hover:bg-elitenight-tint"
                @click="emitir('conservar')"
            >
                No, conservar la lista
            </button>
        </div>
    </section>
</template>
