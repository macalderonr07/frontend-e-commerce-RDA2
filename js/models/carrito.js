// js/models/carrito.js
// MODELO del carrito, segun el modelo de la base:
//  - sus lineas son PRESENTACIONES (no productos) con una cantidad;
//  - no guarda precios: se leen del catalogo vigente en cada consulta;
//  - un visitante sin cuenta se reconoce por el token del carrito;
//  - con API el checkout es real (confirmarPedido); sin API el carrito vive en
//    localStorage y el pedido sale por WhatsApp o correo.
//
// Hay dos motores con la MISMA interfaz —remoto y local— y se elige uno al
// cargar segun haya API o no. Toda mutacion anuncia el carrito resultante en
// el evento "ce:carrito-actualizado", asi la insignia del encabezado se
// mantiene al dia sin que le importe quien hizo el cambio.
import { URL_API, crearError, pedir } from "../core/api.js";
import { almacen } from "../core/almacen.js";
import { cargar, nombrePresentacion } from "./catalogo.js";

const VACIO = Object.freeze({ items: [], total: 0, totalUnidades: 0 });
const redondear = (n) => Math.round(n * 100) / 100;

function anunciar(carrito) {
  document.dispatchEvent(new CustomEvent("ce:carrito-actualizado", { detail: carrito }));
  almacen.cookies.marcarActualizacion().catch(() => {});
  return carrito;
}

// ---- En la base (API) ----
const remoto = {
  async token() {
    return almacen.tokenCarrito.obtener().catch(() => null);
  },

  resolver(c) {
    return {
      items: c.items.map((i) => ({
        idPresentacion: i.idPresentacion,
        // banda elegida (productos por pieza); null = la asigna la base al pedir
        pieza: i.pieza ?? null,
        piezaCodigo: i.piezaCodigo ?? null,
        codigo: i.codigo,
        nombre: i.nombre ?? "Producto retirado",
        color: i.color,
        talla: i.talla ?? null,
        presentacion: nombrePresentacion(i.presentacion),
        imagenUrl: i.imagenUrl,
        cantidad: i.cantidad,
        precioUnitario: i.precioUnitario,
        subtotalLista: i.subtotalLista ?? i.subtotal,
        descuento: i.descuento ?? 0,
        descuentoVolumen: i.descuentoVolumen ?? null, // { porcentaje, desde, unidad }
        subtotal: i.subtotal,
        stock: i.publicada ? i.stock : 0,
        publicada: i.publicada,
      })),
      ahorro: c.ahorro ?? 0,
      total: c.total,
      totalUnidades: c.totalUnidades,
    };
  },

  async obtener() {
    const token = await this.token();
    if (!token) return VACIO;
    try {
      return this.resolver((await pedir(`${URL_API}/carritos/${token}`)).data);
    } catch (error) {
      // El carrito ya no existe en la base (se borró o la base se reinstaló)
      if (error.status === 404 || error.status === 422) {
        await almacen.tokenCarrito.borrar().catch(() => {});
        return VACIO;
      }
      throw error;
    }
  },

  // Ejecuta una operación sobre el carrito; lo crea si aún no existe y, si el token
  // guardado ya no vale (404), crea uno nuevo y reintenta una vez.
  async conCarrito(operacion) {
    let token = await this.token();
    for (let intento = 0; intento < 2; intento += 1) {
      if (!token) {
        token = (await pedir(`${URL_API}/carritos`, { metodo: "POST" })).data.token;
        await almacen.tokenCarrito.guardar(token).catch(() => {});
      }
      try {
        return await operacion(token);
      } catch (error) {
        const carritoPerdido = error.status === 404 && /carrito/i.test(error.mensaje);
        if (!carritoPerdido || intento === 1) throw error;
        await almacen.tokenCarrito.borrar().catch(() => {});
        token = null;
      }
    }
    return VACIO;
  },

  agregar(idPresentacion, cantidad, pieza = null) {
    const cuerpo = { idPresentacion, cantidad, ...(pieza ? { pieza } : {}) };
    return this.conCarrito(async (token) =>
      this.resolver((await pedir(`${URL_API}/carritos/${token}/items`, { metodo: "POST", cuerpo })).data)
    );
  },

  // Un combo entra como sus líneas reales, en una sola transacción de la base
  agregarCombo(codigo, color, cantidad) {
    return this.conCarrito(async (token) =>
      this.resolver(
        (await pedir(`${URL_API}/carritos/${token}/combos`, { metodo: "POST", cuerpo: { codigo, color, cantidad } }))
          .data
      )
    );
  },

  // La línea se identifica por presentación + pieza (cada banda es su propia línea)
  cambiarCantidad(idPresentacion, cantidad, pieza = null) {
    if (cantidad <= 0) return this.quitar(idPresentacion, pieza);
    const conPieza = pieza ? `?pieza=${encodeURIComponent(pieza)}` : "";
    return this.conCarrito(async (token) =>
      this.resolver(
        (
          await pedir(`${URL_API}/carritos/${token}/items/${idPresentacion}${conPieza}`, {
            metodo: "PATCH",
            cuerpo: { cantidad },
          })
        ).data
      )
    );
  },

  quitar(idPresentacion, pieza = null) {
    const conPieza = pieza ? `?pieza=${encodeURIComponent(pieza)}` : "";
    return this.conCarrito(async (token) => {
      await pedir(`${URL_API}/carritos/${token}/items/${idPresentacion}${conPieza}`, { metodo: "DELETE" });
      return this.obtener();
    });
  },

  // PUT reemplaza todas las líneas de una vez (atómico en la base)
  reemplazar(lineas) {
    return this.conCarrito(async (token) =>
      this.resolver(
        (
          await pedir(`${URL_API}/carritos/${token}/items`, {
            metodo: "PUT",
            cuerpo: {
              items: lineas.map(({ idPresentacion, cantidad, pieza }) => ({
                idPresentacion,
                cantidad,
                ...(pieza ? { pieza } : {}),
              })),
            },
          })
        ).data
      )
    );
  },

  async vaciar() {
    return (await this.token()) ? this.reemplazar([]) : VACIO;
  },

  // ---- Checkout contra la base ----
  // Identifica al cliente del carrito (datos de invitado) y lo confirma como
  // pedido WEB: la base crea el pedido con el precio y la oferta VIGENTES y
  // valida las existencias (fn_crear_pedido_desde_carrito). El carrito queda
  // cerrado en la base como traza del pedido, así que su token deja de ser el
  // carrito activo y se devuelve aparte (tokenPedido) para seguir el estado.
  async confirmarPedido(datosCliente, observacion) {
    const token = await this.token();
    if (!token) throw crearError("Tu lista de cotización está vacía.", { status: 422 });
    try {
      await pedir(`${URL_API}/carritos/${token}/cliente`, { metodo: "POST", cuerpo: datosCliente });
      const pedido = (
        await pedir(`${URL_API}/carritos/${token}/pedido`, {
          metodo: "POST",
          cuerpo: observacion ? { observacion } : {},
        })
      ).data;
      await almacen.tokenCarrito.borrar().catch(() => {});
      return { pedido, tokenPedido: token };
    } catch (error) {
      // El carrito ya no existe en la base (se borró o la base se reinstaló)
      if (error.status === 404 && /carrito/i.test(error.mensaje)) {
        await almacen.tokenCarrito.borrar().catch(() => {});
        throw crearError("Tu lista ya no existe en la tienda. Vuelve a armarla desde el catálogo.", { status: 404 });
      }
      throw error;
    }
  },

  // Estado y total actuales del pedido de un carrito ya confirmado
  async estadoPedido(tokenPedido) {
    return (await pedir(`${URL_API}/carritos/${tokenPedido}/pedido`)).data;
  },
};

// ---- En el navegador (sin API) ----
// Usa almacen.carrito (localStorage): cada línea { id: idPresentacion, cantidad }.
// Los precios se resuelven contra el catálogo, igual que hace la base.
const local = {
  async obtener() {
    const [guardado, catalogo] = await Promise.all([almacen.carrito.obtener(), cargar()]);
    const porId = new Map();
    catalogo.productos.forEach((p) =>
      p.presentaciones.forEach((pres) => porId.set(String(pres.id), { producto: p, pres }))
    );
    // Listas guardadas antes de las presentaciones: el id era el código del producto
    const resolverId = (id) =>
      porId.get(String(id)) ??
      (() => {
        const producto = catalogo.productos.find((p) => p.id === id);
        return producto ? { producto, pres: producto.presentaciones[0] } : null;
      })();

    const items = guardado.items.map(({ id, cantidad }) => {
      const encontrado = resolverId(id);
      if (!encontrado) {
        return { idPresentacion: id, codigo: null, nombre: "Producto retirado", cantidad, publicada: false,
                 precioUnitario: null, subtotal: null, stock: 0, color: null, presentacion: null, imagenUrl: null };
      }
      const { producto, pres } = encontrado;
      return {
        idPresentacion: id,
        codigo: producto.id,
        nombre: producto.nombre,
        color: pres.color,
        talla: pres.caracteristicas?.Talla ?? null,
        presentacion: pres.descripcion,
        imagenUrl: producto.imagen,
        cantidad,
        precioUnitario: pres.precio,
        subtotal: redondear(pres.precio * cantidad),
        stock: pres.disponible,
        publicada: true,
      };
    });
    return {
      items,
      total: redondear(items.reduce((s, i) => s + (i.subtotal ?? 0), 0)),
      totalUnidades: items.reduce((s, i) => s + i.cantidad, 0),
    };
  },

  // Si localStorage falla, AlmacenCE deja el cambio en memoria y rechaza con un aviso:
  // se devuelve el carrito igual y se propaga el aviso.
  async mutar(cambio) {
    let aviso = null;
    await cambio().catch((error) => {
      aviso = error;
    });
    const carrito = await this.obtener();
    if (aviso) throw Object.assign(aviso, { carrito });
    return carrito;
  },

  agregar(id, cantidad) {
    return this.mutar(() => almacen.carrito.agregarItem(id, cantidad));
  },
  cambiarCantidad(id, cantidad) {
    return this.mutar(() => almacen.carrito.actualizarCantidad(id, cantidad));
  },
  quitar(id) {
    return this.mutar(() => almacen.carrito.eliminarItem(id));
  },
  vaciar() {
    return this.mutar(() => almacen.carrito.vaciar());
  },
  reemplazar(lineas) {
    return this.mutar(() =>
      almacen.carrito
        .vaciar()
        .then(() => almacen.carrito.agregarVarios(lineas.map((l) => ({ id: l.idPresentacion, cantidad: l.cantidad }))))
    );
  },
};

const motor = URL_API ? remoto : local;

// Toda mutación anuncia el carrito resultante (también si falló en el medio y
// hay un carrito que mostrar, para que la página no quede desfasada).
function mutacion(operacion) {
  return operacion().then(anunciar, (error) => {
    if (error.carrito) anunciar(error.carrito);
    throw error;
  });
}


export const carrito = {
  obtener: () => motor.obtener(),
  agregar: (idPresentacion, cantidad = 1, pieza = null) =>
    mutacion(() => motor.agregar(idPresentacion, cantidad, pieza)),
  cambiarCantidad: (idPresentacion, cantidad, pieza = null) =>
    mutacion(() => motor.cambiarCantidad(idPresentacion, cantidad, pieza)),
  quitar: (idPresentacion, pieza = null) => mutacion(() => motor.quitar(idPresentacion, pieza)),
  vaciar: () => mutacion(() => motor.vaciar()),
  // "Volver a pedir": suma las líneas a lo que ya hay, en una sola operación
  agregarVarios: (lineas) =>
    mutacion(async () => {
      const actual = await motor.obtener();
      const suma = new Map(actual.items.map((i) => [String(i.idPresentacion), { ...i }]));
      lineas.forEach(({ idPresentacion, cantidad }) => {
        const clave = String(idPresentacion);
        const linea = suma.get(clave) ?? { idPresentacion, cantidad: 0 };
        linea.cantidad += cantidad;
        suma.set(clave, linea);
      });
      return motor.reemplazar([...suma.values()]);
    }),
  usaBaseDeDatos: Boolean(URL_API),
  // Solo con la base (los combos son recetas de la base)
  agregarCombo: URL_API
    ? (codigo, color, cantidad = 1) => mutacion(() => remoto.agregarCombo(codigo, color, cantidad))
    : null,
  // Solo con la base: sin API no hay pedidos reales (el checkout cae al envío
  // por WhatsApp/correo de siempre, ver js/carrito.js).
  confirmarPedido: URL_API
    ? (datosCliente, observacion) =>
        remoto.confirmarPedido(datosCliente, observacion).then((resultado) => {
          anunciar(VACIO); // el carrito activo ya no existe: nació el pedido
          return resultado;
        })
    : null,
  estadoPedido: URL_API ? (tokenPedido) => remoto.estadoPedido(tokenPedido) : null,
};
