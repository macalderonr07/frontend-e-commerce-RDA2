// js/entradas/_legado.js
// PUENTE TEMPORAL de la migración a Vue, y se borra cuando no quede nada en
// js/legado/.
//
// Los scripts de js/legado/ son los de antes de la migración: IIFE que leen los
// objetos globales (AlmacenCE, CatalogoCE, CarritoCE, ValidacionCE). La capa de
// datos ya son módulos ES, así que aquí se publican esos mismos objetos como
// globales ANTES de cargar el legado, y cada script sigue funcionando sin
// tocarle una línea.
//
// Se hace así a propósito: la migración son dos cambios distintos —pasar de
// globales a módulos, y pasar de DOM a mano a componentes Vue— y mezclarlos
// habría dejado un solo paso gigante imposible de verificar. Con este puente,
// cada página se migra por separado y la batería de pruebas dice en el momento
// si algo se rompió.
import { almacen } from "../core/almacen.js";
import { validacion } from "../core/validacion.js";
import { carrito } from "../models/carrito.js";
import { catalogo } from "../models/catalogo.js";

export function publicarGlobales() {
    window.AlmacenCE = almacen;
    window.ValidacionCE = validacion;
    window.CatalogoCE = catalogo;
    window.CarritoCE = carrito;
}
