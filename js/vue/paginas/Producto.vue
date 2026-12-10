<script setup>
// Ficha de producto (RF-03): la pantalla con más reglas del sitio.
//
// El cálculo NO está aquí. Las reglas del cuero por pieza y de los cortes
// estándar viven en js/vue/producto/*.js con pruebas unitarias, y la
// orquestación en producto-acciones.js. Esta pantalla pinta y recoge eventos.
//
// Cada selector es un grupo de radios nativos (OpcionChip): una sola opción
// marcada, flechas del teclado, y lectura correcta en un lector de pantalla,
// sin reimplementar nada.
import { onMounted } from "vue";
import CalculadoraCortes from "../componentes/CalculadoraCortes.vue";
import Combos from "../componentes/Combos.vue";
import DialogoBanda from "../componentes/DialogoBanda.vue";
import Galeria from "../componentes/Galeria.vue";
import OpcionChip from "../componentes/OpcionChip.vue";
import { plural } from "../producto/piezas.js";
import { usarProducto } from "../producto-acciones.js";

const p = usarProducto();
const {
    producto,
    cargando,
    noExiste,
    seleccion,
    presentaciones,
    colores,
    conTallas,
    porPieza,
    piezas,
    modoPieza,
    bandaElegida,
    unidadCorta,
    cantidadTexto,
    quedan,
    cantidadBloqueada,
    noPuedeSumar,
    estadoStock,
    textoBoton,
    notaPieza,
    confirmado,
    aviso,
    propuesta,
    enlaceWhatsApp,
    enlaceCorreo,
    relacionados,
    minimo,
    paso,
} = p;

const TONOS = {
    error: "text-error dark:text-error-dark",
    aviso: "text-elite-cuero dark:text-elitenight-cuero",
    normal: "text-elite-dark dark:text-elitenight-dark",
};

// Las formas de venta que se comparan son las del color elegido; con tallas,
// además las de la talla elegida. Por pieza el selector sobra: la forma de
// venta la deriva el modo de compra.
const presentacionesDelColor = () =>
    presentaciones.value.filter(
        (x) => x.color === seleccion.value?.color && (!conTallas.value || p.tallaDe(x) === p.tallaDe(seleccion.value))
    );

const unidadPaso = () => (paso.value === 1 ? "una unidad" : `${paso.value} ${porPieza.value ? unidadCorta.value : "unidades"}`);

onMounted(p.cargar);
</script>

<template>
    <div v-if="cargando" id="estadoCarga">Cargando ficha de producto…</div>

    <article v-if="producto && !noExiste" id="fichaProducto" class="grid gap-8 s55:grid-cols-2">
        <div>
            <Galeria :producto="producto" />
        </div>

        <div>
            <h1 id="nombreProducto" class="text-2xl font-bold md:text-3xl lg:text-4xl">{{ producto.nombre }}</h1>

            <dl class="my-5">
                <div class="flex gap-3 border-b border-elite-border py-1.5 dark:border-elitenight-border">
                    <dt class="w-36 shrink-0 font-bold text-elite-dark dark:text-elitenight-dark">Código</dt>
                    <dd id="codigoProducto" class="m-0">{{ producto.id }}</dd>
                </div>
                <div class="flex gap-3 border-b border-elite-border py-1.5 dark:border-elitenight-border">
                    <dt class="w-36 shrink-0 font-bold text-elite-dark dark:text-elitenight-dark">Presentación</dt>
                    <dd id="presentacionProducto" class="m-0">{{ seleccion?.descripcion }}</dd>
                </div>
                <div class="flex gap-3 border-b border-elite-border py-1.5 dark:border-elitenight-border">
                    <dt class="w-36 shrink-0 font-bold text-elite-dark dark:text-elitenight-dark">Colores</dt>
                    <dd id="coloresProducto" class="m-0">{{ producto.colores.join(", ") }}</dd>
                </div>
                <!-- La marca es opcional por producto: la fila aparece solo si la tiene. -->
                <div
                    v-if="producto.marca"
                    class="flex gap-3 border-b border-elite-border py-1.5 dark:border-elitenight-border"
                >
                    <dt class="w-36 shrink-0 font-bold text-elite-dark dark:text-elitenight-dark">Marca</dt>
                    <dd id="marcaProducto" class="m-0">{{ producto.marca }}</dd>
                </div>
                <div class="flex gap-3 border-b border-elite-border py-1.5 dark:border-elitenight-border">
                    <dt class="w-36 shrink-0 font-bold text-elite-dark dark:text-elitenight-dark">Uso típico</dt>
                    <dd id="usoProducto" class="m-0">{{ producto.uso }}</dd>
                </div>
            </dl>

            <fieldset
                v-if="colores.length > 0 && !(colores.length === 1 && colores[0] == null)"
                id="selectorColor"
                class="mb-4 border-0 p-0"
            >
                <legend class="mb-2 font-bold">
                    Color: <span id="colorElegido" class="font-normal">{{ seleccion?.color ?? "" }}</span>
                </legend>
                <div id="opcionesColor" class="flex flex-wrap gap-2">
                    <OpcionChip
                        v-for="color in colores"
                        :key="String(color)"
                        nombre="color"
                        :valor="String(color)"
                        :etiqueta="color ?? 'Único'"
                        :detalle="p.sumaDisponible(p.delColor(color)) === 0 ? '(agotado)' : ''"
                        :agotada="p.sumaDisponible(p.delColor(color)) === 0"
                        :color="color"
                        :marcada="seleccion?.color === color"
                        @elegir="p.elegirColor(color)"
                    />
                </div>
            </fieldset>

            <!-- Tallas (suelas, plantillas): cada color × talla es una variante
                 con su propio stock, y el selector se arma desde el atributo
                 Talla de la base, igual que el de color. -->
            <fieldset v-if="conTallas" id="selectorTalla" class="mb-4 border-0 p-0">
                <legend class="mb-2 font-bold">
                    Talla: <span class="font-normal">{{ p.tallaDe(seleccion) ?? "" }}</span>
                </legend>
                <div id="opcionesTalla" class="flex flex-wrap gap-2">
                    <OpcionChip
                        v-for="talla in p.tallasDe(seleccion?.color)"
                        :key="talla"
                        nombre="talla"
                        :valor="talla"
                        :etiqueta="talla"
                        :detalle="
                            p.sumaDisponible(
                                presentaciones.filter((x) => x.color === seleccion?.color && p.tallaDe(x) === talla)
                            ) === 0
                                ? '(agotada)'
                                : ''
                        "
                        :agotada="
                            p.sumaDisponible(
                                presentaciones.filter((x) => x.color === seleccion?.color && p.tallaDe(x) === talla)
                            ) === 0
                        "
                        :marcada="p.tallaDe(seleccion) === talla"
                        @elegir="p.elegirTalla(talla)"
                    />
                </div>
            </fieldset>

            <fieldset
                v-if="!porPieza && presentacionesDelColor().length >= 2"
                id="selectorPresentacion"
                class="mb-4 border-0 p-0"
            >
                <legend class="mb-2 font-bold">
                    Presentación: <span id="presentacionElegida" class="font-normal">{{ seleccion?.descripcion }}</span>
                </legend>
                <div id="opcionesPresentacion" class="flex flex-wrap gap-2">
                    <OpcionChip
                        v-for="pres in presentacionesDelColor()"
                        :key="pres.id"
                        nombre="presentacion"
                        :valor="String(pres.id)"
                        :etiqueta="pres.descripcion"
                        :detalle="`$${pres.precio.toFixed(2)}${pres.disponible === 0 ? ' · agotado' : ''}`"
                        :agotada="pres.disponible === 0"
                        :marcada="seleccion?.id === pres.id"
                        @elegir="p.elegir(pres)"
                    />
                </div>
            </fieldset>

            <!-- Cuero por pieza: el modo de compra decide la forma de venta y la
                 cantidad, así que reemplaza al selector de presentación. -->
            <template v-if="porPieza">
                <fieldset id="selectorModoPieza" class="mb-4 border-0 p-0">
                    <legend class="mb-2 font-bold">¿Cómo lo quieres?</legend>
                    <div class="flex flex-wrap gap-2">
                        <OpcionChip
                            v-for="[valor, etiqueta] in [
                                ['banda', 'Banda entera'],
                                ['media', 'Media banda'],
                                ['pies', `Por ${unidadCorta}`],
                            ]"
                            :key="valor"
                            nombre="modoPieza"
                            :valor="valor"
                            :etiqueta="etiqueta"
                            :marcada="modoPieza === valor"
                            @elegir="p.elegirModo(valor)"
                        />
                    </div>
                </fieldset>

                <fieldset v-show="modoPieza !== 'pies' && piezas.length > 0" id="selectorBanda" class="mb-4 border-0 p-0">
                    <legend class="mb-2 font-bold">Bandas disponibles ({{ unidadCorta }} de cada una)</legend>
                    <div id="opcionesBanda" class="flex flex-wrap gap-2">
                        <OpcionChip
                            v-for="pieza in piezas"
                            :key="pieza.idLote"
                            nombre="bandaPieza"
                            :valor="pieza.codigo ?? p.formato(pieza.saldo)"
                            :etiqueta="`${p.formato(pieza.saldo)} ${unidadCorta}`"
                            :marcada="pieza.idLote === bandaElegida?.idLote"
                            @elegir="p.elegirBanda(pieza)"
                        />
                    </div>
                </fieldset>
            </template>

            <CalculadoraCortes
                v-if="producto.cortesEstandar"
                :presentaciones="presentaciones"
                :color="seleccion?.color"
                :unidad="unidadCorta"
                @agregar="(lineas, descripcion) => p.agregarLineas(lineas, descripcion)"
            />

            <p id="precioProducto" class="mb-0 text-xl font-bold text-elite-cuero dark:text-elitenight-cuero">
                {{ porPieza ? `$${seleccion?.precio.toFixed(2)} / ${unidadCorta}` : `$${seleccion?.precio.toFixed(2)}` }}
            </p>
            <p v-if="seleccion?.precioSinOferta" id="ofertaProducto" class="mb-0 text-sm">
                Antes ${{ seleccion.precioSinOferta.toFixed(2) }} · {{ seleccion.oferta.porcentaje }} % de descuento por
                oferta
            </p>
            <p id="notaPrecio" class="mb-4 text-sm">
                {{
                    porPieza
                        ? `Precio por ${unidadCorta}, IVA incluido. El valor final se confirma en la cotización.`
                        : "Precio por unidad, IVA incluido. El valor final se confirma en la cotización."
                }}
            </p>

            <!-- El descuento por volumen lo calcula y aplica la base al crear el
                 pedido, sumando todas las tallas y colores; aquí solo se anuncia. -->
            <p
                v-if="producto.descuentosVolumen?.length > 0"
                id="avisoVolumen"
                class="mb-4 rounded-lg border border-elite-border bg-elite-tint px-3 py-2 text-sm dark:border-elitenight-border dark:bg-elitenight-tint"
            >
                <strong>Descuento por volumen: </strong>{{
                    producto.descuentosVolumen
                        .map((r) => `${r.porcentaje} % desde ${r.desde} ${plural(String(r.unidad ?? "unidad").toLowerCase())}`)
                        .join(" · ")
                }}, sumando todas las tallas y colores. Se aplica solo en tu lista.
            </p>

            <p
                id="estadoStock"
                class="mb-3 font-semibold empty:hidden"
                :class="TONOS[estadoStock.tono]"
                role="status"
                aria-live="polite"
            >
                {{ estadoStock.texto }}
            </p>

            <p v-if="porPieza" id="notaPieza" class="mb-3 text-sm empty:hidden">{{ notaPieza }}</p>

            <div class="mb-3 flex flex-wrap items-center gap-3">
                <div class="flex items-stretch" role="group" aria-label="Cantidad">
                    <button
                        id="botonRestarCantidad"
                        type="button"
                        class="min-h-11 min-w-11 rounded-l-lg border-2 border-r-0 border-elite-borderstrong bg-white text-xl font-bold text-elite-ink dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text"
                        :aria-label="`Restar ${unidadPaso()}`"
                        :disabled="cantidadBloqueada"
                        @click="p.restar"
                    >
                        <span aria-hidden="true">−</span>
                    </button>
                    <input
                        id="cantidadProducto"
                        v-model="cantidadTexto"
                        class="min-h-11 w-16 border-2 border-elite-borderstrong px-2 text-center text-elite-text focus-visible:border-elite-dark dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text dark:focus-visible:border-elitenight-dark"
                        type="number"
                        name="cantidad"
                        :min="minimo"
                        :max="quedan === null ? null : Math.max(1, quedan)"
                        :step="paso"
                        :disabled="cantidadBloqueada"
                        aria-label="Cantidad"
                        @change="p.normalizarCantidad"
                    />
                    <button
                        id="botonSumarCantidad"
                        type="button"
                        class="min-h-11 min-w-11 rounded-r-lg border-2 border-l-0 border-elite-borderstrong bg-white text-xl font-bold text-elite-ink dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text"
                        :aria-label="`Sumar ${unidadPaso()}`"
                        :disabled="noPuedeSumar"
                        @click="p.sumar"
                    >
                        <span aria-hidden="true">+</span>
                    </button>
                </div>

                <button
                    id="botonAgregarCarrito"
                    type="button"
                    class="add-carrito inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-6 font-bold no-underline transition-colors disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:brightness-100"
                    :class="
                        confirmado
                            ? 'bg-elite-lime text-elite-ink'
                            : 'bg-accion text-accion-texto hover:brightness-90 active:brightness-75 dark:bg-accion-noche dark:text-accion-nochetexto'
                    "
                    :disabled="quedan === 0"
                    @click="p.agregar"
                >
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
                    <span class="texto-boton-carrito">{{ textoBoton }}</span>
                </button>
            </div>

            <p
                id="estadoCarritoProducto"
                class="mb-3 text-sm empty:hidden"
                :class="aviso.esError ? 'text-error dark:text-error-dark' : 'text-elite-dark dark:text-elitenight-dark'"
                role="status"
                aria-live="polite"
            >
                {{ aviso.texto }}
            </p>

            <div class="flex flex-wrap gap-3">
                <a
                    id="enlaceWhatsApp"
                    class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-elite-lime px-6 py-2.5 font-bold text-elite-ink no-underline transition hover:brightness-90 active:brightness-75"
                    :href="enlaceWhatsApp"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    Cotizar por WhatsApp <span class="sr-only">(se abre en una pestaña nueva)</span>
                </a>
                <a
                    id="enlaceCorreo"
                    class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-elite-borderstrong bg-white px-6 py-2.5 font-bold text-elite-ink no-underline transition-colors hover:bg-elite-tint dark:border-elitenight-border dark:bg-elitenight-bg dark:text-elitenight-text dark:hover:bg-elitenight-tint"
                    :href="enlaceCorreo"
                    >Cotizar por correo</a
                >
            </div>

            <Combos :codigo-producto="producto.id" :color-en-ficha="seleccion?.color" />
        </div>
    </article>

    <p v-if="noExiste" id="errorProducto" class="mt-5" role="alert">
        No encontramos ese producto. Puede haber cambiado de código o haber sido retirado del catálogo.
        <a href="catalogo.html">Volver al catálogo</a>.
    </p>

    <section v-if="relacionados.length > 0" id="seccionRelacionados" class="mt-14" aria-labelledby="tituloRelacionados">
        <h2 id="tituloRelacionados" class="mb-8 text-2xl font-bold md:text-3xl">Productos relacionados</h2>
        <ul id="rejillaRelacionados" class="grid grid-cols-1 gap-5 s30:grid-cols-2 s60:grid-cols-3">
            <li v-for="otro in relacionados" :key="otro.id">
                <article
                    class="relative flex h-full flex-col overflow-hidden rounded-lg border border-elite-border bg-white shadow-[0_1px_3px_rgba(26,26,26,0.12)] dark:border-elitenight-border dark:bg-elitenight-bg"
                >
                    <figure class="m-0 bg-elite-tint dark:bg-elitenight-tint">
                        <img
                            class="aspect-[4/3] w-full object-cover"
                            :src="otro.imagen"
                            :srcset="otro.srcset ?? otro.imagen"
                            sizes="(min-width: 60em) 22rem, (min-width: 30em) 50vw, 100vw"
                            :alt="otro.alt"
                            width="400"
                            height="300"
                            loading="lazy"
                        />
                        <figcaption class="sr-only">{{ otro.nombre }}</figcaption>
                    </figure>
                    <div class="flex flex-1 flex-col gap-1.5 p-5">
                        <h3 class="mb-0 text-base font-semibold">
                            <a
                                class="text-elite-dark no-underline after:absolute after:inset-0 after:content-[''] dark:text-elitenight-dark"
                                :href="`producto.html?id=${encodeURIComponent(otro.id)}`"
                                >{{ otro.nombre }}</a
                            >
                        </h3>
                        <p class="m-0 text-sm text-elite-text dark:text-elitenight-text">
                            {{ otro.id }} · {{ otro.presentacion }}
                        </p>
                    </div>
                </article>
            </li>
        </ul>
    </section>

    <DialogoBanda v-if="propuesta" :propuesta="propuesta" @responder="p.responderPropuesta" />
</template>
