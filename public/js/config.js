// public/js/config.js — configuración del despliegue (se carga antes que los módulos).
//
// Este archivo se copia TAL CUAL y el despliegue lo reescribe:
//   window.CE_API_URL   = "https://api-tienda.ejemplo.com/api/v1";
//   window.CE_ADMIN_URL = "https://usuario.github.io/frontend-RDA2/";
//
// Sin CE_API_URL la tienda funciona igual: lee data/catalogo.json y guarda el
// carrito en localStorage. Con "" se desactiva la API a propósito (lo usan las
// pruebas de extremo a extremo para probar ese camino).
// Sin CE_ADMIN_URL, el enlace a la administración es el que ya trae el HTML.
