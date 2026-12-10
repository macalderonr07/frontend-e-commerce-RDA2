// js/vue/carrito-acciones.js
// CONTROLADOR de la lista de cotización y su checkout.
//
// Lo delicado de esta pantalla no es pintar: es QUÉ se guarda, DÓNDE y CON QUÉ
// PERMISO, y qué pasa cuando el sitio no puede saber si el mensaje salió.
//
//  - el nombre de quien cotiza vive en sessionStorage (es de esta visita);
//  - el correo, el teléfono y los apellidos solo se guardan si la persona marcó
//    la casilla (auditoría IHC, H9: nada de datos personales sin permiso), y hay
//    un botón para borrarlos;
//  - el historial de cotizaciones vive en IndexedDB, en este navegador;
//  - y lo más importante: al enviar por WhatsApp o correo el sitio NO sabe si el
//    mensaje salió, así que NO vacía la lista: pregunta (H2). La lista se vacía
//    recién cuando la persona confirma.
import { computed, reactive, ref } from "vue";
import { almacen } from "../core/almacen.js";
import { errorDe, resumirCampos, validacion } from "../core/validacion.js";
import { carrito as modeloCarrito } from "../models/carrito.js";
import { catalogo } from "../models/catalogo.js";

/** Una línea pide más de lo que hay (otro cliente compró, o se ajustó el stock). */
export const excedeStock = (item) => item.stock != null && item.cantidad > item.stock;

/** Líneas que no se pueden atender: retiradas del catálogo, agotadas o con exceso. */
export const lineasConProblemas = (items) =>
    items.filter((item) => !item.publicada || item.stock === 0 || excedeStock(item));

export function usarCarrito() {
    const lista = ref({ items: [], total: 0, totalUnidades: 0, ahorro: 0 });
    const empresa = ref(null);
    const historial = ref([]);
    const errorHistorial = ref("");
    const avisoAlmacen = ref("");
    const estadoHistorial = ref("");
    const ultimaActualizacion = ref("");
    const envioPendiente = ref(null);
    const estado = reactive({ texto: "", esError: false, visible: false });

    // Datos del formulario y sus errores por campo.
    const datos = reactive({ nombre: "", apellidos: "", correo: "", telefono: "", mensaje: "", recordar: false });
    const errores = reactive({ nombre: "", apellidos: "", correo: "", telefono: "" });
    const hayGuardado = ref(false);

    const ETIQUETAS = {
        nombre: "Nombre o empresa que cotiza",
        apellidos: "Apellidos",
        correo: "Correo electrónico",
        telefono: "Teléfono",
    };

    const moneda = (valor) => `$${valor.toFixed(2)}`;
    const vacia = computed(() => lista.value.items.length === 0);
    const resumenUnidades = computed(() =>
        lista.value.totalUnidades === 1 ? "1 producto" : `${lista.value.totalUnidades} productos`
    );

    function avisar(mensaje) {
        avisoAlmacen.value = mensaje ?? "";
    }

    function mostrarEstado(texto, esError) {
        estado.texto = texto;
        estado.esError = esError;
        estado.visible = true;
    }

    // ------------------------------------------------------- líneas
    async function cambiarCantidad(item, cantidad) {
        try {
            await modeloCarrito.cambiarCantidad(item.idPresentacion, cantidad, item.pieza);
            avisar("");
        } catch (error) {
            avisar(error.mensaje ?? "No se pudo actualizar la lista.");
        }
    }

    async function quitar(item) {
        try {
            await modeloCarrito.quitar(item.idPresentacion, item.pieza);
            avisar("");
        } catch (error) {
            avisar(error.mensaje ?? "No se pudo actualizar la lista.");
        }
    }

    async function vaciar() {
        // Vaciar es destructivo y no tiene deshacer: se pregunta.
        if (!window.confirm("¿Vaciar toda la lista de cotización?")) return;
        try {
            await modeloCarrito.vaciar();
            avisar("");
        } catch (error) {
            avisar(error.mensaje ?? "No se pudo vaciar la lista.");
        }
    }

    // ------------------------------------------------------- historial
    function fechaLarga(iso) {
        return new Date(iso).toLocaleString("es-EC", { dateStyle: "medium", timeStyle: "short" });
    }

    async function cargarHistorial() {
        try {
            historial.value = await almacen.pedidos.listar();
            errorHistorial.value = "";
        } catch (error) {
            historial.value = [];
            errorHistorial.value = error.mensaje ?? "No se pudo cargar el historial de pedidos en este navegador.";
        }
    }

    async function volverAPedir(pedido) {
        // Las cotizaciones guardadas antes de las presentaciones solo tienen el
        // código del producto: sin base sirven (se toma su primer color), con
        // base no, porque no dicen qué color era.
        const idDe = (item) => item.idPresentacion ?? (modeloCarrito.usaBaseDeDatos ? null : item.id);
        const vigentes = pedido.items.filter((item) => idDe(item) != null);
        const retirados = pedido.items.length - vigentes.length;
        if (vigentes.length === 0) {
            estadoHistorial.value = "Esa cotización es de una versión anterior de la tienda: arma la lista desde el catálogo.";
            return;
        }
        try {
            // La base valida existencias: si algo ya no alcanza, avisa y no cambia nada.
            await modeloCarrito.agregarVarios(vigentes.map((item) => ({ idPresentacion: idDe(item), cantidad: item.cantidad })));
            const agregados = vigentes.length === 1 ? "1 producto" : `${vigentes.length} productos`;
            const nota = retirados > 0 ? ` (${retirados} no se pudieron reponer)` : "";
            estadoHistorial.value = `Se agregaron ${agregados} a tu lista de cotización${nota}.`;
            avisar("");
        } catch (error) {
            estadoHistorial.value = `No se pudo volver a pedir: ${error.mensaje ?? "intenta de nuevo."}`;
        }
    }

    // ------------------------------------------------------- checkout
    function validar(campo) {
        errores[campo] = errorDe(campo, datos[campo]) ?? "";
        return !errores[campo];
    }

    function validarTodo() {
        return ["nombre", "apellidos", "correo", "telefono"].filter((campo) => !validar(campo));
    }

    function mensajeDelPedido(nombre, datosLista, numeroCotizacion = null) {
        const lineas = datosLista.items.map((item) => {
            const color = item.color ? `, color ${item.color}` : "";
            return `${item.nombre} (${item.codigo}${color}) — ${item.presentacion} x${item.cantidad} — ${moneda(item.subtotal)}`;
        });
        const encabezado = numeroCotizacion
            ? `Cotización ${numeroCotizacion} — Comercial Elite`
            : "Cotización Comercial Elite";
        const ahorro = datosLista.ahorro > 0 ? `\nIncluye descuento por volumen: -${moneda(datosLista.ahorro)}` : "";
        const nota = datos.mensaje.trim();
        return (
            `${encabezado}\nSolicitada por: ${nombre}\n\n${lineas.join("\n")}\n\n` +
            `Total referencial (IVA incluido): ${moneda(datosLista.total)}${ahorro}` +
            (nota ? `\n\nMensaje: ${nota}` : "")
        );
    }

    const itemsParaGuardar = (datosLista) =>
        datosLista.items.map((item) => ({
            idPresentacion: item.idPresentacion,
            id: item.codigo,
            nombre: item.nombre,
            color: item.color,
            presentacion: item.presentacion,
            cantidad: item.cantidad,
            precio: item.precioUnitario,
            subtotal: item.subtotal,
        }));

    function abrirMedio(medio, mensaje, asunto) {
        if (medio === "whatsapp") {
            const numero = empresa.value.telefono.replace(/\D/g, "");
            window.open(`https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`, "_blank", "noopener");
            return;
        }
        window.location.href = `mailto:${empresa.value.correo}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(mensaje)}`;
    }

    /**
     * Con base: el pedido se registra DE VERDAD (el carrito se convierte en una
     * cotización con el precio y la oferta vigentes que fija la base) y recién
     * después se abre WhatsApp o el correo. Aquí no hace falta la pregunta en dos
     * pasos: la fuente de verdad es la base, no el mensaje.
     */
    async function confirmarEnBase(medio, datosLista) {
        const telefono = validacion.normalizarTelefono(datos.telefono.trim());
        const guardados = itemsParaGuardar(datosLista);

        // El nombre guardado es SOLO el del campo nombre: si se guardara "nombre
        // apellidos", al volver se precargaría el apellido dentro del campo de
        // nombre.
        almacen.sesionCliente.guardarNombre(datos.nombre.trim()).catch(() => {});
        if (datos.recordar) {
            almacen.registro
                .guardar({ correo: datos.correo.trim(), telefono, apellidos: datos.apellidos.trim() })
                .catch(() => {});
        }

        const nota = datos.mensaje.trim().slice(0, 200);
        try {
            const { pedido, tokenPedido } = await modeloCarrito.confirmarPedido(
                {
                    nombres: datos.nombre.trim(),
                    apellidos: datos.apellidos.trim() || null,
                    correo: datos.correo.trim(),
                    telefono: telefono || null,
                },
                `Contacto preferido: ${medio === "whatsapp" ? "WhatsApp" : "correo"}${nota ? `. Mensaje: ${nota}` : ""}`
            );
            const nombreCompleto = [datos.nombre.trim(), datos.apellidos.trim()].filter(Boolean).join(" ");
            const mensaje = mensajeDelPedido(nombreCompleto, datosLista, pedido.numeroCotizacion);
            abrirMedio(medio, mensaje, `Cotización ${pedido.numeroCotizacion ?? ""} — Comercial Elite`);

            const vence = pedido.vence
                ? new Date(pedido.vence).toLocaleDateString("es-EC", { day: "numeric", month: "long" })
                : null;
            mostrarEstado(
                `Tu cotización ${pedido.numeroCotizacion ?? ""} quedó registrada por ${moneda(datosLista.total)} (referencial). ` +
                    `Te contactaremos para confirmarla y coordinar el pago y la entrega${vence ? `; es válida hasta el ${vence}` : ""}.`,
                false
            );

            // Copia local para el historial; si falla, el pedido igual está en la base.
            await almacen.pedidos
                .agregar({
                    fecha: new Date().toISOString(),
                    nombre: datos.nombre.trim(),
                    medio,
                    items: guardados,
                    total: pedido.total ?? datosLista.total,
                    idPedido: pedido.idPedido,
                    numeroCotizacion: pedido.numeroCotizacion ?? null,
                    tokenPedido,
                })
                .then(cargarHistorial)
                .catch(() => {});
        } catch (error) {
            mostrarEstado(error.mensaje ?? "No se pudo enviar la cotización. Intenta de nuevo.", true);
        }
    }

    async function enviar(medio) {
        const invalidos = validarTodo();
        if (invalidos.length > 0) {
            mostrarEstado(resumirCampos(invalidos.map((campo) => ETIQUETAS[campo])), true);
            // El foco al primer campo con error: es una acción sobre el DOM y va
            // aquí porque el orden de los campos lo sabe el formulario.
            document.getElementById(`${invalidos[0]}Checkout`)?.focus();
            return;
        }
        if (!empresa.value) {
            mostrarEstado("Todavía estamos cargando los datos de contacto. Intenta de nuevo en un momento.", true);
            return;
        }

        const actual = await modeloCarrito.obtener();
        if (actual.items.length === 0) {
            mostrarEstado("Tu lista de cotización está vacía.", true);
            return;
        }
        // Como en cualquier tienda: no se envía lo que no se puede atender.
        const problemas = lineasConProblemas(actual.items);
        if (problemas.length > 0) {
            mostrarEstado(
                `Revisa tu lista antes de enviar: ${problemas
                    .map((i) => `${i.nombre}${i.color ? ` (${i.color})` : ""}`)
                    .join(", ")} no tiene existencias suficientes.`,
                true
            );
            return;
        }

        if (modeloCarrito.confirmarPedido) {
            await confirmarEnBase(medio, actual);
            return;
        }

        // Sin base no hay cliente en la base: nombre y apellidos van juntos al mensaje.
        const nombre = [datos.nombre.trim(), datos.apellidos.trim()].filter(Boolean).join(" ");
        const telefono = validacion.normalizarTelefono(datos.telefono.trim());
        abrirMedio(medio, mensajeDelPedido(nombre, actual), "Cotización de insumos — Comercial Elite");

        almacen.sesionCliente.guardarNombre(nombre).catch(() => {});
        if (datos.recordar) {
            almacen.registro.guardar({ correo: datos.correo.trim(), telefono }).catch(() => {});
        }

        // El sitio no sabe si el mensaje salió: se guarda lo enviado y se
        // pregunta. La lista se vacía recién en confirmarEnvio().
        await almacen.envioPendiente
            .guardar({
                fecha: new Date().toISOString(),
                nombre,
                medio,
                items: itemsParaGuardar(actual),
                total: actual.total,
            })
            .catch(() => {});
        estado.visible = false;
        envioPendiente.value = { medio, moverFoco: true };
    }

    async function confirmarEnvio() {
        const envio = await almacen.envioPendiente.obtener();
        envioPendiente.value = null;
        almacen.envioPendiente.borrar();
        if (envio) {
            try {
                await almacen.pedidos.agregar(envio);
                await cargarHistorial();
            } catch (error) {
                errorHistorial.value = error.mensaje ?? "No se pudo guardar la cotización en el historial.";
            }
        }
        try {
            await modeloCarrito.vaciar();
            mostrarEstado(
                "Listo: vaciamos tu lista y guardamos el envío en tu historial. Desde ahí puedes volver a pedirlo.",
                false
            );
        } catch (error) {
            avisar(error.mensaje ?? "No se pudo vaciar la lista.");
        }
    }

    function conservarLista() {
        almacen.envioPendiente.borrar();
        envioPendiente.value = null;
        mostrarEstado("Tu lista sigue guardada. Puedes enviarla de nuevo cuando quieras.", false);
    }

    async function olvidarDatos() {
        try {
            await almacen.registro.borrar();
            datos.recordar = false;
            datos.correo = "";
            datos.telefono = "";
            datos.apellidos = "";
            hayGuardado.value = false;
            avisar("Listo: este navegador ya no recuerda tus apellidos, tu correo ni tu teléfono.");
        } catch {
            avisar("No se pudieron borrar tus datos de este navegador.");
        }
    }

    // ------------------------------------------------------- carga
    async function cargar() {
        try {
            const [datosCatalogo, datosLista, registro, nombreSesion, fecha, envio] = await Promise.all([
                catalogo.cargar(),
                modeloCarrito.obtener(),
                almacen.registro.obtener().catch(() => null),
                almacen.sesionCliente.obtenerNombre().catch(() => null),
                almacen.cookies.obtenerUltimaActualizacion().catch(() => null),
                almacen.envioPendiente.obtener().catch(() => null),
            ]);
            empresa.value = datosCatalogo.empresa;
            lista.value = datosLista;
            if (fecha) ultimaActualizacion.value = `Última actualización: ${fechaLarga(fecha)}`;
            if (nombreSesion && !datos.nombre) datos.nombre = nombreSesion;
            if (registro) {
                datos.correo ||= registro.correo || "";
                datos.telefono ||= registro.telefono || "";
                datos.apellidos ||= registro.apellidos || "";
                // Ya dio permiso antes, con esta misma casilla.
                datos.recordar = true;
                hayGuardado.value = true;
            }
            // Volvió de WhatsApp o del correo y la pestaña se recargó: se repite
            // la pregunta, sin mover el foco (no lo pidió).
            if (envio && datosLista.items.length > 0) envioPendiente.value = { medio: envio.medio, moverFoco: false };

            document.addEventListener("ce:carrito-actualizado", (evento) => {
                lista.value = evento.detail;
                almacen.cookies.obtenerUltimaActualizacion().then((cuando) => {
                    ultimaActualizacion.value = cuando ? `Última actualización: ${fechaLarga(cuando)}` : "";
                });
            });

            await cargarHistorial();
        } catch (error) {
            console.error("No se pudo cargar el carrito:", error);
            avisar(error.mensaje ?? "No pudimos cargar tu lista de cotización. Intenta recargar la página.");
        }
    }

    return {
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
        fechaLarga,
        excedeStock,
        cambiarCantidad,
        quitar,
        vaciar,
        volverAPedir,
        validar,
        enviar,
        confirmarEnvio,
        conservarLista,
        olvidarDatos,
        cargar,
    };
}
