/* =========================================================
   SINCRONIZACIÓN con Google Sheets
   ---------------------------------------------------------
   - Todo se guarda primero en el móvil (Almacen).
   - Los entrenamientos terminados y los borrados se apuntan
     en una cola y se envían a Google Sheets cuando hay
     cobertura. Si falla, se reintenta más tarde.
   - "Recuperar" trae de la hoja los entrenamientos que no
     estén en el móvil (p. ej. al cambiar de iPhone).
   ========================================================= */

const Sincro = (function () {
  const CLAVES = { config: "gym.sincro", cola: "gym.colaSync" };
  let enviando = false;

  function leer(clave, porDefecto) {
    try { const t = localStorage.getItem(clave); if (t !== null) return JSON.parse(t); } catch (e) { /* nada */ }
    return porDefecto;
  }
  function escribir(clave, valor) {
    try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) { /* nada */ }
  }

  function config() { return leer(CLAVES.config, { url: "", clave: "", ultima: null, error: "" }); }
  function guardarConfig(c) { escribir(CLAVES.config, c); }
  function cola() { return leer(CLAVES.cola, { pendientes: [], borrados: [] }); }
  function guardarCola(c) { escribir(CLAVES.cola, c); }
  function configurada() { const c = config(); return !!(c.url && c.clave); }

  function nuevoId() {
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  // Da un id a los entrenamientos antiguos que no lo tengan
  function asegurarIds() {
    const h = Almacen.leerHistorial();
    let cambiado = false;
    h.forEach((e) => { if (!e.id) { e.id = nuevoId(); cambiado = true; } });
    if (cambiado) Almacen.guardarHistorial(h);
    return h;
  }

  function encolar(id) {
    const c = cola();
    if (!c.pendientes.includes(id)) c.pendientes.push(id);
    guardarCola(c);
  }

  function encolarBorrado(id) {
    const c = cola();
    c.pendientes = c.pendientes.filter((x) => x !== id);
    if (!c.borrados.includes(id)) c.borrados.push(id);
    guardarCola(c);
  }

  // Cola todo el historial (al configurar por primera vez)
  function encolarTodo() {
    asegurarIds().forEach((e) => encolar(e.id));
  }

  function pendientes() { const c = cola(); return c.pendientes.length + c.borrados.length; }

  async function llamar(cuerpo, conf) {
    const c = conf || config();
    // text/plain evita la comprobación previa (CORS) que Google no admite
    const r = await fetch(c.url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(Object.assign({ clave: c.clave }, cuerpo))
    });
    if (!r.ok) throw new Error(`Error ${r.status} del servidor`);
    let datos;
    try { datos = await r.json(); } catch (e) { throw new Error("Respuesta no válida. ¿La URL termina en /exec?"); }
    if (!datos.ok) throw new Error(datos.error || "Error desconocido");
    return datos;
  }

  // Prepara un entrenamiento para la hoja: añade nombres legibles
  function paraEnviar(e) {
    const nombres = {};
    (e.ejercicios || []).forEach((x) => { if (EJERCICIOS[x.id]) nombres[x.id] = EJERCICIOS[x.id].nombre; });
    const s = PROGRAMA.sesiones[e.sesionId];
    const cardio = Array.isArray(e.cardio) ? e.cardio : (e.cardio ? [e.cardio] : []);
    return Object.assign({}, e, { cardio, nombres, sesionNombre: s ? s.nombre : e.sesionId });
  }

  // Envía lo pendiente. Devuelve true si todo quedó enviado.
  async function enviar() {
    if (enviando || !configurada()) return false;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
    const c = cola();
    if (!c.pendientes.length && !c.borrados.length) return true;
    enviando = true;
    const conf = config();
    try {
      const estado = Almacen.leerEstado();
      if (c.borrados.length) {
        await llamar({ accion: "borrar", ids: c.borrados, estado });
      }
      const h = Almacen.leerHistorial();
      const entrenos = h.filter((e) => c.pendientes.includes(e.id)).map(paraEnviar);
      if (entrenos.length) {
        await llamar({ accion: "guardar", entrenos, estado });
      }
      // Quita de la cola solo lo enviado (pudo añadirse algo mientras tanto)
      const ahora = cola();
      ahora.borrados = ahora.borrados.filter((id) => !c.borrados.includes(id));
      ahora.pendientes = ahora.pendientes.filter((id) => !c.pendientes.includes(id));
      guardarCola(ahora);
      conf.ultima = new Date().toISOString();
      conf.error = "";
      guardarConfig(conf);
      return true;
    } catch (e) {
      conf.error = e.message || String(e);
      guardarConfig(conf);
      return false;
    } finally {
      enviando = false;
    }
  }

  async function probar(url, clave) {
    await llamar({ accion: "probar" }, { url, clave });
  }

  // Trae de la hoja lo que falte en el móvil. Devuelve cuántos ha añadido.
  async function recuperar() {
    const datos = await llamar({ accion: "recuperar" });
    const h = asegurarIds();
    const ids = new Set(h.map((e) => e.id));
    let nuevos = 0;
    (datos.entrenos || []).forEach((e) => {
      if (e && e.id && !ids.has(e.id)) {
        delete e.nombres;
        delete e.sesionNombre;
        h.push(e);
        ids.add(e.id);
        nuevos++;
      }
    });
    h.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
    Almacen.guardarHistorial(h);
    // El estado (rotación, bloque, descarga) se toma de la hoja si va por delante
    const local = Almacen.leerEstado();
    if (datos.estado && (datos.estado.numeroDia || 0) > (local.numeroDia || 0)) {
      Almacen.guardarEstado(datos.estado);
    }
    return nuevos;
  }

  function resumen() {
    const c = config();
    return { configurada: configurada(), url: c.url, clave: c.clave, ultima: c.ultima, error: c.error, pendientes: pendientes() };
  }

  function configurar(url, clave) {
    const c = config();
    c.url = url.trim();
    c.clave = clave.trim();
    c.error = "";
    guardarConfig(c);
  }

  function desconectar() {
    guardarConfig({ url: "", clave: "", ultima: null, error: "" });
  }

  return { nuevoId, asegurarIds, encolar, encolarBorrado, encolarTodo, enviar, probar, recuperar, resumen, configurar, desconectar };
})();
