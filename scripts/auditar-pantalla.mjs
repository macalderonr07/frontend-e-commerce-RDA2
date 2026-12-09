// Auditoría ESTRUCTURAL de una página, dentro del navegador. Es la misma
// batería que corre el panel de administración, adaptada a la tienda
// (Tailwind usa .sr-only donde el panel usa .visually-hidden, y aquí cada
// página tiene su propio h1, no uno con un id fijo).
//
// ¿Por qué esto si ya corre axe? Porque axe comprueba lo que se puede
// comprobar sin saber qué hace la página: contraste, roles válidos, atributos
// bien formados. No sabe que una tabla de datos necesita caption, ni que un
// botón que dice "Agregar" no puede tener un aria-label que no contenga la
// palabra "Agregar". Estas trece comprobaciones son las que atrapan eso, y son
// justo las que se rompen al reescribir marcado.
//
// Devuelve un objeto con una lista por comprobación: vacía = bien.

export function auditarPantalla(pagina) {
    return pagina.evaluate(() => {
        const vista = document.getElementById("contenido");
        const texto = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
        const donde = (e) => {
            const clase =
                typeof e.className === "string" && e.className.trim() ? `.${e.className.trim().split(/\s+/)[0]}` : "";
            return e.tagName.toLowerCase() + (e.id ? `#${e.id}` : clase);
        };
        const idsDe = (v) => (v ?? "").split(/\s+/).filter(Boolean);

        /** Nombre accesible, en la versión corta que alcanza para auditar. */
        const conNombre = (e) => {
            if (e.getAttribute("aria-label")?.trim()) return true;
            for (const id of idsDe(e.getAttribute("aria-labelledby"))) if (texto(document.getElementById(id))) return true;
            if (texto(e)) return true;
            if (e.querySelector("img[alt]:not([alt=''])")) return true;
            return Boolean(e.getAttribute("title")?.trim());
        };

        // 1. Un solo h1 por página: es el título de lo que se está viendo.
        const encabezados = [...vista.querySelectorAll("h1, h2, h3, h4, h5, h6")];
        const unicos = encabezados.filter((e) => e.tagName === "H1");
        const h1 = unicos.length === 1 ? [] : [`${unicos.length} elementos h1 en la página`];

        // 2. Jerarquía sin saltos: de h2 no se pasa a h4. Quien navega por
        //    encabezados usa esa estructura como índice.
        const saltos = [];
        let previo = 1;
        for (const e of encabezados) {
            const nivel = Number(e.tagName[1]);
            if (nivel > previo + 1) saltos.push(`de h${previo} a h${nivel} en «${texto(e).slice(0, 40)}»`);
            previo = nivel;
        }

        // 3. Cada <section> con nombre: una región sin nombre no sirve de nada
        //    para navegar por regiones.
        const sinNombre = [...vista.querySelectorAll("section")]
            .filter((e) => !e.getAttribute("aria-labelledby") && !e.getAttribute("aria-label"))
            .map((e) => `${donde(e)} sin aria-labelledby`);

        // 4 y 5. Tablas de datos: caption y scope en los encabezados.
        const tablas = [...vista.querySelectorAll("table")];
        const sinCaption = tablas.filter((t) => !texto(t.querySelector("caption"))).map((t) => `${donde(t)} sin caption`);
        const sinScope = tablas
            .flatMap((t) => [...t.querySelectorAll("thead th")])
            .filter((th) => th.getAttribute("scope") !== "col")
            .map((th) => `«${texto(th).slice(0, 30)}» sin scope=col`);

        // 6. Filas de datos que empiezan con td en vez de th. Se exige solo en
        //    tablas de datos: una rejilla de formulario no tiene encabezado de
        //    fila, porque la fila no existe hasta que se la escribe.
        const sinFilaTh = tablas
            .flatMap((t) => [...(t.tBodies[0]?.rows ?? [])])
            .filter((tr) => tr.cells.length > 1 && tr.cells[0].tagName !== "TH")
            .filter((tr) => !tr.querySelector("input, select, textarea"))
            .slice(0, 3)
            .map((tr) => `fila que empieza con td: «${texto(tr.cells[0]).slice(0, 30)}»`);

        // 7. Todo control con etiqueta. Es la comprobación que más se rompe al
        //    reescribir marcado, porque el label y el input se separan.
        const sinEtiqueta = [...vista.querySelectorAll("input, select, textarea")]
            .filter((c) => c.type !== "hidden" && !c.closest("[hidden]"))
            .filter((c) => {
                if (c.getAttribute("aria-label")?.trim()) return false;
                for (const id of idsDe(c.getAttribute("aria-labelledby"))) if (texto(document.getElementById(id))) return false;
                if (c.id && texto(document.querySelector(`label[for="${c.id}"]`))) return false;
                if (c.closest("label")) return false;
                return Boolean(!c.getAttribute("title")?.trim());
            })
            .map((c) => `${donde(c)}${c.name ? ` [name=${c.name}]` : ""} sin etiqueta`);

        // 8. Referencias ARIA que apuntan al vacío. Un aria-describedby a un id
        //    que no existe no da error en ningún sitio: simplemente no dice nada,
        //    y la ayuda del campo se pierde en silencio.
        const colgantes = [];
        for (const atributo of ["aria-labelledby", "aria-describedby", "aria-controls", "aria-owns"]) {
            for (const e of document.querySelectorAll(`[${atributo}]`)) {
                for (const id of idsDe(e.getAttribute(atributo))) {
                    if (!document.getElementById(id)) colgantes.push(`${donde(e)} ${atributo}=${id} (no existe)`);
                }
            }
        }

        // 9. Ids duplicados: rompen las referencias ARIA y los label[for].
        const cuenta = new Map();
        for (const e of document.querySelectorAll("[id]")) cuenta.set(e.id, (cuenta.get(e.id) ?? 0) + 1);
        const duplicados = [...cuenta].filter(([, n]) => n > 1).map(([id, n]) => `${id} x${n}`);

        // 10. WCAG 2.5.3 (Label in Name): si un control tiene aria-label Y texto
        //     visible, el nombre accesible tiene que CONTENER ese texto. Quien usa
        //     control por voz dice «pulsa Agregar combo»: si el aria-label dice
        //     «Agregar Kit de cierre en color Negro a la cotización», no coincide
        //     y el botón es inalcanzable por voz. El texto de un .sr-only no
        //     cuenta: no se ve, así que nadie lo dice en voz alta.
        const visible = (e) => {
            const copia = e.cloneNode(true);
            for (const oculto of copia.querySelectorAll(".sr-only, [aria-hidden=true]")) oculto.remove();
            return texto(copia).toLowerCase();
        };
        const nombreNoIncluye = [...vista.querySelectorAll("button[aria-label], a[aria-label]")]
            .filter((e) => !e.closest("[hidden]"))
            .filter((e) => {
                const v = visible(e);
                return v.length > 0 && !e.getAttribute("aria-label").toLowerCase().includes(v);
            })
            .map((e) => `«${visible(e)}» no está en su aria-label «${e.getAttribute("aria-label")}»`);

        // 11, 12 y 13. Nombre en botones, enlaces y alt en imágenes.
        const botones = [...vista.querySelectorAll("button")]
            .filter((b) => !b.closest("[hidden]") && !conNombre(b))
            .map((b) => `${donde(b)} sin nombre`);
        const enlaces = [...vista.querySelectorAll("a[href]")]
            .filter((a) => !a.closest("[hidden]") && !conNombre(a))
            .map((a) => `${donde(a)} sin nombre`);
        const imagenes = [...vista.querySelectorAll("img")]
            .filter((i) => i.getAttribute("alt") === null)
            .map((i) => `${String(i.src).slice(-40)} sin alt`);

        return {
            h1,
            saltos,
            sinNombre,
            sinCaption,
            sinScope,
            sinFilaTh,
            sinEtiqueta,
            colgantes,
            duplicados,
            botones,
            enlaces,
            imagenes,
            nombreNoIncluye,
        };
    });
}

/** Qué comprueba cada clave, para el informe. */
export const COMPROBACIONES = [
    ["h1", "un solo h1 y es el título de la página"],
    ["saltos", "jerarquía de encabezados sin saltos"],
    ["sinNombre", "cada section tiene nombre accesible"],
    ["sinCaption", "cada tabla de datos tiene caption"],
    ["sinScope", "los encabezados de columna llevan scope=col"],
    ["sinFilaTh", "las filas de datos empiezan con th"],
    ["sinEtiqueta", "cada campo tiene etiqueta"],
    ["colgantes", "ninguna referencia ARIA apunta al vacío"],
    ["duplicados", "ningún id duplicado"],
    ["botones", "cada botón tiene nombre"],
    ["enlaces", "cada enlace tiene nombre"],
    ["imagenes", "cada imagen tiene alt"],
    ["nombreNoIncluye", "el nombre accesible incluye el texto visible (WCAG 2.5.3)"],
];
