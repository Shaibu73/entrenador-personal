/* =========================================================
   PROGRAMA DE ENTRENAMIENTO
   ---------------------------------------------------------
   Aquí están tus sesiones y las fichas de los ejercicios.
   Para cambiar un ejercicio de una sesión, cambia su "id"
   por el de otro ejercicio de la lista EJERCICIOS.

   Campos de cada ejercicio dentro de una sesión:
     id            → ejercicio (ver EJERCICIOS más abajo)
     series        → número de series
     reps          → rango de repeticiones (o segundos)
     rir           → repeticiones en reserva (null = no aplica)
     descanso      → segundos del temporizador de descanso
     descansoTexto → cómo se muestra el descanso
   ========================================================= */

const PROGRAMA = {
  // Orden en que se van haciendo las sesiones, una por cada día de gimnasio
  rotacion: ["infA", "supA", "infB", "supB"],

  sesiones: {
    infA: {
      nombre: "Inferior A",
      ejercicios: [
        { id: "sentadilla_barra",     series: 3, reps: "5-6",   rir: "2",   descanso: 150, descansoTexto: "2-3 min" },
        { id: "peso_muerto_rumano",   series: 3, reps: "8-10",  rir: "2",   descanso: 120, descansoTexto: "2 min" },
        { id: "prensa",               series: 2, reps: "10-12", rir: "2",   descanso: 90,  descansoTexto: "1,5 min" },
        { id: "curl_femoral_sentado", series: 2, reps: "10-12", rir: "1-2", descanso: 60,  descansoTexto: "1 min" }
      ]
    },
    supA: {
      nombre: "Superior A",
      ejercicios: [
        { id: "press_banca",              series: 3, reps: "5-6",   rir: "2",   descanso: 150, descansoTexto: "2-3 min" },
        { id: "remo_barra",               series: 3, reps: "6-8",   rir: "2",   descanso: 120, descansoTexto: "2 min" },
        { id: "press_militar_mancuernas", series: 2, reps: "8-10",  rir: "2",   descanso: 90,  descansoTexto: "1,5 min" },
        { id: "jalon_pecho",              series: 2, reps: "10-12", rir: "2",   descanso: 90,  descansoTexto: "1,5 min" },
        { id: "curl_biceps",              series: 2, reps: "10-12", rir: "1-2", descanso: 60,  descansoTexto: "1 min" }
      ]
    },
    infB: {
      nombre: "Inferior B",
      ejercicios: [
        { id: "peso_muerto",          series: 3, reps: "4-6",   rir: "2-3", descanso: 180, descansoTexto: "3 min" },
        { id: "sentadilla_bulgara",   series: 3, reps: "8-10",  rir: "2",   descanso: 90,  descansoTexto: "1,5 min" },
        { id: "hip_thrust",           series: 3, reps: "8-10",  rir: "2",   descanso: 90,  descansoTexto: "1,5 min" },
        { id: "extension_cuadriceps", series: 2, reps: "10-12", rir: "1-2", descanso: 60,  descansoTexto: "1 min" },
        { id: "gemelos_maquina",      series: 3, reps: "10-12", rir: "1-2", descanso: 60,  descansoTexto: "1 min" }
      ]
    },
    supB: {
      nombre: "Superior B",
      ejercicios: [
        { id: "press_militar_barra",        series: 3, reps: "5-6",   rir: "2",   descanso: 150, descansoTexto: "2-3 min" },
        { id: "dominadas",                  series: 3, reps: "5-8",   rir: "2",   descanso: 120, descansoTexto: "2 min" },
        { id: "press_inclinado_mancuernas", series: 3, reps: "8-10",  rir: "2",   descanso: 90,  descansoTexto: "1,5 min" },
        { id: "remo_polea",                 series: 3, reps: "8-10",  rir: "2",   descanso: 90,  descansoTexto: "1,5 min" },
        { id: "extension_triceps_polea",    series: 2, reps: "10-12", rir: "1-2", descanso: 60,  descansoTexto: "1 min" }
      ]
    }
  },

  // Abdominales: siempre al final de cada sesión, DESPUÉS del cardio.
  // "series" son las que aparecen por defecto; en la app puedes añadir más.
  abdominales: { id: "plancha", series: 5, reps: "30-45", rir: null, descanso: 60, descansoTexto: "1 min" }
};

/* =========================================================
   FICHAS DE LOS EJERCICIOS
   ---------------------------------------------------------
     nombre     → nombre que se muestra
     unidad     → "reps" o "segundos"
     sinPeso    → true si no se apunta peso (p. ej. plancha)
     porLado    → "pierna" o "brazo" si las repeticiones son por lado
     notaPeso   → aclaración sobre qué peso apuntar
     video      → búsqueda que se abre en YouTube
     tipoCarga  → cómo sube el peso (ver PROGRESION.incrementos)
     planB      → ejercicio alternativo sin máquina (si la máquina
                  está ocupada o no existe en tu gimnasio)
   Las fotos se buscan en img/ejercicios/<id>-1.jpg y <id>-2.jpg
   ========================================================= */

const EJERCICIOS = {
  /* ---------- Inferior A (y abdominales) ---------- */
  sentadilla_barra: {
    tipoCarga: "barraInferior",
    nombre: "Sentadilla con barra",
    unidad: "reps",
    colocacion: [
      "Barra apoyada sobre la parte alta de la espalda (trapecios), nunca sobre el cuello.",
      "Pies a la anchura de los hombros o algo más, con las puntas ligeramente hacia fuera.",
      "Saca la barra del rack, da 2-3 pasos atrás y estabilízate."
    ],
    movimiento: [
      "Coge aire, aprieta el abdomen y baja llevando la cadera atrás y abajo, como si fueras a sentarte.",
      "Baja hasta que los muslos queden al menos paralelos al suelo.",
      "Sube empujando el suelo con todo el pie y suelta el aire al final."
    ],
    claves: [
      "Las rodillas siguen la dirección de las puntas de los pies; que no se metan hacia dentro.",
      "Espalda neutra y pecho arriba durante todo el movimiento.",
      "Los talones no se despegan del suelo."
    ],
    video: "sentadilla con barra técnica"
  },

  peso_muerto_rumano: {
    tipoCarga: "barraInferior",
    nombre: "Peso muerto rumano con barra",
    unidad: "reps",
    colocacion: [
      "De pie con la barra en las manos, agarre algo más ancho que la cadera.",
      "Pies a la anchura de la cadera y rodillas ligeramente flexionadas."
    ],
    movimiento: [
      "Lleva la cadera hacia atrás y deja que la barra baje pegada a los muslos.",
      "Baja hasta notar un estiramiento fuerte en la parte de atrás de los muslos (normalmente algo por debajo de la rodilla).",
      "Vuelve arriba empujando la cadera hacia delante y apretando los glúteos."
    ],
    claves: [
      "La espalda no se redondea en ningún momento.",
      "Las rodillas apenas se mueven: el movimiento sale de la cadera.",
      "La barra siempre roza las piernas."
    ],
    video: "peso muerto rumano técnica"
  },

  prensa: {
    tipoCarga: "maquina",
    nombre: "Prensa de piernas",
    planB: "sentadilla_goblet",
    unidad: "reps",
    notaPeso: "Apunta el peso que indique la máquina (sin contar el carro).",
    colocacion: [
      "Espalda y cadera bien apoyadas en el respaldo.",
      "Pies en el centro de la plataforma, a la anchura de los hombros."
    ],
    movimiento: [
      "Quita los seguros y baja la plataforma flexionando las rodillas hasta unos 90° o algo más.",
      "Empuja con todo el pie hasta casi estirar las piernas."
    ],
    claves: [
      "No bloquees las rodillas del todo arriba.",
      "La cadera no se despega del asiento al bajar.",
      "Vuelve a poner los seguros al terminar."
    ],
    video: "prensa de piernas técnica"
  },

  curl_femoral_sentado: {
    tipoCarga: "maquina",
    nombre: "Curl femoral sentado",
    planB: "peso_muerto_una_pierna",
    unidad: "reps",
    colocacion: [
      "Ajusta la máquina para que la rodilla quede alineada con el eje de giro.",
      "El rodillo inferior apoyado justo encima de los talones; el superior sujeta los muslos."
    ],
    movimiento: [
      "Flexiona las rodillas llevando los talones hacia abajo y atrás.",
      "Aguanta un instante y vuelve despacio."
    ],
    claves: [
      "Movimiento controlado, sin tirones.",
      "La vuelta, lenta (2-3 segundos)."
    ],
    video: "curl femoral sentado máquina técnica"
  },

  plancha: {
    tipoCarga: "tiempo",
    nombre: "Plancha abdominal",
    unidad: "segundos",
    sinPeso: true,
    colocacion: [
      "Antebrazos en el suelo, con los codos justo debajo de los hombros.",
      "Piernas estiradas, apoyado en las puntas de los pies."
    ],
    movimiento: [
      "Eleva el cuerpo formando una línea recta de la cabeza a los talones.",
      "Aguanta el tiempo indicado respirando con normalidad."
    ],
    claves: [
      "Aprieta abdomen y glúteos todo el rato.",
      "Ni la cadera caída ni el culo hacia arriba."
    ],
    video: "plancha abdominal técnica"
  },

  /* ---------- Superior A ---------- */
  press_banca: {
    tipoCarga: "barraSuperior",
    nombre: "Press banca con barra",
    unidad: "reps",
    notaPeso: "Apunta el peso total: barra + discos.",
    colocacion: [
      "Tumbado en el banco, con los ojos justo debajo de la barra.",
      "Agarre algo más ancho que los hombros y pies firmes en el suelo.",
      "Junta las escápulas y saca un poco el pecho."
    ],
    movimiento: [
      "Saca la barra del soporte y colócala sobre los hombros con los brazos estirados.",
      "Bájala controlando hasta tocar el pecho a la altura del esternón.",
      "Empuja hacia arriba hasta estirar los brazos."
    ],
    claves: [
      "Codos a unos 45-70° del cuerpo, no totalmente abiertos.",
      "Los glúteos no se despegan del banco.",
      "Si vas pesado, pide ayuda a alguien o usa los seguros del rack."
    ],
    video: "press banca con barra técnica"
  },

  remo_barra: {
    tipoCarga: "barraSuperior",
    nombre: "Remo con barra",
    unidad: "reps",
    notaPeso: "Apunta el peso total: barra + discos.",
    colocacion: [
      "De pie, agarre justo por fuera de las piernas.",
      "Inclina el torso hacia delante unos 45° con las rodillas algo flexionadas."
    ],
    movimiento: [
      "Tira de la barra hacia la parte baja del pecho llevando los codos hacia atrás.",
      "Junta las escápulas arriba y baja controlando."
    ],
    claves: [
      "Espalda recta y torso quieto; no uses impulso.",
      "El cuello, alineado con la espalda."
    ],
    video: "remo con barra técnica"
  },

  press_militar_mancuernas: {
    tipoCarga: "mancuerna",
    nombre: "Press militar con mancuernas, sentado",
    unidad: "reps",
    notaPeso: "Apunta el peso de UNA mancuerna.",
    colocacion: [
      "Sentado en un banco con el respaldo vertical.",
      "Mancuernas a la altura de los hombros, palmas hacia delante."
    ],
    movimiento: [
      "Empuja las mancuernas hacia arriba hasta casi estirar los brazos.",
      "Baja despacio hasta la altura de las orejas."
    ],
    claves: [
      "Espalda apoyada; no arquees la zona lumbar.",
      "Abdomen apretado."
    ],
    video: "press militar con mancuernas sentado técnica"
  },

  jalon_pecho: {
    tipoCarga: "maquina",
    nombre: "Jalón al pecho",
    planB: "dominadas_negativas",
    unidad: "reps",
    colocacion: [
      "Ajusta el rodillo para que sujete bien los muslos.",
      "Agarre algo más ancho que los hombros, palmas hacia delante."
    ],
    movimiento: [
      "Tira de la barra hacia la parte alta del pecho llevando los codos hacia abajo.",
      "Sube controlando hasta estirar los brazos."
    ],
    claves: [
      "Inclina un poco el torso hacia atrás, sin balancearte.",
      "Piensa en llevar los codos a los bolsillos."
    ],
    video: "jalón al pecho técnica"
  },

  curl_biceps: {
    tipoCarga: "barraSuperior",
    nombre: "Curl de bíceps",
    unidad: "reps",
    notaPeso: "Con mancuernas, apunta el peso de UNA. Con barra, el total.",
    colocacion: [
      "De pie, con barra o mancuernas y las palmas hacia delante.",
      "Codos pegados al cuerpo."
    ],
    movimiento: [
      "Flexiona los codos subiendo el peso hacia los hombros.",
      "Baja despacio hasta casi estirar los brazos."
    ],
    claves: [
      "Los codos no se adelantan.",
      "Sin balancear el cuerpo."
    ],
    video: "curl de bíceps técnica"
  },

  /* ---------- Inferior B ---------- */
  peso_muerto: {
    tipoCarga: "barraInferior",
    nombre: "Peso muerto con barra",
    unidad: "reps",
    notaPeso: "Apunta el peso total: barra + discos.",
    colocacion: [
      "Pies a la anchura de la cadera, con la barra encima de la mitad del pie.",
      "Agarra la barra justo por fuera de las piernas.",
      "Baja la cadera hasta que las tibias toquen la barra, con el pecho arriba y la espalda recta."
    ],
    movimiento: [
      "Coge aire, aprieta el abdomen y empuja el suelo con las piernas.",
      "Cuando la barra pase las rodillas, lleva la cadera hacia delante hasta quedar erguido.",
      "Baja haciendo el camino inverso: primero la cadera atrás y después las rodillas."
    ],
    claves: [
      "La espalda nunca se redondea.",
      "La barra sube pegada a las piernas.",
      "Arriba solo te pones recto; no te eches hacia atrás."
    ],
    video: "peso muerto convencional técnica"
  },

  sentadilla_bulgara: {
    tipoCarga: "mancuerna",
    nombre: "Sentadilla búlgara con mancuernas",
    unidad: "reps",
    porLado: "pierna",
    notaPeso: "Apunta el peso de UNA mancuerna y las repeticiones por pierna.",
    colocacion: [
      "De espaldas a un banco, apoya el empeine de un pie sobre él.",
      "El pie delantero, un paso largo por delante. Una mancuerna en cada mano."
    ],
    movimiento: [
      "Baja flexionando la rodilla delantera hasta que la de atrás casi toque el suelo.",
      "Sube empujando con el talón de la pierna de delante.",
      "Haz todas las repeticiones con una pierna y luego cambia."
    ],
    claves: [
      "El peso va sobre la pierna delantera.",
      "Torso recto o ligeramente inclinado hacia delante."
    ],
    video: "sentadilla búlgara con mancuernas técnica"
  },

  hip_thrust: {
    tipoCarga: "barraInferior",
    nombre: "Hip thrust con barra",
    unidad: "reps",
    notaPeso: "Apunta el peso total: barra + discos.",
    colocacion: [
      "La parte alta de la espalda apoyada en el borde de un banco.",
      "Barra sobre la cadera (usa una almohadilla) y pies apoyados a la anchura de la cadera."
    ],
    movimiento: [
      "Empuja con los talones y sube la cadera hasta que el tronco quede alineado con los muslos.",
      "Aprieta los glúteos arriba un segundo y baja controlando."
    ],
    claves: [
      "Arriba, las rodillas forman unos 90°.",
      "Barbilla ligeramente metida; no arquees la zona lumbar."
    ],
    video: "hip thrust con barra técnica"
  },

  extension_cuadriceps: {
    tipoCarga: "maquina",
    nombre: "Extensión de cuádriceps",
    planB: "zancadas_mancuernas",
    unidad: "reps",
    colocacion: [
      "Ajusta el respaldo para que la rodilla quede alineada con el eje de la máquina.",
      "El rodillo apoyado en la parte baja de la espinilla."
    ],
    movimiento: [
      "Estira las piernas hasta arriba.",
      "Aguanta un instante y baja despacio."
    ],
    claves: [
      "Agárrate a las asas para no levantarte del asiento.",
      "Sin tirones."
    ],
    video: "extensión de cuádriceps máquina técnica"
  },

  gemelos_maquina: {
    tipoCarga: "maquina",
    nombre: "Gemelos en máquina",
    planB: "gemelos_mancuerna",
    unidad: "reps",
    colocacion: [
      "La parte delantera de los pies en el borde de la plataforma.",
      "Talones en el aire y piernas casi estiradas."
    ],
    movimiento: [
      "Sube poniéndote de puntillas lo más alto posible.",
      "Baja despacio hasta notar estiramiento en el gemelo."
    ],
    claves: [
      "Recorrido completo: arriba del todo y abajo del todo.",
      "Pausa de un segundo abajo para no rebotar."
    ],
    video: "elevación de gemelos en máquina técnica"
  },

  /* ---------- Superior B ---------- */
  press_militar_barra: {
    tipoCarga: "barraSuperior",
    nombre: "Press militar con barra, de pie",
    unidad: "reps",
    notaPeso: "Apunta el peso total: barra + discos.",
    colocacion: [
      "De pie, con la barra a la altura de la clavícula (cogida del rack).",
      "Agarre algo más ancho que los hombros y pies a la anchura de la cadera."
    ],
    movimiento: [
      "Aprieta glúteos y abdomen y empuja la barra hacia arriba.",
      "Aparta un poco la cara para que pase la barra y, arriba, mete la cabeza debajo.",
      "Baja controlando hasta la clavícula."
    ],
    claves: [
      "No arquees la espalda hacia atrás.",
      "Arriba, brazos estirados y la barra sobre la mitad del pie."
    ],
    video: "press militar con barra de pie técnica"
  },

  dominadas: {
    tipoCarga: "asistida",
    nombre: "Dominadas (asistidas si hace falta)",
    planB: "dominadas_negativas",
    unidad: "reps",
    notaPeso: "Con máquina asistida, apunta el peso de ayuda (cuanto menos, mejor). Sin ayuda, apunta 0.",
    colocacion: [
      "Cuélgate de la barra con agarre algo más ancho que los hombros, palmas hacia delante.",
      "Si no llegas a las repeticiones, usa la máquina de dominadas asistidas o una goma."
    ],
    movimiento: [
      "Tira de ti hasta que la barbilla pase la barra, llevando los codos hacia abajo.",
      "Baja controlando hasta estirar los brazos."
    ],
    claves: [
      "Sin balanceos ni patadas.",
      "Hombros lejos de las orejas al empezar a tirar."
    ],
    video: "dominadas técnica principiantes"
  },

  press_inclinado_mancuernas: {
    tipoCarga: "mancuerna",
    nombre: "Press inclinado con mancuernas",
    unidad: "reps",
    notaPeso: "Apunta el peso de UNA mancuerna.",
    colocacion: [
      "Banco inclinado a unos 30°.",
      "Mancuernas a la altura del pecho, palmas hacia delante."
    ],
    movimiento: [
      "Empuja las mancuernas hacia arriba hasta casi juntarlas.",
      "Baja despacio hasta notar estiramiento en el pecho."
    ],
    claves: [
      "Escápulas juntas y apoyadas en el banco.",
      "Codos algo por debajo de la línea de los hombros."
    ],
    video: "press inclinado con mancuernas técnica"
  },

  remo_polea: {
    tipoCarga: "maquina",
    nombre: "Remo en polea sentado",
    planB: "remo_mancuerna",
    unidad: "reps",
    colocacion: [
      "Sentado, con los pies en los apoyos y las rodillas ligeramente flexionadas.",
      "Agarre en V (o el que haya), brazos estirados y espalda recta."
    ],
    movimiento: [
      "Tira del agarre hacia el abdomen llevando los codos atrás.",
      "Junta las escápulas y vuelve despacio estirando los brazos."
    ],
    claves: [
      "El torso apenas se mueve: no te balancees.",
      "Hombros abajo, lejos de las orejas."
    ],
    video: "remo en polea baja sentado técnica"
  },

  extension_triceps_polea: {
    tipoCarga: "maquina",
    nombre: "Extensión de tríceps en polea",
    planB: "extension_triceps_mancuerna",
    unidad: "reps",
    colocacion: [
      "De pie frente a la polea alta, con cuerda o barra.",
      "Codos pegados a los costados."
    ],
    movimiento: [
      "Empuja hacia abajo hasta estirar los brazos.",
      "Vuelve despacio hasta que los antebrazos queden paralelos al suelo o algo más arriba."
    ],
    claves: [
      "Solo se mueven los antebrazos; los codos se quedan quietos.",
      "Con cuerda, separa las manos al final del movimiento."
    ],
    video: "extensión de tríceps en polea técnica"
  },

  /* ---------- Plan B (sin máquina) ---------- */
  sentadilla_goblet: {
    tipoCarga: "mancuerna",
    nombre: "Sentadilla goblet con mancuerna",
    unidad: "reps",
    notaPeso: "Apunta el peso de la mancuerna.",
    colocacion: [
      "Sujeta una mancuerna en vertical pegada al pecho, con las dos manos bajo el disco de arriba.",
      "Pies algo más abiertos que los hombros, con las puntas un poco hacia fuera."
    ],
    movimiento: [
      "Baja como en una sentadilla, con el torso erguido, hasta que los codos rocen el interior de las rodillas.",
      "Sube empujando el suelo con todo el pie."
    ],
    claves: [
      "Pecho arriba y mancuerna pegada al cuerpo.",
      "Las rodillas siguen la dirección de los pies."
    ],
    video: "sentadilla goblet técnica"
  },

  peso_muerto_una_pierna: {
    tipoCarga: "mancuerna",
    nombre: "Peso muerto rumano a una pierna con mancuerna",
    unidad: "reps",
    porLado: "pierna",
    notaPeso: "Apunta el peso de la mancuerna y las repeticiones por pierna.",
    colocacion: [
      "De pie sobre una pierna, con la mancuerna en la mano contraria.",
      "Rodilla de apoyo ligeramente flexionada."
    ],
    movimiento: [
      "Inclina el torso hacia delante mientras la pierna libre se va hacia atrás, hasta quedar casi paralelo al suelo.",
      "Vuelve arriba apretando el glúteo de la pierna de apoyo.",
      "Haz todas las repeticiones con una pierna y luego cambia."
    ],
    claves: [
      "La cadera mira al suelo; no la abras hacia un lado.",
      "Espalda recta. Si pierdes el equilibrio, apoya la mano libre en algo."
    ],
    video: "peso muerto rumano a una pierna con mancuerna técnica"
  },

  dominadas_negativas: {
    tipoCarga: "corporal",
    nombre: "Dominadas negativas",
    unidad: "reps",
    notaPeso: "Sin lastre, apunta 0.",
    colocacion: [
      "Súbete a un banco o cajón para empezar con la barbilla por encima de la barra.",
      "Agarre algo más ancho que los hombros, palmas hacia delante."
    ],
    movimiento: [
      "Quita los pies del apoyo y baja lo más despacio que puedas (3-5 segundos) hasta estirar los brazos.",
      "Vuelve a subirte al banco y repite."
    ],
    claves: [
      "Lo que cuenta es la bajada lenta y controlada.",
      "Si te sobra fuerza, empieza cada serie con alguna dominada completa."
    ],
    video: "dominadas negativas técnica"
  },

  zancadas_mancuernas: {
    tipoCarga: "mancuerna",
    nombre: "Zancadas con mancuernas",
    unidad: "reps",
    porLado: "pierna",
    notaPeso: "Apunta el peso de UNA mancuerna y las repeticiones por pierna.",
    colocacion: [
      "De pie, con una mancuerna en cada mano y los brazos estirados a los lados."
    ],
    movimiento: [
      "Da un paso largo hacia delante y baja hasta que la rodilla de atrás casi toque el suelo.",
      "Empuja con la pierna de delante para volver a la posición inicial.",
      "Alterna las piernas en cada repetición."
    ],
    claves: [
      "Torso recto.",
      "La rodilla de delante no se mete hacia dentro."
    ],
    video: "zancadas con mancuernas técnica"
  },

  gemelos_mancuerna: {
    tipoCarga: "mancuerna",
    nombre: "Gemelos de pie a una pierna con mancuerna",
    unidad: "reps",
    porLado: "pierna",
    notaPeso: "Apunta el peso de la mancuerna y las repeticiones por pierna.",
    colocacion: [
      "Apoya la parte delantera de un pie en un escalón o un disco, con el talón en el aire.",
      "Mancuerna en la mano del mismo lado; con la otra mano, apóyate en la pared o en una máquina."
    ],
    movimiento: [
      "Sube de puntillas lo más alto posible.",
      "Baja despacio hasta notar estiramiento en el gemelo.",
      "Haz todas las repeticiones con un pie y luego cambia."
    ],
    claves: [
      "Recorrido completo, sin rebotar abajo.",
      "La rodilla casi estirada todo el rato."
    ],
    video: "elevación de gemelos a una pierna con mancuerna"
  },

  remo_mancuerna: {
    tipoCarga: "mancuerna",
    nombre: "Remo con mancuerna a una mano",
    unidad: "reps",
    porLado: "brazo",
    notaPeso: "Apunta el peso de la mancuerna y las repeticiones por brazo.",
    colocacion: [
      "Apoya la rodilla y la mano del mismo lado en un banco plano.",
      "Mancuerna en la otra mano, brazo estirado y espalda paralela al suelo."
    ],
    movimiento: [
      "Tira de la mancuerna hacia la cadera llevando el codo hacia atrás.",
      "Baja controlando hasta estirar el brazo.",
      "Haz todas las repeticiones con un brazo y luego cambia."
    ],
    claves: [
      "Espalda recta y quieta, sin girar el tronco.",
      "El codo pasa pegado al cuerpo."
    ],
    video: "remo con mancuerna a una mano técnica"
  },

  extension_triceps_mancuerna: {
    tipoCarga: "mancuerna",
    nombre: "Extensión de tríceps con mancuerna por encima de la cabeza",
    unidad: "reps",
    notaPeso: "Apunta el peso de la mancuerna.",
    colocacion: [
      "Sentado en un banco con respaldo, sujeta una mancuerna con las dos manos por encima de la cabeza."
    ],
    movimiento: [
      "Baja la mancuerna por detrás de la cabeza doblando los codos.",
      "Estira los brazos para volver arriba."
    ],
    claves: [
      "Los codos apuntan hacia delante y no se abren.",
      "Abdomen apretado para no arquear la espalda."
    ],
    video: "extensión de tríceps con mancuerna por encima de la cabeza"
  }
};

/* =========================================================
   REGLAS DE PROGRESIÓN (puedes ajustar estos números)
   ========================================================= */

const PROGRESION = {
  // Cuánto sube el peso cuando toca subir, según el tipo de ejercicio (kg)
  incrementos: {
    barraInferior: 5,    // sentadilla, peso muerto, rumano, hip thrust
    barraSuperior: 2.5,  // press banca, militar, remo, curl (discos de 1,25)
    mancuerna: 2.5,      // por mancuerna (cámbialo a 2 si van de 2 en 2)
    maquina: 5,          // máquinas y poleas (una placa)
    asistida: 5,         // dominadas asistidas: se RESTA ayuda
    tiempo: 5,           // plancha: segundos de más
    corporal: 0          // sin peso: se progresa con repeticiones
  },
  pasoRedondeo: 2.5,           // los pesos sugeridos se redondean a este paso
  bajadaSiFallas: 0.10,        // 10 % menos si fallas el rango dos veces seguidas
  sesionesEstancamiento: 3,    // sesiones sin mejorar para marcar estancamiento
  descargaCada: 16,            // entrenamientos por bloque antes de proponer descarga
  estancadosParaDescarga: 2,   // o antes, si se estancan estos ejercicios principales
  sesionesDescarga: 4,         // duración de la descarga (sesiones)
  reduccionDescarga: 0.10,     // 10 % menos de peso en descarga
  principales: ["sentadilla_barra", "press_banca", "peso_muerto", "press_militar_barra"]
};
