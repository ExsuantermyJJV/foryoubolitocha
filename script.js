"use strict";

/* =====================================================
   NUESTRAS ROLITAS
   Sistema central del iPhone virtual
===================================================== */

/* 1. UTILIDADES */

const $ = (selector, parent = document) =>
  parent.querySelector(selector);

const $$ = (selector, parent = document) =>
  [...parent.querySelectorAll(selector)];

const clamp = (value, min, max) =>
  Math.min(max, Math.max(min, value));

const isTyping = element =>
  element instanceof Element &&
  Boolean(element.closest(
    "input, textarea, select, [contenteditable='true']"
  ));

const formatTime = seconds => {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "00:00";
  }

  const minutes = Math.floor(seconds / 60);
  const remaining = Math.floor(seconds % 60);

  return `${String(minutes).padStart(2, "0")}:${String(
    remaining
  ).padStart(2, "0")}`;
};


/* 2. ELEMENTOS PRINCIPALES */

const phone = $("#phone-device");
const phoneScreen = $("#phone-screen");
const homeIndicator = $("#phone-home-indicator");

const phoneClock = $("#phone-clock");
const homeDate = $("#home-date");

// Las aplicaciones pueden añadirse dinámicamente después de cargar este archivo.
const getAllAppScreens = () => $$("[data-app-screen]");
const homeButtons = $$("[data-go-home]");







let currentApp = "messages";
let appHistory = [];

// Acceso cerrado por defecto: ninguna pantalla privada se muestra hasta que
// Firebase confirme una de las dos cuentas autorizadas en chat.js.
let rolitasAuthResolved = Object.prototype.hasOwnProperty.call(
  window,
  "rolitasAuthUser"
);
let rolitasAuthenticated = Boolean(window.rolitasAuthUser);

function applyRolitasAccess(user) {
  rolitasAuthResolved = true;
  rolitasAuthenticated = Boolean(user && user.uid);

  if (!rolitasAuthenticated) {
    // La pantalla de Mensajes contiene la puerta de autenticación.
    appHistory = [];
    showScreen("messages");
    return;
  }

  // Al iniciar sesión correctamente, abrir la pantalla principal.
  appHistory = [];
  showScreen("home");
}

window.addEventListener("rolitas:auth-state", event => {
  applyRolitasAccess(event.detail?.user || null);
});


/* 3. RELOJ DEL TELÉFONO */

const clockFormatter = new Intl.DateTimeFormat("es-CO", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true
});

const dateFormatter = new Intl.DateTimeFormat("es-CO", {
  weekday: "long",
  day: "numeric",
  month: "long"
});

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function updatePhoneClock() {
  const now = new Date();

  if (phoneClock) {
    phoneClock.textContent = clockFormatter
      .format(now)
      .replace(/\s/g, "")
      .toLowerCase();
  }

  if (homeDate) {
    homeDate.textContent = capitalize(dateFormatter.format(now));
  }
}

/* DATO CURIOSO DEL DÍA
   La fecha se calcula con el calendario LOCAL del dispositivo.
   El índice avanza una vez por día y no depende de Firebase ni de internet.
   Cada persona cambia a las 00:00 de su propia zona horaria. */
const dailyFactElement = $("#home-daily-fact");
const DAILY_FACTS = [
  "Los pulpos tienen tres corazones.",
  "Las abejas pueden reconocer patrones de rostros humanos.",
  "En Venus, un día solar dura más que su año.",
  "Los tiburones aparecieron antes que los árboles.",
  "Los flamencos obtienen su color rosado de los pigmentos de su alimento.",
  "El corazón de una ballena azul puede pesar alrededor de 180 kilos.",
  "Los wombats producen heces con forma de cubo.",
  "Las nutrias marinas suelen sujetarse de las patas mientras descansan.",
  "Los cuervos pueden recordar rostros humanos.",
  "Los delfines tienen silbidos característicos que funcionan como nombres.",
  "Una jirafa tiene siete vértebras en el cuello, igual que los humanos.",
  "Los gatos tienen un órgano especial que les ayuda a detectar olores.",
  "Las mariposas prueban sabores con sus patas.",
  "Los pingüinos emperador pueden bucear a grandes profundidades.",
  "Los koalas tienen huellas dactilares parecidas a las humanas.",
  "Los elefantes pueden comunicarse mediante sonidos de muy baja frecuencia.",
  "Las estrellas de mar no tienen cerebro.",
  "Los caballitos de mar machos llevan los embriones en una bolsa.",
  "Los colibríes pueden volar hacia atrás.",
  "Los búhos pueden girar la cabeza hasta unos 270 grados.",
  "Las ranas absorben agua principalmente a través de la piel.",
  "Los camaleones mueven sus ojos de forma independiente.",
  "Los cocodrilos no pueden sacar la lengua.",
  "Los osos polares tienen la piel negra bajo el pelaje.",
  "Los erizos de mar se desplazan usando pequeños pies tubulares.",
  "Las hormigas no tienen pulmones.",
  "Las lombrices respiran a través de la piel.",
  "Los caracoles pueden tener miles de diminutos dientes.",
  "Las libélulas pueden volar en varias direcciones.",
  "Los murciélagos son los únicos mamíferos capaces de volar de forma sostenida.",
  "Los ajolotes pueden regenerar extremidades.",
  "Los perros tienen un sentido del olfato mucho más desarrollado que el humano.",
  "Las cabras tienen pupilas rectangulares.",
  "Los camellos tienen tres párpados.",
  "Los cisnes tienen cientos de músculos en el cuello.",
  "Los loros pueden aprender a asociar palabras con objetos o situaciones.",
  "Los peces payaso pueden cambiar de sexo.",
  "Los peces no tienen párpados como los nuestros.",
  "Las medusas existen desde hace cientos de millones de años.",
  "Algunas tortugas pueden absorber oxígeno a través de tejidos cercanos a la cloaca.",
  "Los pingüinos tienen plumas impermeables.",
  "Los flamencos suelen descansar sobre una sola pata.",
  "Los zorros usan el campo magnético terrestre para orientarse al cazar.",
  "Los castores construyen diques que transforman el paisaje.",
  "Las ardillas plantan árboles accidentalmente al olvidar algunas semillas.",
  "Los perezosos descienden de animales terrestres mucho más grandes.",
  "Los escarabajos representan uno de los grupos animales más diversos.",
  "Las arañas no son insectos: son arácnidos.",
  "Las estrellas fugaces son meteoros que se iluminan al entrar en la atmósfera.",
  "La Luna se aleja de la Tierra unos centímetros cada año.",
  "En el espacio, los astronautas pueden crecer temporalmente unos centímetros.",
  "Júpiter tiene una tormenta gigante conocida como la Gran Mancha Roja.",
  "Saturno es menos denso que el agua en promedio.",
  "Marte tiene el volcán más grande conocido del sistema solar: Olympus Mons.",
  "El Sol concentra más del 99 % de la masa del sistema solar.",
  "La luz del Sol tarda unos ocho minutos en llegar a la Tierra.",
  "Un año en Neptuno dura aproximadamente 165 años terrestres.",
  "Urano gira prácticamente de lado.",
  "La Luna siempre muestra casi la misma cara hacia la Tierra.",
  "Hay más estrellas en el universo observable que granos de arena en muchas estimaciones de playas terrestres.",
  "Los astronautas en órbita experimentan microgravedad, no ausencia total de gravedad.",
  "El sonido no puede propagarse en el vacío del espacio.",
  "Una cucharadita de materia de una estrella de neutrones tendría una masa enorme.",
  "Los eclipses solares ocurren cuando la Luna pasa entre la Tierra y el Sol.",
  "Las auroras se producen por partículas cargadas que interactúan con la atmósfera.",
  "El punto más profundo conocido del océano está en la fosa de las Marianas.",
  "El agua caliente puede congelarse más rápido que la fría en ciertas condiciones; se conoce como efecto Mpemba.",
  "El agua se expande al congelarse.",
  "El hielo es menos denso que el agua líquida y por eso flota.",
  "El sonido viaja más rápido en el agua que en el aire.",
  "Un rayo puede calentar el aire a temperaturas superiores a las de la superficie del Sol.",
  "Los copos de nieve suelen tener seis lados.",
  "El desierto del Sahara fue mucho más verde en algunos periodos del pasado.",
  "La Antártida es el continente más seco.",
  "El océano Pacífico es el océano más grande de la Tierra.",
  "El monte Everest sigue creciendo lentamente por el movimiento de placas tectónicas.",
  "El punto más alto de la Tierra desde su centro es el volcán Chimborazo, en Ecuador.",
  "Los continentes se mueven unos centímetros cada año.",
  "El lago Baikal contiene cerca de una quinta parte del agua dulce superficial no congelada del planeta.",
  "El mar Muerto es tan salado que facilita flotar.",
  "El río Amazonas transporta más agua que cualquier otro río.",
  "Hay lagos debajo del hielo de la Antártida.",
  "El bambú puede crecer muy rápido en algunas especies.",
  "Los árboles pueden intercambiar señales químicas mediante redes subterráneas de hongos.",
  "Las secuoyas gigantes están entre los árboles más voluminosos del mundo.",
  "El girasol joven puede seguir el movimiento del Sol durante su crecimiento.",
  "Las plantas carnívoras obtienen nutrientes atrapando pequeños animales.",
  "El musgo no tiene raíces verdaderas.",
  "El cacao crece en árboles y sus frutos contienen semillas.",
  "Las piñas están formadas por la unión de muchos frutos pequeños.",
  "Los plátanos son bayas desde el punto de vista botánico.",
  "Las fresas no son bayas botánicas; sus pequeñas semillas externas son frutos individuales.",
  "El brócoli, la coliflor y el repollo pertenecen a la misma especie de planta.",
  "El olor de la lluvia sobre suelo seco se llama petricor.",
  "Algunas flores se abren y cierran según la luz del día.",
  "Los anillos de los árboles permiten estimar su edad y estudiar climas pasados.",
  "Las plantas usan la luz para producir azúcares mediante la fotosíntesis.",
  "El bambú es una hierba, no un árbol.",
  "El café es una semilla que se encuentra dentro del fruto del cafeto.",
  "El aguacate es una baya según la botánica.",
  "Las zanahorias originales no eran principalmente naranjas.",
  "El ajo pertenece a la misma familia botánica que la cebolla.",
  "Los hongos están más emparentados con los animales que con las plantas.",
  "La levadura es un hongo unicelular.",
  "El ADN de cada célula humana contiene instrucciones para construir y mantener el organismo.",
  "El cuerpo humano adulto suele tener 206 huesos.",
  "El fémur es el hueso más largo del cuerpo humano.",
  "El estribo, en el oído, es uno de los huesos más pequeños del cuerpo.",
  "La piel es el órgano más grande del cuerpo humano.",
  "El cerebro consume una parte importante de la energía del cuerpo.",
  "Los bebés tienen más huesos que los adultos porque algunos se fusionan al crecer.",
  "Las huellas dactilares se forman antes del nacimiento.",
  "El cuerpo humano produce vitamina D cuando la piel recibe radiación UVB.",
  "Los músculos necesitan energía para contraerse.",
  "El esmalte dental es la sustancia más dura del cuerpo humano.",
  "El ojo humano puede distinguir millones de variaciones de color.",
  "El oído interno participa tanto en la audición como en el equilibrio.",
  "Los glóbulos rojos transportan oxígeno gracias a la hemoglobina.",
  "El corazón humano tiene cuatro cavidades.",
  "El hígado realiza cientos de funciones en el organismo.",
  "El intestino delgado es más largo que el intestino grueso.",
  "Las uñas crecen continuamente durante toda la vida.",
  "El cuerpo humano contiene billones de microorganismos, especialmente en el intestino y la piel.",
  "El bostezo es contagioso en muchas personas.",
  "El sentido del olfato está estrechamente conectado con áreas cerebrales relacionadas con la memoria.",
  "El cerebro no tiene receptores del dolor en su propio tejido.",
  "El cuerpo humano emite una luz extremadamente débil que no podemos ver a simple vista.",
  "El ADN humano es aproximadamente 99,9 % igual entre dos personas cualesquiera.",
  "Los humanos comparten una parte importante de sus genes con otros seres vivos.",
  "El papel se inventó en China hace alrededor de dos mil años.",
  "Los primeros Juegos Olímpicos modernos se celebraron en Atenas en 1896.",
  "La Torre Eiffel puede cambiar ligeramente de altura con la temperatura.",
  "El código de barras fue patentado en 1952.",
  "El primer correo electrónico de la historia se envió en 1971.",
  "El símbolo @ se usa en direcciones de correo electrónico desde los primeros sistemas de email.",
  "El Bluetooth recibe su nombre de un rey vikingo llamado Harald Bluetooth.",
  "El nombre Wi-Fi no es una abreviatura oficial de 'Wireless Fidelity'.",
  "El primer sitio web sigue siendo accesible en línea.",
  "Los teclados QWERTY se diseñaron originalmente para máquinas de escribir.",
  "El término robot proviene de una palabra checa relacionada con el trabajo forzado.",
  "El primer videojuego comercial ampliamente reconocido fue Computer Space, lanzado en 1971.",
  "Los videojuegos pueden usar físicas simuladas para representar gravedad y movimiento.",
  "El formato JPEG se estandarizó a comienzos de la década de 1990.",
  "Los códigos QR se inventaron en Japón para rastrear piezas de automóviles.",
  "El número cero como concepto matemático fue desarrollado de forma independiente en distintas culturas.",
  "Un círculo tiene 360 grados por una convención histórica vinculada a sistemas antiguos de numeración.",
  "Un cubo tiene seis caras, doce aristas y ocho vértices.",
  "El número pi tiene infinitos decimales y no presenta un patrón periódico.",
  "Un año bisiesto suele tener 366 días.",
  "En un grupo de 23 personas, la probabilidad de que dos compartan cumpleaños supera el 50 %.",
  "Un triángulo siempre suma 180 grados en geometría euclidiana.",
  "El ajedrez tiene más partidas posibles que átomos estimados en la Tierra, según estimaciones combinatorias.",
  "Un minuto tiene 60 segundos por una tradición del sistema sexagesimal.",
  "Los mapas planos siempre distorsionan alguna propiedad de la superficie terrestre.",
  "El idioma español tiene palabras que cambian de significado según el país.",
  "El alfabeto español actual tiene 27 letras.",
  "El punto de la letra i y de la j se llama tilde o punto, según el contexto tipográfico.",
  "El signo de interrogación de apertura es una característica distintiva de la escritura española.",
  "Las palabras palíndromas se leen igual de izquierda a derecha que al revés.",
  "El término 'emoji' viene del japonés y no significa literalmente emoticón.",
  "El braille es un sistema de lectura y escritura basado en puntos en relieve.",
  "El calendario gregoriano se introdujo en 1582.",
  "Los meses de julio y agosto recibieron sus nombres en honor a Julio César y Augusto.",
  "En la Tierra, los días se alargan lentamente a lo largo de millones de años debido a las mareas.",
  "El arcoíris es un círculo completo, aunque desde el suelo normalmente vemos solo un arco.",
  "Las sombras pueden cambiar de longitud y dirección durante el día.",
  "El vidrio común es un sólido amorfo, no un líquido que fluye lentamente.",
  "El oro es tan maleable que puede convertirse en láminas extremadamente delgadas.",
  "El hierro es el elemento más abundante en la composición total de la Tierra por masa.",
  "El grafito de los lápices y el diamante están hechos de carbono.",
  "El acero es una aleación cuyo componente principal es el hierro.",
  "El mercurio es un metal que es líquido a temperatura ambiente.",
  "El helio fue detectado primero en el espectro del Sol antes de identificarse en la Tierra.",
  "El oxígeno constituye cerca del 21 % de la atmósfera terrestre.",
  "El nitrógeno representa aproximadamente el 78 % del aire seco.",
  "El agua pura no tiene color, olor ni sabor perceptibles.",
  "El sonido de un trueno llega después del relámpago porque la luz viaja mucho más rápido que el sonido.",
  "Los diamantes naturales pueden formarse a gran profundidad dentro de la Tierra.",
  "El papel moneda no siempre está hecho de papel; algunos billetes usan polímeros.",
  "Las brújulas apuntan hacia el norte magnético, que no coincide exactamente con el norte geográfico.",
  "El calendario lunar no coincide exactamente con el calendario solar.",
  "Los mapas antiguos solían colocar el este en la parte superior.",
  "El ajedrez moderno evolucionó a partir de juegos anteriores originados en Asia.",
  "Los semáforos usan rojo, amarillo y verde por convenciones internacionales ampliamente adoptadas.",
  "Los aviones comerciales suelen volar en la tropopausa o cerca de ella.",
  "El primer vuelo controlado y motorizado de los hermanos Wright ocurrió en 1903.",
  "Los satélites artificiales permanecen en órbita porque avanzan mientras la gravedad los atrae.",
  "El GPS necesita corregir efectos de la relatividad para mantener su precisión.",
  "Una huella de dinosaurio puede conservarse como fósil.",
  "Los fósiles pueden formarse cuando restos o rastros quedan preservados en sedimentos.",
  "El ámbar es resina vegetal fosilizada.",
  "Las montañas pueden formarse cuando chocan placas tectónicas.",
  "Los volcanes pueden crear nuevas islas.",
  "El suelo contiene minerales, materia orgánica, agua, aire y organismos.",
  "Los arrecifes de coral están formados por colonias de animales diminutos.",
  "Los corales tienen una relación simbiótica con algas microscópicas.",
  "Los manglares ayudan a proteger las costas de la erosión.",
  "Los líquenes son asociaciones entre hongos y organismos fotosintéticos.",
  "Los pingüinos viven únicamente en el hemisferio sur de forma natural.",
  "El oso panda pertenece al orden de los carnívoros, aunque su dieta es casi toda bambú.",
  "Los caballos pueden dormir de pie durante periodos cortos.",
  "Las vacas tienen un campo de visión muy amplio gracias a la posición de sus ojos.",
  "Las ovejas pueden reconocer y recordar rostros de otras ovejas.",
  "Los elefantes pueden reconocerse en un espejo, una señal de autoconciencia estudiada en animales.",
  "Los perros sudan principalmente a través de las almohadillas de sus patas y regulan el calor jadeando.",
  "Los gatos tienen bigotes sensibles que les ayudan a percibir su entorno.",
  "Los conejos no pueden vomitar.",
  "Los cuervos pueden fabricar y utilizar herramientas.",
  "Algunas especies de pulpos usan conchas como refugio.",
  "Las mantarrayas tienen el cerebro relativamente grande entre los peces.",
  "Los tiburones deben reemplazar continuamente muchos de sus dientes.",
  "Las ballenas son mamíferos y respiran aire.",
  "Las orcas pertenecen a la familia de los delfines.",
  "Los insectos tienen seis patas.",
  "Las arañas tienen ocho patas.",
  "Los ciempiés no siempre tienen cien patas.",
  "Los milpiés suelen tener dos pares de patas por segmento corporal en muchos de sus segmentos.",
  "Las abejas melíferas comunican la ubicación de alimento mediante una danza.",
  "Las termitas son parientes cercanos de las cucarachas.",
  "Las mariposas monarca realizan migraciones de larga distancia.",
  "Las hormigas pueden levantar varias veces su propio peso.",
  "Los escorpiones brillan bajo luz ultravioleta.",
  "Los tardígrados pueden sobrevivir a condiciones extremas en estado de criptobiosis.",
  "Algunas bacterias viven en ambientes extremadamente calientes o ácidos.",
  "Los virus necesitan células huésped para replicarse.",
  "Las bacterias pueden ser beneficiosas, perjudiciales o neutras para los humanos.",
  "El yogur se produce gracias a la fermentación bacteriana de la leche.",
  "El pan sube porque la levadura libera dióxido de carbono.",
  "El queso se elabora mediante procesos de coagulación y fermentación de la leche.",
  "El chocolate blanco no contiene sólidos de cacao, aunque sí manteca de cacao.",
  "El picante del chile se debe principalmente a la capsaicina.",
  "El sabor umami es uno de los cinco sabores básicos reconocidos.",
  "Las palomitas explotan porque el agua dentro del grano se convierte en vapor.",
  "El color de la yema de huevo depende en parte de la alimentación de la gallina.",
  "Las manzanas flotan en el agua porque contienen mucho aire en su estructura.",
  "El maíz es un cereal y cada mazorca contiene filas de granos.",
  "Las papas se originaron en la región de los Andes.",
  "El tomate es un fruto desde el punto de vista botánico.",
  "El pepino también es un fruto botánico.",
  "El maní pertenece a la familia de las leguminosas.",
  "El arroz es el alimento básico para miles de millones de personas.",
  "El azafrán se obtiene de los estigmas de una flor.",
  "La vainilla proviene de una orquídea.",
  "El maple syrup se obtiene de la savia de ciertos arces.",
  "El té y el café contienen cafeína de forma natural.",
  "El agua constituye una gran parte del peso corporal humano.",
  "El sueño ayuda a consolidar recuerdos y regular funciones del organismo.",
  "El ejercicio regular puede mejorar la salud cardiovascular.",
  "Los huesos son tejidos vivos que se remodelan continuamente.",
  "El músculo más fuerte depende de cómo se mida la fuerza.",
  "Las lágrimas ayudan a lubricar y proteger la superficie del ojo.",
  "Las papilas gustativas se renuevan continuamente.",
  "El cabello y las uñas están compuestos principalmente de queratina.",
  "El hipo se produce por contracciones involuntarias del diafragma.",
  "Los humanos comparten cerca de la mitad de sus genes con los plátanos, en comparaciones amplias de genes compartidos."
];

function getLocalCalendarDayNumber(date = new Date()) {
  return Math.floor(Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  ) / 86400000);
}

function updateDailyFact() {
  if (!dailyFactElement || !DAILY_FACTS.length) return;

  const dayNumber = getLocalCalendarDayNumber();
  const index = ((dayNumber % DAILY_FACTS.length) + DAILY_FACTS.length) % DAILY_FACTS.length;

  dailyFactElement.textContent = DAILY_FACTS[index];
}


updatePhoneClock();
updateDailyFact();

// Revisa el reloj y el dato periódicamente; al cruzar la medianoche local,
// el dato cambia sin recargar la página. También se actualiza al volver a la pestaña.
setInterval(() => {
  updatePhoneClock();
  updateDailyFact();
}, 15000);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    updatePhoneClock();
    updateDailyFact();
  }
});


/* 4. NAVEGACIÓN ENTRE APLICACIONES */

function getScreen(appName) {
  return $(`[data-app-screen="${appName}"]`);
}

// Guarda la posición de desplazamiento de cada aplicación.
// Así, al salir y volver a entrar, conserva dónde estaba el usuario.
const appScrollPositions = new Map();

function showScreen(appName) {
  // Mientras Firebase restaura la sesión, mantener todas las apps cerradas.
  if (!rolitasAuthResolved) {
    getAllAppScreens().forEach(screen => { screen.hidden = true; });
    return false;
  }

  // Sin sesión autorizada, solo se permite la pantalla que contiene el login.
  if (!rolitasAuthenticated && appName !== "messages") {
    appName = "messages";
  }

  const target = getScreen(appName);

  if (!target) return false;

  // El chat tiene su propio scroll interno. Guardarlo ANTES de ocultar
  // la pantalla, porque después sus medidas pueden quedar en cero.
  const currentScreen = getScreen(currentApp);

  if (currentScreen && currentScreen !== target) {
    if (currentApp === "messages") {
      window.saveChatScrollPosition?.();
    }

    appScrollPositions.set(currentApp, currentScreen.scrollTop);
  }

  // Mostrar únicamente la aplicación solicitada.
  getAllAppScreens().forEach(screen => {
    screen.hidden = screen !== target;
  });

  currentApp = appName;
  document.body.dataset.currentApp = appName;
  // La tarjeta de permisos vive dentro del chat y se sincroniza al navegar.
  window.syncRolitasPushPrompt?.();

  // Restaurar el scroll general de la aplicación.
  const savedScrollTop = appScrollPositions.get(appName) ?? 0;

  requestAnimationFrame(() => {
    if (currentApp !== appName || target.hidden) return;

    target.scrollTop = savedScrollTop;

    // Restaurar el scroll interno de la conversación cuando ya está visible.
    if (appName === "messages") {
      window.restoreChatScrollPosition?.();
    }
  });

  if (appName === "messages") {
    window.markMessagesAsRead?.();
  }

  return true;
}

function openApp(appName) {
  if (!rolitasAuthResolved) return;
  if (!rolitasAuthenticated) {
    showScreen("messages");
    return;
  }
  if (!appName || appName === currentApp) return;

  if (!getScreen(appName)) {
    console.warn("Aplicación no encontrada:", appName);
    return;
  }

  if (currentApp !== "home") {
    appHistory.push(currentApp);
  }

  showScreen(appName);
}

function goBack() {
  if (!rolitasAuthResolved) return;
  if (!rolitasAuthenticated) {
    showScreen("messages");
    return;
  }
  if (currentApp === "home") return;

  const previous = appHistory.pop();

  if (previous && getScreen(previous)) {
    showScreen(previous);
  } else {
    goHome();
  }
}

function goHome() {
  if (!rolitasAuthResolved) return;
  appHistory = [];
  if (rolitasAuthenticated && currentApp === "home") {
    window.dispatchEvent(new CustomEvent("rolitas:launcher-home"));
    return;
  }
  showScreen(rolitasAuthenticated ? "home" : "messages");
}

// Delegación: también detecta iconos creados luego por módulos como Juegos.
phoneScreen?.addEventListener("click", event => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;

  // Navegación delegada: también funciona con pantallas creadas dinámicamente.
  // La flecha de Cápsula se define aquí, no en chat.js.
  const backButton = target.closest("[data-go-home]");
  if (backButton && phoneScreen.contains(backButton)) {
    event.preventDefault();
    goHome();
    return;
  }

  const appButton = target.closest("[data-open-app]");
  if (!appButton || !phoneScreen.contains(appButton)) return;
  event.preventDefault();
  openApp(appButton.dataset.openApp);
});

// API pública para que los módulos dinámicos utilicen la navegación central.
window.openRolitasApp = openApp;
window.goRolitasHome = goHome;
window.goRolitasBack = goBack;

// Evita mostrar fugazmente la pantalla de inicio antes de validar Firebase.
if (!rolitasAuthResolved) {
  getAllAppScreens().forEach(screen => { screen.hidden = true; });
} else {
  showScreen(rolitasAuthenticated ? "home" : "messages");
}

homeButtons.forEach(button => {
  button.addEventListener("click", goHome);
});

homeIndicator?.addEventListener("click", goHome);

homeIndicator?.addEventListener("keydown", event => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    goHome();
  }
});



/* 5. LAUNCHER: DOS PANTALLAS Y GESTOS NATURALES */
(function initRolitasLauncher() {
  const home = $("#phone-home");
  const viewport = $("#launcher-viewport");
  const pagesHost = $("#launcher-pages");
  const dotsHost = $("#launcher-page-dots");
  const templates = $("#launcher-app-templates");
  if (!home || !viewport || !pagesHost || !templates) return;

  const STORAGE_KEY = "nuestrasRolitas.launcher.v6";
  const PAGE_COUNT = 2;
  const PAGE_CAPACITY = 9;
  const MAIN_PAGE = 0;
  const LONG_PRESS_MS = 620;
  const EDGE_SWITCH_DELAY = 650;
  const appNodes = new Map();
  const defaultOrder = [];

  [...templates.content.querySelectorAll(".app-icon[data-open-app]")].forEach(node => {
    const id = node.dataset.openApp;
    if (!id || appNodes.has(id)) return;
    appNodes.set(id, node);
    defaultOrder.push(id);
  });

  const widgetTemplate = home.querySelector(".home-widget")?.cloneNode(true) || null;
  const emptySlots = () => Array(PAGE_CAPACITY).fill(null);
  const toSlots = page => {
    const slots = emptySlots();
    if (!Array.isArray(page)) return slots;
    // V6 stores exact 3x3 positions. Older versions store compact lists;
    // migrate those lists left-to-right without losing the app order.
    if (page.length === PAGE_CAPACITY) {
      page.forEach((id, index) => { slots[index] = typeof id === "string" && id ? id : null; });
    } else {
      page.filter(id => typeof id === "string" && id).slice(0, PAGE_CAPACITY)
        .forEach((id, index) => { slots[index] = id; });
    }
    return slots;
  };

  const state = {
    pages: [toSlots(defaultOrder), emptySlots()],
    currentPage: MAIN_PAGE
  };

  try {
    const storedV6 = localStorage.getItem(STORAGE_KEY);
    const storedV5 = localStorage.getItem("nuestrasRolitas.launcher.v5");
    const storedV4 = localStorage.getItem("nuestrasRolitas.launcher.v4");
    const storedV3 = localStorage.getItem("nuestrasRolitas.launcher.v3");
    const storedV2 = localStorage.getItem("nuestrasRolitas.launcher.v2");
    const rawSaved = storedV6 || storedV5 || storedV4 || storedV3 || storedV2;
    const saved = rawSaved ? JSON.parse(rawSaved) : null;

    if (saved && Array.isArray(saved.pages)) {
      let sourcePages = saved.pages;
      if (!(storedV6 || saved.layout === "two-page-slots")) {
        if (sourcePages.length >= 3) {
          sourcePages = [sourcePages[1] || sourcePages[0] || [], sourcePages[2] || []];
        } else {
          sourcePages = [sourcePages[0] || [], sourcePages[1] || []];
        }
      }
      state.pages = [
        toSlots(sourcePages[0] || []),
        toSlots(sourcePages[1] || [])
      ];
      const previousPage = Number.isInteger(saved.currentPage) ? saved.currentPage : MAIN_PAGE;
      state.currentPage = previousPage >= 2 ? 1 : clamp(previousPage, 0, 1);
    }
  } catch (error) {
    console.warn("No se pudo recuperar la distribución del teléfono:", error);
  }

  // Reinsertar aplicaciones base o dinámicas que no estén aún registradas en una casilla.
  const placed = new Set(state.pages.flat().filter(Boolean));
  defaultOrder.forEach(id => {
    if (!placed.has(id)) {
      const targetPage = state.pages.findIndex(page => page.includes(null));
      if (targetPage >= 0) state.pages[targetPage][state.pages[targetPage].indexOf(null)] = id;
    }
  });
  state.currentPage = clamp(state.currentPage, 0, PAGE_COUNT - 1);

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        layout: "two-page-slots",
        version: 6,
        pages: state.pages,
        currentPage: state.currentPage,
        savedAt: Date.now()
      }));
    } catch (error) {
      console.warn("No se pudo guardar la pantalla principal:", error);
    }
  }

  // FRASE DEL DÍA: sistema independiente del dato curioso de la página principal.
  // Selección determinista por fecha LOCAL; una frase por día y sin repetir
  // hasta recorrer toda la colección. No usa Firebase, red ni almacenamiento.
  const launcherDailyPhrases = [
    'No tienes que resolver toda la vida hoy; basta con dar el siguiente paso.',
    'Lo que construyes con paciencia suele durar más.',
    'A veces avanzar también significa descansar.',
    'Haz espacio para las cosas que te hacen bien.',
    'No subestimes lo que puedes lograr siendo constante.',
    'Un día tranquilo también puede ser un día valioso.',
    'Tu ritmo no tiene que parecerse al de nadie.',
    'Las pequeñas decisiones también cambian caminos.',
    'Date permiso de empezar de nuevo.',
    'Lo sencillo puede guardar una felicidad enorme.',
    'No todo progreso hace ruido.',
    'Cuida la energía que pones en cada cosa.',
    'Hay belleza en aprender sin tener todas las respuestas.',
    'Lo importante no siempre es llegar primero.',
    'Un buen recuerdo también se construye con detalles pequeños.',
    'No conviertas un mal momento en una mala historia completa.',
    'Agradecer lo cotidiano también es una forma de mirar distinto.',
    'La paciencia no detiene el camino; te ayuda a recorrerlo.',
    'Hazlo con miedo si aun así sabes que vale la pena.',
    'Cada comienzo merece una oportunidad honesta.',
    'No necesitas tener prisa para estar avanzando.',
    'Escuchar con atención también es una manera de querer.',
    'Que tus planes tengan espacio para las sorpresas.',
    'A veces la respuesta aparece cuando dejas de forzarla.',
    'Lo que hoy parece pequeño puede ser importante mañana.',
    'Trátate con la misma comprensión que ofreces a los demás.',
    'Hay días para conquistar metas y días para recuperar fuerzas.',
    'El tiempo que dedicas a lo que amas nunca es insignificante.',
    'No pierdas de vista por qué comenzaste.',
    'Una conversación sincera puede cambiar el día.',
    'Elige con calma aquello a lo que le das tu atención.',
    'No todo tiene que ser perfecto para ser especial.',
    'La constancia convierte las intenciones en historias.',
    'Aprecia a quien hace más livianos tus días.',
    'Siempre puedes aprender otra manera de intentarlo.',
    'La tranquilidad también es una meta importante.',
    'Permite que las cosas buenas te encuentren sin perseguirlas.',
    'Un paso honesto vale más que una promesa enorme.',
    'No olvides celebrar lo que antes te parecía difícil.',
    'A veces lo mejor del día no estaba en tus planes.',
    'Haz de tu espacio un lugar donde puedas respirar.',
    'Las palabras amables pueden quedarse mucho tiempo.',
    'No tienes que demostrar tu valor todos los días.',
    'La curiosidad mantiene abiertas muchas puertas.',
    'Cuida los momentos simples: también son parte de la vida.',
    'No confundas ir despacio con quedarte atrás.',
    'La confianza se construye con actos pequeños y repetidos.',
    'Un buen cambio puede comenzar con una pregunta.',
    'Deja que tus errores te enseñen, no que te definan.',
    'Hay fuerza en reconocer cuándo necesitas ayuda.',
    'Lo que compartes con cariño suele multiplicarse.',
    'No todo lo urgente merece tu paz.',
    'Busca motivos para sonreír incluso en días normales.',
    'La vida también sucede mientras haces tus planes.',
    'Sé constante con tus sueños y flexible con el camino.',
    'A veces estar presente es el mejor regalo.',
    'No dejes que la comparación te robe tu propio avance.',
    'Un corazón tranquilo toma mejores decisiones.',
    'Cada persona lleva un mundo que no siempre se ve.',
    'Haz algo hoy que tu yo de mañana agradezca.',
    'La gratitud no cambia el pasado, pero ilumina el presente.',
    'No necesitas una ocasión especial para tener un detalle bonito.',
    'Lo que se cuida con intención puede crecer.',
    'Permítete disfrutar sin sentir que debes merecerlo.',
    'Las pausas también forman parte de cualquier viaje.',
    'A veces la valentía es decir lo que sientes con respeto.',
    'No te exijas florecer en todas las estaciones.',
    'La mejor versión de ti también sabe descansar.',
    'Un día difícil no borra todo lo que has conseguido.',
    'Haz preguntas; la curiosidad abre caminos inesperados.',
    'El cariño se nota especialmente en los detalles.',
    'No esperes el momento perfecto para cuidar lo importante.',
    'Tu atención es valiosa: entrégala con intención.',
    'Los nuevos hábitos empiezan con decisiones pequeñas.',
    'No todo lo que termina fue un fracaso.',
    'La calma puede ser una forma silenciosa de fortaleza.',
    'Aprecia el camino, no solamente la meta.',
    'Siempre hay algo nuevo que descubrir en lo conocido.',
    'Sé paciente con los procesos que no puedes acelerar.',
    'Una buena idea merece el intento de convertirse en realidad.',
    'No dejes para después las palabras que hacen bien.',
    'El respeto también se demuestra en cómo escuchas.',
    'A veces cambiar de perspectiva cambia todo el paisaje.',
    'Lo que haces con intención tiene un valor especial.',
    'No tienes que cargar con todo al mismo tiempo.',
    'Haz que tus decisiones se parezcan a tus prioridades.',
    'La esperanza también puede ser una costumbre diaria.',
    'Un momento de paz puede renovar muchas cosas.',
    'No permitas que un tropiezo decida tu destino.',
    'La cercanía se construye incluso a través de pequeños gestos.',
    'Hay días que solo necesitan un poco más de paciencia.',
    'Lo extraordinario a veces vive en lo cotidiano.',
    'Aprender algo nuevo mantiene joven la mirada.',
    'No olvides mirar cuánto has avanzado.',
    'La sinceridad puede ser amable y firme a la vez.',
    'Cada día trae una oportunidad distinta de elegir.',
    'Cuida tus sueños sin descuidar tu presente.',
    'La alegría compartida suele recordarse más.',
    'No todo silencio significa distancia; a veces significa calma.',
    'Haz las cosas importantes con presencia, no con prisa.',
    'La disciplina también puede ser una forma de cariño propio.',
    'Un gesto pequeño puede cambiar el ánimo de alguien.',
    'No necesitas tenerlo todo claro para dar el primer paso.',
    'La vida se vuelve más ligera cuando sueltas lo que no controlas.',
    'Celebra las versiones de ti que te trajeron hasta aquí.',
    'Lo que vale la pena merece cuidado, tiempo y honestidad.',
    'No olvides disfrutar aquello por lo que tanto trabajas.',
    'A veces la mejor respuesta es darte un poco de tiempo.',
    'Construye recuerdos, no solamente pendientes.',
    'La amabilidad nunca es un detalle perdido.',
    'Un nuevo día no exige perfección; ofrece posibilidad.',
    'Haz que hoy tenga al menos un momento solo para ti.',
    'La confianza crece cuando tus acciones acompañan tus palabras.',
    'No hay una única forma correcta de llegar a tus sueños.',
    'Mira con cariño lo que todavía estás aprendiendo.',
    'La vida también se mide en momentos que te hacen sentir en casa.',
    'Agradece lo que permanece y aprende de lo que cambia.',
    'Siempre puedes elegir responder con un poco más de calma.',
    'Lo importante merece más atención que la apariencia.',
    'Que nunca te falten motivos para seguir descubriendo.',
    'El presente también merece ser vivido, no solo atravesado.',
    'Hay conexiones que hacen que cualquier distancia pese menos.',
    'Cuida los vínculos que te permiten ser tú mismo.',
    'A veces un día común termina siendo inolvidable.',
    'Sigue avanzando: incluso los pasos discretos cuentan.',
  ];

  function getLauncherLocalDayNumber(date = new Date()) {
    return Math.floor(Date.UTC(
      date.getFullYear(), date.getMonth(), date.getDate()
    ) / 86400000);
  }

  function updateLauncherDailyPhrase() {
    if (!launcherDailyPhrases.length) return;
    const day = getLauncherLocalDayNumber();
    const index = ((day % launcherDailyPhrases.length) + launcherDailyPhrases.length) % launcherDailyPhrases.length;
    pagesHost.querySelectorAll("[data-launcher-daily-phrase]").forEach(element => {
      element.textContent = launcherDailyPhrases[index];
    });
  }

  function installLauncherDailyPhraseStyles() {
    if (document.getElementById("launcher-daily-phrase-styles")) return;
    const style = document.createElement("style");
    style.id = "launcher-daily-phrase-styles";
    style.textContent = `
      .launcher-daily-phrase-card {
        position: relative;
        box-sizing: border-box;
        width: 100%;
        margin: 14px 0 18px;
        padding: 17px 18px 19px;
        overflow: hidden;
        border: 1px solid rgba(255,255,255,.19);
        border-radius: 20px;
        background:
          radial-gradient(circle at 100% 0%, rgba(255,130,189,.13), transparent 42%),
          linear-gradient(135deg, rgba(48,35,52,.76), rgba(91,69,88,.43));
        box-shadow: 0 10px 28px rgba(0,0,0,.14), inset 0 1px 0 rgba(255,255,255,.045);
        -webkit-backdrop-filter: blur(16px);
        backdrop-filter: blur(16px);
      }
      .launcher-daily-phrase-card::after {
        content: "“";
        position: absolute;
        top: 2px;
        right: 15px;
        color: rgba(255,130,189,.13);
        font-family: Georgia, serif;
        font-size: 76px;
        font-weight: 700;
        line-height: 1;
        pointer-events: none;
      }
      .launcher-daily-phrase-kicker {
        position: relative;
        z-index: 1;
        margin: 0 0 10px;
        color: #ff82bd;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 1.45px;
        text-transform: uppercase;
      }
      .launcher-daily-phrase-text {
        position: relative;
        z-index: 1;
        max-width: 94%;
        margin: 0;
        color: rgba(255,255,255,.97);
        font-size: 13.5px;
        font-weight: 650;
        line-height: 1.55;
        letter-spacing: -.16px;
      }
    `;
    document.head.appendChild(style);
  }

  installLauncherDailyPhraseStyles();

  function makePage(index) {
    const page = document.createElement("section");
    page.className = "launcher-page";
    page.dataset.launcherPage = String(index);
    page.setAttribute("aria-label", index === MAIN_PAGE
      ? "Pantalla principal"
      : "Pantalla a la derecha");
    if (index === MAIN_PAGE && widgetTemplate) page.append(widgetTemplate.cloneNode(true));

    // La segunda pantalla conserva su encabezado y sus dos relojes.
    // Se construyen aquí para que sobrevivan a cada render del launcher.
    if (index === 1) {
      const clocksHeader = document.createElement("div");
      clocksHeader.className = "launcher-clocks-header";
      clocksHeader.innerHTML = `
        <p class="launcher-clocks-kicker">TU ESPACIO, TU MOMENTO</p>
        <p class="launcher-clocks-subtitle">Dos horarios, un mismo instante.</p>
        <div class="launcher-clocks-grid" aria-label="Hora en Colombia y México">
          <article class="launcher-clock-card" data-clock-zone="America/Bogota">
            <span class="launcher-clock-country"><span class="launcher-clock-code">CO</span> COLOMBIA</span>
            <strong class="launcher-clock-time" data-clock-time="America/Bogota">--:--</strong>
            <small>Hora de Colombia</small>
          </article>
          <article class="launcher-clock-card" data-clock-zone="America/Tijuana">
            <span class="launcher-clock-country"><span class="launcher-clock-code">MX</span> MÉXICO</span>
            <strong class="launcher-clock-time" data-clock-time="America/Tijuana">--:--</strong>
            <small>Hora de Tijuana</small>
          </article>
        </div>`;
      page.append(clocksHeader);

      const phraseCard = document.createElement("article");
      phraseCard.className = "launcher-daily-phrase-card";
      phraseCard.setAttribute("aria-label", "Frase del día");
      phraseCard.innerHTML = `
        <p class="launcher-daily-phrase-kicker">UNA FRASE PARA HOY</p>
        <p class="launcher-daily-phrase-text" data-launcher-daily-phrase></p>`;
      page.append(phraseCard);
    }

    const grid = document.createElement("div");
    grid.className = "app-grid";
    grid.dataset.appGrid = String(index);
    page.append(grid);
    return page;
  }

  function decorateIcon(node, id) {
    node.dataset.launcherId = id;
    node.draggable = false;
    node.classList.remove("is-drag-source", "is-drop-before", "is-drop-after", "is-drop-target");
    node.style.transform = "";
    node.style.transition = "";
  }

  function render({ animate = true } = {}) {
    const previousRects = new Map();
    if (animate) appNodes.forEach((node, id) => {
      if (node.isConnected) previousRects.set(id, node.getBoundingClientRect());
    });

    pagesHost.replaceChildren();
    state.pages.forEach((slots, index) => {
      const page = makePage(index);
      const grid = page.querySelector(".app-grid");
      for (let slotIndex = 0; slotIndex < PAGE_CAPACITY; slotIndex++) {
        const id = slots[slotIndex] || null;
        const cell = document.createElement("div");
        cell.className = "launcher-slot";
        cell.dataset.slotIndex = String(slotIndex);
        cell.dataset.pageIndex = String(index);
        if (id) {
          const node = appNodes.get(id);
          if (node) {
            decorateIcon(node, id);
            cell.append(node);
          } else {
            cell.classList.add("is-pending-app");
          }
        } else {
          cell.classList.add("is-empty-slot");
          cell.setAttribute("aria-label", `Casilla vacía ${slotIndex + 1}`);
        }
        grid.append(cell);
      }
      pagesHost.append(page);
    });

    updatePagePosition();
    updateLauncherDailyPhrase();
    save();

    if (animate && previousRects.size) requestAnimationFrame(() => {
      const moved = [];
      appNodes.forEach((node, id) => {
        const before = previousRects.get(id);
        if (!before || !node.isConnected) return;
        const after = node.getBoundingClientRect();
        const dx = before.left - after.left;
        const dy = before.top - after.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        node.style.transition = "none";
        node.style.transform = `translate3d(${dx}px,${dy}px,0)`;
        moved.push(node);
      });
      requestAnimationFrame(() => moved.forEach(node => {
        node.style.transition = "";
        node.style.transform = "";
      }));
    });
  }

  function registerDynamicIcon(node) {
    if (!(node instanceof HTMLElement)) return false;
    const id = node.dataset.openApp;
    if (!id || !node.matches(".app-icon") || appNodes.has(id)) return false;

    appNodes.set(id, node);
    decorateIcon(node, id);

    // Si el ID ya estaba guardado, respeta su página y posición exactas.
    const alreadyPlaced = state.pages.some(page => page.includes(id));
    if (!alreadyPlaced) {
      const sourceGrid = node.closest(".app-grid[data-app-grid]");
      const sourcePage = Number(sourceGrid?.dataset.appGrid);
      const preferredPage = Number.isInteger(sourcePage) && sourcePage >= 0 && sourcePage < PAGE_COUNT
        ? sourcePage : MAIN_PAGE;
      const destinationPage = state.pages[preferredPage].includes(null)
        ? preferredPage
        : state.pages.findIndex(page => page.includes(null));
      if (destinationPage >= 0) {
        const emptyIndex = state.pages[destinationPage].indexOf(null);
        state.pages[destinationPage][emptyIndex] = id;
      }
    }

    // Reconstruye los dos escritorios incluyendo el icono dinámico recién cargado.
    render({ animate: false });
    return true;
  }

  // Algunos módulos (por ejemplo Cápsula y Juegos) instalan sus iconos
  // después de inicializar el launcher. Registrarlos evita que desaparezcan
  // cuando se mueve cualquier otra aplicación.
  const launcherObserver = new MutationObserver(records => {
    let foundNewApp = false;
    records.forEach(record => {
      record.addedNodes.forEach(added => {
        if (!(added instanceof Element)) return;
        if (added.matches(".app-icon[data-open-app]")) {
          foundNewApp = registerDynamicIcon(added) || foundNewApp;
        }
        added.querySelectorAll?.(".app-icon[data-open-app]").forEach(node => {
          foundNewApp = registerDynamicIcon(node) || foundNewApp;
        });
      });
    });
  });
  launcherObserver.observe(pagesHost, { childList: true, subtree: true });

  const launcherClockFormatters = new Map([
    ["America/Bogota", new Intl.DateTimeFormat("es-CO", {
      timeZone: "America/Bogota", hour: "2-digit", minute: "2-digit", hour12: true
    })],
    ["America/Tijuana", new Intl.DateTimeFormat("es-MX", {
      timeZone: "America/Tijuana", hour: "2-digit", minute: "2-digit", hour12: true
    })]
  ]);

  function updateLauncherClocks() {
    pagesHost.querySelectorAll("[data-clock-time]").forEach(clock => {
      const zone = clock.dataset.clockTime;
      const formatter = launcherClockFormatters.get(zone);
      if (!formatter) return;
      clock.textContent = formatter.format(new Date()).replace(/\s/g, "").toLowerCase();
    });
  }

  updateLauncherClocks();
  updateLauncherDailyPhrase();
  window.setInterval(updateLauncherClocks, 1000);
  window.setInterval(updateLauncherDailyPhrase, 15000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) updateLauncherDailyPhrase();
  });

  function updatePagePosition() {
    // Desplazar exactamente el ancho visible del viewport. Usar porcentajes
    // sobre un track flex cuyo ancho puede cambiar provoca que la página vecina
    // quede asomada en algunos tamaños de teléfono.
    const pageWidth = viewport.clientWidth || home.clientWidth || 0;
    pagesHost.style.transform = `translate3d(${-state.currentPage * pageWidth}px,0,0)`;
    home.classList.toggle("is-secondary-page", state.currentPage === 1);
    [...(dotsHost?.children || [])].forEach((dot, index) =>
      dot.classList.toggle("is-active", index === state.currentPage)
    );
  }

  // Recalcular la posición al cambiar orientación o tamaño de ventana.
  let launcherResizeFrame = 0;
  window.addEventListener("resize", () => {
    if (launcherResizeFrame) cancelAnimationFrame(launcherResizeFrame);
    launcherResizeFrame = requestAnimationFrame(() => {
      launcherResizeFrame = 0;
      updatePagePosition();
    });
  }, { passive: true });

  if (dotsHost) {
    dotsHost.replaceChildren();
    ["Pantalla principal", "Pantalla derecha"].forEach((label, index) => {
      const dot = document.createElement("span");
      dot.className = "launcher-dot";
      dot.setAttribute("aria-label", label);
      dotsHost.append(dot);
    });
  }

  window.addEventListener("rolitas:launcher-home", () => goToPage(MAIN_PAGE));

  function goToPage(index) {
    const next = clamp(index, 0, PAGE_COUNT - 1);
    if (next === state.currentPage) return;
    state.currentPage = next;
    updatePagePosition();
    save();
  }

  function commitMove(id, targetPage, targetSlot) {
    const sourcePage = state.pages.findIndex(page => page.includes(id));
    if (sourcePage < 0) return false;
    const sourceSlot = state.pages[sourcePage].indexOf(id);
    const pageIndex = clamp(targetPage, 0, PAGE_COUNT - 1);
    const slotIndex = clamp(targetSlot, 0, PAGE_CAPACITY - 1);
    if (sourcePage === pageIndex && sourceSlot === slotIndex) return false;

    const targetId = state.pages[pageIndex][slotIndex] || null;
    state.pages[sourcePage][sourceSlot] = targetId;
    state.pages[pageIndex][slotIndex] = id;
    state.currentPage = pageIndex;
    return true;
  }

  let pressTimer = null;
  let press = null;
  let drag = null;
  let suppressClickUntil = 0;
  let edgeTimer = null;
  let edgeDirection = 0;

  function clearPress() {
    if (pressTimer) clearTimeout(pressTimer);
    pressTimer = null;
    press = null;
  }

  function clearDropMarkers() {
    home.querySelectorAll(".is-drop-before,.is-drop-after,.is-drop-target").forEach(node =>
      node.classList.remove("is-drop-before", "is-drop-after", "is-drop-target")
    );
  }

  function updateGhost(event) {
    if (!drag?.ghost) return;
    // El centro de la tarjeta visual coincide con el puntero, sin desplazamiento lateral.
    drag.ghost.style.transform =
      `translate3d(${event.clientX}px,${event.clientY}px,0) translate(-50%,-50%) scale(1.035)`;
  }

  function updateDropTarget(event) {
    clearDropMarkers();
    drag.targetId = null;
    drag.targetSlot = null;
    drag.targetPage = state.currentPage;

    const px = event.clientX;
    const py = event.clientY;
    const slots = [...pagesHost.querySelectorAll(".launcher-slot")];
    if (!slots.length) return;

    // Seleccionar la casilla geométricamente más cercana. El radio amplio
    // permite soltar en esquinas, huecos y casillas vacías sin precisión milimétrica.
    let nearest = null;
    let nearestDistance = Infinity;
    slots.forEach(cell => {
      const rect = cell.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = (px - cx) / Math.max(rect.width / 2, 1);
      const dy = (py - cy) / Math.max(rect.height / 2, 1);
      const distance = dx * dx + dy * dy;
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = { cell, rect, distance };
      }
    });

    if (!nearest || nearest.distance > 5.5) return;
    const cell = nearest.cell;
    drag.targetPage = Number(cell.dataset.pageIndex);
    drag.targetSlot = Number(cell.dataset.slotIndex);
    drag.targetId = state.pages[drag.targetPage][drag.targetSlot] || null;
    cell.classList.add("is-drop-target");
  }

  function handleEdgeSwitch(event) {
    const bounds = viewport.getBoundingClientRect();
    const margin = 26;
    const direction = event.clientX > bounds.right - margin ? 1
      : event.clientX < bounds.left + margin ? -1 : 0;

    if (!direction || state.currentPage + direction < 0 || state.currentPage + direction >= PAGE_COUNT) {
      if (edgeTimer) clearTimeout(edgeTimer);
      edgeTimer = null;
      edgeDirection = 0;
      return;
    }
    if (edgeDirection === direction && edgeTimer) return;
    if (edgeTimer) clearTimeout(edgeTimer);
    edgeDirection = direction;
    edgeTimer = setTimeout(() => {
      goToPage(state.currentPage + direction);
      edgeTimer = null;
      edgeDirection = 0;
    }, EDGE_SWITCH_DELAY);
  }

  home.addEventListener("pointerdown", event => {
    const icon = event.target.closest(".app-icon[data-launcher-id]");
    if (!icon || event.button !== 0) return;
    clearPress();
    press = { id: icon.dataset.launcherId, node: icon, pointerId: event.pointerId,
      x: event.clientX, y: event.clientY };

    pressTimer = setTimeout(() => {
      if (!press) return;
      // Si el usuario ya inició un gesto horizontal, priorizar el cambio de página
      // y no convertirlo en un arrastre de icono (cursor de bloqueo/arrastre).
      if (swipe && swipe.pointerId === press.pointerId && swipe.horizontal) {
        clearPress();
        return;
      }
      const rect = press.node.getBoundingClientRect();
      const ghost = press.node.cloneNode(true);
      ghost.classList.add("launcher-drag-ghost");
      ghost.removeAttribute("id");
      ghost.querySelectorAll("[id]").forEach(element => element.removeAttribute("id"));
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;
      ghost.style.left = "0";
      ghost.style.top = "0";
      ghost.style.transform = `translate3d(${press.x}px,${press.y}px,0) translate(-50%,-50%) scale(1.035)`;
      document.body.append(ghost);

      swipe = null;
      drag = { id: press.id, node: press.node, pointerId: press.pointerId, ghost,
        targetId: null, targetPage: state.currentPage, targetSlot: null };
      drag.node.classList.add("is-drag-source");
      home.classList.add("is-reordering");
      try { drag.node.setPointerCapture(drag.pointerId); } catch (_) { try { home.setPointerCapture(drag.pointerId); } catch (_) {} }
      if (navigator.vibrate) navigator.vibrate(14);
      updateGhost({ clientX: press.x, clientY: press.y });
      clearPress();
    }, LONG_PRESS_MS);
  });

  window.addEventListener("pointermove", event => {
    if (press && !drag && press.pointerId === event.pointerId) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 12) clearPress();
      return;
    }
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    updateGhost(event);
    handleEdgeSwitch(event);
    updateDropTarget(event);
  }, { passive: false, capture: true });

  function finishDrag(event) {
    if (press && (!event || press.pointerId === event.pointerId)) clearPress();
    if (!drag || (event && drag.pointerId !== event.pointerId)) return;

    if (edgeTimer) clearTimeout(edgeTimer);
    edgeTimer = null;
    const current = drag;
    if (event && Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
      updateDropTarget(event);
    }
    current.node?.classList.remove("is-drag-source");
    current.ghost?.remove();
    clearDropMarkers();
    home.classList.remove("is-reordering");

    let moved = false;
    if (Number.isInteger(current.targetSlot)) {
      moved = commitMove(current.id, current.targetPage, current.targetSlot);
    }

    drag = null;
    suppressClickUntil = Date.now() + 450;
    render({ animate: true });
    if (!moved) updatePagePosition();
  }

  window.addEventListener("pointerup", finishDrag, true);
  window.addEventListener("pointercancel", finishDrag, true);
  home.addEventListener("click", event => {
    if (Date.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
  home.addEventListener("contextmenu", event => {
    if (event.target.closest(".app-icon[data-launcher-id]")) event.preventDefault();
  });

  let swipe = null;

  // En el escritorio se permite el scroll vertical, pero el gesto horizontal
  // pertenece al launcher. Se aplica también a las superficies internas para
  // evitar que un icono o su imagen active el gesto nativo de arrastre del navegador.
  home.style.touchAction = "pan-y";
  viewport.style.touchAction = "pan-y";
  pagesHost.style.touchAction = "pan-y";
  if (phoneScreen) phoneScreen.style.touchAction = "pan-y";

  if (!document.getElementById("rolitas-launcher-swipe-styles")) {
    const swipeStyle = document.createElement("style");
    swipeStyle.id = "rolitas-launcher-swipe-styles";
    swipeStyle.textContent = `
      #phone-screen, #phone-home, #launcher-viewport, #launcher-pages,
      #launcher-pages .launcher-page, #launcher-pages .app-grid,
      #launcher-pages .launcher-slot, #launcher-pages .app-icon,
      #launcher-pages .app-icon * {
        touch-action: pan-y;
      }
      #launcher-pages .app-icon,
      #launcher-pages .app-icon img,
      #launcher-pages .app-icon svg {
        -webkit-user-drag: none;
        user-select: none;
        -webkit-user-select: none;
      }
    `;
    document.head.appendChild(swipeStyle);
  }

  // El gesto comienza sobre cualquier punto del escritorio, incluidos los
  // iconos superiores, relojes, frase, widgets y espacios vacíos.
  // Escuchar el inicio del gesto en TODA la pantalla física del teléfono,
  // no solamente dentro de #phone-home. Esto incluye el espacio vacío inferior
  // que queda debajo del contenido del launcher.
  phoneScreen?.addEventListener("pointerdown", event => {
    if (currentApp !== "home" || drag ||
        (event.pointerType === "mouse" && event.button !== 0) ||
        event.isPrimary === false) return;

    // Evitar iniciar el swipe desde controles interactivos que no pertenecen
    // al escritorio (por ejemplo, un diálogo superpuesto).
    if (event.target instanceof Element &&
        event.target.closest("[data-no-launcher-swipe], input, textarea, select, [contenteditable='true']")) {
      return;
    }

    swipe = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
      horizontal: false,
      captured: false
    };
  }, { passive: true, capture: true });

  // Impide el drag nativo de imágenes/iconos, que puede mostrar el cursor
  // de prohibido y cancelar el gesto del launcher.
  home.addEventListener("dragstart", event => {
    if (event.target instanceof Element &&
        event.target.closest(".app-icon[data-launcher-id]")) {
      event.preventDefault();
    }
  }, true);

  // Seguimiento global: al reconocer intención horizontal, captura el puntero
  // para no perder pointerup aunque el dedo salga del área del teléfono.
  // No se captura al tocar: así los clics normales de las aplicaciones siguen intactos.
  window.addEventListener("pointermove", event => {
    if (!swipe || swipe.pointerId !== event.pointerId || drag) return;

    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (!swipe.horizontal && absX >= 10 && absX > absY * 1.15) {
      swipe.horizontal = true;
      clearPress();

      if (!swipe.captured && home.setPointerCapture) {
        try {
          (phoneScreen || home).setPointerCapture(event.pointerId);
          swipe.captured = true;
        } catch (_) {
          // El seguimiento global sigue funcionando si el navegador no permite capturar.
        }
      }
    }

    if (swipe.horizontal && event.cancelable) event.preventDefault();
  }, { passive: false, capture: true });

  window.addEventListener("pointerup", event => {
    if (!swipe || swipe.pointerId !== event.pointerId) return;

    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    const wasHorizontal = swipe.horizontal;
    swipe = null;

    if (wasHorizontal && Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      suppressClickUntil = Date.now() + 450;
      goToPage(state.currentPage + (dx < 0 ? 1 : -1));
    }
  }, { capture: true });

  window.addEventListener("pointercancel", event => {
    if (swipe?.pointerId === event.pointerId) swipe = null;
    if (press?.pointerId === event.pointerId) clearPress();
  }, { capture: true });

  document.addEventListener("keydown", event => {
    if (currentApp !== "home" || isTyping(event.target)) return;
    if (event.key === "ArrowRight") goToPage(state.currentPage + 1);
    else if (event.key === "ArrowLeft") goToPage(state.currentPage - 1);
  });

  render({ animate: false });
})();


/* 6. GESTOS UNIFICADOS: MÓVIL Y PC */

const gesture = {
  active: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  lastX: 0,
  lastY: 0,
  startTime: 0,
  zone: "none",
  moved: false
};

const GESTURE_CONFIG = {
bottomZone: 75,
  leftZone: 35,
backDistance: 85,
  homeDistance: 75
};

function getGestureZone(x, y, bounds) {
  const localY = y - bounds.top;
  const localX = x - bounds.left;

  if (localY >= bounds.height - GESTURE_CONFIG.bottomZone) {
    return "bottom";
  }

  if (localX <= GESTURE_CONFIG.leftZone) return "left";

  return "none";
}

function startGesture(event) {
  if (!phoneScreen || gesture.active) return;
  if (event.pointerType === "mouse" && event.button !== 0) return;
  if (isTyping(event.target)) return;

  const targetElement = event.target instanceof Element
    ? event.target
    : null;

  if (!targetElement) return;

  if (
    targetElement.closest(
      ".app-grid, .player-card, .chat-send-form"
    )
  ) {
    return;
  }

  const bounds = phoneScreen.getBoundingClientRect();

  gesture.active = true;
  gesture.pointerId = event.pointerId;
  gesture.startX = event.clientX;
  gesture.startY = event.clientY;
  gesture.lastX = event.clientX;
  gesture.lastY = event.clientY;
  gesture.startTime = Date.now();

  gesture.zone = getGestureZone(
    event.clientX,
    event.clientY,
    bounds
  );

  gesture.moved = false;
}

function moveGesture(event) {
  if (!gesture.active) return;
  if (event.pointerId !== gesture.pointerId) return;

  const deltaX = event.clientX - gesture.startX;
  const deltaY = event.clientY - gesture.startY;

  gesture.lastX = event.clientX;
  gesture.lastY = event.clientY;

  if (Math.abs(deltaX) > 12 || Math.abs(deltaY) > 12) {
    gesture.moved = true;
  }
}

function endGesture(event) {
  if (!gesture.active) return;
  if (event.pointerId !== gesture.pointerId) return;

  const deltaX = event.clientX - gesture.startX;
  const deltaY = event.clientY - gesture.startY;
  const zone = gesture.zone;
  const elapsed = Date.now() - gesture.startTime;

  gesture.active = false;
  gesture.pointerId = null;

  if (Math.abs(deltaX) > Math.abs(deltaY) * 1.25) {
    if (zone === "left" && deltaX > GESTURE_CONFIG.backDistance) {
      goBack();
    }
    return;
  }

  if (
    zone === "bottom" &&
    deltaY < -GESTURE_CONFIG.homeDistance
  ) {
    goHome();
    return;
  }

  if (
    zone === "left" &&
    deltaX > GESTURE_CONFIG.backDistance &&
    elapsed < 900
  ) {
    goBack();
  }
}

function cancelGesture() {
  gesture.active = false;
  gesture.pointerId = null;
}

if (phoneScreen) {
  phoneScreen.addEventListener("pointerdown", startGesture, {
    passive: true
  });

  window.addEventListener("pointermove", moveGesture, {
    passive: false
  });

  window.addEventListener("pointerup", endGesture, {
    passive: true
  });

  window.addEventListener("pointercancel", cancelGesture);
}


/* 8. TECLADO Y NAVEGACIÓN EN PC */

document.addEventListener("keydown", event => {
  if (isTyping(event.target)) return;

  if (event.key === "Escape" || event.key === "Backspace") {
    event.preventDefault();
    goBack();
    return;
  }

  if (event.key === "Home") {
    event.preventDefault();
    goHome();
  }
});

/* 9. MENSAJES NO LEÍDOS */

const unreadBadge = $("#chat-unread-badge");

// Estilo de la insignia: se coloca encima del icono.
(function installUnreadBadgeStyles() {
  if (document.getElementById("rolitas-unread-badge-styles")) return;

  const style = document.createElement("style");
  style.id = "rolitas-unread-badge-styles";

  style.textContent = `
    .app-icon {
      overflow: visible !important;
    }

    .app-icon-image {
      position: relative !important;
      overflow: visible !important;
      isolation: isolate;
    }

    #chat-unread-badge.app-notification-badge {
      position: absolute !important;
      top: -7px !important;
      right: -8px !important;
      bottom: auto !important;
      left: auto !important;
      z-index: 20 !important;

      display: grid;
      place-items: center;
      min-width: 22px;
      width: max-content;
      height: 22px;
      padding: 0 6px;
      box-sizing: border-box;

      border: 2px solid rgba(255, 255, 255, .96);
      border-radius: 999px;
      background: linear-gradient(145deg, #ff526b, #ed1745);
      color: #fff;
      font-family: inherit;
      font-size: 11px;
      font-weight: 800;
      line-height: 1;
      letter-spacing: -.2px;
      text-align: center;
      white-space: nowrap;

      box-shadow:
        0 2px 5px rgba(0, 0, 0, .28),
        0 0 0 1px rgba(237, 23, 69, .12);

      pointer-events: none;
      transform: translateZ(0);
      animation: rolitasBadgePop .22s cubic-bezier(.2, .8, .2, 1);
    }

    #chat-unread-badge[hidden] {
      display: none !important;
    }

    @keyframes rolitasBadgePop {
      0% {
        opacity: 0;
        scale: .55;
      }

      75% {
        opacity: 1;
        scale: 1.12;
      }

      100% {
        opacity: 1;
        scale: 1;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      #chat-unread-badge.app-notification-badge {
        animation: none;
      }
    }
  `;

  document.head.appendChild(style);
})();

const UNREAD_STORAGE_KEY = "rolitas_unread_messages";

let unreadCount = Number(
  localStorage.getItem(UNREAD_STORAGE_KEY) || 0
);

function updateUnreadBadge(count) {
  unreadCount = Math.max(0, Math.floor(Number(count) || 0));

  if (unreadBadge) {
    unreadBadge.textContent = unreadCount > 99
      ? "99+"
      : String(unreadCount);

    unreadBadge.hidden = unreadCount === 0;

    unreadBadge.setAttribute(
      "aria-label",
      unreadCount === 1
        ? "1 mensaje sin leer"
        : `${unreadCount} mensajes sin leer`
    );
  }

  try {
    localStorage.setItem(
      UNREAD_STORAGE_KEY,
      String(unreadCount)
    );
  } catch (error) {
    console.warn("No se pudo guardar el contador de mensajes.", error);
  }

  window.dispatchEvent(
    new CustomEvent("rolitas:unread-count", {
      detail: { count: unreadCount }
    })
  );
}

window.setUnreadMessagesCount = updateUnreadBadge;

window.markMessagesAsRead = () => {
  updateUnreadBadge(0);
};

window.addEventListener("storage", event => {
  if (event.key === UNREAD_STORAGE_KEY) {
    updateUnreadBadge(Number(event.newValue || 0));
  }
});

updateUnreadBadge(unreadCount);


/* 10. NOTIFICACIONES DE MENSAJES + PERMISO REAL DEL NAVEGADOR */
(function installMessageNotifications() {
  if (document.getElementById("rolitas-message-notification-styles")) return;

  const style = document.createElement("style");
  style.id = "rolitas-message-notification-styles";
  style.textContent = `
    #rolitas-message-toast{
      position:absolute;top:12px;left:12px;right:12px;z-index:100000;
      display:grid;grid-template-columns:44px minmax(0,1fr) auto;align-items:center;gap:12px;
      min-height:76px;padding:13px 14px;box-sizing:border-box;
      border:1px solid rgba(255,255,255,.13);border-radius:19px;
      color:#fff;background:linear-gradient(135deg,rgba(34,43,39,.98),rgba(17,25,23,.98));
      box-shadow:0 14px 34px rgba(0,0,0,.34),inset 0 1px 0 rgba(255,255,255,.08);
      -webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);
      text-align:left;cursor:pointer;animation:rolitasToastIn .24s ease-out;
    }
    #rolitas-message-toast[hidden]{display:none!important}
    #rolitas-message-toast .rolitas-toast-avatar{
      width:44px;height:44px;display:grid;place-items:center;overflow:hidden;
      border:1px solid rgba(255,255,255,.22);border-radius:50%;
      background:linear-gradient(145deg,#79c7a5,#28775e);color:#fff;font-size:17px;
    }
    #rolitas-message-toast .rolitas-toast-avatar img{width:100%;height:100%;object-fit:cover;display:block}
    #rolitas-message-toast .rolitas-toast-copy{display:flex;min-width:0;flex-direction:column;gap:4px}
    #rolitas-message-toast .rolitas-toast-heading{display:flex;align-items:center;gap:7px;min-width:0}
    #rolitas-message-toast .rolitas-toast-name{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;font-weight:800;line-height:1.25}
    #rolitas-message-toast .rolitas-toast-label{flex:none;color:#9ed8bb;font-size:8px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
    #rolitas-message-toast .rolitas-toast-preview{display:block;margin:0;overflow:hidden;color:rgba(255,255,255,.78);font-size:11px;line-height:1.4;text-overflow:ellipsis;white-space:nowrap}
    #rolitas-message-toast .rolitas-toast-time{align-self:start;padding-top:2px;color:rgba(255,255,255,.55);font-size:9px;white-space:nowrap}
    @keyframes rolitasToastIn{from{opacity:0;transform:translateY(-8px) scale(.985)}to{opacity:1;transform:translateY(0) scale(1)}}
    @media(prefers-reduced-motion:reduce){#rolitas-message-toast{animation:none}}

    #rolitas-webpush-prompt{
      position:relative!important;z-index:6!important;width:calc(100% - 20px)!important;
      max-width:520px!important;box-sizing:border-box!important;
      display:grid!important;grid-template-columns:36px minmax(0,1fr) 28px!important;
      align-items:center!important;gap:9px!important;margin:9px auto 11px!important;
      padding:10px 11px!important;border:1px solid rgba(202,116,170,.24)!important;
      border-radius:15px!important;background:linear-gradient(135deg,#fff8fc,#f8eaf3)!important;
      color:#493447!important;box-shadow:0 5px 16px rgba(90,45,75,.09)!important;
      font-family:inherit!important;overflow:hidden!important;isolation:isolate;
      animation:rolitasPromptIn .3s ease-out both;
    }
    #rolitas-webpush-prompt[hidden]{display:none!important}
    #rolitas-webpush-prompt .rolitas-push-icon{width:36px;height:36px;display:grid;place-items:center;border-radius:12px;background:#f5dce9;color:#b34e88;font-size:16px}
    #rolitas-webpush-prompt .rolitas-push-content{min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:4px}
    #rolitas-webpush-prompt .rolitas-push-content strong{display:block;margin:0;color:#493447;font-size:11px;font-weight:800;line-height:1.3}
    #rolitas-webpush-prompt .rolitas-push-description{margin:0;color:#806d7d;font-size:9px;line-height:1.4}
    #rolitas-webpush-prompt .rolitas-push-allow{min-height:27px;margin-top:3px;padding:0 10px;border:0;border-radius:9px;background:linear-gradient(135deg,#d96ba9,#a64d88);color:#fff;font-family:inherit;font-size:9px;font-weight:800;cursor:pointer}
    #rolitas-webpush-prompt .rolitas-push-close{width:27px;height:27px;display:grid;place-items:center;padding:0;border:0;border-radius:50%;background:rgba(112,75,101,.08);color:#84677b;font-size:19px;line-height:1;cursor:pointer}
    #rolitas-webpush-prompt .rolitas-push-feedback{grid-column:1/-1;min-height:0;margin:0;color:#a34b7f;font-size:9px;line-height:1.4}
    #rolitas-webpush-prompt button:disabled{opacity:.6;cursor:wait}
    @media(max-width:520px){#rolitas-webpush-prompt{width:calc(100% - 16px)!important;margin:7px auto 9px!important;padding:9px!important;gap:8px!important}}
    @media(prefers-reduced-motion:reduce){#rolitas-webpush-prompt{animation:none!important}}
    @keyframes rolitasPromptIn{from{opacity:0;transform:translateY(13px) scale(.975);filter:blur(3px)}to{opacity:1;transform:translateY(0) scale(1);filter:blur(0)}}
    @keyframes rolitasBellFloat{0%,100%{transform:translateY(0) rotate(0)}45%{transform:translateY(-2px) rotate(-7deg)}60%{transform:translateY(0) rotate(6deg)}}
    @media(max-width:520px){#rolitas-webpush-prompt{width:calc(100% - 16px);margin:8px auto 10px;padding:11px 12px;gap:9px}}
    @media(prefers-reduced-motion:reduce){#rolitas-webpush-prompt,#rolitas-webpush-prompt .rolitas-push-icon{animation:none!important;transition:none!important}}
  `;
  document.head.appendChild(style);

  const toast = document.createElement("button");
  toast.type = "button";
  toast.id = "rolitas-message-toast";
  toast.hidden = true;
  toast.setAttribute("aria-label", "Abrir mensaje recibido");
  toast.innerHTML = `
    <span class="rolitas-toast-avatar" aria-hidden="true"><i class="fa-solid fa-comment-dots"></i></span>
    <span class="rolitas-toast-copy">
      <span class="rolitas-toast-heading"><strong class="rolitas-toast-name">Nuevo mensaje</strong><span class="rolitas-toast-label">Mensaje</span></span>
      <span class="rolitas-toast-preview"></span>
    </span>
    <span class="rolitas-toast-time">ahora</span>`;
  if (phoneScreen) phoneScreen.appendChild(toast);

  // Solicitud de permiso separada del teléfono simulado: el navegador
  // muestra su diálogo nativo únicamente después de pulsar este botón.
  const pushPrompt = document.createElement("aside");
  pushPrompt.id = "rolitas-webpush-prompt";
  pushPrompt.hidden = true;
  pushPrompt.setAttribute("aria-label", "Activar notificaciones");
  pushPrompt.innerHTML = `
    <span class="rolitas-push-icon" aria-hidden="true"><i class="fa-regular fa-bell"></i></span>
    <div class="rolitas-push-content">
      <strong>Que no se te escape ningún mensaje</strong>
      <p class="rolitas-push-description">Activa las notificaciones para enterarte cuando te escriban, incluso si sales de la página.</p>
      <button type="button" class="rolitas-push-allow">Activar notificaciones</button>
    </div>
    <button type="button" class="rolitas-push-close" aria-label="Cerrar invitación" title="Cerrar">×</button>
    <p class="rolitas-push-feedback" role="status" aria-live="polite"></p>`;
  // La invitación vive dentro de la pantalla de Mensajes, sin tapar
  // la conversación ni quedarse fija sobre la lista de mensajes.
  // Insertar en la pantalla completa de Mensajes: #chat-room puede estar
  // oculto mientras se completa el perfil inicial.
  const chatPromptHost = getScreen("messages") || phoneScreen;
  if (chatPromptHost) chatPromptHost.prepend(pushPrompt);

  let promptDismissed = false;

  let toastTimer = null;
  let lastNotificationId = "";
  let notificationRegistration = null;

  async function getNotificationRegistration() {
    if (!("serviceWorker" in navigator)) return null;
    if (notificationRegistration) return notificationRegistration;
    try {
      notificationRegistration = await navigator.serviceWorker.register("/service-worker.js");
      await navigator.serviceWorker.ready;
      return notificationRegistration;
    } catch (error) {
      console.warn("No se pudo registrar el Service Worker de notificaciones:", error);
      return null;
    }
  }

  function syncPushPrompt() {
    const supported = "Notification" in window && "serviceWorker" in navigator;
    const canAsk = rolitasAuthenticated && currentApp === "messages" &&
      supported && Notification.permission === "default";
    pushPrompt.hidden = !canAsk || promptDismissed;
    pushPrompt.dataset.authenticated = String(rolitasAuthenticated);
    pushPrompt.dataset.permission = supported ? Notification.permission : "unsupported";
    return !pushPrompt.hidden;
  }
  window.syncRolitasPushPrompt = syncPushPrompt;

  async function requestWebsiteNotifications() {
    const feedback = pushPrompt.querySelector(".rolitas-push-feedback");
    const allowButton = pushPrompt.querySelector(".rolitas-push-allow");
    if (!("Notification" in window)) {
      feedback.textContent = "Este navegador no admite notificaciones web.";
      return;
    }
    if (!window.isSecureContext) {
      feedback.textContent = "Las notificaciones requieren HTTPS. Abre la web desde su dirección segura.";
      return;
    }
    if (Notification.permission === "denied") {
      feedback.textContent = "El permiso está bloqueado. Actívalo desde los ajustes del sitio en el navegador.";
      return;
    }
    allowButton.disabled = true;
    allowButton.textContent = "Solicitando…";
    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        const registration = await getNotificationRegistration();
        if (registration) {
          window.dispatchEvent(new CustomEvent("rolitas:enable-push"));
          feedback.textContent = "Permiso concedido. Preparando notificaciones para este dispositivo…";
        } else {
          feedback.textContent = "No se pudo registrar el servicio de notificaciones. Comprueba que la web esté en HTTPS.";
        }
        pushPrompt.hidden = true;
      } else if (permission === "denied") {
        feedback.textContent = "El navegador bloqueó las notificaciones. Puedes habilitarlas en los ajustes del sitio.";
        pushPrompt.hidden = true;
      } else {
        feedback.textContent = "No se activaron las notificaciones.";
      }
    } catch (error) {
      console.error("Error solicitando permiso de notificaciones:", error);
      feedback.textContent = "No se pudo activar. Inténtalo desde el navegador.";
    } finally {
      allowButton.disabled = false;
      allowButton.textContent = "Activar notificaciones";
    }
  }

  pushPrompt.querySelector(".rolitas-push-allow").addEventListener("click", requestWebsiteNotifications);
  pushPrompt.querySelector(".rolitas-push-close").addEventListener("click", () => {
    promptDismissed = true;
    pushPrompt.hidden = true;
  });
  syncPushPrompt();
  window.addEventListener("rolitas:auth-state", () => {
    syncPushPrompt();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) syncPushPrompt();
  });
  window.addEventListener("focus", syncPushPrompt);

  function openMessages() {
    toast.hidden = true;
    if (toastTimer) clearTimeout(toastTimer);
    openApp("messages");
  }

  toast.addEventListener("click", openMessages);

  window.addEventListener("rolitas:incoming-message", async event => {
    const detail = event.detail || {};
    const sender = String(detail.senderName || "Nuevo mensaje").slice(0, 60);
    const preview = String(detail.text || "Te ha enviado un mensaje.").slice(0, 180);
    const messageId = String(detail.messageId || `${sender}:${preview}:${Date.now()}`);
    if (messageId === lastNotificationId) return;
    lastNotificationId = messageId;

    if (currentApp !== "messages") updateUnreadBadge(unreadCount + 1);

    if (document.hidden && !window.rolitasWebPushReady && "Notification" in window && Notification.permission === "granted") {
      try {
        const registration = await getNotificationRegistration();
        const options = {
          body: preview,
          tag: `nuestras-rolitas-${messageId}`,
          renotify: true,
          icon: detail.senderPhoto || "/img/icon-192.png",
          badge: "/img/icon-192.png",
          data: { url: "/", messageId }
        };
        if (registration?.showNotification) {
          await registration.showNotification(sender, options);
        } else {
          const notification = new Notification(sender, options);
          notification.onclick = () => { window.focus(); openMessages(); notification.close(); };
        }
      } catch (error) {
        console.warn("No se pudo mostrar la notificación del dispositivo:", error);
      }
    }

    if (!document.hidden && currentApp !== "messages" && toast) {
      const avatar = toast.querySelector(".rolitas-toast-avatar");
      const nameNode = toast.querySelector(".rolitas-toast-name");
      const previewNode = toast.querySelector(".rolitas-toast-preview");
      if (nameNode) nameNode.textContent = sender;
      if (previewNode) previewNode.textContent = preview;
      if (avatar) {
        avatar.replaceChildren();
        if (detail.senderPhoto) {
          const photo = document.createElement("img");
          photo.src = detail.senderPhoto;
          photo.alt = "";
          avatar.appendChild(photo);
        } else {
          const icon = document.createElement("i");
          icon.className = "fa-solid fa-comment-dots";
          avatar.appendChild(icon);
        }
      }
      toast.hidden = false;
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { toast.hidden = true; }, 6500);
    }
  });
})();

/* 11. PERSONALIZACIÓN DEL TELÉFONO */

const wallpaperUpload = $("#wallpaper-upload");
const wallpaperElement = $("#phone-wallpaper");

const accentColorInput = $("#accent-color");
const themeModeSelect = $("#theme-mode");

const resetCustomizationButton = $("#reset-customization");

const CUSTOMIZATION_KEY = "rolitas_phone_customization";

const defaultCustomization = {
  wallpaper: "",
  accent: "#d96ba9",
  theme: "dark"
};

let customization = { ...defaultCustomization };
// El estado del fondo permanece sin resolver hasta que chat.js confirma
// wallpaperPath en el perfil. Así no borramos el fondo durante el arranque.
let wallpaperStateResolved = false;
// URL temporal que representa el último fondo confirmado por Firebase.
let lastSavedWallpaperURL = "";

function saveCustomization() {
  try {
    // Nunca guardar URLs blob: ni el fondo en localStorage.
    // Firebase Storage + profiles/{uid}.wallpaperPath son la fuente permanente.
    localStorage.setItem(CUSTOMIZATION_KEY, JSON.stringify({
      accent: customization.accent,
      theme: customization.theme
    }));
  } catch (error) {
    console.warn("No se pudieron guardar las preferencias visuales.", error);
  }
}

function applyCustomization() {
  const root = document.documentElement;

  root.style.setProperty(
    "--phone-accent",
    customization.accent
  );

  root.style.setProperty(
    "--accent-color",
    customization.accent
  );

  document.body.dataset.theme = customization.theme;

  if (wallpaperElement) {
    if (customization.wallpaper) {
      wallpaperElement.style.backgroundImage =
        `url("${customization.wallpaper}")`;

      wallpaperElement.classList.add("has-wallpaper");
    } else if (wallpaperStateResolved) {
      // Solo limpiar cuando Firebase confirme que el usuario quitó el fondo
      // o que su perfil realmente no tiene wallpaperPath.
      wallpaperElement.style.backgroundImage = "";
      wallpaperElement.classList.remove("has-wallpaper");
    }
  }

  if (accentColorInput) {
    accentColorInput.value = customization.accent;
  }

  if (themeModeSelect) {
    themeModeSelect.value = customization.theme;
  }
}

function loadCustomization() {
  try {
    const saved = localStorage.getItem(CUSTOMIZATION_KEY);

    if (saved) {
      const parsed = JSON.parse(saved);

      customization = {
        ...defaultCustomization,
        accent: parsed.accent || defaultCustomization.accent,
        theme: parsed.theme || defaultCustomization.theme,
        wallpaper: ""
      };
    }
  } catch (error) {
    console.warn("No se pudo cargar la personalización.", error);
  }

  applyCustomization();
}

/* chat.js descarga el archivo privado con Firebase Auth y entrega una URL blob
   nueva en cada sesión. Nunca persistimos esa URL temporal en localStorage. */
window.addEventListener("rolitas:wallpaper-saved", event => {
  const wallpaperURL = String(event.detail?.wallpaperURL || "");
  if (!wallpaperURL) return;
  wallpaperStateResolved = true;
  lastSavedWallpaperURL = wallpaperURL;
  customization.wallpaper = wallpaperURL;
  applyCustomization();
});

window.addEventListener("rolitas:wallpaper-cleared", () => {
  wallpaperStateResolved = true;
  lastSavedWallpaperURL = "";
  customization.wallpaper = "";
  applyCustomization();
  saveCustomization();
});

window.addEventListener("rolitas:wallpaper-error", event => {
  console.error("No se pudo guardar el fondo:", event.detail?.message || "Error desconocido");
  wallpaperStateResolved = Boolean(lastSavedWallpaperURL);
  customization.wallpaper = lastSavedWallpaperURL;
  applyCustomization();
  alert(event.detail?.message || "No se pudo guardar el fondo en Firebase. Inténtalo de nuevo.");
});

wallpaperUpload?.addEventListener("change", event => {
  const file = event.target.files?.[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("Selecciona una imagen válida.");
    wallpaperUpload.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    const image = new Image();

    image.onload = () => {
      const canvas = document.createElement("canvas");
      const maxDimension = 1400;

      const scale = Math.min(
        1,
        maxDimension / Math.max(image.width, image.height)
      );

      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);

      const context = canvas.getContext("2d");

      context.drawImage(
        image,
        0,
        0,
        canvas.width,
        canvas.height
      );

      canvas.toBlob(blob => {
        if (!blob) {
          alert("No se pudo preparar la imagen de fondo.");
          return;
        }
        const previewURL = URL.createObjectURL(blob);
        wallpaperStateResolved = true;
        customization.wallpaper = previewURL;
        applyCustomization();

        // La vista previa es temporal. Solo se considera permanente cuando
        // chat.js confirma la subida y devuelve rolitas:wallpaper-saved.
        window.dispatchEvent(new CustomEvent("rolitas:wallpaper-selected", {
          detail: { blob, contentType: "image/jpeg" }
        }));
      }, "image/jpeg", 0.78);
    };

    image.onerror = () => {
      alert("No se pudo cargar esa imagen.");
    };

    image.src = reader.result;
  };

  reader.onerror = () => {
    alert("No se pudo leer el archivo.");
  };

  reader.readAsDataURL(file);
});

accentColorInput?.addEventListener("input", event => {
  customization.accent = event.target.value;
  applyCustomization();
  saveCustomization();
});

themeModeSelect?.addEventListener("change", event => {
  customization.theme = event.target.value;
  applyCustomization();
  saveCustomization();
});

function showRestoreAppearanceDialog() {
  return new Promise(resolve => {
    // Evita abrir dos diálogos si se pulsa varias veces.
    const existing = document.getElementById("rolitas-restore-dialog");
    if (existing) {
      existing.remove();
    }

    const styleId = "rolitas-restore-dialog-styles";
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        #rolitas-restore-dialog {
          position: fixed;
          inset: 0;
          z-index: 99999;
          display: grid;
          place-items: center;
          padding: 22px;
          background: rgba(8, 5, 12, .68);
          -webkit-backdrop-filter: blur(12px);
          backdrop-filter: blur(12px);
          animation: rolitasRestoreFade .18s ease-out;
        }

        #rolitas-restore-dialog .restore-card {
          width: min(100%, 330px);
          padding: 23px 21px 18px;
          color: #fff7fc;
          text-align: center;
          background:
            radial-gradient(circle at 100% 0%, rgba(217,107,169,.16), transparent 48%),
            linear-gradient(155deg, #291b2d, #17111e 78%);
          border: 1px solid rgba(255,255,255,.13);
          border-radius: 25px;
          box-shadow: 0 22px 70px rgba(0,0,0,.48),
                      inset 0 1px 0 rgba(255,255,255,.08);
          animation: rolitasRestorePop .22s cubic-bezier(.2,.8,.2,1);
        }

        #rolitas-restore-dialog .restore-icon {
          width: 52px;
          height: 52px;
          display: grid;
          place-items: center;
          margin: 0 auto 14px;
          color: #f08ac8;
          font-size: 22px;
          background: rgba(217,107,169,.13);
          border: 1px solid rgba(240,138,200,.22);
          border-radius: 17px;
        }

        #rolitas-restore-dialog h2 {
          margin: 0 0 9px;
          font-family: Georgia, serif;
          font-size: 22px;
          line-height: 1.2;
          font-weight: 700;
        }

        #rolitas-restore-dialog p {
          margin: 0;
          color: rgba(255,247,252,.72);
          font: 500 13px/1.55 "DM Sans", system-ui, sans-serif;
        }

        #rolitas-restore-dialog .restore-actions {
          display: flex;
          gap: 10px;
          margin-top: 22px;
        }

        #rolitas-restore-dialog button {
          min-height: 45px;
          flex: 1;
          border: 1px solid rgba(255,255,255,.12);
          border-radius: 14px;
          font: 700 13px "DM Sans", system-ui, sans-serif;
          cursor: pointer;
          transition: transform .15s ease, filter .15s ease;
        }

        #rolitas-restore-dialog button:active {
          transform: scale(.97);
        }

        #rolitas-restore-dialog .restore-cancel {
          color: #f6eaf2;
          background: rgba(255,255,255,.07);
        }

        #rolitas-restore-dialog .restore-confirm {
          color: white;
          background: linear-gradient(135deg, #df70b7, #a84db4);
          border-color: rgba(255,255,255,.12);
          box-shadow: 0 7px 18px rgba(194,83,167,.2);
        }

        @keyframes rolitasRestoreFade {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes rolitasRestorePop {
          from { opacity: 0; transform: translateY(8px) scale(.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @media (prefers-reduced-motion: reduce) {
          #rolitas-restore-dialog,
          #rolitas-restore-dialog .restore-card {
            animation: none;
          }
        }
      `;
      document.head.appendChild(style);
    }

    const overlay = document.createElement("div");
    overlay.id = "rolitas-restore-dialog";
    overlay.setAttribute("role", "presentation");
    overlay.innerHTML = `
      <section class="restore-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rolitas-restore-title"
        aria-describedby="rolitas-restore-description">
        <div class="restore-icon" aria-hidden="true">
          <i class="fa-solid fa-arrow-rotate-left"></i>
        </div>
        <h2 id="rolitas-restore-title">¿Volver al original?</h2>
        <p id="rolitas-restore-description">
          Se restaurarán el fondo, el color y el tema predeterminados del teléfono.
        </p>
        <div class="restore-actions">
          <button type="button" class="restore-cancel">Cancelar</button>
          <button type="button" class="restore-confirm">Restaurar</button>
        </div>
      </section>
    `;

    document.body.appendChild(overlay);

    const cancelButton = overlay.querySelector(".restore-cancel");
    const confirmButton = overlay.querySelector(".restore-confirm");

    const finish = confirmed => {
      overlay.remove();
      document.removeEventListener("keydown", onKeyDown);
      resolve(confirmed);
    };

    const onKeyDown = event => {
      if (event.key === "Escape") {
        finish(false);
      }
    };

    cancelButton.addEventListener("click", () => finish(false));
    confirmButton.addEventListener("click", () => finish(true));
    overlay.addEventListener("click", event => {
      if (event.target === overlay) finish(false);
    });
    document.addEventListener("keydown", onKeyDown);

    cancelButton.focus();
  });
}

resetCustomizationButton?.addEventListener("click", async () => {
  const confirmed = await showRestoreAppearanceDialog();

  if (!confirmed) return;

  customization = { ...defaultCustomization };
  lastSavedWallpaperURL = "";
  applyCustomization();
  saveCustomization();

  // Elimina la referencia persistente del fondo en el perfil de Firebase.
  window.dispatchEvent(new CustomEvent("rolitas:wallpaper-clear"));

  if (wallpaperUpload) {
    wallpaperUpload.value = "";
  }
});

loadCustomization();

/* 12. REPRODUCTOR DE MÚSICA */

const nowPlaying = $(".now-playing");
const trackArt = $(".track-art");
const trackName = $(".track-name");
const trackArtist = $(".track-artist");

const playPauseButton = $(".playpause-track");
const nextButton = $(".next-track");
const previousButton = $(".prev-track");
const randomButton = $(".random-track");
const repeatButton = $(".repeat-track");

const seekSlider = $(".seek_slider");
const volumeSlider = $(".volume_slider");

const currentTimeLabel = $(".current-time");
const totalDurationLabel = $(".total-duration");

const wave = $("#wave");

const currentTrack = new Audio();

currentTrack.preload = "metadata";
currentTrack.volume = 1;

let trackIndex = 0;

let isPlaying = false;
let isRandom = false;
let isRepeat = false;

const musicList = [
  {
    img: "img/cafune.jpg",
    name: "Tek It (I Watch The Moon)",
    artist: "Cafuné",
    music: "music/Cafuné - Tek It (I Watch The Moon) [Official Video] - CAFUNÉ (128k).mp3",
    theme: ["#38556d", "#111c2c", "#9ab8d2"]
  },
  {
    img: "img/gg.jpg",
    name: "Espero no lo olvides",
    artist: "🍄",
    music: "music/Julieta Venegas - Eres para Mí (Video).mp3",
    theme: ["#b45491", "#251124", "#f3a3d1"]
  },
  {
    img: "img/ev.jpg",
    name: "Coyote Theory",
    artist: "🍄",
    music: "music/Coyote Theory - This Side of Paradise (Lyric Video).mp3",
    theme: ["#5a6a92", "#111522", "#a7b8e5"]
  },
  {
    img: "img/2.jpg",
    name: "Mi niña bonita",
    artist: "🍄",
    music: "music/Bonita- Andrés Cabas [Letra].mp3",
    theme: ["#c17c44", "#2a1711", "#f0bd82"]
  },
  {
    img: "img/3.jpg",
    name: "Enamorado",
    artist: "🍄",
    music: "music/Enamorado - Los Aptos,Letra 🌹❤.mp3",
    theme: ["#a84955", "#271014", "#ee9da5"]
  },
  {
    img: "img/e.jpg",
    name: "Dandelions",
    artist: "🍄",
    music: "music/Ruth B. - Dandelions (Lyrics).mp3",
    theme: ["#b99a43", "#211d10", "#f0d783"]
  },
  {
    img: "img/msg-765387767-131546.jpg",
    name: "Something About You",
    artist: "🍄",
    music: "music/Eyedress & Dent May - Something About You.mp3",
    theme: ["#4d927d", "#10231f", "#9ed9c6"]
  }
];


/* 13. AUDIO Y VOLUMEN */

/*
 * Reproducción directa mediante HTMLAudioElement.
 * No se conecta a AudioContext: un contexto Web Audio suspendido por Android
 * puede dejar el audio en silencio al bloquear la pantalla.
 */
function prepareAudioBoost() {
  // Se conserva la función para compatibilidad, pero ya no crea AudioContext.
  return;
}

function setVolume() {
  const value = volumeSlider
    ? clamp(Number(volumeSlider.value), 0, 100) / 100
    : 0.75;

  currentTrack.volume = value;
  currentTrack.muted = value === 0;
}

volumeSlider?.addEventListener("input", setVolume);


/* 13.1 METADATOS Y CONTROLES DE PANTALLA BLOQUEADA */

const mediaSession = "mediaSession" in navigator
  ? navigator.mediaSession
  : null;

function updateMediaSession(track = musicList[trackIndex]) {
  if (!mediaSession || !track) return;

  try {
    if ("MediaMetadata" in window) {
      const artworkUrl = new URL(track.img, document.baseURI).href;

      mediaSession.metadata = new MediaMetadata({
        title: track.name,
        artist: track.artist,
        album: "Nuestras Rolitas",
        artwork: [
          { src: artworkUrl, sizes: "96x96", type: "image/jpeg" },
          { src: artworkUrl, sizes: "128x128", type: "image/jpeg" },
          { src: artworkUrl, sizes: "192x192", type: "image/jpeg" },
          { src: artworkUrl, sizes: "256x256", type: "image/jpeg" },
          { src: artworkUrl, sizes: "384x384", type: "image/jpeg" },
          { src: artworkUrl, sizes: "512x512", type: "image/jpeg" }
        ]
      });
    }
  } catch (error) {
    console.warn("No se pudieron actualizar los metadatos multimedia:", error);
  }

  updateMediaPosition();
}

function updateMediaPlaybackState() {
  if (!mediaSession) return;

  try {
    mediaSession.playbackState = currentTrack.paused ? "paused" : "playing";
  } catch (error) {
    console.warn("No se pudo actualizar el estado multimedia:", error);
  }
}

function updateMediaPosition() {
  if (!mediaSession || typeof mediaSession.setPositionState !== "function") {
    return;
  }

  const duration = currentTrack.duration;
  if (!Number.isFinite(duration) || duration <= 0) return;

  try {
    mediaSession.setPositionState({
      duration,
      playbackRate: currentTrack.playbackRate || 1,
      position: clamp(currentTrack.currentTime || 0, 0, duration)
    });
  } catch (error) {
    // Algunos navegadores rechazan temporalmente el estado de posición.
  }
}

function setupMediaSession() {
  if (!mediaSession || typeof mediaSession.setActionHandler !== "function") {
    return;
  }

  const handlers = {
    play: () => playTrack(),
    pause: () => pauseTrack(),
    previoustrack: () => previousTrack(),
    nexttrack: () => nextTrack(),
    seekto: event => {
      if (!Number.isFinite(currentTrack.duration) ||
          !Number.isFinite(event.seekTime)) return;

      currentTrack.currentTime = clamp(event.seekTime, 0, currentTrack.duration);
      updateProgress();
      updateMediaPosition();
    },
    seekbackward: event => {
      const offset = Number.isFinite(event.seekOffset) ? event.seekOffset : 10;
      currentTrack.currentTime = Math.max(0, currentTrack.currentTime - offset);
      updateProgress();
      updateMediaPosition();
    },
    seekforward: event => {
      const offset = Number.isFinite(event.seekOffset) ? event.seekOffset : 10;
      const duration = Number.isFinite(currentTrack.duration)
        ? currentTrack.duration
        : currentTrack.currentTime + offset;

      currentTrack.currentTime = Math.min(duration, currentTrack.currentTime + offset);
      updateProgress();
      updateMediaPosition();
    }
  };

  Object.entries(handlers).forEach(([action, handler]) => {
    try {
      mediaSession.setActionHandler(action, handler);
    } catch (error) {
      // Acción no soportada por este navegador.
    }
  });
}

setupMediaSession();


/* 14. TEMAS DINÁMICOS */

function applyTrackTheme(track) {
  if (!track) return;

  const [glow, deep, accent] = track.theme || [
    "#b45491",
    "#17101f",
    "#f3a3d1"
  ];

  const root = document.documentElement;

  root.style.setProperty("--song-glow", glow);
  root.style.setProperty("--song-deep", deep);
  root.style.setProperty("--song-accent", accent);

  document.body.dataset.songTheme = track.name;

  const playerCard = $(".player-card");

  if (playerCard) {
    playerCard.style.setProperty("--song-glow", glow);
    playerCard.style.setProperty("--song-deep", deep);
    playerCard.style.setProperty("--song-accent", accent);
  }
}


/* 15. INTERFAZ DEL REPRODUCTOR */

function updatePlayButton() {
  if (playPauseButton) {
    playPauseButton.innerHTML = isPlaying
      ? '<i class="fa-solid fa-pause"></i>'
      : '<i class="fa-solid fa-play"></i>';

    playPauseButton.setAttribute(
      "aria-label",
      isPlaying ? "Pausar" : "Reproducir"
    );
  }

  trackArt?.classList.toggle("rotate", isPlaying);
  wave?.classList.toggle("loader", isPlaying);

}

function updateModeButtons() {
  randomButton?.classList.toggle("active", isRandom);
  randomButton?.setAttribute("aria-pressed", String(isRandom));

  repeatButton?.classList.toggle("active", isRepeat);
  repeatButton?.setAttribute("aria-pressed", String(isRepeat));
}

function updateProgress() {
  if (
    !Number.isFinite(currentTrack.duration) ||
    currentTrack.duration <= 0
  ) {
    return;
  }

  if (seekSlider) {
    seekSlider.value = String(
      (currentTrack.currentTime / currentTrack.duration) * 100
    );
  }

  if (currentTimeLabel) {
    currentTimeLabel.textContent = formatTime(currentTrack.currentTime);
  }

  if (totalDurationLabel) {
    totalDurationLabel.textContent = formatTime(currentTrack.duration);
  }
}

function seekTo() {
  if (
    !Number.isFinite(currentTrack.duration) ||
    currentTrack.duration <= 0 ||
    !seekSlider
  ) {
    return;
  }

  currentTrack.currentTime =
    currentTrack.duration * (Number(seekSlider.value) / 100);

  updateMediaPosition();
}


/* 16. CARGAR CANCIONES */

function loadTrack(index) {
  if (!musicList.length) return;

  trackIndex = (index + musicList.length) % musicList.length;

  const track = musicList[trackIndex];

  currentTrack.pause();

  currentTrack.loop = isRepeat;
  currentTrack.src = track.music;
  currentTrack.load();

  if (trackArt) {
    trackArt.style.backgroundImage = `url("${track.img}")`;
    trackArt.setAttribute("aria-label", `Portada de ${track.name}`);
  }

  if (trackName) {
    trackName.textContent = track.name;
  }

  if (trackArtist) {
    trackArtist.textContent = track.artist;
  }

  if (nowPlaying) {
    nowPlaying.textContent =
      `CANCIÓN ${String(trackIndex + 1).padStart(2, "0")} DE ${String(
        musicList.length
      ).padStart(2, "0")}`;
  }

  if (seekSlider) seekSlider.value = "0";

  if (currentTimeLabel) currentTimeLabel.textContent = "00:00";
  if (totalDurationLabel) totalDurationLabel.textContent = "00:00";

  isPlaying = false;

  applyTrackTheme(track);
  updatePlayButton();
  updateMediaSession(track);
  updateMediaPlaybackState();
}


/* 17. REPRODUCIR / PAUSAR */

async function playTrack() {
  try {
    // HTMLAudioElement reproduce directamente; no depende de AudioContext.
    setVolume();
    await currentTrack.play();

    isPlaying = true;
    applyTrackTheme(musicList[trackIndex]);
    updatePlayButton();
    updateMediaSession(musicList[trackIndex]);
    updateMediaPlaybackState();

  } catch (error) {
    isPlaying = false;
    updatePlayButton();
    updateMediaPlaybackState();

    console.warn(
      "No se pudo reproducir. Revisa la ruta del archivo y los permisos del navegador:",
      musicList[trackIndex]?.music,
      error
    );
  }
}
function pauseTrack() {
  currentTrack.pause();

  isPlaying = false;
  updatePlayButton();
  updateMediaPlaybackState();
}

function playPauseTrack() {
  if (currentTrack.paused) {
    playTrack();
  } else {
    pauseTrack();
  }
}


/* 18. SIGUIENTE / ANTERIOR / ALEATORIO */

function getNextRandomIndex() {
  if (musicList.length < 2) return trackIndex;

  let nextIndex = trackIndex;

  while (nextIndex === trackIndex) {
    nextIndex = Math.floor(Math.random() * musicList.length);
  }

  return nextIndex;
}

function nextTrack() {
  const nextIndex = isRandom
    ? getNextRandomIndex()
    : (trackIndex + 1) % musicList.length;

  loadTrack(nextIndex);
  playTrack();
}

function previousTrack() {
  if (currentTrack.currentTime > 3) {
    currentTrack.currentTime = 0;
    return;
  }

  const previousIndex =
    (trackIndex - 1 + musicList.length) % musicList.length;

  loadTrack(previousIndex);
  playTrack();
}

function toggleRandom() {
  isRandom = !isRandom;
  updateModeButtons();
}

function toggleRepeat() {
  isRepeat = !isRepeat;
  currentTrack.loop = isRepeat;
  updateModeButtons();
}

/* 19. EVENTOS DEL REPRODUCTOR */

playPauseButton?.addEventListener("click", playPauseTrack);

nextButton?.addEventListener("click", nextTrack);

previousButton?.addEventListener("click", previousTrack);

randomButton?.addEventListener("click", toggleRandom);

repeatButton?.addEventListener("click", toggleRepeat);

seekSlider?.addEventListener("input", seekTo);

currentTrack.addEventListener("timeupdate", () => {
  updateProgress();
  updateMediaPosition();
});

currentTrack.addEventListener("loadedmetadata", () => {
  updateProgress();
  updateMediaPosition();
  updateMediaSession(musicList[trackIndex]);
});

currentTrack.addEventListener("play", () => {
  isPlaying = true;
  updatePlayButton();
  updateMediaPlaybackState();
  updateMediaSession(musicList[trackIndex]);
});

currentTrack.addEventListener("pause", () => {
  isPlaying = false;
  updatePlayButton();
  updateMediaPlaybackState();
});

currentTrack.addEventListener("ended", () => {
  if (isRepeat) return;

  if (isRandom) {
    loadTrack(getNextRandomIndex());
    playTrack();
  } else if (trackIndex < musicList.length - 1) {
    nextTrack();
  } else {
    pauseTrack();

    currentTrack.currentTime = 0;

    if (seekSlider) seekSlider.value = "0";
    if (currentTimeLabel) currentTimeLabel.textContent = "00:00";
  }
});

currentTrack.addEventListener("error", () => {
  console.warn(
    "Error de audio:",
    musicList[trackIndex]?.music
  );
});

/* 20. JAM: ESCUCHAR MÚSICA SINCRONIZADA ENTRE LOS DOS */

(function installMusicJam() {
  const JAM_COLLECTION = "musicJams";
  const JAM_ROOM_ID = "rolitas-privado";
  const playerCard = $(".player-card");
  const firebase = () => window.rolitasFirebase;

  if (!playerCard || document.getElementById("rolitas-jam-panel")) return;

  let jamUser = firebase()?.auth?.currentUser || null;
  let jamActive = false;
  let jamIsOwner = false;
  let jamGuestActive = false;
  let jamGuestName = "";
  let jamApplyingRemote = false;
  let stopJamListener = null;
  let stopRoomMonitor = null;
  let jamSyncTimer = null;
  let jamHeartbeatTimer = null;
  let jamEnding = false;
  // Evita que un snapshot local atrasado reactive visualmente una sala que este usuario acaba de cancelar.
  let jamLocallyEnded = false;
  const JAM_HEARTBEAT_MS = 15000;
  const JAM_STALE_MS = 65000;
  let lastRemoteUpdate = "";

  const style = document.createElement("style");
  style.id = "rolitas-jam-styles";
  style.textContent = `
    #rolitas-jam-panel{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:12px;row-gap:9px;margin:13px 0 1px;padding:12px 0 0;border-top:1px solid rgba(255,255,255,.08);color:inherit;min-width:0}
    #rolitas-jam-panel .jam-icon{display:none}
    #rolitas-jam-panel .jam-copy{min-width:0;display:grid;gap:4px}
    #rolitas-jam-panel .jam-title{display:flex;align-items:center;gap:7px;color:inherit;font-size:12px;font-weight:750;line-height:1.25}
    #rolitas-jam-panel .jam-status{display:block;overflow:hidden;color:rgba(220,207,224,.7);font-size:10px;line-height:1.35;text-overflow:ellipsis;white-space:nowrap}
    #rolitas-jam-panel .jam-live{display:inline-flex;align-items:center;gap:5px;color:#91d9b0;font-size:9px;font-weight:750;letter-spacing:.2px}
    #rolitas-jam-panel .jam-live::before{content:"";width:6px;height:6px;border-radius:50%;background:#6bd59a}
    #rolitas-jam-panel .jam-actions{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex:0 0 auto}
    #rolitas-jam-panel button{min-height:31px;padding:7px 12px;border:0;border-radius:9px;color:#fff;background:#b66cae;font:700 10px/1.2 system-ui,sans-serif;white-space:nowrap;cursor:pointer;box-shadow:none}
    #rolitas-jam-panel button.secondary{background:rgba(255,255,255,.07);color:rgba(255,255,255,.82);border:1px solid rgba(255,255,255,.09)}
    #rolitas-jam-panel button:disabled{opacity:.5;cursor:wait}
    #rolitas-jam-panel[hidden],#rolitas-jam-panel [hidden]{display:none!important}
    @media(max-width:390px){#rolitas-jam-panel{grid-template-columns:minmax(0,1fr);row-gap:8px}#rolitas-jam-panel .jam-actions{justify-content:flex-start}#rolitas-jam-panel button{min-height:30px;padding:7px 11px}}
  `;
  document.head.appendChild(style);

  const panel = document.createElement("section");
  panel.id = "rolitas-jam-panel";
  panel.setAttribute("aria-label", "Escuchar música juntos");
  panel.innerHTML = `
    <span class="jam-copy">
      <span class="jam-title">Escuchar juntos <span class="jam-live" id="rolitas-jam-live" hidden>EN VIVO</span></span>
      <span class="jam-status" id="rolitas-jam-status" role="status" aria-live="polite">Una sala privada para escuchar música juntos.</span>
    </span>
    <span class="jam-actions">
      <button type="button" id="rolitas-jam-start">Iniciar / unirme</button>
      <button type="button" id="rolitas-jam-invite" class="secondary" hidden>Invitar</button>
      <button type="button" id="rolitas-jam-leave" class="secondary" hidden>Salir</button>
    </span>`;
  playerCard.appendChild(panel);

  const status = panel.querySelector("#rolitas-jam-status");
  const startButton = panel.querySelector("#rolitas-jam-start");
  const leaveButton = panel.querySelector("#rolitas-jam-leave");
  const inviteButton = panel.querySelector("#rolitas-jam-invite");
  const liveIndicator = panel.querySelector("#rolitas-jam-live");

  function startPositionSync() {
    if (jamSyncTimer) clearInterval(jamSyncTimer);
    jamSyncTimer = setInterval(() => {
      if (jamActive && !currentTrack.paused) publishJamState();
    }, 15000);
  }

  // Mensaje único y coherente para los dos participantes:
  // solo mostramos "escuchando juntos" cuando el invitado está conectado.
  function getJamStatus() {
    if (jamGuestActive) return "💗 Escuchando juntos en tiempo real";
    return jamIsOwner
      ? "Esperando a que la otra persona se una…"
      : "Esperando a que la otra persona inicie el Jam…";
  }

  function setJamUi(active, message) {
    jamActive = active;
    liveIndicator.hidden = !active;
    leaveButton.hidden = !active;
    inviteButton.hidden = !active || !jamIsOwner || jamGuestActive;
    leaveButton.textContent = jamIsOwner ? "Cancelar Jam" : "Salir";
    startButton.hidden = active;
    if (message) status.textContent = message;
    if (active) {
      startPositionSync();
      startJamHeartbeat();
    } else {
      if (jamSyncTimer) clearInterval(jamSyncTimer);
      jamSyncTimer = null;
      if (jamHeartbeatTimer) clearInterval(jamHeartbeatTimer);
      jamHeartbeatTimer = null;
    }
  }

  function getRoomRef() {
    const fb = firebase();
    if (!fb?.db || typeof fb.doc !== "function") {
      throw new Error("La conexión con Firebase no está disponible.");
    }
    return fb.doc(fb.db, JAM_COLLECTION, JAM_ROOM_ID);
  }

  function getHeartbeatMillis(value) {
    const millis = value?.toMillis?.();
    return Number.isFinite(millis) ? millis : null;
  }

  function startJamHeartbeat() {
    if (jamHeartbeatTimer) clearInterval(jamHeartbeatTimer);
    if (!jamActive || !jamUser) return;

    const publishHeartbeat = async () => {
      if (!jamActive || !jamUser || jamEnding) return;
      const fb = firebase();
      if (!fb?.updateDoc) return;
      const field = jamIsOwner ? "ownerHeartbeatAt" : "guestHeartbeatAt";
      try {
        await fb.updateDoc(getRoomRef(), {
          [field]: fb.serverTimestamp()
        });
      } catch (error) {
        console.warn("Jam: no se pudo renovar la presencia.", error);
      }
    };

    publishHeartbeat();
    jamHeartbeatTimer = setInterval(publishHeartbeat, JAM_HEARTBEAT_MS);
  }

  async function expireJamIfOtherParticipantLeft(data) {
    if (!data?.active || !jamUser || jamEnding) return false;

    const isOwner = data.ownerUid === jamUser.uid;
    const otherIsExpected = isOwner
      ? Boolean(data.guestActive && data.guestUid && data.guestUid !== data.ownerUid)
      : Boolean(data.ownerUid && data.ownerUid !== jamUser.uid);

    if (!otherIsExpected) return false;

    const heartbeat = isOwner ? data.guestHeartbeatAt : data.ownerHeartbeatAt;
    const heartbeatMillis = getHeartbeatMillis(heartbeat);

    // No invalidar salas antiguas que todavía no tengan los campos de presencia.
    if (heartbeatMillis === null) return false;
    if (Date.now() - heartbeatMillis <= JAM_STALE_MS) return false;

    jamEnding = true;
    try {
      const fb = firebase();
      await fb.updateDoc(getRoomRef(), {
        active: false,
        guestActive: false,
        endedBy: "presence-timeout",
        endedAt: fb.serverTimestamp(),
        isPlaying: false,
        updatedBy: jamUser.uid,
        updatedAt: fb.serverTimestamp()
      });
      return true;
    } catch (error) {
      console.warn("Jam: no se pudo cerrar la sala sin participantes.", error);
      return false;
    } finally {
      jamEnding = false;
    }
  }

  // Observa la sala incluso antes de que este usuario se una.
  // Así la otra persona ve que hay un Jam disponible y puede entrar.
  function startRoomMonitor() {
    const fb = firebase();
    if (!jamUser || !fb?.onSnapshot) return;
    if (stopRoomMonitor) stopRoomMonitor();

    try {
      stopRoomMonitor = fb.onSnapshot(getRoomRef(), snapshot => {
        if (jamActive) return;

        if (!snapshot.exists() || snapshot.data()?.active === false) {
          jamIsOwner = false;
          inviteButton.hidden = true;
          liveIndicator.hidden = true;
          startButton.hidden = false;
          startButton.textContent = "Iniciar Jam";
          status.textContent = "Una sala privada para escuchar al mismo tiempo.";
          return;
        }

        const room = snapshot.data();
        // Firestore puede entregar primero una copia en caché con active:true
        // justo después de cancelar. No volver a mostrarla como activa.
        if (jamLocallyEnded && room.active === true) return;
        if (room.active === false) jamLocallyEnded = false;
        const isOwner = room.ownerUid === jamUser.uid;
        const isGuest = room.guestUid === jamUser.uid && room.guestActive === true;
        jamIsOwner = isOwner;
        jamGuestActive = Boolean(room.guestActive && room.guestUid && room.guestUid !== room.ownerUid);
        jamGuestName = jamGuestActive ? String(room.guestName || "La otra persona") : "";

        // Si esta sesión ya pertenece a la sala, reconectamos directamente.
        // Así no aparece el botón "Entrar al Jam" encima de una sesión activa.
        if (isOwner || isGuest) {
          subscribeToJam();
          return;
        }

        // Si la otra persona cerró la pestaña o perdió la sesión sin pulsar Salir,
        // su latido deja de renovarse y la sala termina automáticamente.
        expireJamIfOtherParticipantLeft(room);

        inviteButton.hidden = true;
        liveIndicator.hidden = false;
        startButton.hidden = false;
        startButton.textContent = "Unirme";
        status.textContent = "Hay un Jam activo. Puedes unirte para escuchar juntos.";
      }, error => {
        console.warn("Jam: no se pudo observar la sala disponible.", error);
      });
    } catch (error) {
      console.warn("Jam: no se pudo iniciar el monitor de sala.", error);
    }
  }

  function getCurrentJamState() {
    const fb = firebase();
    return {
      trackIndex,
      isPlaying: !currentTrack.paused,
      position: Number.isFinite(currentTrack.currentTime) ? currentTrack.currentTime : 0,
      updatedBy: jamUser?.uid || "",
      updatedAt: fb.serverTimestamp()
    };
  }

  async function publishJamState() {
    if (!jamActive || jamApplyingRemote || !jamUser) return;
    const fb = firebase();
    if (!fb?.updateDoc) return;
    try {
      await fb.updateDoc(getRoomRef(), getCurrentJamState());
    } catch (error) {
      console.warn("Jam: no se pudo sincronizar el reproductor.", error);
      status.textContent = "No se pudo sincronizar. Comprueba la conexión.";
    }
  }

  function getElapsedSeconds(data) {
    const updatedAtMs = data.updatedAt?.toMillis?.();
    if (!Number.isFinite(updatedAtMs)) return 0;
    return data.isPlaying ? Math.max(0, (Date.now() - updatedAtMs) / 1000) : 0;
  }

  async function applyRemoteState(data, updateId) {
    if (!data || !jamUser || data.updatedBy === jamUser.uid || updateId === lastRemoteUpdate) return;
    if (!Number.isInteger(data.trackIndex) || data.trackIndex < 0 || data.trackIndex >= musicList.length) return;

    lastRemoteUpdate = updateId;
    const targetIndex = data.trackIndex;
    const targetPosition = Math.max(0, Number(data.position) || 0) + getElapsedSeconds(data);
    jamApplyingRemote = true;
    try {
      if (trackIndex !== targetIndex) loadTrack(targetIndex);

      if (currentTrack.readyState < 1) {
        await new Promise(resolve => {
          const done = () => resolve();
          currentTrack.addEventListener("loadedmetadata", done, { once: true });
          currentTrack.addEventListener("error", done, { once: true });
          if (currentTrack.readyState >= 1) done();
        });
      }

      if (Number.isFinite(currentTrack.duration) && currentTrack.duration > 0) {
        const safePosition = Math.min(targetPosition, Math.max(0, currentTrack.duration - 0.25));
        if (Math.abs(currentTrack.currentTime - safePosition) > 1.8) currentTrack.currentTime = safePosition;
      }

      if (data.isPlaying) {
        try {
          await currentTrack.play();
        } catch (error) {
          status.textContent = "Toca reproducir para habilitar el audio sincronizado.";
        }
      } else {
        currentTrack.pause();
      }

      isPlaying = !currentTrack.paused;
      updateProgress();
      updatePlayButton();
      updateMediaSession(musicList[trackIndex]);
      updateMediaPlaybackState();
      if (data.isPlaying && currentTrack.paused) return;
      status.textContent = getJamStatus(musicList[trackIndex]?.name || "la música");
    } finally {
      jamApplyingRemote = false;
    }
  }

  function subscribeToJam() {
    const fb = firebase();
    if (!fb?.onSnapshot) throw new Error("Firebase no tiene disponible la sincronización en tiempo real.");
    if (stopJamListener) stopJamListener();

    stopJamListener = fb.onSnapshot(getRoomRef(), snapshot => {
      if (!snapshot.exists()) {
        setJamUi(false, "La sala aún no existe. Inicia un Jam.");
        return;
      }
      const data = snapshot.data();
      if (data.active === false) {
        jamIsOwner = false;
        jamGuestActive = false;
        jamGuestName = "";
        lastRemoteUpdate = "";
        setJamUi(false, "El Jam terminó. Cualquiera puede iniciar uno nuevo.");
        stopJamListener?.();
        stopJamListener = null;
        startRoomMonitor();
        return;
      }
      jamIsOwner = data.ownerUid === jamUser?.uid;
      expireJamIfOtherParticipantLeft(data);
      jamGuestActive = Boolean(data.guestActive && data.guestUid && data.guestUid !== data.ownerUid);
      jamGuestName = jamGuestActive ? String(data.guestName || "La otra persona") : "";
      const bothListening = jamGuestActive ||
        (!jamIsOwner && data.guestUid === jamUser?.uid && data.guestActive === true);
      const jamStatus = getJamStatus(musicList[data.trackIndex]?.name || "la música");
      setJamUi(true, jamStatus);
      const updateId = `${data.updatedBy || ""}:${data.updatedAt?.toMillis?.() || data.position}:${data.trackIndex}:${data.isPlaying}`;
      applyRemoteState(data, updateId);
      // La sincronización de audio no debe sobrescribir el estado social del Jam.
      status.textContent = getJamStatus(musicList[data.trackIndex]?.name || "la música");
    }, error => {
      console.error("Jam: error escuchando la sala.", error);
      setJamUi(false, "No se pudo conectar. Comprueba las reglas de Firestore.");
    });
  }

  async function sendJamChatInvitation(fb) {
    if (!jamUser || typeof fb?.collection !== "function" ||
        typeof fb?.addDoc !== "function" || typeof fb?.serverTimestamp !== "function") {
      throw new Error("No está disponible el envío de invitaciones al chat.");
    }

    const senderName = String(
      jamUser.displayName || jamUser.email?.split("@")[0] || "Tu persona"
    ).slice(0, 60);

    const messagesRef = fb.collection(
      fb.db,
      "chats",
      "rolitas-privado",
      "messages"
    );

    await fb.addDoc(messagesRef, {
      text: "🎧 Te invité a escuchar música conmigo en Nuestras Rolitas.",
      senderUid: jamUser.uid,
      senderName,
      createdAt: fb.serverTimestamp(),
      jamInvite: {
        roomId: JAM_ROOM_ID,
        type: "music"
      }
    });
  }

  async function startOrJoinJam() {
    const fb = firebase();
    jamUser = fb?.auth?.currentUser || jamUser;
    if (!jamUser || !fb?.db || !fb?.getDoc || !fb?.setDoc || !fb?.serverTimestamp) {
      status.textContent = "No se pudo detectar tu sesión de Firebase. Recarga la página e inténtalo otra vez.";
      return;
    }

    startButton.disabled = true;
    // Solo una acción explícita de iniciar/unirse permite volver a aceptar una sala activa.
    jamLocallyEnded = false;
    if (stopRoomMonitor) {
      stopRoomMonitor();
      stopRoomMonitor = null;
    }
    status.textContent = "Conectando con la sala…";
    try {
      const roomRef = getRoomRef();
      const existing = await fb.getDoc(roomRef);
      const roomData = existing.exists() ? existing.data() : null;
      const isNewRoom = !roomData || roomData.active === false;
      const inviteStorageKey = `rolitas_jam_invite_sent_${JAM_ROOM_ID}_${jamUser.uid}`;
      let invitationNeeded = isNewRoom;

      if (isNewRoom) {
        await fb.setDoc(roomRef, {
          active: true,
          ownerUid: jamUser.uid,
          guestUid: "",
          guestName: "",
          guestActive: false,
          createdAt: fb.serverTimestamp(),
          ownerHeartbeatAt: fb.serverTimestamp(),
          ...getCurrentJamState()
        });
      } else if (roomData.ownerUid === jamUser.uid) {
        // Permite enviar la invitación de una sala que ya estaba creada
        // antes de instalar esta mejora, sin duplicarla en cada reconexión.
        try {
          invitationNeeded = localStorage.getItem(inviteStorageKey) !== "1";
        } catch (_) {
          invitationNeeded = true;
        }
      } else {
        // Registrar al invitado en el mismo documento que ya escucha el propietario.
        // El snapshot existente actualiza la interfaz del creador sin listeners extra.
        await fb.updateDoc(roomRef, {
          guestUid: jamUser.uid,
          guestName: String(jamUser.displayName || jamUser.email?.split("@")[0] || "La otra persona").slice(0, 60),
          guestActive: true,
          guestJoinedAt: fb.serverTimestamp(),
          guestHeartbeatAt: fb.serverTimestamp()
        });
        jamGuestActive = true;
        jamGuestName = String(jamUser.displayName || "La otra persona");
      }

      if (invitationNeeded) {
        try {
          await sendJamChatInvitation(fb);
          try { localStorage.setItem(inviteStorageKey, "1"); } catch (_) {}
          status.textContent = "Jam creado · invitación enviada al chat";
        } catch (inviteError) {
          console.error("Jam: la sala se creó, pero no se pudo enviar la invitación.", inviteError);
          status.textContent = "Jam creado, pero no se pudo enviar la invitación al chat.";
        }
      }

      jamIsOwner = roomData?.ownerUid === jamUser.uid || isNewRoom;
      if (jamIsOwner) {
        jamGuestActive = Boolean(roomData?.guestActive && roomData?.guestUid);
        jamGuestName = jamGuestActive ? String(roomData?.guestName || "La otra persona") : "";
      }
      lastRemoteUpdate = "";
      subscribeToJam();
      if (!isNewRoom && !jamIsOwner) {
        setJamUi(true, getJamStatus(musicList[trackIndex]?.name || "la música"));
      } else if (jamGuestActive) {
        setJamUi(true, getJamStatus(musicList[trackIndex]?.name || "la música"));
      } else {
        setJamUi(true, getJamStatus(musicList[trackIndex]?.name || "la música"));
      }
    } catch (error) {
      console.error("Jam: no se pudo iniciar o unir a la sala.", error);
      status.textContent = error?.code === "permission-denied"
        ? "Firebase rechazó el acceso. Revisa las reglas de musicJams."
        : "No se pudo iniciar la sala. Comprueba tu conexión.";
    } finally {
      startButton.disabled = false;
    }
  }

  async function leaveJam() {
    const fb = firebase();

    leaveButton.disabled = true;
    jamEnding = true;
    jamLocallyEnded = true;
    try {
      // Cualquiera de los dos puede terminar la sesión compartida.
      // Al salir uno, el documento queda inactivo y el otro recibe el cambio
      // por onSnapshot: ambos vuelven al estado inicial y deben crear otro Jam.
      if (fb?.updateDoc && jamUser) {
        await fb.updateDoc(getRoomRef(), {
          active: false,
          guestActive: false,
          endedBy: jamUser.uid,
          endedAt: fb.serverTimestamp(),
          isPlaying: false,
          updatedBy: jamUser.uid,
          updatedAt: fb.serverTimestamp()
        });
      }

      if (stopJamListener) stopJamListener();
      stopJamListener = null;
      if (stopRoomMonitor) stopRoomMonitor();
      stopRoomMonitor = null;
      jamActive = false;
      jamIsOwner = false;
      jamGuestActive = false;
      jamGuestName = "";
      lastRemoteUpdate = "";
      setJamUi(false, "Jam finalizado para ambos. Cualquiera puede iniciar uno nuevo.");
      startRoomMonitor();
    } catch (error) {
      console.error("Jam: no se pudo finalizar la sesión.", error);
      jamLocallyEnded = false;
      status.textContent = "No se pudo finalizar el Jam. Revisa los permisos de Firestore.";
      if (stopRoomMonitor) stopRoomMonitor();
      stopRoomMonitor = null;
      startRoomMonitor();
    } finally {
      jamEnding = false;
      leaveButton.disabled = false;
    }
  }

  async function resendJamInvitation() {
    const fb = firebase();
    if (!jamActive || !jamIsOwner || jamGuestActive || !jamUser) return;
    inviteButton.disabled = true;
    try {
      await sendJamChatInvitation(fb);
      status.textContent = "Invitación enviada nuevamente al chat.";
    } catch (error) {
      console.error("Jam: no se pudo reenviar la invitación.", error);
      status.textContent = "No se pudo enviar la invitación. Revisa los permisos del chat.";
    } finally {
      inviteButton.disabled = false;
    }
  }

  startButton.addEventListener("click", startOrJoinJam);
  leaveButton.addEventListener("click", leaveJam);
  inviteButton.addEventListener("click", resendJamInvitation);

  // El botón UNIRSE de la tarjeta del chat abre Música y conecta al Jam.
  window.addEventListener("rolitas:join-jam", () => {
    if (jamActive) {
      status.textContent = getJamStatus();
      return;
    }

    window.openRolitasApp?.("music");
    requestAnimationFrame(() => {
      startOrJoinJam();
    });
  });

  const originalLoadTrack = loadTrack;
  loadTrack = function(index) {
    originalLoadTrack(index);
    if (jamActive && !jamApplyingRemote) publishJamState();
  };

  const originalPlayTrack = playTrack;
  playTrack = async function() {
    await originalPlayTrack();
    if (jamActive && !jamApplyingRemote) publishJamState();
  };

  const originalPauseTrack = pauseTrack;
  pauseTrack = function() {
    originalPauseTrack();
    if (jamActive && !jamApplyingRemote) publishJamState();
  };

  seekSlider?.addEventListener("change", () => {
    if (jamActive && !jamApplyingRemote) publishJamState();
  });

  window.addEventListener("rolitas:auth-state", event => {
    jamUser = event.detail?.user || null;
    if (!jamUser) {
      if (stopRoomMonitor) stopRoomMonitor();
      stopRoomMonitor = null;
      if (stopJamListener) stopJamListener();
      stopJamListener = null;
      jamIsOwner = false;
      jamGuestActive = false;
      jamGuestName = "";
      jamEnding = false;
      setJamUi(false, "Inicia sesión para usar Escuchar juntos.");
    } else if (!jamActive) {
      status.textContent = "Buscando si hay un Jam activo…";
      startRoomMonitor();
    }
  });

  if (firebase()?.auth?.currentUser) {
    jamUser = firebase().auth.currentUser;
    status.textContent = "Buscando si hay un Jam activo…";
    startRoomMonitor();
  }

  console.log("Nuestras rolitas: Jam instalado.");
})();


/* 21. CARTA SORPRESA */

function initLetter() {
  const toggle = $(".letter-toggle");
  const card = $(".letter-card");

  if (!toggle || !card) return;

  toggle.addEventListener("click", () => {
    const willOpen = card.hidden;

    card.hidden = !willOpen;

    toggle.setAttribute("aria-expanded", String(willOpen));

    toggle.innerHTML = willOpen
      ? '<i class="fa-solid fa-envelope-open" aria-hidden="true"></i> Cerrar cartita'
      : '<i class="fa-regular fa-envelope" aria-hidden="true"></i> Abrir cartita 💌';
  });
}


/* 22. SINCRONIZACIÓN ENTRE PESTAÑAS */

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    updatePhoneClock();
      updateProgress();
  }
});


/* 23. INICIALIZACIÓN */

function initializePhone() {
  showScreen("home");

  loadTrack(0);
  setupMediaSession();

  updateModeButtons();

  setVolume();

  initLetter();

  updatePhoneClock();

  console.log(
    "Nuestras rolitas: sistema del teléfono inicializado correctamente."
  );
}

initializePhone();

/* =====================================================
   24. NUEVA APLICACIÓN: CÁPSULA
   Diario compartido en Firestore para los dos usuarios.
===================================================== */

(function installCapsuleApp() {
  const APP_ID = "capsula";
  if (!phoneScreen) return;

  const appGrid = $(".app-grid");
  if (!appGrid) {
    console.warn("Cápsula: no se encontró .app-grid.");
    return;
  }

  // El icono se instala independientemente de si la pantalla ya existía.
  if (!appGrid.querySelector(`[data-open-app="${APP_ID}"]`)) {
    const appButton = document.createElement("button");
    appButton.type = "button";
    appButton.className = "app-icon";
    appButton.dataset.openApp = APP_ID;
    appButton.setAttribute("aria-label", "Abrir Cápsula");
    appButton.innerHTML = `
      <span class="app-icon-image capsule-home-icon" aria-hidden="true">
        <i class="fa-solid fa-book-open"></i>
      </span>
      <span class="app-icon-label">Cápsula</span>
    `;
    appGrid.appendChild(appButton);
  }

  let screen = document.querySelector(`[data-app-screen="${APP_ID}"]`);
  if (!screen) {
    screen = document.createElement("section");
    screen.className = "app-screen capsule-screen";
    screen.dataset.appScreen = APP_ID;
    screen.hidden = true;
    screen.innerHTML = `
      <div class="capsule-topbar">
        <button type="button" class="capsule-top-back" data-go-home aria-label="Volver al inicio"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button>
        <span>UN ESPACIO PARA DOS</span>
        <span class="capsule-top-icon"><i class="fa-solid fa-heart"></i></span>
      </div>

      <header class="capsule-heading">
        <p class="capsule-eyebrow">NUESTRA HISTORIA, EN PEQUEÑOS MOMENTOS</p>
        <h1>Nuestra<br><em>Cápsula.</em></h1>
        <p class="capsule-intro">Un lugar para guardar lo que vivimos y volver a leerlo juntos.</p>
      </header>

      <section class="capsule-choice" id="capsule-choice">
        <p class="capsule-eyebrow">¿QUÉ TE GUSTARÍA HACER?</p>
        <button type="button" class="capsule-choice-button" id="capsule-view">
          <span class="capsule-choice-icon"><i class="fa-solid fa-book-open"></i></span>
          <span><strong>Ver nuestros recuerdos</strong><small>Volver a esos momentos especiales.</small></span>
          <i class="fa-solid fa-chevron-right"></i>
        </button>
        <button type="button" class="capsule-choice-button" id="capsule-write">
          <span class="capsule-choice-icon"><i class="fa-solid fa-pen-nib"></i></span>
          <span><strong>Anotar un recuerdo</strong><small>Guardar algo que no queremos olvidar.</small></span>
          <i class="fa-solid fa-chevron-right"></i>
        </button>
      </section>

      <section class="capsule-compose" id="capsule-compose" hidden>
        <div class="capsule-compose-title">
          <span class="capsule-compose-icon"><i class="fa-solid fa-pen-nib"></i></span>
          <div><strong>Guardar un recuerdo</strong><small>Un momento para volver a vivir.</small></div>
        </div>
        <label class="capsule-label" for="capsule-title">¿Cómo lo llamarías?</label>
        <input id="capsule-title" class="capsule-input" maxlength="70" placeholder="Ese día tan bonito..." autocomplete="off">
        <label class="capsule-label" for="capsule-message">Escribe lo que quieras conservar</label>
        <textarea id="capsule-message" class="capsule-textarea" maxlength="1200" rows="4" placeholder="No quiero olvidar que..."></textarea>
        <div class="capsule-compose-footer">
          <span class="capsule-counter" id="capsule-counter">0 / 1200</span>
          <button type="button" class="capsule-save" id="capsule-save">
            Guardar recuerdo <i class="fa-solid fa-arrow-right"></i>
          </button>
        </div>
        <p class="capsule-feedback" id="capsule-feedback" role="status" aria-live="polite"></p>
      </section>

      <section class="capsule-archive" id="capsule-archive" hidden>
        <div class="capsule-archive-heading">
          <div><p class="capsule-eyebrow">PEQUEÑOS TESOROS</p><h2>Lo que guardamos</h2></div>
          <span class="capsule-total" id="capsule-total">0</span>
        </div>
        <p class="capsule-sync-status" id="capsule-sync-status">Conectando con vuestro diario...</p>
        <div class="capsule-empty" id="capsule-empty" hidden>
          <span><i class="fa-regular fa-envelope-open"></i></span>
          <strong>La historia comienza aquí.</strong>
          <p>El primer recuerdo está esperando ser escrito.</p>
        </div>
        <div class="capsule-list" id="capsule-list"></div>
      </section>
      <p class="capsule-footnote"><i class="fa-solid fa-lock"></i> Diario privado compartido entre los dos.</p>
    `;
    phoneScreen.appendChild(screen);
  }

  if (!document.getElementById("rolitas-capsule-styles")) {
    const style = document.createElement("style");
    style.id = "rolitas-capsule-styles";
    style.textContent = `
      .capsule-home-icon{display:grid;place-items:center;width:58px;height:58px;border-radius:19px;color:#fff;font-size:23px;background:linear-gradient(145deg,#ef9bba,#b75c88);box-shadow:0 8px 18px rgba(183,92,136,.28)}
      /* Iconos de inicio con acabado de vidrio, volumen y reflejo. */
      #phone-screen .app-icon-image{
        position:relative;isolation:isolate;overflow:hidden;
        display:grid;place-items:center;width:58px;height:58px;
        border:1px solid rgba(255,255,255,.28);
        border-radius:19px;color:#fff;
        box-shadow:0 8px 17px rgba(0,0,0,.28),inset 0 1px 1px rgba(255,255,255,.42),inset 0 -5px 10px rgba(0,0,0,.13);
        transform:translateZ(0);
      }
      #phone-screen .app-icon-image::before{
        content:"";position:absolute;inset:0 0 42%;z-index:-1;
        border-radius:inherit;background:linear-gradient(180deg,rgba(255,255,255,.34),rgba(255,255,255,0));
        pointer-events:none;
      }
      #phone-screen .app-icon-image::after{
        content:"";position:absolute;left:8px;right:8px;top:4px;height:13px;
        border-radius:50%;background:rgba(255,255,255,.16);filter:blur(5px);
        pointer-events:none;
      }
      #phone-screen .app-icon-image>i{
        position:relative;z-index:1;font-size:25px;line-height:1;
        color:#fff;text-shadow:0 2px 4px rgba(45,12,35,.28);
        filter:drop-shadow(0 2px 2px rgba(0,0,0,.2));
      }
      /* Paleta equilibrada: un color propio por aplicación, sin repetir rosas. */
      #phone-screen .app-icon--messages{background:linear-gradient(145deg,#f49ac0 0%,#c94f8d 56%,#87365f 100%)!important}
      #phone-screen .app-icon--music{background:linear-gradient(145deg,#c2a5ff 0%,#9870e0 55%,#6544b2 100%)!important}
      #phone-screen .app-icon--letters{background:linear-gradient(145deg,#e8b9a4 0%,#bd8275 56%,#85534f 100%)!important}
      #phone-screen .app-icon--photos{background:linear-gradient(145deg,#ffd09b 0%,#e59a59 55%,#b76d38 100%)!important}
      #phone-screen .app-icon--settings{background:linear-gradient(145deg,#aebfe2 0%,#7185b2 55%,#4a5d86 100%)!important}
      #phone-screen .capsule-home-icon,
      #phone-screen button[data-open-app="capsula"] .capsule-home-icon{
        position:relative;isolation:isolate;overflow:hidden;
        display:grid;place-items:center;width:58px;height:58px;
        border:1px solid rgba(255,255,255,.28);border-radius:19px;
        color:#fff;font-size:23px;
        background:linear-gradient(145deg,#a8cdbb 0%,#6eaa8c 56%,#477c68 100%)!important;
        box-shadow:0 8px 17px rgba(0,0,0,.28),inset 0 1px 1px rgba(255,255,255,.42),inset 0 -5px 10px rgba(0,0,0,.13);
        transform:translateZ(0);
      }
      #phone-screen button[data-open-app="games"] .app-icon-image{
        background:linear-gradient(145deg,#c7a3d9 0%,#a477bd 56%,#79509b 100%)!important;
      }
      #phone-screen button[data-open-app="capsula"] .capsule-home-icon::before,
      #phone-screen button[data-open-app="capsula"] .capsule-home-icon::after{
        content:"";position:absolute;pointer-events:none;
      }
      #phone-screen button[data-open-app="capsula"] .capsule-home-icon::before{
        inset:0 0 42%;z-index:0;border-radius:inherit;
        background:linear-gradient(180deg,rgba(255,255,255,.34),rgba(255,255,255,0));
      }
      #phone-screen button[data-open-app="capsula"] .capsule-home-icon::after{
        left:8px;right:8px;top:4px;height:13px;border-radius:50%;
        background:rgba(255,255,255,.16);filter:blur(5px);
      }
      #phone-screen button[data-open-app="capsula"] .capsule-home-icon>i{
        position:relative;z-index:1;color:#fff;font-size:25px;
        text-shadow:0 2px 4px rgba(45,12,35,.28);
        filter:drop-shadow(0 2px 2px rgba(0,0,0,.2));
      }
      #phone-screen .app-icon:active .app-icon-image{transform:scale(.94);filter:brightness(1.08)}
      #phone-screen .app-icon{gap:7px}
      #phone-screen .app-icon>span:last-child{font-weight:650;text-shadow:0 1px 3px rgba(0,0,0,.35)}
      /* Oculta la barra visual, pero mantiene el desplazamiento táctil. */
      #phone-screen,#phone-screen .app-screen{
        scrollbar-width:none;-ms-overflow-style:none;
      }
      #phone-screen::-webkit-scrollbar,
      #phone-screen .app-screen::-webkit-scrollbar{display:none;width:0;height:0}
      /* Cápsula: ocupa el ancho real del teléfono y evita que el contenido
         se mida por su ancho intrínseco o se desplace horizontalmente. */
      #phone-screen > .capsule-screen{
        box-sizing:border-box!important;
        display:flex;
        flex:1 1 0!important;
        align-self:stretch!important;
        width:100%!important;
        min-width:0!important;
        max-width:100%!important;
        min-height:0!important;
        margin:0!important;
        padding:18px 19px 34px;
        flex-direction:column;
        overflow-x:hidden!important;
        overflow-y:auto;
        color:#fff4f8;
        background:radial-gradient(ellipse at 95% 8%,rgba(210,111,157,.18),transparent 38%),linear-gradient(160deg,#211723 0%,#17121d 55%,#211522 100%);
        font-family:inherit;
      }
      #phone-screen > .capsule-screen > *{
        box-sizing:border-box;
        min-width:0;
        max-width:100%;
      }
      #phone-screen > .capsule-screen .capsule-topbar{
        display:grid;
        width:100%;
        grid-template-columns:36px minmax(0,1fr) 36px;
        align-items:center;
        gap:12px;
      }
      #phone-screen > .capsule-screen .capsule-heading{
        display:block;
        width:100%;
        margin:0;
        padding:27px 2px 23px;
        text-align:left;
      }
      #phone-screen > .capsule-screen .capsule-heading h1{
        display:block;
        width:100%;
        max-width:100%;
        margin:0;
        overflow-wrap:normal;
        word-break:normal;
      }
      #phone-screen > .capsule-screen .capsule-intro{
        width:100%;
        max-width:340px;
        overflow-wrap:anywhere;
      }
      #phone-screen > .capsule-screen .capsule-choice,
      #phone-screen > .capsule-screen .capsule-compose,
      #phone-screen > .capsule-screen .capsule-archive,
      #phone-screen > .capsule-screen .capsule-footnote{
        width:100%;
        min-width:0;
        max-width:100%;
      }
      .capsule-screen[hidden]{display:none!important}
      .capsule-screen .capsule-small-back{display:none!important}
      .capsule-topbar{display:grid;grid-template-columns:36px minmax(0,1fr) 36px;align-items:center;gap:12px;width:100%;min-width:0}
      .capsule-top-back{width:36px;height:36px;display:grid;place-items:center;padding:0;border:1px solid rgba(255,255,255,.15);border-radius:13px;color:#f5bfd5;background:rgba(255,255,255,.09);font-size:15px;cursor:pointer;-webkit-tap-highlight-color:transparent}
      .capsule-top-back:active{transform:scale(.94);background:rgba(255,255,255,.16)}
      .capsule-top-back:focus-visible{outline:2px solid #e99cbd;outline-offset:3px}
      .capsule-topbar>span:nth-child(2){color:#f0b7d0;font-size:9px;font-weight:850;letter-spacing:2px;text-align:center}
      .capsule-top-spacer{width:36px;height:36px}
      .capsule-top-icon{width:36px;height:36px;display:grid;place-items:center;border-radius:13px;color:#ffe0ec;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.15)}
      .capsule-heading{display:block;width:100%;min-width:0;margin:0;padding:27px 2px 23px;text-align:left}
      .capsule-eyebrow{margin:0 0 9px;color:#df8fb4;font-size:9px;font-weight:800;letter-spacing:1.6px}
      .capsule-heading h1{margin:0;color:#fff6fa;font-family:Georgia,serif;font-size:clamp(35px,9vw,46px);line-height:.98;letter-spacing:-1.8px}
      .capsule-heading h1 em{color:#e99cbd;font-weight:500}
      .capsule-intro{max-width:340px;margin:14px 0 0;color:#eadde5;font-size:13px;font-weight:500;line-height:1.7}
      .capsule-choice,.capsule-compose{padding:17px;border:1px solid rgba(255,255,255,.11);border-radius:21px;background:linear-gradient(145deg,rgba(92,49,70,.58),rgba(39,27,42,.82));box-shadow:0 12px 28px rgba(0,0,0,.17),inset 0 1px 0 rgba(255,255,255,.06)}
      .capsule-choice-button{display:flex;align-items:center;gap:11px;width:100%;margin-top:10px;padding:13px;border:1px solid rgba(255,255,255,.09);border-radius:15px;color:#fff4f8;text-align:left;background:rgba(255,255,255,.045);cursor:pointer}
      .capsule-choice-button>span:nth-child(2){flex:1}
      .capsule-choice-button strong,.capsule-choice-button small{display:block}
      .capsule-choice-button strong{font-size:12px}
      .capsule-choice-button small{margin-top:4px;color:#d9c8d2;font-size:11px;font-weight:500}
      .capsule-choice-button>i{color:#e6a0bf;font-size:11px}
      .capsule-choice-icon,.capsule-compose-icon{width:39px;height:39px;display:grid;place-items:center;border-radius:13px;color:#ffc2dc;background:rgba(226,125,170,.17)}
      .capsule-small-back{display:inline-flex;align-items:center;gap:7px;margin:0 0 14px;padding:7px 0;border:0;color:#e7a9c5;background:none;font-size:11px}
      .capsule-compose-title{display:flex;align-items:center;gap:11px;margin-bottom:17px}
      .capsule-compose-title strong,.capsule-compose-title small{display:block}
      .capsule-compose-title strong{font-size:13px}
      .capsule-compose-title small{margin-top:3px;color:#d9c8d2;font-size:11px;font-weight:500}
      .capsule-label{display:block;margin:12px 0 7px;color:#e7b8ce;font-size:10px;font-weight:700}
      .capsule-input,.capsule-textarea{display:block;width:100%;box-sizing:border-box;border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:11px 12px;background:rgba(12,9,16,.35);color:#fff5fa;font:inherit;font-size:12px;outline:none}
      .capsule-input:focus,.capsule-textarea:focus{border-color:rgba(232,145,184,.65);box-shadow:0 0 0 3px rgba(232,145,184,.09)}
      .capsule-input::placeholder,.capsule-textarea::placeholder{color:rgba(255,239,247,.35)}
      .capsule-textarea{resize:vertical;min-height:94px;line-height:1.55}
      .capsule-compose-footer{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:11px}
      .capsule-counter{color:#cdbac6;font-size:10px}
      .capsule-save{display:flex;align-items:center;gap:9px;padding:10px 13px;border:0;border-radius:12px;color:#351d2b;background:linear-gradient(135deg,#f2b1cd,#d87eaa);font-size:10px;font-weight:800;cursor:pointer}
      .capsule-save:disabled{opacity:.55;cursor:wait}
      .capsule-feedback{min-height:13px;margin:8px 0 0;color:#f0a9c8;font-size:10px}
      .capsule-archive{margin-top:3px}
      .capsule-archive-heading{display:flex;align-items:end;justify-content:space-between;margin:10px 0 13px}
      .capsule-archive-heading .capsule-eyebrow{margin-bottom:5px}
      .capsule-archive-heading h2{margin:0;font-family:Georgia,serif;font-size:22px;font-weight:600}
      .capsule-total{min-width:27px;height:27px;display:grid;place-items:center;border-radius:50%;background:rgba(220,139,177,.16);color:#f2b2ce;font-size:11px;font-weight:800}
      .capsule-sync-status{color:#d9c8d2;font-size:11px;font-weight:500}
      .capsule-empty{padding:25px 12px;text-align:center;border:1px dashed rgba(255,255,255,.14);border-radius:17px;color:#e4d5df}
      .capsule-empty>span{width:42px;height:42px;display:grid;place-items:center;margin:0 auto 10px;border-radius:15px;background:rgba(255,255,255,.06);color:#e9a1c0;font-size:17px}
      .capsule-empty strong{display:block;color:#fff7fa;font-size:13px}
      .capsule-empty p{margin:6px 0 0;font-size:10px}
      .capsule-list{display:grid;gap:10px}
      .capsule-entry{padding:15px 14px;border:1px solid rgba(255,255,255,.09);border-radius:16px;background:rgba(255,255,255,.045)}
      .capsule-entry-date{color:#f0a9ca;font-size:10px;font-weight:800;letter-spacing:.5px}
      .capsule-entry-author{margin-left:7px;color:#d8c5d0;font-size:10px}
      .capsule-entry h3{margin:7px 0;color:#fff8fb;font-family:Georgia,serif;font-size:18px}
      .capsule-entry p{margin:0;color:#f0e5eb;font-size:12px;font-weight:500;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere}
      .capsule-footnote{display:flex;justify-content:center;align-items:center;gap:6px;margin:19px 0 0;color:#c8b5c1;font-size:10px}
      @media(max-width:380px){.capsule-screen{padding-left:15px;padding-right:15px}.capsule-choice,.capsule-compose{padding:14px}.capsule-save{padding:10px}}
    `;
    document.head.appendChild(style);
  }

  const $c = selector => screen.querySelector(selector);
  const choice = $c("#capsule-choice");
  const compose = $c("#capsule-compose");
  const archive = $c("#capsule-archive");
  const titleInput = $c("#capsule-title");
  const messageInput = $c("#capsule-message");
  const counter = $c("#capsule-counter");
  const saveButton = $c("#capsule-save");
  const feedback = $c("#capsule-feedback");
  const list = $c("#capsule-list");
  const empty = $c("#capsule-empty");
  const total = $c("#capsule-total");
  const syncStatus = $c("#capsule-sync-status");

  let currentUser = null;
  let stopEntriesListener = null;
  let saving = false;

  function showCapsuleView(view) {
    choice.hidden = view !== "menu";
    compose.hidden = view !== "write";
    archive.hidden = view !== "read";
    if (view === "write") titleInput.focus();
  }

  $c("#capsule-view").addEventListener("click", () => {
    showCapsuleView("read");
    startSharedDiary();
  });

  $c("#capsule-write").addEventListener("click", () => {
    showCapsuleView("write");
  });

  messageInput.addEventListener("input", () => {
    counter.textContent = `${messageInput.value.length} / 1200`;
  });

  function formatEntryDate(timestamp) {
    const date = timestamp?.toDate ? timestamp.toDate() : new Date();
    return new Intl.DateTimeFormat("es-CO", {
      day: "numeric", month: "long", year: "numeric",
      hour: "numeric", minute: "2-digit"
    }).format(date);
  }

  function renderEntries(docs) {
    list.replaceChildren();
    total.textContent = String(docs.length);
    empty.hidden = docs.length > 0;

    const fragment = document.createDocumentFragment();
    docs.forEach(item => {
      const data = item.data();
      const article = document.createElement("article");
      article.className = "capsule-entry";

      const date = document.createElement("span");
      date.className = "capsule-entry-date";
      date.textContent = formatEntryDate(data.createdAt);

      const author = document.createElement("span");
      author.className = "capsule-entry-author";
      author.textContent = data.createdByName || "Uno de los dos";

      const heading = document.createElement("h3");
      heading.textContent = data.title || "Un recuerdo";

      const body = document.createElement("p");
      body.textContent = data.message || "";

      article.append(date, author, heading, body);
      fragment.appendChild(article);
    });
    list.appendChild(fragment);
  }

  function startSharedDiary() {
    const firebase = window.rolitasFirebase;
    if (!firebase || !currentUser) {
      syncStatus.textContent = "Inicia sesión para abrir vuestro diario.";
      return;
    }
    if (stopEntriesListener) return;

    const entriesRef = firebase.collection(firebase.db, "capsuleEntries");
    const entriesQuery = firebase.query(entriesRef, firebase.orderBy("createdAt", "desc"));

    syncStatus.textContent = "Sincronizando recuerdos...";
    stopEntriesListener = firebase.onSnapshot(entriesQuery, snapshot => {
      if (!currentUser) return;
      renderEntries(snapshot.docs);
      syncStatus.textContent = "Sincronizado · ambos pueden ver estos recuerdos";
    }, error => {
      console.error("Cápsula: error cargando recuerdos compartidos.", error);
      syncStatus.textContent = "No se pudieron cargar. Revisa las reglas de Firestore.";
    });
  }

  saveButton.addEventListener("click", async () => {
    const title = titleInput.value.trim();
    const message = messageInput.value.trim();
    const firebase = window.rolitasFirebase;

    if (!title || !message) {
      feedback.textContent = "Escribe un título y un recuerdo antes de guardarlo.";
      return;
    }
    if (!currentUser || !firebase) {
      feedback.textContent = "Inicia sesión para guardar en el diario compartido.";
      return;
    }
    if (saving) return;

    saving = true;
    saveButton.disabled = true;
    feedback.textContent = "Guardando para los dos...";

    try {
      await firebase.addDoc(
        firebase.collection(firebase.db, "capsuleEntries"),
        {
          title: title.slice(0, 70),
          message: message.slice(0, 1200),
          createdAt: firebase.serverTimestamp(),
          createdBy: currentUser.uid,
          createdByName: currentUser.displayName || currentUser.email || "Uno de los dos"
        }
      );
      titleInput.value = "";
      messageInput.value = "";
      counter.textContent = "0 / 1200";
      feedback.textContent = "Recuerdo guardado. Ya pueden verlo los dos. ♥";
    } catch (error) {
      console.error("Cápsula: no se pudo guardar.", error);
      feedback.textContent = "No se pudo guardar. Revisa la conexión y las reglas de Firestore.";
    } finally {
      saving = false;
      saveButton.disabled = false;
    }
  });

  function handleAuthChange(event) {
    currentUser = event.detail?.user || null;
    if (currentUser) {
      if (!archive.hidden) startSharedDiary();
    } else {
      if (stopEntriesListener) stopEntriesListener();
      stopEntriesListener = null;
      list.replaceChildren();
      total.textContent = "0";
      syncStatus.textContent = "Inicia sesión para ver el diario.";
    }
  }

  window.addEventListener("rolitas:auth-state", handleAuthChange);
  if (window.rolitasFirebase?.auth?.currentUser) {
    currentUser = window.rolitasFirebase.auth.currentUser;
  }

  showCapsuleView("menu");
  console.log("Nuestras rolitas: Cápsula compartida instalada.");
})();
