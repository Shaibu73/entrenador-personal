/* =========================================================
   PROGRESIÓN — el "cerebro" del entrenador
   ---------------------------------------------------------
   Decide qué hacer hoy en cada ejercicio a partir de tus
   últimas sesiones de ese ejercicio. Los números que usa
   (incrementos, % de bajada, descarga...) están en
   PROGRESION, al final de programa.js.

   Cada "entrada" es una sesión anterior del ejercicio,
   de la más reciente a la más antigua:
     { series: [{peso, reps}], seriesPlan, valoracion, molestia }
   (las sesiones de descarga no se usan para progresar)
   ========================================================= */

const Progresion = (function () {

  function rango(texto) {
    const partes = String(texto).split("-").map(Number);
    return [partes[0], partes.length > 1 ? partes[1] : partes[0]];
  }

  function redondear(peso) {
    const paso = PROGRESION.pasoRedondeo;
    return Math.max(0, Math.round(peso / paso) * paso);
  }

  function pesoDe(entrada) {
    const conPeso = entrada.series.filter((s) => s.peso != null);
    return conPeso.length ? Math.max(...conPeso.map((s) => s.peso)) : null;
  }

  function totalReps(entrada) {
    return entrada.series.reduce((suma, s) => suma + (s.reps || 0), 0);
  }

  function kg(n) { return `${String(n).replace(".", ",")} kg`; }

  // Analiza cómo fue una sesión respecto al rango de repeticiones
  function analizar(entrada, item) {
    const [min, max] = rango(item.reps);
    const plan = entrada.seriesPlan || item.series;
    const completas = entrada.series.length >= plan;
    return {
      completas,
      todasArriba: completas && entrada.series.every((s) => (s.reps || 0) >= max),
      algunaBajo: entrada.series.some((s) => (s.reps || 0) < min),
      peso: pesoDe(entrada)
    };
  }

  /* Sugerencia para hoy:
     { accion: "nuevo"|"subir"|"mantener"|"bajar", peso, texto, avisos: [] } */
  function sugerencia(entradas, item, ej) {
    const tipo = ej.tipoCarga || "maquina";
    const inc = PROGRESION.incrementos[tipo] || 0;
    const [, max] = rango(item.reps);
    const avisos = [];

    if (!entradas.length) {
      return {
        accion: "nuevo",
        peso: null,
        texto: ej.sinPeso
          ? `Primera vez: aguanta lo que puedas dentro de ${item.reps} s.`
          : `Primera vez: elige un peso con el que te queden unas ${item.rir || 2} repeticiones en reserva.`,
        avisos
      };
    }

    const ultima = entradas[0];
    const a = analizar(ultima, item);
    const anterior = entradas[1];

    // Molestia
    if (ultima.molestia) {
      avisos.push(anterior && anterior.molestia
        ? "Has marcado molestia dos sesiones seguidas. Conviene cambiar este ejercicio o consultarlo con un profesional."
        : "La última vez marcaste molestia: hoy no se sube peso.");
      if (ej.planB) avisos.push("Si vuelve a molestar, prueba el Plan B.");
      return { accion: "mantener", peso: a.peso, texto: "Mantén el peso y vigila la molestia.", avisos };
    }

    // ¿Toca subir?
    const facil = ultima.valoracion === "facil";
    const duro = ultima.valoracion === "duro";
    const subePorReps = a.todasArriba && !duro;
    // En mancuernas el salto es grande: solo se sube llegando arriba del rango
    const subePorFacil = facil && a.completas && !a.algunaBajo && tipo !== "mancuerna";

    if (subePorReps || subePorFacil) {
      const motivo = subePorReps ? "Llegaste arriba del rango en todas las series" : "Lo marcaste como fácil";
      if (tipo === "tiempo") {
        return { accion: "subir", peso: null, texto: `${motivo}: intenta aguantar ${inc} s más (≈ ${max + inc} s).`, avisos };
      }
      if (tipo === "corporal" || a.peso == null) {
        return { accion: "subir", peso: a.peso, texto: `${motivo}: intenta sumar repeticiones o bajar más despacio.`, avisos };
      }
      if (tipo === "asistida") {
        const nuevo = Math.max(0, a.peso - inc);
        return {
          accion: "subir", peso: nuevo,
          texto: nuevo === a.peso ? `${motivo}: ya lo haces sin ayuda; intenta sumar repeticiones.`
                                  : `${motivo}: baja la ayuda a ${kg(nuevo)}.`,
          avisos
        };
      }
      const nuevo = a.peso + inc;
      return { accion: "subir", peso: nuevo, texto: `${motivo}: sube a ${kg(nuevo)}.`, avisos };
    }

    if (a.todasArriba && duro) {
      return { accion: "mantener", peso: a.peso, texto: "Lo marcaste como muy duro: consolida este peso una sesión más.", avisos };
    }

    // ¿Toca bajar? (por debajo del rango dos veces seguidas con el mismo peso)
    if (a.algunaBajo && anterior) {
      const b = analizar(anterior, item);
      if (b.algunaBajo && b.peso === a.peso && a.peso != null && tipo !== "tiempo" && tipo !== "corporal") {
        const nuevo = tipo === "asistida"
          ? a.peso + inc
          : redondear(a.peso * (1 - PROGRESION.bajadaSiFallas));
        return {
          accion: "bajar", peso: nuevo,
          texto: tipo === "asistida"
            ? `Dos sesiones por debajo del rango: sube la ayuda a ${kg(nuevo)} y recupera repeticiones.`
            : `Dos sesiones por debajo del rango: baja a ${kg(nuevo)} y recupera la técnica.`,
          avisos
        };
      }
    }

    if (estancado(entradas, item)) {
      avisos.push(`Llevas ${PROGRESION.sesionesEstancamiento} sesiones sin mejorar en este ejercicio.`);
    }

    if (ej.sinPeso) {
      return { accion: "mantener", peso: null, texto: "Intenta aguantar un poco más que la última vez.", avisos };
    }
    return {
      accion: "mantener",
      peso: a.peso,
      texto: a.algunaBajo
        ? `Mantén ${a.peso != null ? kg(a.peso) : "el peso"} e intenta llegar al mínimo del rango en todas las series.`
        : `Mantén ${a.peso != null ? kg(a.peso) : "el peso"} e intenta sumar 1 repetición.`,
      avisos
    };
  }

  // Sin mejorar en N sesiones: mismo peso y sin más repeticiones totales
  function estancado(entradas, item) {
    const n = PROGRESION.sesionesEstancamiento;
    if (entradas.length < n) return false;
    const ultimas = entradas.slice(0, n);
    const peso = pesoDe(ultimas[0]);
    if (ultimas.some((e) => pesoDe(e) !== peso)) return false;
    if (analizar(ultimas[0], item).todasArriba) return false;
    return totalReps(ultimas[0]) <= totalReps(ultimas[n - 1]);
  }

  // Peso y series en descarga
  function pesoDescarga(pesoBase, ej) {
    if (pesoBase == null) return null;
    if (ej.tipoCarga === "asistida") return pesoBase + PROGRESION.incrementos.asistida;
    if (ej.tipoCarga === "corporal" || ej.sinPeso) return pesoBase;
    return redondear(pesoBase * (1 - PROGRESION.reduccionDescarga));
  }

  function seriesDescarga(series) { return Math.max(1, series - 1); }

  return { rango, sugerencia, estancado, pesoDe, pesoDescarga, seriesDescarga };
})();
