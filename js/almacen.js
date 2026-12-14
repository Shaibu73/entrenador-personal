/* =========================================================
   ALMACÉN — guardado de datos en el propio móvil
   ---------------------------------------------------------
   Guarda tres cosas en el navegador (localStorage):
     estado    → qué sesión toca y en qué día vas
     enCurso   → el entrenamiento que estás haciendo ahora
                 (para poder seguir si cierras la app)
     historial → entrenamientos terminados
   Si el navegador no permite guardar, se usa la memoria
   temporal para que la app siga funcionando.
   ========================================================= */

const Almacen = (function () {
  const CLAVES = {
    estado: "gym.estado",
    enCurso: "gym.enCurso",
    historial: "gym.historial"
  };
  const memoria = {};

  function copia(valor) {
    return valor === undefined ? undefined : JSON.parse(JSON.stringify(valor));
  }

  function leer(clave, porDefecto) {
    try {
      const texto = localStorage.getItem(clave);
      if (texto !== null) return JSON.parse(texto);
    } catch (e) { /* sin acceso al almacenamiento: usamos memoria */ }
    return clave in memoria ? copia(memoria[clave]) : copia(porDefecto);
  }

  function escribir(clave, valor) {
    memoria[clave] = copia(valor);
    try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) { /* solo memoria */ }
  }

  function borrar(clave) {
    delete memoria[clave];
    try { localStorage.removeItem(clave); } catch (e) { /* nada */ }
  }

  return {
    leerEstado:      () => leer(CLAVES.estado, { indiceRotacion: 0, numeroDia: 1 }),
    guardarEstado:   (v) => escribir(CLAVES.estado, v),
    leerEnCurso:     () => leer(CLAVES.enCurso, null),
    guardarEnCurso:  (v) => escribir(CLAVES.enCurso, v),
    borrarEnCurso:   () => borrar(CLAVES.enCurso),
    leerHistorial:   () => leer(CLAVES.historial, []),
    guardarHistorial:(v) => escribir(CLAVES.historial, v),
    borrarTodo:      () => Object.values(CLAVES).forEach(borrar)
  };
})();
