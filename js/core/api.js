// js/core/api.js
// Cliente HTTP de la tienda: la URL de la API, el tiempo limite y la traduccion
// de cualquier fallo a un error con mensaje en espanol. Es lo unico que sabe
// hablar con el servidor; encima van los modelos (js/models/).
//
// window.CE_API_URL, si se define antes (public/js/config.js, que el despliegue
// reescribe), manda: una URL fuerza esa API y "" la desactiva. Sin ella, en
// local se usa el puerto 5050 del mismo equipo; publicado sin variable, la
// tienda funciona con data/catalogo.json y el carrito en localStorage.
// window.CE_API_URL, si se define antes de este script, manda: una URL fuerza esa
// API y "" la desactiva.
const EN_LOCAL = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const URL_API =
  "CE_API_URL" in window
    ? window.CE_API_URL || null
    : EN_LOCAL
      ? `http://${window.location.hostname}:5050/api/v1`
      : null;
const ESPERA_MS = 6000;
const POR_PAGINA = 100; // máximo que acepta la API

function crearError(mensaje, extra = {}) {
  const error = new Error(mensaje);
  error.mensaje = mensaje;
  return Object.assign(error, extra);
}

// fetch con tiempo límite y errores de la API en español ({ status, message, detalles })
async function pedir(url, { metodo = "GET", cuerpo } = {}) {
  const control = new AbortController();
  const temporizador = window.setTimeout(() => control.abort(), ESPERA_MS);
  let respuesta;
  try {
    respuesta = await fetch(url, {
      method: metodo,
      signal: control.signal,
      headers: { Accept: "application/json", ...(cuerpo ? { "Content-Type": "application/json" } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw crearError("No pudimos conectar con la tienda. Revisa tu conexión e intenta de nuevo.", { status: 0 });
  } finally {
    window.clearTimeout(temporizador);
  }
  if (respuesta.status === 204) return null;
  const json = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    // El detalle de la API ya viene en español y dice qué pasó ("solo hay 2 disponibles")
    const detalle = json?.detalles?.[0]?.mensaje;
    throw crearError(detalle ?? json?.message ?? `Error ${respuesta.status}`, {
      status: respuesta.status,
      detalles: json?.detalles ?? [],
    });
  }
  return json;
}


export { URL_API, ESPERA_MS, POR_PAGINA, crearError, pedir };
