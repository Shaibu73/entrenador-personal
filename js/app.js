/* =========================================================
   APP — pantallas y lógica (Fase 2)
   ---------------------------------------------------------
   Recorrido: Inicio → Ejercicios de fuerza (uno a uno) → Cardio
              → Abdominales (series ampliables) → Resumen
              → Finalizar (avanza la rotación)
   Fase 3: "Última vez", peso prerrellenado, Plan B sin máquina,
           historial, "Tu progreso" y fotos en la ficha
   Fase 4: sugerencia de peso (progresion.js), valoración,
           molestia, estancamiento y descarga
   Fase 5: app instalable y sin conexión (sw.js + manifest.json)
           y sincronización con Google Sheets (sincro.js + Ajustes)
   ========================================================= */

(function () {
  "use strict";

  const raiz = document.getElementById("app");
  const modal = document.getElementById("modal");
  const aviso = document.getElementById("aviso");

  // Tus cardios habituales van primero
  const VERSION_APP = "1.2.0"; // súbela junto a VERSION en sw.js al publicar cambios

  const TIPOS_CARDIO = ["Bicicleta", "Cinta", "Spinning", "Elíptica", "Remo", "Escaladora", "Otro"];

  let intervaloDescanso = null;
  let confirmarReinicio = false;
  let confirmarDescartar = false;
  let confirmarBorrar = null; // índice del entrenamiento pendiente de confirmar borrado

  /* ---------------- Utilidades ---------------- */

  function esc(texto) {
    return String(texto == null ? "" : texto).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function numero(texto) {
    const n = parseFloat(String(texto == null ? "" : texto).replace(",", "."));
    return isNaN(n) ? null : n;
  }

  function ejercicioDe(id) { return EJERCICIOS[id]; }
  function sesionDe(id) { return PROGRAMA.sesiones[id]; }

  // Lista completa de la sesión: ejercicios de fuerza + abdominales al final
  function ejerciciosDe(sesionId) { return sesionDe(sesionId).ejercicios.concat([PROGRAMA.abdominales]); }
  function numFuerza(sesionId) { return sesionDe(sesionId).ejercicios.length; }
  function esAbdominales(enCurso) {
    return enCurso.paso === "ejercicio" && enCurso.actual === numFuerza(enCurso.sesionId);
  }

  // Ejercicio que se hace realmente en la posición k: el del programa o su Plan B
  function idEfectivo(enCurso, k) {
    return (enCurso.cambios && enCurso.cambios[k]) || ejerciciosDe(enCurso.sesionId)[k].id;
  }

  /* ---- Historial y fechas ---- */

  function formatoNum(n) { return n == null ? "—" : String(n).replace(".", ","); }

  function fechaCorta(iso) {
    return new Date(iso).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
  }

  function haceCuanto(iso) {
    const d = new Date(iso);
    const hoy = new Date();
    const a = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const b = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    const dias = Math.round((b - a) / 86400000);
    return dias <= 0 ? "hoy" : dias === 1 ? "ayer" : `hace ${dias} días`;
  }

  // Últimas veces que hiciste un ejercicio (la más reciente primero)
  function registrosDe(id, max) {
    const res = [];
    const h = Almacen.leerHistorial();
    for (let i = h.length - 1; i >= 0 && res.length < max; i--) {
      const e = (h[i].ejercicios || []).find((x) => x.id === id && x.series && x.series.length);
      if (e) res.push({ fecha: h[i].fecha, series: e.series });
    }
    return res;
  }

  function textoSeriesHechas(ej, series) {
    return series.map((r) => ej.sinPeso
      ? `${formatoNum(r.reps)}${ej.unidad === "segundos" ? " s" : ""}`
      : `${formatoNum(r.peso)} kg × ${formatoNum(r.reps)}`).join(" · ");
  }

  function cardioDe(entreno) {
    if (Array.isArray(entreno.cardio)) return entreno.cardio;
    return entreno.cardio ? [entreno.cardio] : []; // formato antiguo
  }

  function textoSeries(item, numSeries, idReal) {
    const ej = ejercicioDe(idReal || item.id);
    const unidad = ej.unidad === "segundos" ? " s" : " reps";
    const lado = ej.porLado ? ` por ${ej.porLado}` : "";
    return `${numSeries || item.series} series × ${item.reps}${unidad}${lado}`;
  }

  function mostrarAviso(texto) {
    aviso.textContent = texto;
    aviso.hidden = false;
    clearTimeout(mostrarAviso.t);
    mostrarAviso.t = setTimeout(() => { aviso.hidden = true; }, 3500);
  }

  function mostrarPista(texto) {
    const pista = document.getElementById("pista");
    if (!pista) return;
    pista.textContent = texto;
    pista.hidden = false;
  }

  function arriba() { window.scrollTo(0, 0); }

  function leerEnCursoValido() {
    const enCurso = Almacen.leerEnCurso();
    // Si el programa ha cambiado y el entrenamiento guardado ya no encaja, se descarta
    if (enCurso && (!sesionDe(enCurso.sesionId) ||
        !Array.isArray(enCurso.registros) ||
        enCurso.registros.length !== ejerciciosDe(enCurso.sesionId).length)) {
      Almacen.borrarEnCurso();
      return null;
    }
    if (enCurso && (!enCurso.cardio || !Array.isArray(enCurso.cardio.bloques))) {
      enCurso.cardio = { bloques: [], borrador: { tipo: "", minutos: "", intensidad: null } };
      Almacen.guardarEnCurso(enCurso);
    }
    return enCurso;
  }

  function leerEstado() {
    return Object.assign(
      { indiceRotacion: 0, numeroDia: 1, entrenosBloque: 0, descargaRestantes: 0, recordarDescargaEn: 0 },
      Almacen.leerEstado()
    );
  }

  /* ---- Progresión ---- */

  function kg(n) { return `${formatoNum(n)} kg`; }

  // Sesiones anteriores de un ejercicio para el motor (sin las de descarga)
  function entradasDe(id) {
    const res = [];
    const h = Almacen.leerHistorial();
    for (let i = h.length - 1; i >= 0; i--) {
      if (h[i].descarga) continue;
      const e = (h[i].ejercicios || []).find((x) => x.id === id && x.series && x.series.length);
      if (e) res.push(e);
    }
    return res;
  }

  // La sesión que estás haciendo, en formato de entrada del motor
  function entradaActual(enCurso, k) {
    return {
      series: enCurso.registros[k].filter((r) => r.hecho).map((r) => ({ peso: numero(r.peso), reps: numero(r.reps) })),
      seriesPlan: enCurso.registros[k].length,
      valoracion: (enCurso.valoraciones || {})[k] || null,
      molestia: !!(enCurso.molestias || {})[k]
    };
  }

  function sugerenciaPara(enCurso, k) {
    const item = ejerciciosDe(enCurso.sesionId)[k];
    const id = idEfectivo(enCurso, k);
    const ej = ejercicioDe(id);
    const entradas = entradasDe(id);
    if (enCurso.descarga && k < numFuerza(enCurso.sesionId)) {
      const peso = entradas.length ? Progresion.pesoDescarga(Progresion.pesoDe(entradas[0]), ej) : null;
      return {
        accion: "descarga",
        peso,
        texto: `Descarga: una serie menos y ~10 % menos de peso${peso != null ? ` (${kg(peso)})` : ""}. Termina cada serie con margen.`,
        avisos: []
      };
    }
    return Progresion.sugerencia(entradas, item, ej);
  }

  function infoDescarga() {
    const estado = leerEstado();
    if (estado.descargaRestantes > 0) {
      return { activa: true, sesion: PROGRESION.sesionesDescarga - estado.descargaRestantes + 1 };
    }
    const estancados = PROGRESION.principales.filter((id) => {
      let item = null;
      Object.values(PROGRAMA.sesiones).forEach((s) => s.ejercicios.forEach((it) => { if (it.id === id) item = it; }));
      return item && Progresion.estancado(entradasDe(id), item);
    });
    const porBloque = estado.entrenosBloque >= PROGRESION.descargaCada;
    const porEstancamiento = estancados.length >= PROGRESION.estancadosParaDescarga;
    const pospuesta = estado.recordarDescargaEn > estado.entrenosBloque;
    return {
      activa: false,
      toca: (porBloque || porEstancamiento) && !pospuesta,
      motivo: porBloque
        ? `Llevas ${estado.entrenosBloque} entrenamientos en este bloque.`
        : `Te has estancado en ${estancados.length} ejercicios principales.`,
      entrenosBloque: estado.entrenosBloque
    };
  }

  function sesionQueToca() {
    const estado = leerEstado();
    const n = PROGRAMA.rotacion.length;
    return { id: PROGRAMA.rotacion[estado.indiceRotacion % n], dia: estado.numeroDia };
  }

  /* ---------------- Pantalla: Inicio ---------------- */

  function pantallaInicio() {
    pararDescanso();
    const enCurso = leerEnCursoValido();
    const historial = Almacen.leerHistorial();
    let html = `<header class="cabecera"><p class="marca">Entrenador Personal</p></header>`;

    if (enCurso) {
      const s = sesionDe(enCurso.sesionId);
      const paso = enCurso.paso === "cardio" ? "Cardio"
        : enCurso.paso === "resumen" ? "Resumen"
        : esAbdominales(enCurso) ? "Abdominales"
        : `Ejercicio ${enCurso.actual + 1} de ${s.ejercicios.length}`;
      html += `
        <section class="tarjeta destacada">
          <p class="etiqueta">Entrenamiento en curso</p>
          <h1>Día ${enCurso.dia} · ${esc(s.nombre)}</h1>
          <p class="meta">Vas por: ${paso}</p>
          <button class="boton principal" data-accion="continuar">Continuar</button>
          <button class="boton enlace peligro" data-accion="descartar">${confirmarDescartar ? "Pulsa otra vez para descartarlo" : "Descartar este entrenamiento"}</button>
        </section>`;
    } else {
      const { id, dia } = sesionQueToca();
      const s = sesionDe(id);
      const d = infoDescarga();
      if (d.activa) {
        html += `
        <section class="tarjeta descarga-tarjeta">
          <p class="etiqueta">Semana de descarga</p>
          <h2>Sesión ${d.sesion} de ${PROGRESION.sesionesDescarga}</h2>
          <p class="meta">Una serie menos y ~10 % menos de peso. Hoy toca recuperar: termina las series con margen.</p>
        </section>`;
      } else if (d.toca) {
        html += `
        <section class="tarjeta descarga-tarjeta">
          <p class="etiqueta">Toca semana de descarga</p>
          <h2>Es momento de recuperar</h2>
          <p class="meta">${esc(d.motivo)} Las próximas ${PROGRESION.sesionesDescarga} sesiones serán más suaves (una serie menos y ~10 % menos de peso). Después vuelves a tus pesos.</p>
          <button class="boton principal" data-accion="descarga-empezar">Empezar descarga</button>
          <button class="boton enlace centrado" data-accion="descarga-posponer">Ahora no (recordar en 2 entrenamientos)</button>
        </section>`;
      }
      const seriesHoy = (it) => d.activa ? Progresion.seriesDescarga(it.series) : it.series;
      html += `
        <section class="tarjeta destacada">
          <p class="etiqueta">Hoy te toca${d.activa ? " · descarga" : ""}</p>
          <h1>Día ${dia} · ${esc(s.nombre)}</h1>
          <p class="meta">${s.ejercicios.length} ejercicios + cardio + abdominales${d.activa ? "" : ` · bloque: entrenamiento ${Math.min(d.entrenosBloque + 1, PROGRESION.descargaCada)} de ${PROGRESION.descargaCada}`}</p>
          <ol class="lista-ejercicios">
            ${s.ejercicios.map((it) => `
              <li>
                <button class="fila-ejercicio" data-accion="ficha" data-id="${it.id}">
                  <span>${esc(ejercicioDe(it.id).nombre)}</span>
                  <small>${textoSeries(it, seriesHoy(it))}</small>
                </button>
              </li>`).join("")}
          </ol>
          <p class="subtitulo">Al terminar</p>
          <div class="fila-extra">Cardio libre</div>
          <button class="fila-ejercicio sin-numero" data-accion="ficha" data-id="${PROGRAMA.abdominales.id}">
            <span>${esc(ejercicioDe(PROGRAMA.abdominales.id).nombre)}</span>
            <small>${textoSeries(PROGRAMA.abdominales)} (puedes añadir más)</small>
          </button>
          <p class="nota">Toca un ejercicio para ver cómo se hace.</p>
          <button class="boton principal" data-accion="empezar" data-sesion="${id}">Empezar</button>
        </section>
        <section class="tarjeta">
          <p class="etiqueta">¿Hoy prefieres otra sesión?</p>
          <div class="rejilla-sesiones">
            ${PROGRAMA.rotacion.filter((x) => x !== id).map((x) =>
              `<button class="boton secundario" data-accion="empezar" data-sesion="${x}">${esc(sesionDe(x).nombre)}</button>`
            ).join("")}
          </div>
          <p class="nota">La rotación seguirá a partir de la sesión que hagas.</p>
        </section>`;
    }

    html += `
      <footer class="pie">
        <button class="boton secundario" data-accion="historial">Historial · ${historial.length} entrenamiento${historial.length === 1 ? "" : "s"}</button>
        <button class="boton secundario" data-accion="ajustes">Ajustes · <span id="estado-sync">${textoSync()}</span></button>
        <p class="version">Versión ${VERSION_APP}</p>
      </footer>`;

    raiz.innerHTML = html;
    arriba();
  }

  function empezar(sesionId) {
    const estado = leerEstado();
    const descarga = estado.descargaRestantes > 0;
    const nF = numFuerza(sesionId);
    Almacen.guardarEnCurso({
      sesionId,
      dia: estado.numeroDia,
      inicio: Date.now(),
      paso: "ejercicio",
      actual: 0,
      descarga,
      valoraciones: {},
      molestias: {},
      registros: ejerciciosDe(sesionId).map((it, k) =>
        Array.from({ length: descarga && k < nF ? Progresion.seriesDescarga(it.series) : it.series },
          () => ({ peso: "", reps: "", hecho: false }))
      ),
      cardio: { bloques: [], borrador: { tipo: "", minutos: "", intensidad: null } },
      cardioHecho: null,
      descansoFin: null
    });
    pantallaEjercicio();
  }

  function continuar() {
    const enCurso = leerEnCursoValido();
    if (!enCurso) return pantallaInicio();
    if (enCurso.paso === "cardio") return pantallaCardio();
    if (enCurso.paso === "resumen") return pantallaResumen();
    pantallaEjercicio();
  }

  /* ---------------- Pantalla: Ejercicio ---------------- */

  // Rellena el peso con el sugerido para hoy (o, si no hay sugerencia, con el de la última vez).
  // Solo la primera vez que entras al ejercicio.
  function prellenar(enCurso, k) {
    enCurso.prellenado = enCurso.prellenado || {};
    if (enCurso.prellenado[k]) return false;
    enCurso.prellenado[k] = true;
    const id = idEfectivo(enCurso, k);
    const ej = ejercicioDe(id);
    if (ej.sinPeso) return true;
    const sug = sugerenciaPara(enCurso, k);
    if (sug.peso != null) {
      enCurso.registros[k].forEach((r) => { if (!r.hecho && r.peso === "") r.peso = formatoNum(sug.peso); });
      return true;
    }
    const ultima = registrosDe(id, 1)[0];
    if (ultima) {
      enCurso.registros[k].forEach((r, i) => {
        if (r.hecho || r.peso !== "") return;
        const ref = ultima.series[Math.min(i, ultima.series.length - 1)];
        if (ref && ref.peso != null) r.peso = formatoNum(ref.peso);
      });
    }
    return true;
  }

  function cambiarPlanB() {
    const enCurso = leerEnCursoValido();
    const k = enCurso.actual;
    const original = ejerciciosDe(enCurso.sesionId)[k].id;
    const regs = enCurso.registros[k];
    if (regs.some((r) => r.hecho)) {
      return mostrarPista("Ya has marcado series de este ejercicio. Desmárcalas si quieres cambiarlo.");
    }
    enCurso.cambios = enCurso.cambios || {};
    if (enCurso.cambios[k]) delete enCurso.cambios[k];
    else enCurso.cambios[k] = ejercicioDe(original).planB;
    regs.forEach((r) => { r.peso = ""; r.reps = ""; });
    if (enCurso.prellenado) delete enCurso.prellenado[k];
    if (enCurso.valoraciones) delete enCurso.valoraciones[k];
    if (enCurso.molestias) delete enCurso.molestias[k];
    Almacen.guardarEnCurso(enCurso);
    pantallaEjercicio();
    mostrarAviso(enCurso.cambios[k] ? "Cambiado al Plan B." : "Vuelves al ejercicio original.");
  }

  function pantallaEjercicio() {
    const enCurso = leerEnCursoValido();
    if (!enCurso) return pantallaInicio();
    const s = sesionDe(enCurso.sesionId);
    const lista = ejerciciosDe(enCurso.sesionId);
    const nFuerza = numFuerza(enCurso.sesionId);
    const k = enCurso.actual;
    const item = lista[k];
    if (prellenar(enCurso, k)) Almacen.guardarEnCurso(enCurso);
    const idReal = idEfectivo(enCurso, k);
    const ej = ejercicioDe(idReal);
    const base = ejercicioDe(item.id);
    const esPlanB = idReal !== item.id;
    const regs = enCurso.registros[k];
    const ultimaVez = registrosDe(idReal, 1)[0];
    const textoUltima = ultimaVez
      ? `<strong>Última vez</strong> (${haceCuanto(ultimaVez.fecha)}): ${esc(textoSeriesHechas(ej, ultimaVez.series))}`
      : `<strong>Última vez:</strong> es la primera vez que lo haces`;
    const abdominales = esAbdominales(enCurso);
    const ultimoFuerza = k === nFuerza - 1;
    const etiquetaReps = ej.unidad === "segundos" ? "seg" : "reps";
    // Pasos de la barra de progreso: ejercicios de fuerza + cardio + abdominales
    const pasosTotales = nFuerza + 2;
    const pasoActual = abdominales ? nFuerza + 1 : k;

    const sug = sugerenciaPara(enCurso, k);
    const iconos = { subir: "↑", mantener: "=", bajar: "↓", nuevo: "★", descarga: "~" };
    const cajaHoy = `
        <div class="hoy hoy-${sug.accion}">
          <span class="icono" aria-hidden="true">${iconos[sug.accion]}</span>
          <div><strong>Hoy</strong> ${esc(sug.texto)}</div>
        </div>
        ${sug.avisos.map((a) => `<p class="aviso-ejercicio">⚠ ${esc(a)}</p>`).join("")}`;
    const molestia = !!(enCurso.molestias || {})[k];
    const enDescarga = enCurso.descarga && !abdominales;

    const meta = [textoSeries(item, regs.length, idReal)];
    if (item.rir) meta.push(`RIR ${enDescarga ? "3-4" : item.rir}`);
    meta.push(`descanso ${item.descansoTexto}`);

    const filas = regs.map((r, i) => `
      <div class="serie ${r.hecho ? "hecha" : ""}">
        <span class="num">Serie ${i + 1}</span>
        ${ej.sinPeso
          ? `<span class="sin-peso">Sin peso</span>`
          : `<label class="campo">
               <input type="text" inputmode="decimal" autocomplete="off" data-campo="peso" data-serie="${i}"
                      value="${esc(r.peso)}" placeholder="—" aria-label="Peso de la serie ${i + 1}" ${r.hecho ? "disabled" : ""}>
               <span>kg</span>
             </label>`}
        <label class="campo">
          <input type="text" inputmode="numeric" autocomplete="off" data-campo="reps" data-serie="${i}"
                 value="${esc(r.reps)}" placeholder="${esc(item.reps)}" aria-label="${etiquetaReps} de la serie ${i + 1}" ${r.hecho ? "disabled" : ""}>
          <span>${etiquetaReps}</span>
        </label>
        <button class="check" data-accion="serie" data-serie="${i}" aria-label="${r.hecho ? "Desmarcar" : "Marcar"} serie ${i + 1}">${r.hecho ? "✓" : ""}</button>
      </div>`).join("");

    // En abdominales se pueden añadir series sin límite y quitar las añadidas sin hacer
    const ultima = regs[regs.length - 1];
    const puedeQuitar = abdominales && regs.length > item.series && !ultima.hecho;
    const controlesSeries = abdominales ? `
        <button class="boton secundario" data-accion="anadir-serie">+ Añadir serie</button>
        ${puedeQuitar ? `<button class="boton enlace centrado" data-accion="quitar-serie">Quitar la última serie</button>` : ""}` : "";

    const textoBoton = abdominales ? "Finalizar abdominales →" : ultimoFuerza ? "Ir al cardio →" : "Ejercicio hecho →";

    raiz.innerHTML = `
      <header class="cabecera">
        <button class="boton enlace" data-accion="inicio">‹ Inicio</button>
        <p class="marca">Día ${enCurso.dia} · ${esc(s.nombre)}</p>
      </header>
      <div class="progreso" aria-hidden="true"><div style="width:${Math.round((pasoActual / pasosTotales) * 100)}%"></div></div>

      <section class="tarjeta">
        <p class="etiqueta">${abdominales ? "Abdominales · último ejercicio" : `Ejercicio ${k + 1} de ${nFuerza}`}${esPlanB ? " · Plan B" : ""}</p>
        <h1>${esc(ej.nombre)}</h1>
        <div class="botones-ejercicio">
          <button class="boton info" data-accion="ficha" data-id="${idReal}">ⓘ Cómo se hace</button>
          ${base.planB ? `<button class="boton info planb" data-accion="plan-b">⇄ ${esPlanB ? `Volver a: ${esc(base.nombre)}` : `Plan B: ${esc(ejercicioDe(base.planB).nombre)}`}</button>` : ""}
          <button class="boton info molestia ${molestia ? "activa" : ""}" data-accion="molestia" aria-pressed="${molestia}">⚠ ${molestia ? "Molestia anotada" : "Molestia"}</button>
        </div>
        <p class="meta">${meta.join(" · ")}</p>
        ${ej.notaPeso ? `<p class="nota">${esc(ej.notaPeso)}</p>` : ""}
        ${cajaHoy}
        <p class="ultima">${textoUltima}</p>
        <div class="series">${filas}</div>
        ${controlesSeries}
        <p class="pista" id="pista" hidden></p>
      </section>

      <nav class="acciones">
        <div id="descanso" class="descanso" hidden></div>
        <div class="fila-botones">
          ${k > 0 ? `<button class="boton secundario" data-accion="anterior">${abdominales ? "← Cardio" : "← Anterior"}</button>` : ""}
          <button class="boton principal" data-accion="siguiente">${textoBoton}</button>
        </div>
      </nav>`;
    arriba();
    actualizarDescanso();
  }

  function alternarMolestia() {
    const enCurso = leerEnCursoValido();
    const k = enCurso.actual;
    enCurso.molestias = enCurso.molestias || {};
    if (enCurso.molestias[k]) delete enCurso.molestias[k];
    else enCurso.molestias[k] = true;
    Almacen.guardarEnCurso(enCurso);
    const scroll = window.scrollY;
    pantallaEjercicio();
    window.scrollTo(0, scroll);
    if (enCurso.molestias[k]) {
      const base = ejercicioDe(ejerciciosDe(enCurso.sesionId)[k].id);
      const enPlanB = idEfectivo(enCurso, k) !== ejerciciosDe(enCurso.sesionId)[k].id;
      mostrarAviso(base.planB && !enPlanB
        ? "Molestia anotada: no se subirá peso la próxima vez. Puedes cambiar al Plan B."
        : "Molestia anotada: no se subirá peso la próxima vez.");
    }
  }

  // Pregunta "¿Cómo ha ido?" al terminar un ejercicio de fuerza
  function mostrarValoracion() {
    const enCurso = leerEnCursoValido();
    const k = enCurso.actual;
    const ej = ejercicioDe(idEfectivo(enCurso, k));
    const hechas = enCurso.registros[k].filter((r) => r.hecho);
    const peso = !ej.sinPeso && hechas.length ? ` con ${esc(hechas[0].peso)} kg` : "";
    modal.innerHTML = `
      <div class="hoja hoja-corta" role="dialog" aria-modal="true" aria-label="Valoración del ejercicio">
        <div class="hoja-cabecera">
          <h2>¿Cómo ha ido?</h2>
          <button class="cerrar" data-accion="cerrar-ficha" aria-label="Cerrar">✕</button>
        </div>
        <p class="meta">${esc(ej.nombre)}${peso}</p>
        <button class="opcion" data-accion="valorar" data-valor="facil"><strong>Fácil</strong><span>Me sobraban más de 3 repeticiones</span></button>
        <button class="opcion" data-accion="valorar" data-valor="justo"><strong>Justo</strong><span>Me quedaban 1-3 repeticiones</span></button>
        <button class="opcion" data-accion="valorar" data-valor="duro"><strong>Muy duro</strong><span>No podía hacer ni una más</span></button>
        <button class="boton enlace centrado" data-accion="valorar" data-valor="">Saltar</button>
      </div>`;
    modal.hidden = false;
    document.body.classList.add("sin-scroll");
  }

  function valorar(valor) {
    const enCurso = leerEnCursoValido();
    enCurso.valoraciones = enCurso.valoraciones || {};
    enCurso.valoraciones[enCurso.actual] = valor || null;
    Almacen.guardarEnCurso(enCurso);
    cerrarFicha();
    siguiente();
  }

  function anadirSerie() {
    const enCurso = leerEnCursoValido();
    const regs = enCurso.registros[enCurso.actual];
    regs.push({ peso: "", reps: "", hecho: false });
    Almacen.guardarEnCurso(enCurso);
    pantallaEjercicio();
    const nueva = raiz.querySelectorAll(".serie");
    if (nueva.length) nueva[nueva.length - 1].scrollIntoView({ block: "center" });
  }

  function quitarSerie() {
    const enCurso = leerEnCursoValido();
    const regs = enCurso.registros[enCurso.actual];
    const item = ejerciciosDe(enCurso.sesionId)[enCurso.actual];
    if (regs.length > item.series && !regs[regs.length - 1].hecho) regs.pop();
    Almacen.guardarEnCurso(enCurso);
    pantallaEjercicio();
  }

  function marcarSerie(i) {
    const enCurso = leerEnCursoValido();
    const k = enCurso.actual;
    const item = ejerciciosDe(enCurso.sesionId)[k];
    const ej = ejercicioDe(idEfectivo(enCurso, k));
    const r = enCurso.registros[k][i];

    if (!r.hecho) {
      if (!ej.sinPeso && numero(r.peso) === null) {
        mostrarPista(`Apunta el peso de la serie ${i + 1} antes de marcarla.`);
        enfocar("peso", i);
        return;
      }
      if (numero(r.reps) === null) {
        mostrarPista(`Apunta ${ej.unidad === "segundos" ? "los segundos" : "las repeticiones"} de la serie ${i + 1} antes de marcarla.`);
        enfocar("reps", i);
        return;
      }
      r.hecho = true;
      enCurso.descansoFin = Date.now() + item.descanso * 1000;
    } else {
      r.hecho = false;
    }
    Almacen.guardarEnCurso(enCurso);
    const scroll = window.scrollY;
    pantallaEjercicio();
    window.scrollTo(0, scroll);
  }

  function enfocar(campo, i) {
    const input = raiz.querySelector(`input[data-campo="${campo}"][data-serie="${i}"]`);
    if (input) input.focus();
  }

  function siguiente() {
    const enCurso = leerEnCursoValido();
    const nFuerza = numFuerza(enCurso.sesionId);
    const pendientes = enCurso.registros[enCurso.actual].filter((r) => !r.hecho).length;
    const hechas = enCurso.registros[enCurso.actual].length - pendientes;
    const valoraciones = enCurso.valoraciones || {};
    if (!esAbdominales(enCurso) && hechas > 0 && !(enCurso.actual in valoraciones)) {
      return mostrarValoracion();
    }
    if (esAbdominales(enCurso)) {
      enCurso.paso = "resumen";
    } else if (enCurso.actual < nFuerza - 1) {
      enCurso.actual += 1;
    } else {
      enCurso.paso = "cardio";
    }
    Almacen.guardarEnCurso(enCurso);
    continuar();
    if (pendientes > 0) {
      mostrarAviso(`${pendientes} serie${pendientes > 1 ? "s" : ""} sin marcar: no contará${pendientes > 1 ? "n" : ""} como hecha${pendientes > 1 ? "s" : ""}.`);
    }
  }

  function anterior() {
    const enCurso = leerEnCursoValido();
    const nFuerza = numFuerza(enCurso.sesionId);
    if (enCurso.paso === "cardio") {
      // Del cardio se vuelve al último ejercicio de fuerza
      enCurso.paso = "ejercicio";
      enCurso.actual = nFuerza - 1;
    } else if (esAbdominales(enCurso)) {
      // De abdominales se vuelve al cardio
      enCurso.paso = "cardio";
    } else if (enCurso.actual > 0) {
      enCurso.actual -= 1;
    }
    Almacen.guardarEnCurso(enCurso);
    continuar();
  }

  function irAAbdominales(enCurso) {
    enCurso.paso = "ejercicio";
    enCurso.actual = numFuerza(enCurso.sesionId);
    Almacen.guardarEnCurso(enCurso);
    pantallaEjercicio();
  }

  /* ---------------- Temporizador de descanso ---------------- */

  function pararDescanso() {
    if (intervaloDescanso) { clearInterval(intervaloDescanso); intervaloDescanso = null; }
  }

  function actualizarDescanso() {
    pararDescanso();
    const caja = document.getElementById("descanso");
    const enCurso = leerEnCursoValido();
    if (!caja || !enCurso || !enCurso.descansoFin) return;

    const pintar = () => {
      const quedan = Math.ceil((enCurso.descansoFin - Date.now()) / 1000);
      caja.hidden = false;
      if (quedan > 0) {
        const m = Math.floor(quedan / 60);
        const s = String(quedan % 60).padStart(2, "0");
        caja.className = "descanso";
        caja.innerHTML = `<span>Descanso</span><strong>${m}:${s}</strong><button class="boton enlace" data-accion="saltar-descanso">Saltar</button>`;
        return true;
      }
      caja.className = "descanso listo";
      caja.innerHTML = `<span>Descanso terminado</span><strong>¡A por ello!</strong><button class="boton enlace" data-accion="saltar-descanso">Ocultar</button>`;
      pararDescanso();
      return false;
    };

    if (pintar()) intervaloDescanso = setInterval(pintar, 1000);
  }

  function saltarDescanso() {
    const enCurso = leerEnCursoValido();
    if (enCurso) { enCurso.descansoFin = null; Almacen.guardarEnCurso(enCurso); }
    pararDescanso();
    const caja = document.getElementById("descanso");
    if (caja) caja.hidden = true;
  }

  /* ---------------- Pantalla: Cardio ---------------- */
  // El cardio admite varios bloques (p. ej. 20 min de bici + 45 min de cinta).
  // "borrador" es lo que estás rellenando; "bloques" lo ya añadido a la lista.

  function borradorVacio() { return { tipo: "", minutos: "", intensidad: null }; }

  function textoBloque(b) {
    return `${esc(b.tipo)} · ${esc(b.minutos)} min · intensidad ${b.intensidad}/10`;
  }

  function pantallaCardio() {
    pararDescanso();
    const enCurso = leerEnCursoValido();
    if (!enCurso) return pantallaInicio();
    const s = sesionDe(enCurso.sesionId);
    const { bloques, borrador: c } = enCurso.cardio;
    const total = bloques.reduce((suma, b) => suma + (numero(b.minutos) || 0), 0);
    const nF = numFuerza(enCurso.sesionId);

    raiz.innerHTML = `
      <header class="cabecera">
        <button class="boton enlace" data-accion="inicio">‹ Inicio</button>
        <p class="marca">Día ${enCurso.dia} · ${esc(s.nombre)}</p>
      </header>
      <div class="progreso" aria-hidden="true"><div style="width:${Math.round((nF / (nF + 2)) * 100)}%"></div></div>

      <section class="tarjeta">
        <p class="etiqueta">Ejercicios de fuerza terminados</p>
        <h1>Cardio</h1>
        <p class="meta">Apunta cada máquina o actividad por separado. Después vienen los abdominales.</p>
        ${bloques.length ? `
          <ul class="bloques">
            ${bloques.map((b, i) => `
              <li>
                <span>${textoBloque(b)}</span>
                <button class="quitar" data-accion="cardio-quitar" data-indice="${i}" aria-label="Quitar ${esc(b.tipo)}">✕</button>
              </li>`).join("")}
          </ul>
          <p class="total">Total: ${total} min</p>` : ""}
      </section>

      <section class="tarjeta">
        <p class="etiqueta">${bloques.length ? "Añadir otro" : "Añadir cardio"}</p>

        <p class="subtitulo">Tipo</p>
        <div class="chips">
          ${TIPOS_CARDIO.map((t) =>
            `<button class="chip ${c.tipo === t ? "activo" : ""}" data-accion="cardio-tipo" data-valor="${t}">${t}</button>`
          ).join("")}
        </div>

        <p class="subtitulo">Minutos</p>
        <label class="campo ancho">
          <input type="text" inputmode="numeric" autocomplete="off" data-campo="cardio-minutos"
                 value="${esc(c.minutos)}" placeholder="Ej.: 20" aria-label="Minutos de cardio">
          <span>min</span>
        </label>

        <p class="subtitulo">Intensidad percibida</p>
        <div class="chips intensidad">
          ${Array.from({ length: 10 }, (_, i) => i + 1).map((n) =>
            `<button class="chip ${c.intensidad === n ? "activo" : ""}" data-accion="cardio-intensidad" data-valor="${n}">${n}</button>`
          ).join("")}
        </div>
        <p class="nota">1 = muy suave · 5 = moderado, puedes hablar con esfuerzo · 10 = máximo esfuerzo</p>
        <button class="boton secundario" data-accion="cardio-anadir">+ Añadir a la lista</button>
        <p class="pista" id="pista" hidden></p>
      </section>

      <nav class="acciones">
        <div class="fila-botones">
          <button class="boton principal" data-accion="cardio-guardar">Ir a abdominales →</button>
        </div>
        <div class="fila-botones">
          <button class="boton secundario" data-accion="anterior">← Ejercicios</button>
          ${bloques.length ? "" : `<button class="boton secundario" data-accion="cardio-no">Hoy no hago cardio</button>`}
        </div>
      </nav>`;
    arriba();
  }

  function cardioElegir(campo, valor) {
    const enCurso = leerEnCursoValido();
    enCurso.cardio.borrador[campo] = valor;
    Almacen.guardarEnCurso(enCurso);
    // Repinta solo los chips para no perder lo escrito
    raiz.querySelectorAll(`[data-accion="cardio-${campo}"]`).forEach((b) => {
      const v = campo === "intensidad" ? Number(b.dataset.valor) : b.dataset.valor;
      b.classList.toggle("activo", v === valor);
    });
  }

  // Devuelve "vacio", "completo" o el texto de lo que falta
  function estadoBorrador(c) {
    if (!c.tipo && !c.minutos && !c.intensidad) return "vacio";
    if (!c.tipo) return "Elige el tipo de cardio.";
    if (numero(c.minutos) === null || numero(c.minutos) <= 0) return "Apunta los minutos.";
    if (!c.intensidad) return "Elige la intensidad del 1 al 10.";
    return "completo";
  }

  function cardioAnadir() {
    const enCurso = leerEnCursoValido();
    const c = enCurso.cardio.borrador;
    const estado = estadoBorrador(c);
    if (estado === "vacio") return mostrarPista("Elige tipo, minutos e intensidad antes de añadir.");
    if (estado !== "completo") return mostrarPista(estado);
    enCurso.cardio.bloques.push({ tipo: c.tipo, minutos: String(numero(c.minutos)), intensidad: c.intensidad });
    enCurso.cardio.borrador = borradorVacio();
    Almacen.guardarEnCurso(enCurso);
    pantallaCardio();
    mostrarAviso(`${c.tipo} añadido. Puedes añadir otro o ir a abdominales.`);
  }

  function cardioQuitar(i) {
    const enCurso = leerEnCursoValido();
    enCurso.cardio.bloques.splice(i, 1);
    Almacen.guardarEnCurso(enCurso);
    pantallaCardio();
  }

  function cardioGuardar() {
    const enCurso = leerEnCursoValido();
    const c = enCurso.cardio.borrador;
    const estado = estadoBorrador(c);
    // Si dejaste uno rellenado sin pulsar "Añadir", se añade solo
    if (estado === "completo") {
      enCurso.cardio.bloques.push({ tipo: c.tipo, minutos: String(numero(c.minutos)), intensidad: c.intensidad });
      enCurso.cardio.borrador = borradorVacio();
    } else if (estado !== "vacio") {
      return mostrarPista(`${estado} O borra lo que has empezado a rellenar.`);
    }
    if (!enCurso.cardio.bloques.length) {
      return mostrarPista("Añade al menos un cardio o pulsa «Hoy no hago cardio».");
    }
    enCurso.cardioHecho = true;
    irAAbdominales(enCurso);
  }

  function cardioNo() {
    const enCurso = leerEnCursoValido();
    enCurso.cardioHecho = false;
    enCurso.cardio = { bloques: [], borrador: borradorVacio() };
    irAAbdominales(enCurso);
  }

  /* ---------------- Pantalla: Resumen ---------------- */

  function detalleSeries(ej, registros) {
    const hechas = registros.filter((r) => r.hecho);
    if (!hechas.length) return "Sin series registradas";
    return hechas.map((r) => {
      if (ej.sinPeso) return `${r.reps}${ej.unidad === "segundos" ? " s" : ""}`;
      return `${r.peso} kg × ${r.reps}`;
    }).join(" · ");
  }

  function pantallaResumen() {
    pararDescanso();
    const enCurso = leerEnCursoValido();
    if (!enCurso) return pantallaInicio();
    const s = sesionDe(enCurso.sesionId);
    const minutosTotales = Math.max(1, Math.round((Date.now() - enCurso.inicio) / 60000));
    const bloques = enCurso.cardio.bloques;
    const totalCardio = bloques.reduce((suma, b) => suma + (numero(b.minutos) || 0), 0);
    const textoCardio = enCurso.cardioHecho && bloques.length
      ? bloques.map(textoBloque).join("<br>") + (bloques.length > 1 ? `<br>Total: ${totalCardio} min` : "")
      : "Hoy sin cardio";
    const n = PROGRAMA.rotacion.length;
    const proxima = sesionDe(PROGRAMA.rotacion[(PROGRAMA.rotacion.indexOf(enCurso.sesionId) + 1) % n]).nombre;

    // Qué pasará la próxima vez en cada ejercicio de fuerza
    let proximaVez = "";
    if (enCurso.descarga) {
      proximaVez = `<p class="nota">Sesión de descarga: no cuenta para subir peso.</p>`;
    } else {
      const cambios = s.ejercicios.map((it, k) => {
        const id = idEfectivo(enCurso, k);
        const ej = ejercicioDe(id);
        const actual = entradaActual(enCurso, k);
        if (!actual.series.length) return null;
        const sug = Progresion.sugerencia([actual].concat(entradasDe(id)), it, ej);
        if (sug.accion !== "subir" && sug.accion !== "bajar") return null;
        const antes = Progresion.pesoDe(actual);
        const detalle = sug.peso != null && antes != null && sug.peso !== antes ? `${kg(antes)} → ${kg(sug.peso)}` : esc(sug.texto);
        return `<li class="cambio-${sug.accion}"><strong>${sug.accion === "subir" ? "↑" : "↓"} ${esc(ej.nombre)}</strong><span>${detalle}</span></li>`;
      }).filter(Boolean);
      proximaVez = cambios.length
        ? `<p class="subtitulo">La próxima vez</p><ul class="resumen proxima">${cambios.join("")}</ul>`
        : `<p class="nota">La próxima vez mantienes los pesos: intenta sumar repeticiones.</p>`;
    }

    raiz.innerHTML = `
      <header class="cabecera">
        <button class="boton enlace" data-accion="inicio">‹ Inicio</button>
        <p class="marca">Día ${enCurso.dia} · ${esc(s.nombre)}</p>
      </header>

      <section class="tarjeta destacada">
        <p class="etiqueta">Resumen del entrenamiento${enCurso.descarga ? " · descarga" : ""}</p>
        <h1>¡Buen trabajo!</h1>
        <p class="meta">Duración: ${minutosTotales} min</p>
        <ul class="resumen">
          ${s.ejercicios.map((it, k) => {
            const idReal = idEfectivo(enCurso, k);
            const ej = ejercicioDe(idReal);
            return `<li><strong>${esc(ej.nombre)}${idReal !== it.id ? " <em>(Plan B)</em>" : ""}</strong><span>${esc(detalleSeries(ej, enCurso.registros[k]))}</span></li>`;
          }).join("")}
          <li><strong>Cardio</strong><span>${textoCardio}</span></li>
          <li><strong>${esc(ejercicioDe(PROGRAMA.abdominales.id).nombre)}</strong><span>${esc(detalleSeries(ejercicioDe(PROGRAMA.abdominales.id), enCurso.registros[s.ejercicios.length]))}</span></li>
        </ul>
        ${proximaVez}
        <p class="nota">Próxima sesión: ${esc(proxima)}</p>
      </section>

      <nav class="acciones">
        <div class="fila-botones">
          <button class="boton principal" data-accion="finalizar">Finalizar entrenamiento</button>
        </div>
        <div class="fila-botones">
          <button class="boton secundario" data-accion="volver-abdominales">← Abdominales</button>
        </div>
      </nav>`;
    arriba();
  }

  function finalizar() {
    const enCurso = leerEnCursoValido();
    if (!enCurso) return pantallaInicio();
    const s = sesionDe(enCurso.sesionId);
    const historial = Almacen.leerHistorial();

    const idEntreno = Sincro.nuevoId();
    historial.push({
      id: idEntreno,
      fecha: new Date().toISOString(),
      dia: enCurso.dia,
      sesionId: enCurso.sesionId,
      descarga: !!enCurso.descarga,
      duracionMin: Math.max(1, Math.round((Date.now() - enCurso.inicio) / 60000)),
      ejercicios: ejerciciosDe(enCurso.sesionId).map((it, k) => ({
        id: idEfectivo(enCurso, k),
        original: it.id,
        seriesPlan: enCurso.registros[k].length,
        valoracion: (enCurso.valoraciones || {})[k] || null,
        molestia: !!(enCurso.molestias || {})[k],
        series: enCurso.registros[k].filter((r) => r.hecho).map((r) => ({
          peso: numero(r.peso),
          reps: numero(r.reps)
        }))
      })),
      cardio: enCurso.cardioHecho
        ? enCurso.cardio.bloques.map((b) => ({ tipo: b.tipo, minutos: numero(b.minutos), intensidad: b.intensidad }))
        : []
    });
    Almacen.guardarHistorial(historial);

    const n = PROGRAMA.rotacion.length;
    const siguienteIndice = (PROGRAMA.rotacion.indexOf(enCurso.sesionId) + 1) % n;
    const estado = leerEstado();
    estado.indiceRotacion = siguienteIndice;
    estado.numeroDia = enCurso.dia + 1;
    let finDescarga = false;
    if (enCurso.descarga) {
      estado.descargaRestantes = Math.max(0, estado.descargaRestantes - 1);
      if (estado.descargaRestantes === 0) {
        estado.entrenosBloque = 0;
        estado.recordarDescargaEn = 0;
        finDescarga = true;
      }
    } else {
      estado.entrenosBloque += 1;
    }
    Almacen.guardarEstado(estado);
    Almacen.borrarEnCurso();
    Sincro.encolar(idEntreno);
    sincronizar();

    pantallaInicio();
    mostrarAviso(finDescarga
      ? "Descarga terminada. Empieza un bloque nuevo: vuelves a tus pesos."
      : `Entrenamiento guardado. Próxima sesión: ${sesionDe(PROGRAMA.rotacion[siguienteIndice]).nombre}.`);
  }

  /* ---------------- Ficha del ejercicio ---------------- */

  function abrirFicha(id) {
    const ej = ejercicioDe(id);
    const lista = (arr) => `<ul>${arr.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    const progreso = registrosDe(id, 5);
    modal.innerHTML = `
      <div class="hoja" role="dialog" aria-modal="true" aria-label="${esc(ej.nombre)}">
        <div class="hoja-cabecera">
          <h2>${esc(ej.nombre)}</h2>
          <button class="cerrar" data-accion="cerrar-ficha" aria-label="Cerrar">✕</button>
        </div>
        <div class="fotos">
          <figure><img src="img/ejercicios/${id}-1.jpg" alt="${esc(ej.nombre)}: posición inicial"><figcaption>Inicio</figcaption></figure>
          <figure><img src="img/ejercicios/${id}-2.jpg" alt="${esc(ej.nombre)}: posición final"><figcaption>Final</figcaption></figure>
        </div>
        <p class="foto-pendiente" hidden>Sin foto para este ejercicio: guíate por las instrucciones y el vídeo.</p>
        <h3>Colocación</h3>${lista(ej.colocacion)}
        <h3>Movimiento</h3>${lista(ej.movimiento)}
        <h3>Claves y errores típicos</h3>${lista(ej.claves)}
        ${ej.notaPeso ? `<p class="nota">${esc(ej.notaPeso)}</p>` : ""}
        ${ej.planB ? `<p class="nota">Plan B si la máquina está ocupada: <strong>${esc(ejercicioDe(ej.planB).nombre)}</strong></p>` : ""}
        <h3>Tu progreso</h3>
        ${progreso.length
          ? `<ul class="progreso-lista">${progreso.map((p) =>
              `<li><span>${esc(fechaCorta(p.fecha))}</span>${esc(textoSeriesHechas(ej, p.series))}</li>`).join("")}</ul>`
          : `<p class="nota">Todavía no lo has hecho.</p>`}
        <a class="boton secundario" href="https://www.youtube.com/results?search_query=${encodeURIComponent(ej.video)}"
           target="_blank" rel="noopener">▶ Ver vídeo en YouTube</a>
        <button class="boton principal" data-accion="cerrar-ficha">Entendido</button>
      </div>`;

    // Si falta una foto se quita; si faltan las dos, se muestra el aviso
    const fotos = modal.querySelector(".fotos");
    const imgs = Array.from(fotos.querySelectorAll("img"));
    let fallos = 0;
    imgs.forEach((img) => img.addEventListener("error", () => {
      img.closest("figure").remove();
      if (++fallos === imgs.length) {
        fotos.remove();
        modal.querySelector(".foto-pendiente").hidden = false;
      }
    }));

    modal.hidden = false;
    document.body.classList.add("sin-scroll");
    modal.scrollTop = 0;
  }

  /* ---------------- Pantallas: Historial ---------------- */

  function pantallaHistorial() {
    pararDescanso();
    const h = Almacen.leerHistorial();
    const filas = h.map((e, i) => ({ e, i })).reverse().map(({ e, i }) => {
      const s = sesionDe(e.sesionId);
      const cardio = cardioDe(e).reduce((suma, b) => suma + (b.minutos || 0), 0);
      return `
        <li>
          <button class="fila-ejercicio sin-numero" data-accion="ver-entreno" data-indice="${i}">
            <span>${esc(fechaCorta(e.fecha))} · ${esc(s ? s.nombre : e.sesionId)}</span>
            <small>Día ${e.dia} · ${e.duracionMin} min${cardio ? ` · cardio ${cardio} min` : ""}</small>
          </button>
        </li>`;
    }).join("");

    raiz.innerHTML = `
      <header class="cabecera">
        <button class="boton enlace" data-accion="inicio">‹ Inicio</button>
        <p class="marca">Historial</p>
      </header>
      <section class="tarjeta">
        <p class="etiqueta">Tus entrenamientos</p>
        <h1>Historial</h1>
        ${h.length
          ? `<p class="meta">${h.length} entrenamiento${h.length === 1 ? "" : "s"}. Toca uno para ver el detalle.</p>
             <ul class="lista-ejercicios">${filas}</ul>`
          : `<p class="meta">Aún no has terminado ningún entrenamiento.</p>`}
      </section>`;
    arriba();
  }

  function pantallaDetalle(i) {
    const h = Almacen.leerHistorial();
    const e = h[i];
    if (!e) return pantallaHistorial();
    const s = sesionDe(e.sesionId);
    const idAbs = PROGRAMA.abdominales.id;
    const fila = (x) => {
      const ej = ejercicioDe(x.id);
      const nombre = ej ? ej.nombre : x.id;
      const planB = x.original && x.original !== x.id ? " <em>(Plan B)</em>" : "";
      const detalle = x.series.length && ej ? textoSeriesHechas(ej, x.series) : "Sin series registradas";
      const textosValoracion = { facil: "Fácil", justo: "Justo", duro: "Muy duro" };
      const extras = [x.valoracion ? textosValoracion[x.valoracion] : "", x.molestia ? "⚠ molestia" : ""].filter(Boolean).join(" · ");
      return `<li><strong>${esc(nombre)}${planB}</strong><span>${esc(detalle)}${extras ? ` · ${esc(extras)}` : ""}</span></li>`;
    };
    const fuerza = e.ejercicios.filter((x) => (x.original || x.id) !== idAbs);
    const abs = e.ejercicios.filter((x) => (x.original || x.id) === idAbs);
    const bloques = cardioDe(e);
    const total = bloques.reduce((suma, b) => suma + (b.minutos || 0), 0);
    const textoCardio = bloques.length
      ? bloques.map((b) => `${esc(b.tipo)} · ${formatoNum(b.minutos)} min · intensidad ${b.intensidad}/10`).join("<br>") +
        (bloques.length > 1 ? `<br>Total: ${total} min` : "")
      : "Sin cardio";

    raiz.innerHTML = `
      <header class="cabecera">
        <button class="boton enlace" data-accion="historial">‹ Historial</button>
        <p class="marca">${esc(fechaCorta(e.fecha))}</p>
      </header>
      <section class="tarjeta">
        <p class="etiqueta">${esc(fechaCorta(e.fecha))} · ${haceCuanto(e.fecha)}</p>
        <h1>Día ${e.dia} · ${esc(s ? s.nombre : e.sesionId)}</h1>
        <p class="meta">Duración: ${e.duracionMin} min${e.descarga ? " · sesión de descarga" : ""}</p>
        <ul class="resumen">
          ${fuerza.map(fila).join("")}
          <li><strong>Cardio</strong><span>${textoCardio}</span></li>
          ${abs.map(fila).join("")}
        </ul>
        <button class="boton enlace peligro" data-accion="borrar-entreno" data-indice="${i}">${confirmarBorrar === i ? "Pulsa otra vez para borrarlo" : "Borrar este entrenamiento"}</button>
      </section>`;
    arriba();
  }

  function borrarEntreno(i) {
    if (confirmarBorrar !== i) {
      confirmarBorrar = i;
      return pantallaDetalle(i);
    }
    confirmarBorrar = null;
    const h = Almacen.leerHistorial();
    const [borrado] = h.splice(i, 1);
    Almacen.guardarHistorial(h);
    if (borrado && borrado.id) { Sincro.encolarBorrado(borrado.id); sincronizar(); }
    pantallaHistorial();
    mostrarAviso("Entrenamiento borrado del historial.");
  }

  function cerrarFicha() {
    modal.hidden = true;
    modal.innerHTML = "";
    document.body.classList.remove("sin-scroll");
  }

  /* ---------------- Eventos ---------------- */

  raiz.addEventListener("click", (e) => {
    const b = e.target.closest("[data-accion]");
    if (!b) return;
    const accion = b.dataset.accion;
    if (accion !== "reiniciar") confirmarReinicio = false;
    if (accion !== "descartar") confirmarDescartar = false;
    if (accion !== "borrar-entreno") confirmarBorrar = null;

    switch (accion) {
      case "inicio": pantallaInicio(); break;
      case "empezar": empezar(b.dataset.sesion); break;
      case "continuar": continuar(); break;
      case "ficha": abrirFicha(b.dataset.id); break;
      case "serie": marcarSerie(Number(b.dataset.serie)); break;
      case "siguiente": siguiente(); break;
      case "anterior": anterior(); break;
      case "saltar-descanso": saltarDescanso(); break;
      case "cardio-tipo": cardioElegir("tipo", b.dataset.valor); break;
      case "cardio-intensidad": cardioElegir("intensidad", Number(b.dataset.valor)); break;
      case "cardio-guardar": cardioGuardar(); break;
      case "cardio-no": cardioNo(); break;
      case "cardio-anadir": cardioAnadir(); break;
      case "cardio-quitar": cardioQuitar(Number(b.dataset.indice)); break;
      case "volver-abdominales": irAAbdominales(leerEnCursoValido()); break;
      case "anadir-serie": anadirSerie(); break;
      case "quitar-serie": quitarSerie(); break;
      case "finalizar": finalizar(); break;
      case "plan-b": cambiarPlanB(); break;
      case "molestia": alternarMolestia(); break;
      case "descarga-empezar": {
        const estado = leerEstado();
        estado.descargaRestantes = PROGRESION.sesionesDescarga;
        Almacen.guardarEstado(estado);
        pantallaInicio();
        mostrarAviso("Descarga activada para las próximas sesiones.");
        break;
      }
      case "descarga-posponer": {
        const estado = leerEstado();
        estado.recordarDescargaEn = estado.entrenosBloque + 2;
        Almacen.guardarEstado(estado);
        pantallaInicio();
        break;
      }
      case "historial": pantallaHistorial(); break;
      case "ver-entreno": pantallaDetalle(Number(b.dataset.indice)); break;
      case "borrar-entreno": borrarEntreno(Number(b.dataset.indice)); break;
      case "descartar":
        if (confirmarDescartar) {
          confirmarDescartar = false;
          Almacen.borrarEnCurso();
          pantallaInicio();
          mostrarAviso("Entrenamiento descartado.");
        } else {
          confirmarDescartar = true;
          pantallaInicio();
        }
        break;
      case "reiniciar":
        if (confirmarReinicio) {
          confirmarReinicio = false;
          Almacen.borrarTodo();
          pantallaAjustes();
          mostrarAviso("Datos del móvil borrados. Vuelves al Día 1.");
        } else {
          confirmarReinicio = true;
          pantallaAjustes();
        }
        break;
    }
  });

  raiz.addEventListener("input", (e) => {
    const campo = e.target.dataset.campo;
    if (!campo) return;
    const enCurso = leerEnCursoValido();
    if (!enCurso) return;
    const pista = document.getElementById("pista");
    if (pista) pista.hidden = true;

    if (campo === "cardio-minutos") {
      enCurso.cardio.borrador.minutos = e.target.value.trim();
      Almacen.guardarEnCurso(enCurso);
      return;
    }

    const i = Number(e.target.dataset.serie);
    const regs = enCurso.registros[enCurso.actual];
    regs[i][campo] = e.target.value.trim();

    // El peso se copia a las series siguientes que aún no están hechas
    if (campo === "peso") {
      for (let j = i + 1; j < regs.length; j++) {
        if (regs[j].hecho) continue;
        regs[j].peso = regs[i].peso;
        const input = raiz.querySelector(`input[data-campo="peso"][data-serie="${j}"]`);
        if (input) input.value = regs[j].peso;
      }
    }
    Almacen.guardarEnCurso(enCurso);
  });

  modal.addEventListener("click", (e) => {
    const valorarBtn = e.target.closest('[data-accion="valorar"]');
    if (valorarBtn) return valorar(valorarBtn.dataset.valor);
    if (e.target === modal || e.target.closest('[data-accion="cerrar-ficha"]')) cerrarFicha();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) cerrarFicha();
  });

  // Al volver a la app (p. ej. tras bloquear el móvil) se recalcula el descanso
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && document.getElementById("descanso")) actualizarDescanso();
  });

  /* ---------------- Sincronización y Ajustes ---------------- */

  function textoSync() {
    const r = Sincro.resumen();
    if (!r.configurada) return "☁ sin sincronizar";
    if (r.error && r.pendientes) return `☁ ${r.pendientes} pendiente${r.pendientes === 1 ? "" : "s"} (error)`;
    if (r.pendientes) return `☁ ${r.pendientes} pendiente${r.pendientes === 1 ? "" : "s"}`;
    return "☁ sincronizado";
  }

  function refrescarSync() {
    const el = document.getElementById("estado-sync");
    if (el) el.textContent = textoSync();
    const panel = document.getElementById("panel-sync");
    if (panel) panel.innerHTML = htmlEstadoSync();
  }

  function sincronizar() {
    Sincro.enviar().then(refrescarSync, refrescarSync);
  }

  function htmlEstadoSync() {
    const r = Sincro.resumen();
    if (!r.configurada) return `<p class="meta">Sin configurar. Tus datos solo están en este móvil.</p>`;
    const ultima = r.ultima ? `${fechaCorta(r.ultima)} a las ${new Date(r.ultima).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}` : "todavía no";
    return `
      <p class="meta">Última sincronización: ${esc(ultima)}<br>
      Pendientes de enviar: ${r.pendientes}${typeof navigator !== "undefined" && navigator.onLine === false ? " · ahora sin conexión" : ""}</p>
      ${r.error ? `<p class="aviso-ejercicio">⚠ Último error: ${esc(r.error)}</p>` : ""}`;
  }

  function pantallaAjustes() {
    pararDescanso();
    const r = Sincro.resumen();
    raiz.innerHTML = `
      <header class="cabecera">
        <button class="boton enlace" data-accion="inicio">‹ Inicio</button>
        <p class="marca">Ajustes</p>
      </header>

      <section class="tarjeta">
        <p class="etiqueta">Copia en Google Sheets</p>
        <h1>Sincronización</h1>
        <div id="panel-sync">${htmlEstadoSync()}</div>

        <p class="subtitulo">URL de la aplicación web</p>
        <label class="campo ancho-total">
          <input type="url" id="sync-url" autocomplete="off" autocapitalize="off" spellcheck="false"
                 placeholder="https://script.google.com/macros/s/…/exec" value="${esc(r.url)}">
        </label>
        <p class="subtitulo">Clave secreta</p>
        <label class="campo ancho-total">
          <input type="text" id="sync-clave" autocomplete="off" autocapitalize="off" spellcheck="false"
                 placeholder="La misma que pusiste en Codigo.gs" value="${esc(r.clave)}">
        </label>
        <p class="pista" id="pista" hidden></p>
        <button class="boton principal" data-accion="sync-guardar">${r.configurada ? "Guardar y probar de nuevo" : "Guardar y probar conexión"}</button>
        ${r.configurada ? `
          <button class="boton secundario" data-accion="sync-ahora">Sincronizar ahora</button>
          <button class="boton secundario" data-accion="sync-recuperar">Recuperar desde Google Sheets</button>
          <p class="nota">«Recuperar» trae los entrenamientos que estén en la hoja y falten en este móvil (por ejemplo, si cambias de iPhone). No borra nada.</p>
          <button class="boton enlace centrado peligro" data-accion="sync-desconectar">Desconectar de Google Sheets</button>` : ""}
      </section>

      <section class="tarjeta">
        <p class="etiqueta">Datos del móvil</p>
        <p class="meta">Borra el historial y vuelve al Día 1 en este móvil. Lo que ya esté en Google Sheets no se borra.</p>
        <button class="boton enlace centrado peligro" data-accion="reiniciar">${confirmarReinicio ? "Pulsa otra vez para borrar los datos del móvil" : "Borrar datos del móvil"}</button>
      </section>
      <p class="pie version">Versión ${VERSION_APP}</p>`;
    arriba();
  }

  async function conBoton(b, textoEspera, tarea) {
    const original = b.textContent;
    b.disabled = true;
    b.textContent = textoEspera;
    try { await tarea(); } finally { b.disabled = false; b.textContent = original; }
  }

  async function syncGuardar(b) {
    const url = document.getElementById("sync-url").value.trim();
    const clave = document.getElementById("sync-clave").value.trim();
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) {
      return mostrarPista("La URL debe empezar por https://script.google.com/ y terminar en /exec.");
    }
    if (clave.length < 6) return mostrarPista("La clave debe tener al menos 6 caracteres.");
    await conBoton(b, "Probando…", async () => {
      try {
        await Sincro.probar(url, clave);
      } catch (e) {
        return mostrarPista(`No se ha podido conectar: ${e.message}`);
      }
      const eraNueva = !Sincro.resumen().configurada;
      Sincro.configurar(url, clave);
      if (eraNueva) Sincro.encolarTodo();
      await Sincro.enviar();
      pantallaAjustes();
      mostrarAviso("Conectado con Google Sheets.");
    });
  }

  async function syncRecuperar(b) {
    await conBoton(b, "Recuperando…", async () => {
      try {
        const n = await Sincro.recuperar();
        pantallaAjustes();
        mostrarAviso(n ? `Recuperados ${n} entrenamiento${n === 1 ? "" : "s"}.` : "No faltaba nada: el móvil ya estaba al día.");
      } catch (e) {
        mostrarPista(`No se ha podido recuperar: ${e.message}`);
      }
    });
  }

  raiz.addEventListener("click", (e) => {
    const b = e.target.closest("[data-accion]");
    if (!b) return;
    switch (b.dataset.accion) {
      case "ajustes": confirmarReinicio = false; pantallaAjustes(); break;
      case "sync-guardar": syncGuardar(b); break;
      case "sync-ahora":
        conBoton(b, "Sincronizando…", async () => {
          const ok = await Sincro.enviar();
          refrescarSync();
          mostrarAviso(ok ? "Sincronizado." : "No se ha podido sincronizar. Se reintentará con cobertura.");
        });
        break;
      case "sync-recuperar": syncRecuperar(b); break;
      case "sync-desconectar":
        Sincro.desconectar();
        pantallaAjustes();
        mostrarAviso("Desconectado. Los datos siguen en el móvil y en la hoja.");
        break;
    }
  });

  // Reintentos automáticos: al abrir, al recuperar cobertura y al volver a la app
  window.addEventListener("online", sincronizar);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) sincronizar(); });

  /* ---------------- App instalable y sin conexión ---------------- */

  function mostrarActualizacion(sw) {
    const barra = document.createElement("div");
    barra.className = "actualizar";
    barra.innerHTML = `<span>Hay una versión nueva de la app.</span><button class="boton principal">Actualizar</button>`;
    barra.querySelector("button").addEventListener("click", () => {
      barra.querySelector("button").textContent = "Actualizando…";
      sw.postMessage("activar");
    });
    document.body.appendChild(barra);
  }

  function registrarServiceWorker() {
    if (!("serviceWorker" in navigator) || !location.protocol.startsWith("http")) return;
    let recargando = false;
    // Solo se recarga al pasar de una versión a otra, no la primera vez que se instala
    const habiaVersion = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (recargando || !habiaVersion) return;
      recargando = true;
      location.reload();
    });
    navigator.serviceWorker.register("sw.js").then((reg) => {
      // Ya había una versión nueva esperando
      if (reg.waiting && navigator.serviceWorker.controller) mostrarActualizacion(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const nuevo = reg.installing;
        if (!nuevo) return;
        nuevo.addEventListener("statechange", () => {
          if (nuevo.state === "installed" && navigator.serviceWorker.controller) mostrarActualizacion(nuevo);
        });
      });
      // Busca versiones nuevas al volver a la app
      document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => { /* sin service worker la app sigue funcionando con conexión */ });

    // Pide al navegador que no borre los datos guardados
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }

  try { registrarServiceWorker(); } catch (e) { /* entornos sin soporte */ }

  Sincro.asegurarIds();
  pantallaInicio();
  sincronizar();
})();
