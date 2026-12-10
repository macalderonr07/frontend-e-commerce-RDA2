// js/vue/producto-acciones.js
// CONTROLADOR de la ficha de producto. Junta el modelo (catalogo, carrito) con
// el dominio (js/vue/producto/*.js) y expone estado y acciones a la vista.
//
// Las reglas que calculan NO están aquí: están en producto/piezas.js y
// producto/cortes.js, con pruebas unitarias. Aquí vive la ORQUESTACIÓN, que es
// otra cosa: qué se elige al entrar, qué pasa al cambiar de color, en qué orden
// se le pregunta al cliente antes de agregar.
import { computed, reactive, ref } from "vue";
import { carrito as modeloCarrito } from "../models/carrito.js";
import { catalogo } from "../models/catalogo.js";
import {
    bandasQueAlcanzan,
    cantidadSegunModo,
    cantidadValida,
    convieneBanda,
    enCarritoPorPresentacion,
    pasoDe,
    piezasDisponibles,
    presentacionSegunModo,
    restante,
    sumaDisponible,
    tallaDe,
    tallasDe,
    usadoPorPieza,
} from "./producto/piezas.js";

export function usarProducto() {
    const producto = ref(null);
    const todos = ref([]);
    const empresa = ref({});
    const cargando = ref(true);
    const noExiste = ref(false);

    const seleccion = ref(null);
    const cantidadTexto = ref("1");
    const modoPieza = ref("banda"); // "banda" (entera) | "media" | "pies"
    const bandaElegida = ref(null);
    const enCarrito = ref(new Map());
    const usado = ref(new Map());
    const confirmado = ref(false);
    const aviso = reactive({ texto: "", esError: false });
    // Diálogo de "¿mejor la banda completa?": la vista lo pinta cuando hay
    // propuesta, y resuelve la promesa que dejó la acción de agregar.
    const propuesta = ref(null);
    let resolverPropuesta = null;
    let temporizador = null;

    const presentaciones = computed(() => producto.value?.presentaciones ?? []);
    const colores = computed(() => [...new Set(presentaciones.value.map((p) => p.color))]);
    const conTallas = computed(() => presentaciones.value.some((p) => tallaDe(p)));
    const porPieza = computed(() => Boolean(producto.value?.porPieza && producto.value?.piezas));

    const unidadCorta = computed(() =>
        producto.value?.unidad?.codigo === "pie2" ? "pie²" : (producto.value?.unidad?.nombre ?? "unidades")
    );
    const esBanda = (pres) => /precio banda/i.test(pres.descripcion);
    const delColor = (color) => presentaciones.value.filter((p) => p.color === color);
    const presDetalDe = (color) => delColor(color).find((p) => !esBanda(p));
    const presBandaDe = (color) => delColor(color).find(esBanda);

    const piezas = computed(() =>
        porPieza.value && seleccion.value ? piezasDisponibles(producto.value, seleccion.value, usado.value) : []
    );

    const paso = computed(() => pasoDe(seleccion.value));
    const minimo = computed(() => seleccion.value?.cantidadMinima ?? 1);
    const cantidad = computed(() => cantidadValida(cantidadTexto.value, { paso: paso.value, minimo: minimo.value }));

    const quedan = computed(() =>
        seleccion.value
            ? restante({
                  pres: seleccion.value,
                  porPieza: porPieza.value,
                  piezas: piezas.value,
                  enCarrito: enCarrito.value,
              })
            : null
    );

    const formato = (n) => String(Math.round(n * 100) / 100);
    const dinero = (n) => `$${n.toFixed(2)}`;

    // ------------------------------------------------------------ selección
    /**
     * Elegir una presentación. Por pieza, el modo de compra puede CAMBIARLA
     * (detal o precio banda) y fijar la cantidad desde la banda elegida: por eso
     * esto no es un simple asignar.
     */
    function elegir(pres) {
        seleccion.value = pres;
        if (!porPieza.value) return;

        if (modoPieza.value === "pies") {
            seleccion.value = presDetalDe(pres.color) ?? pres;
            return;
        }
        const disponibles = piezasDisponibles(producto.value, seleccion.value, usado.value);
        bandaElegida.value =
            disponibles.find((p) => p.idLote === bandaElegida.value?.idLote) ??
            disponibles[disponibles.length - 1] ??
            null;
        const saldo = bandaElegida.value?.saldo ?? 0;
        const detal = presDetalDe(pres.color);
        const cuanto = cantidadSegunModo({ modo: modoPieza.value, saldo, paso: detal?.incremento ?? 0.01 });
        seleccion.value = presentacionSegunModo({
            modo: modoPieza.value,
            cantidad: cuanto ?? 0,
            banda: presBandaDe(pres.color),
            detal,
            actual: pres,
        });
        if (cuanto > 0) cantidadTexto.value = formato(cuanto);
    }

    function elegirColor(color) {
        // Al cambiar de color se mantiene la misma forma de venta (y la misma
        // talla) si existe: cambiar de color no debería reiniciar la elección.
        const mismas = delColor(color);
        const igual = mismas.find(
            (p) => p.descripcion === seleccion.value?.descripcion && (!conTallas.value || tallaDe(p) === tallaDe(seleccion.value))
        );
        elegir(igual ?? mismas.find((p) => p.disponible !== 0) ?? mismas[0]);
    }

    function elegirTalla(talla) {
        const deLaTalla = presentaciones.value.filter(
            (p) => p.color === seleccion.value?.color && tallaDe(p) === talla
        );
        elegir(deLaTalla.find((p) => p.disponible !== 0) ?? deLaTalla[0]);
    }

    function elegirModo(modo) {
        modoPieza.value = modo;
        // Al pasar a pie² se arranca en el mínimo del precio al detal (1), no en
        // el del precio banda, que sería un salto inexplicable.
        if (modo === "pies") cantidadTexto.value = String(presDetalDe(seleccion.value?.color)?.cantidadMinima ?? 1);
        elegir(seleccion.value);
    }

    function elegirBanda(pieza) {
        bandaElegida.value = pieza;
        elegir(seleccion.value);
    }

    // ------------------------------------------------------------ cantidad
    // Los botones suben y bajan de a un incremento; si se admite cualquier
    // decimal (el cuero, incremento 0.01), van de a 1 y el decimal se escribe a
    // mano: con +0.01 por clic nadie llegaría a 12 pie².
    const pasoBoton = computed(() => (paso.value < 0.1 ? 1 : paso.value));
    const redondear3 = (n) => Math.round(n * 1000) / 1000;

    const restar = () => {
        cantidadTexto.value = String(Math.max(minimo.value, redondear3(cantidad.value - pasoBoton.value)));
    };
    const sumar = () => {
        const siguiente = redondear3(cantidad.value + pasoBoton.value);
        cantidadTexto.value = String(quedan.value === null ? siguiente : Math.min(quedan.value, siguiente));
    };
    const normalizarCantidad = () => {
        cantidadTexto.value = String(cantidad.value);
    };

    const cantidadBloqueada = computed(() => quedan.value === 0 || (porPieza.value && modoPieza.value !== "pies"));
    const noPuedeSumar = computed(() => cantidadBloqueada.value || (quedan.value !== null && cantidad.value >= quedan.value));

    // ------------------------------------------------------------ textos
    const estadoStock = computed(() => {
        const pres = seleccion.value;
        if (!pres || quedan.value === null) return { texto: "", tono: "normal" };
        const enLista = enCarrito.value.get(String(pres.id)) ?? 0;
        if (pres.disponible === 0) {
            return { texto: pres.color ? `Agotado en color ${pres.color}.` : "Agotado.", tono: "error" };
        }
        if (quedan.value === 0) {
            return {
                texto: porPieza.value
                    ? `Ya tienes en tu lista los ${formato(pres.disponible)} ${unidadCorta.value} que se pueden pedir de una pieza.`
                    : `Ya tienes en tu lista las ${pres.disponible} unidades disponibles.`,
                tono: "aviso",
            };
        }
        if (porPieza.value) {
            const total = piezas.value.reduce((suma, p) => suma + p.saldo, 0);
            const base = `${piezas.value.length} ${piezas.value.length === 1 ? "banda" : "bandas"} en stock · ${formato(total)} ${unidadCorta.value} en total.`;
            return {
                texto: enLista > 0 ? `${base} (${formato(enLista)} ${unidadCorta.value} ya en tu lista)` : base,
                tono: piezas.value.length <= 3 ? "aviso" : "normal",
            };
        }
        const pocas = pres.disponible <= 5;
        const base = pocas ? `¡Solo quedan ${pres.disponible}!` : `En stock: ${pres.disponible} disponibles.`;
        return { texto: enLista > 0 ? `${base} (${enLista} ya en tu lista)` : base, tono: pocas ? "aviso" : "normal" };
    });

    const textoBoton = computed(() => {
        if (confirmado.value) return "✓ Agregado";
        if (seleccion.value?.disponible === 0) return "Agotado";
        if (quedan.value === 0) return "Ya está todo en tu lista";
        return "Agregar a la cotización";
    });

    /** La nota del módulo de piezas: qué banda se va a cortar y cuánto queda. */
    const notaPieza = computed(() => {
        if (!porPieza.value || !seleccion.value) return "";
        const total = ` Total aprox.: ${dinero(cantidad.value * seleccion.value.precio)}.`;
        if (modoPieza.value === "pies") {
            const pieza = piezas.value.find((p) => p.saldo >= cantidad.value);
            if (pieza) {
                return (
                    `Tu corte de ${formato(cantidad.value)} ${unidadCorta.value} sale de la banda más pequeña que alcanza ` +
                    `(${formato(pieza.saldo)} ${unidadCorta.value}; quedarían ${formato(pieza.saldo - cantidad.value)}).` +
                    total
                );
            }
            if (piezas.value.length > 0) {
                const mayor = piezas.value.reduce((a, b) => (b.saldo > a.saldo ? b : a));
                return (
                    `Ninguna banda alcanza para ${formato(cantidad.value)} ${unidadCorta.value}: la mayor tiene ` +
                    `${formato(mayor.saldo)} (los retazos de piezas distintas no se juntan).`
                );
            }
            return "";
        }
        if (!bandaElegida.value) return "";
        if (modoPieza.value === "banda") {
            return `Banda completa de ${formato(bandaElegida.value.saldo)} ${unidadCorta.value} a precio banda.${total}`;
        }
        return (
            `Media banda: ${formato(cantidad.value)} ${unidadCorta.value} de la banda de ` +
            `${formato(bandaElegida.value.saldo)} ${unidadCorta.value}` +
            (esBanda(seleccion.value) ? " a precio banda." : " (va al detal: no llega al mínimo del precio banda).") +
            total
        );
    });

    const variante = computed(() => {
        const pres = seleccion.value;
        if (!pres) return "";
        const detalle = [pres.color, tallaDe(pres) ? `talla ${tallaDe(pres)}` : null].filter(Boolean).join(", ");
        return detalle ? ` (${detalle})` : "";
    });

    const enlaceWhatsApp = computed(() => {
        const pres = seleccion.value;
        if (!pres || !empresa.value.telefono) return "#";
        const texto = `Hola, quiero cotizar el producto ${producto.value.id} - ${producto.value.nombre}${variante.value}, ${pres.descripcion}.`;
        return `https://wa.me/${empresa.value.telefono.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`;
    });

    const enlaceCorreo = computed(() => {
        const pres = seleccion.value;
        if (!pres || !empresa.value.correo) return "#";
        const asunto = encodeURIComponent(`Cotización ${producto.value.id} — ${producto.value.nombre}${variante.value}`);
        const cuerpo = encodeURIComponent(
            `Hola,\n\nQuisiera solicitar una cotización para:\n\nProducto: ${producto.value.nombre}\nCódigo: ${producto.value.id}\n` +
                `${pres.color ? `Color: ${pres.color}\n` : ""}${tallaDe(pres) ? `Talla: ${tallaDe(pres)}\n` : ""}` +
                `Presentación: ${pres.descripcion}\n\nGracias.`
        );
        return `mailto:${empresa.value.correo}?subject=${asunto}&body=${cuerpo}`;
    });

    const relacionados = computed(() =>
        todos.value.filter((p) => p.categoria === producto.value?.categoria && p.id !== producto.value?.id).slice(0, 3)
    );

    // ------------------------------------------------------------ agregar
    function anunciar(texto, esError = false) {
        aviso.texto = texto;
        aviso.esError = esError;
    }

    function leerCarrito(datos) {
        enCarrito.value = enCarritoPorPresentacion(datos.items);
        usado.value = usadoPorPieza(datos.items, presentaciones.value);
    }

    /**
     * Antes de agregar un corte por pies: si ya ocupa casi toda una banda,
     * conviene llevarla completa. Se evalúan de MENOR a mayor, que es el orden
     * en que la base las despacha, y si el cliente dice no se prueba la
     * siguiente.
     */
    function recomendarBanda(cuanto) {
        if (!porPieza.value || modoPieza.value !== "pies") return Promise.resolve(null);
        const presBanda = presBandaDe(seleccion.value.color);
        if (!presBanda) return Promise.resolve(null);
        const alcanzan = bandasQueAlcanzan(piezas.value, cuanto);
        const detal = seleccion.value;

        return new Promise((resolver) => {
            const evaluar = (i) => {
                if (i >= alcanzan.length) return resolver(null);
                const pieza = alcanzan[i];
                if (!convieneBanda({ cantidad: cuanto, saldo: pieza.saldo })) return resolver(null);
                propuesta.value = { pieza, cantidad: cuanto, detal, presBanda, unidad: unidadCorta.value };
                resolverPropuesta = (acepta) => {
                    propuesta.value = null;
                    resolverPropuesta = null;
                    if (acepta) resolver({ pieza, pres: presBanda });
                    else evaluar(i + 1);
                };
            };
            evaluar(0);
        });
    }

    const responderPropuesta = (acepta) => resolverPropuesta?.(acepta);

    async function agregar() {
        const pedida = cantidad.value;
        normalizarCantidad();
        const mejor = await recomendarBanda(pedida);
        const pres = mejor ? mejor.pres : seleccion.value;
        const cuanto = mejor ? mejor.pieza.saldo : pedida;
        // En banda entera o media banda se manda la banda elegida, que queda
        // reservada en el pedido. Por pie², la base toma la más pequeña libre
        // que alcance.
        const pieza = mejor
            ? mejor.pieza.idLote
            : porPieza.value && modoPieza.value !== "pies"
              ? (bandaElegida.value?.idLote ?? null)
              : null;

        try {
            await modeloCarrito.agregar(pres.id, cuanto, pieza);
            const detalle = [pres.color, tallaDe(pres) ? `talla ${tallaDe(pres)}` : null].filter(Boolean).join(", ");
            const suf = detalle ? ` (${detalle})` : "";
            anunciar(
                porPieza.value
                    ? `Se agregó ${formato(cuanto)} ${unidadCorta.value} de ${producto.value.nombre}${suf}` +
                          `${mejor ? " (banda completa a precio banda)" : ""} a tu lista de cotización.`
                    : `Se agregó ${cuanto} × ${producto.value.nombre}${suf} a tu lista de cotización.`
            );
            if (!porPieza.value) cantidadTexto.value = "1";
            confirmado.value = true;
            window.clearTimeout(temporizador);
            temporizador = window.setTimeout(() => {
                confirmado.value = false;
            }, 1400);
        } catch (error) {
            anunciar(error.mensaje ?? "No se pudo agregar a la lista.", true);
            // Las existencias pudieron cambiar: se vuelve a leer la lista.
            modeloCarrito.obtener().then(leerCarrito).catch(() => {});
        }
    }

    async function agregarLineas(lineas, descripcion) {
        try {
            // En orden: si una falla, las anteriores ya quedaron y el mensaje lo dice.
            for (const { pres, cantidad: cuanto } of lineas) await modeloCarrito.agregar(pres.id, cuanto);
            anunciar(`Se agregó ${descripcion} de ${producto.value.nombre} (${seleccion.value.color}) a tu lista de cotización.`);
        } catch (error) {
            anunciar(error.mensaje ?? "No se pudo agregar a la lista.", true);
        }
    }

    // ------------------------------------------------------------ carga
    /**
     * Título, descripción y miga de pan. Son metadatos de la PÁGINA, no marcado
     * de un componente, así que se escriben desde aquí a propósito.
     */
    function ponerTitulos(p) {
        document.title = `${p.nombre} — Comercial Elite`;
        document
            .getElementById("descripcionPagina")
            ?.setAttribute("content", `${p.nombre}: ${p.presentacion}. ${p.uso}.`);
        const miga = document.getElementById("migaProducto");
        if (miga) miga.textContent = p.nombre;
    }

    async function cargar() {
        const id = new URLSearchParams(window.location.search).get("id");
        if (!id) {
            noExiste.value = true;
            cargando.value = false;
            return;
        }
        try {
            const [datos, listaCarrito] = await Promise.all([
                catalogo.cargar(),
                modeloCarrito.obtener().catch(() => ({ items: [] })),
            ]);
            let encontrado = datos.productos.find((p) => p.id === id);
            if (!encontrado) {
                noExiste.value = true;
                return;
            }
            // Venta por pieza: el detalle trae las bandas físicas, que el listado
            // no incluye. Si falla, la ficha sigue sin el módulo de piezas.
            if (encontrado.porPieza && !encontrado.piezas) {
                try {
                    encontrado = (await catalogo.detalle(id)) ?? encontrado;
                } catch {
                    /* ficha normal sin piezas */
                }
            }
            producto.value = encontrado;
            todos.value = datos.productos;
            empresa.value = datos.empresa ?? {};
            ponerTitulos(encontrado);
            leerCarrito(listaCarrito);

            // Selección inicial: el color de la URL (?color=) o la primera opción
            // con stock.
            const pedido = new URLSearchParams(window.location.search).get("color");
            elegir(
                presentaciones.value.find((p) => p.color === pedido) ??
                    presentaciones.value.find((p) => p.disponible !== 0) ??
                    presentaciones.value[0]
            );

            // Si la lista cambia (otra pestaña, o el propio agregado) se recalcula
            // lo que queda. Por pieza, además, la banda tomada sale de las
            // opciones: se vuelve a elegir.
            document.addEventListener("ce:carrito-actualizado", (evento) => {
                leerCarrito(evento.detail);
                if (porPieza.value) elegir(seleccion.value);
            });
        } catch (error) {
            console.error("No se pudo cargar la ficha de producto:", error);
            noExiste.value = true;
        } finally {
            cargando.value = false;
        }
    }

    return {
        producto,
        empresa,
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
        cantidad,
        paso,
        minimo,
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
        tallasDe: (color) => tallasDe(presentaciones.value, color),
        tallaDe,
        sumaDisponible,
        delColor,
        esBanda,
        formato,
        dinero,
        elegir,
        elegirColor,
        elegirTalla,
        elegirModo,
        elegirBanda,
        restar,
        sumar,
        normalizarCantidad,
        agregar,
        agregarLineas,
        responderPropuesta,
        cargar,
    };
}
