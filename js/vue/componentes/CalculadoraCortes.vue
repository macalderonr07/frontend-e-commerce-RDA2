<script setup>
// "¿Cuánta fibra necesitas?" — la fibra de caucho no se corta a medida: se
// vende en piezas fijas. El cliente escribe los pie² que necesita y aquí se le
// arma la combinación más barata que suma exacto, con el cálculo que vive en
// producto/cortes.js (y que tiene sus pruebas unitarias).
//
// La base corta la plancha en cascada al confirmar el pedido; esto solo le
// anticipa al cliente qué piezas va a recibir y cuánto cuestan.
import { computed, ref } from "vue";
import { combinar, piesLibres, ramaPies, sugerirPiezaMayor } from "../producto/cortes.js";

const props = defineProps({
    presentaciones: { type: Array, required: true },
    color: { type: String, default: null },
    unidad: { type: String, required: true },
});

const emitir = defineEmits(["agregar"]);

const texto = ref("3");
const error = ref("");
const resultado = ref(null);

const cortes = computed(() =>
    ramaPies(props.presentaciones.filter((p) => p.color === props.color))
        .filter((p) => p.disponible > 0)
        .sort((a, b) => b.factor - a.factor)
);

const dinero = (n) => `$${n.toFixed(2)}`;
const comoTexto = (lineas) => lineas.map(({ pres, cantidad }) => `${cantidad} × ${pres.descripcion}`).join(" + ");

function calcular() {
    resultado.value = null;
    error.value = "";
    // Entero de 1 a 9999: la fibra se pide en pie² enteros, y hay que decirlo
    // antes de intentar el cálculo, no después.
    if (!/^[1-9]\d{0,3}$/.test(texto.value.trim())) {
        error.value = "Escribe una cantidad entera de pie², de 1 a 9999.";
        return;
    }
    const n = Number(texto.value);
    const combo = cortes.value.length > 0 && n <= piesLibres(cortes.value) ? combinar(n, cortes.value) : null;
    if (!combo) {
        error.value = `No hay fibra ${String(props.color ?? "").toLowerCase()} suficiente para ${n} ${props.unidad}.`;
        return;
    }
    resultado.value = { n, combo, mayor: sugerirPiezaMayor(n, cortes.value, combo.total) };
}
</script>

<template>
    <section
        id="calculadoraCortes"
        class="mb-4 rounded-lg border border-elite-border bg-elite-tint px-3 py-3 dark:border-elitenight-border dark:bg-elitenight-tint"
        aria-labelledby="tituloCortes"
    >
        <h2 id="tituloCortes" class="mb-1 text-base font-bold">¿Cuánta fibra necesitas?</h2>
        <p id="ayudaCortes" class="mb-2 text-sm">
            Se vende en cortes fijos. Escribe los pies que necesitas y te armamos la combinación más barata de plancha,
            media plancha y cortes en pies. Los cuartos y octavos de plancha se eligen en Presentación.
        </p>

        <div class="flex flex-wrap items-end gap-2">
            <label class="flex flex-col text-sm font-semibold" for="piesNecesarios">
                Pie² que necesitas
                <input
                    id="piesNecesarios"
                    v-model="texto"
                    class="mt-1 min-h-11 w-28 rounded-lg border-2 border-elite-borderstrong bg-white px-2 text-elite-ink dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text"
                    type="number"
                    inputmode="numeric"
                    min="1"
                    step="1"
                    aria-describedby="ayudaCortes errorCortes"
                    :aria-invalid="error ? 'true' : null"
                    @keydown.enter.prevent="calcular"
                />
            </label>
            <button
                id="botonCalcularCortes"
                type="button"
                class="min-h-11 rounded-lg border-2 border-elite-borderstrong bg-white px-4 font-bold text-elite-ink dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text"
                @click="calcular"
            >
                Calcular cortes
            </button>
        </div>

        <p id="errorCortes" class="mb-0 mt-2 text-sm font-semibold text-error empty:hidden dark:text-error-dark">
            {{ error }}
        </p>

        <div id="resultadoCortes" class="mt-2 text-sm" role="status" aria-live="polite">
            <template v-if="resultado">
                <p class="mb-0">
                    Te recomendamos <strong>{{ comoTexto(resultado.combo.lineas) }}</strong> =
                    {{ resultado.n }} {{ unidad }} por {{ dinero(resultado.combo.total) }}.
                </p>
                <button
                    type="button"
                    class="mr-2 mt-2 min-h-11 rounded-lg bg-accion px-4 font-bold text-accion-texto hover:brightness-90 dark:bg-accion-noche dark:text-accion-nochetexto"
                    @click="emitir('agregar', resultado.combo.lineas, comoTexto(resultado.combo.lineas))"
                >
                    Agregar estos cortes
                </button>

                <!-- ¿Una sola pieza mayor sale igual o casi? -->
                <template v-if="resultado.mayor">
                    <p class="mb-0 mt-2">
                        {{
                            resultado.mayor.diferencia <= 0
                                ? `Mejor aún: ${resultado.mayor.pres.descripcion} cuesta ${dinero(resultado.mayor.pres.precio)}, ${dinero(-resultado.mayor.diferencia)} menos, y llevas ${resultado.mayor.pres.factor - resultado.n} ${unidad} más.`
                                : `Por ${dinero(resultado.mayor.diferencia)} más llevas ${resultado.mayor.pres.descripcion} (${resultado.mayor.pres.factor - resultado.n} ${unidad} más).`
                        }}
                    </p>
                    <button
                        type="button"
                        class="mr-2 mt-2 min-h-11 rounded-lg bg-accion px-4 font-bold text-accion-texto hover:brightness-90 dark:bg-accion-noche dark:text-accion-nochetexto"
                        @click="
                            emitir(
                                'agregar',
                                [{ pres: resultado.mayor.pres, cantidad: 1 }],
                                resultado.mayor.pres.descripcion
                            )
                        "
                    >
                        Agregar {{ resultado.mayor.pres.descripcion }}
                    </button>
                </template>
            </template>
        </div>
    </section>
</template>
