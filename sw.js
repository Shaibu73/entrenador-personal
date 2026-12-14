/* =========================================================
   SERVICE WORKER — hace que la app funcione sin cobertura
   ---------------------------------------------------------
   Guarda en el móvil todos los archivos de la app (incluidas
   las fotos). Cuando se publica una versión nueva hay que
   cambiar VERSION: así el móvil descarga los archivos nuevos
   y la app muestra el aviso "Hay una versión nueva".
   ========================================================= */

const VERSION = "1.1.0";
const CACHE = `entrenador-${VERSION}`;

const ARCHIVOS = [
  "./",
  "index.html",
  "manifest.json",
  "css/estilos.css",
  "js/programa.js",
  "js/almacen.js",
  "js/progresion.js",
  "js/sincro.js",
  "js/app.js",
  "img/iconos/icono-180.png",
  "img/iconos/icono-192.png",
  "img/iconos/icono-512.png",
  "img/iconos/icono-maskable-512.png",
  "img/ejercicios/curl_biceps-1.jpg",
  "img/ejercicios/curl_biceps-2.jpg",
  "img/ejercicios/curl_femoral_sentado-1.jpg",
  "img/ejercicios/curl_femoral_sentado-2.jpg",
  "img/ejercicios/dominadas-1.jpg",
  "img/ejercicios/dominadas-2.jpg",
  "img/ejercicios/dominadas_negativas-1.jpg",
  "img/ejercicios/dominadas_negativas-2.jpg",
  "img/ejercicios/extension_cuadriceps-1.jpg",
  "img/ejercicios/extension_cuadriceps-2.jpg",
  "img/ejercicios/extension_triceps_mancuerna-1.jpg",
  "img/ejercicios/extension_triceps_mancuerna-2.jpg",
  "img/ejercicios/extension_triceps_polea-1.jpg",
  "img/ejercicios/extension_triceps_polea-2.jpg",
  "img/ejercicios/gemelos_mancuerna-1.jpg",
  "img/ejercicios/gemelos_mancuerna-2.jpg",
  "img/ejercicios/gemelos_maquina-1.jpg",
  "img/ejercicios/gemelos_maquina-2.jpg",
  "img/ejercicios/hip_thrust-1.jpg",
  "img/ejercicios/hip_thrust-2.jpg",
  "img/ejercicios/jalon_pecho-1.jpg",
  "img/ejercicios/jalon_pecho-2.jpg",
  "img/ejercicios/peso_muerto-1.jpg",
  "img/ejercicios/peso_muerto-2.jpg",
  "img/ejercicios/peso_muerto_rumano-1.jpg",
  "img/ejercicios/peso_muerto_rumano-2.jpg",
  "img/ejercicios/peso_muerto_una_pierna-1.jpg",
  "img/ejercicios/peso_muerto_una_pierna-2.jpg",
  "img/ejercicios/plancha-1.jpg",
  "img/ejercicios/plancha-2.jpg",
  "img/ejercicios/prensa-1.jpg",
  "img/ejercicios/prensa-2.jpg",
  "img/ejercicios/press_banca-1.jpg",
  "img/ejercicios/press_banca-2.jpg",
  "img/ejercicios/press_inclinado_mancuernas-1.jpg",
  "img/ejercicios/press_inclinado_mancuernas-2.jpg",
  "img/ejercicios/press_militar_barra-1.jpg",
  "img/ejercicios/press_militar_barra-2.jpg",
  "img/ejercicios/press_militar_mancuernas-1.jpg",
  "img/ejercicios/press_militar_mancuernas-2.jpg",
  "img/ejercicios/remo_barra-1.jpg",
  "img/ejercicios/remo_barra-2.jpg",
  "img/ejercicios/remo_mancuerna-1.jpg",
  "img/ejercicios/remo_mancuerna-2.jpg",
  "img/ejercicios/remo_polea-1.jpg",
  "img/ejercicios/remo_polea-2.jpg",
  "img/ejercicios/sentadilla_barra-1.jpg",
  "img/ejercicios/sentadilla_barra-2.jpg",
  "img/ejercicios/sentadilla_bulgara-1.jpg",
  "img/ejercicios/sentadilla_bulgara-2.jpg",
  "img/ejercicios/sentadilla_goblet-1.jpg",
  "img/ejercicios/sentadilla_goblet-2.jpg",
  "img/ejercicios/zancadas_mancuernas-1.jpg",
  "img/ejercicios/zancadas_mancuernas-2.jpg"
];

// Instalación: descarga y guarda todos los archivos
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)));
});

// Activación: borra las versiones anteriores guardadas
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k.startsWith("entrenador-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// La app pide activar la versión nueva cuando tocas "Actualizar"
self.addEventListener("message", (e) => {
  if (e.data === "activar") self.skipWaiting();
});

// Peticiones: primero lo guardado en el móvil; si no está, a internet.
// Lo que no es de la app (YouTube, Google Sheets) no se toca.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((guardado) => {
      if (guardado) return guardado;
      return fetch(req).catch(() => req.mode === "navigate" ? caches.match("index.html") : Response.error());
    })
  );
});
