/* ==========================================

   NUESTRAS ROLITAS - CHAT FIREBASE

   Login + Registro + Chat + PRESENCIA

========================================== */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

import {

  getAuth,

  setPersistence,

  browserLocalPersistence,

  onAuthStateChanged,

  getIdToken,

  signInWithEmailAndPassword,

  createUserWithEmailAndPassword,

  signOut,

  sendPasswordResetEmail

} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {

  getFirestore,

  collection,

  doc,

  addDoc,

  getDoc,

  setDoc,

  updateDoc,

  deleteField,

  query,

  orderBy,

  startAfter,

  getDocs,

  limit,

  onSnapshot,

  serverTimestamp,

  runTransaction

} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

import {

  getStorage,

  ref as storageRef,

  uploadBytes,

  getBytes

} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";

import {

  getDatabase,

  ref as rtdbRef,

  onValue,

  set,

  onDisconnect,

  serverTimestamp as rtdbServerTimestamp

} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

/* ==========================================

   1. CONFIGURACIÓN FIREBASE

========================================== */

const firebaseConfig = {

  apiKey: "AIzaSyBkM7LOOsw-dTTwvPudeDmuIpQ-cs_AJEk",

  authDomain: "nuestras-rolitas.firebaseapp.com",

  databaseURL: "https://nuestras-rolitas-default-rtdb.firebaseio.com",

  projectId: "nuestras-rolitas",

  storageBucket: "nuestras-rolitas.firebasestorage.app",

  messagingSenderId: "995678016480",

  appId: "1:995678016480:web:482dae67c02be03b48d185"

};

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);

// Lista permitida: se validan UID Y correo para evitar cuentas con el mismo email

// pero una identidad de Firebase diferente.

const CHAT_ALLOWED_USERS = Object.freeze({

  "ZdFf6SgJ41gaEpt7Yl9qMBVQrsm1": "montserratdelgado555@gmail.com",

  "8pYAVJvtRXhExidqcs9RjxuLAUk2": "theexsuanter@gmail.com"

});

function isAllowedChatUser(user) {

  if (!user?.uid || !user?.email) return false;

  const expectedEmail = CHAT_ALLOWED_USERS[user.uid];

  return Boolean(expectedEmail) &&

    user.email.trim().toLowerCase() === expectedEmail;

}

function isAllowedChatEmail(email) {

  const normalized = String(email || "").trim().toLowerCase();

  return Object.values(CHAT_ALLOWED_USERS).includes(normalized);

}

const db = getFirestore(app);

// Puente controlado para las funciones compartidas de script.js.
// Expone únicamente la instancia y operaciones Firestore necesarias;
// las reglas de seguridad siguen siendo la protección real de los datos.
window.rolitasFirebase = Object.freeze({
  app,
  auth,
  db,
  collection,
  doc,
  addDoc,
  getDoc,
  setDoc,
  updateDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp
});

const storage = getStorage(app);

// Descarga privada: Firestore guarda solo la ruta, nunca una URL con token.
const privateMediaUrlCache = new Map();
const privateMediaPromiseCache = new Map();

function describeStorageError(error) {
  const code = String(error?.code || "");
  if (code === "storage/unauthorized" || code === "storage/unauthenticated") {
    return "Firebase no autorizó la lectura. Comprueba las reglas de Storage y la sesión.";
  }
  if (code === "storage/object-not-found") {
    return "El archivo no existe en Firebase Storage o su ruta guardada es incorrecta.";
  }
  if (code === "storage/retry-limit-exceeded") {
    return "Firebase agotó los reintentos de descarga. Comprueba tu conexión e inténtalo otra vez.";
  }
  if (code === "storage/canceled") {
    return "La descarga fue cancelada.";
  }
  if (code === "storage/bucket-not-found" || code === "storage/project-not-found") {
    return "No se encontró el bucket de Firebase Storage. Comprueba la configuración del proyecto.";
  }
  if (code === "storage/invalid-url" || code === "storage/invalid-argument") {
    return "La ruta del archivo no es válida.";
  }
  return `No se pudo descargar el archivo (${code || error?.message || "error desconocido"}).`;
}

async function downloadPrivateStorageObject(storagePath, expectedRoot) {
  if (!currentUser || !isAllowedChatUser(currentUser)) {
    throw new Error("Debes iniciar sesión con una cuenta autorizada.");
  }

  const parts = typeof storagePath === "string" ? storagePath.split("/") : [];
  if (
    parts.length !== 3 ||
    parts[0] !== expectedRoot ||
    !Object.prototype.hasOwnProperty.call(CHAT_ALLOWED_USERS, parts[1]) ||
    !parts[2]
  ) {
    throw new Error("La ruta del archivo no es válida o no pertenece al chat privado.");
  }

  // Renovar el ID token evita intentar leer con una credencial expirada.
  await getIdToken(currentUser, true);

  const fileRef = storageRef(storage, storagePath);
  const bytes = await getBytes(fileRef);
  return new Blob([bytes]);
}

async function getPrivateChatMediaUrl(storagePath) {
  if (!currentUser || !isAllowedChatUser(currentUser)) {
    throw new Error("Debes iniciar sesión con una cuenta autorizada.");
  }

  const parts = typeof storagePath === "string" ? storagePath.split("/") : [];
  if (
    parts.length !== 3 ||
    parts[0] !== "chat-media" ||
    !Object.prototype.hasOwnProperty.call(CHAT_ALLOWED_USERS, parts[1]) ||
    !parts[2]
  ) {
    throw new Error("La ruta del archivo no es válida.");
  }

  const cached = privateMediaUrlCache.get(storagePath);
  if (cached) return cached;

  let pending = privateMediaPromiseCache.get(storagePath);
  if (!pending) {
    pending = (async () => {
      const blob = await downloadPrivateStorageObject(storagePath, "chat-media");
      const objectUrl = URL.createObjectURL(blob);
      privateMediaUrlCache.set(storagePath, objectUrl);
      return objectUrl;
    })();
    privateMediaPromiseCache.set(storagePath, pending);
  }

  try {
    return await pending;
  } catch (error) {
    console.error("[CHAT MEDIA DOWNLOAD]", {
      code: error?.code || "sin-codigo",
      message: error?.message || String(error),
      storagePath
    });
    throw error;
  } finally {
    privateMediaPromiseCache.delete(storagePath);
  }
}

function clearPrivateChatMediaCache() {
  for (const objectUrl of privateMediaUrlCache.values()) URL.revokeObjectURL(objectUrl);
  privateMediaUrlCache.clear();
  privateMediaPromiseCache.clear();
}

// Avatares y fondos también se descargan con la sesión autenticada.
// Firestore almacena rutas (photoPath / wallpaperPath), nunca download URLs.
const privateProfileUrlCache = new Map();
const privateProfilePromiseCache = new Map();
const PROFILE_MEDIA_CACHE_TTL = 3 * 24 * 60 * 60 * 1000; // 3 días

async function readCachedProfileMedia(uid, path) {
  const database = await openWallpaperCacheDb();
  if (!database) return null;
  return new Promise(resolve => {
    const request = database.transaction(PROFILE_MEDIA_CACHE_STORE, "readonly")
      .objectStore(PROFILE_MEDIA_CACHE_STORE).get(`${uid}:${path}`);
    request.onsuccess = () => {
      const entry = request.result;
      if (!entry || Date.now() - entry.savedAt > PROFILE_MEDIA_CACHE_TTL || !(entry.blob instanceof Blob)) {
        if (entry) deleteCachedProfileMedia(uid, path);
        resolve(null);
        return;
      }
      resolve(entry.blob);
    };
    request.onerror = () => resolve(null);
  });
}

async function writeCachedProfileMedia(uid, path, blob) {
  const database = await openWallpaperCacheDb();
  if (!database || !(blob instanceof Blob)) return;
  return new Promise(resolve => {
    const request = database.transaction(PROFILE_MEDIA_CACHE_STORE, "readwrite")
      .objectStore(PROFILE_MEDIA_CACHE_STORE)
      .put({ key: `${uid}:${path}`, uid, path, blob, savedAt: Date.now() });
    request.onsuccess = request.onerror = () => resolve();
  });
}

async function deleteCachedProfileMedia(uid, path) {
  const database = await openWallpaperCacheDb();
  if (!database) return;
  return new Promise(resolve => {
    const request = database.transaction(PROFILE_MEDIA_CACHE_STORE, "readwrite")
      .objectStore(PROFILE_MEDIA_CACHE_STORE).delete(`${uid}:${path}`);
    request.onsuccess = request.onerror = () => resolve();
  });
}

async function getPrivateProfileMediaUrl(storagePath) {
  if (!currentUser || !isAllowedChatUser(currentUser)) {
    throw new Error("Debes iniciar sesión con una cuenta autorizada.");
  }

  const parts = typeof storagePath === "string" ? storagePath.split("/") : [];
  if (
    parts.length !== 3 ||
    parts[0] !== "profiles" ||
    !Object.prototype.hasOwnProperty.call(CHAT_ALLOWED_USERS, parts[1]) ||
    !parts[2]
  ) {
    throw new Error("La ruta del perfil no está autorizada.");
  }

  const cached = privateProfileUrlCache.get(storagePath);
  if (cached) return cached;

  let pending = privateProfilePromiseCache.get(storagePath);
  if (!pending) {
    pending = (async () => {
      const uid = currentUser.uid;
      // Primero intenta la caché persistente: el avatar aparece tras refrescar
      // sin esperar una nueva descarga de Firebase Storage.
      const cachedBlob = await readCachedProfileMedia(uid, storagePath);
      if (cachedBlob && currentUser?.uid === uid) {
        const cachedUrl = URL.createObjectURL(cachedBlob);
        privateProfileUrlCache.set(storagePath, cachedUrl);
        return cachedUrl;
      }

      const blob = await downloadPrivateStorageObject(storagePath, "profiles");
      if (currentUser?.uid !== uid) throw new Error("La sesión cambió durante la descarga del perfil.");
      await writeCachedProfileMedia(uid, storagePath, blob);
      const objectUrl = URL.createObjectURL(blob);
      privateProfileUrlCache.set(storagePath, objectUrl);
      return objectUrl;
    })();
    privateProfilePromiseCache.set(storagePath, pending);
  }

  try {
    return await pending;
  } catch (error) {
    console.error("[PROFILE MEDIA DOWNLOAD]", {
      code: error?.code || "sin-codigo",
      message: error?.message || String(error),
      storagePath
    });
    throw error;
  } finally {
    privateProfilePromiseCache.delete(storagePath);
  }
}

function clearPrivateProfileMediaCache() {
  for (const objectUrl of privateProfileUrlCache.values()) URL.revokeObjectURL(objectUrl);
  privateProfileUrlCache.clear();
  privateProfilePromiseCache.clear();
}

function invalidatePrivateProfileMediaUrl(storagePath) {
  const oldUrl = privateProfileUrlCache.get(storagePath);
  if (oldUrl) URL.revokeObjectURL(oldUrl);
  privateProfileUrlCache.delete(storagePath);
  privateProfilePromiseCache.delete(storagePath);
  const uid = String(storagePath || "").split("/")[1];
  if (uid) deleteCachedProfileMedia(uid, storagePath);
}

// Caché temporal local del fondo (IndexedDB): permite pintarlo inmediatamente
// tras refrescar o volver a entrar. El archivo sigue siendo privado en Firebase.
const WALLPAPER_CACHE_DB = "nuestras-rolitas-private-cache";
const WALLPAPER_CACHE_STORE = "wallpapers";
const PROFILE_MEDIA_CACHE_STORE = "profile-media";
const WALLPAPER_CACHE_TTL = 3 * 24 * 60 * 60 * 1000; // 3 días
let wallpaperCacheDbPromise = null;

function openWallpaperCacheDb() {
  if (!("indexedDB" in window)) return Promise.resolve(null);
  if (!wallpaperCacheDbPromise) {
    wallpaperCacheDbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(WALLPAPER_CACHE_DB, 2);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(WALLPAPER_CACHE_STORE)) {
          database.createObjectStore(WALLPAPER_CACHE_STORE, { keyPath: "key" });
        }
        if (!database.objectStoreNames.contains(PROFILE_MEDIA_CACHE_STORE)) {
          database.createObjectStore(PROFILE_MEDIA_CACHE_STORE, { keyPath: "key" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch(error => {
      console.warn("Caché temporal del fondo no disponible:", error);
      wallpaperCacheDbPromise = null;
      return null;
    });
  }
  return wallpaperCacheDbPromise;
}

async function readCachedWallpaper(uid, path) {
  const database = await openWallpaperCacheDb();
  if (!database) return null;
  return new Promise(resolve => {
    const request = database.transaction(WALLPAPER_CACHE_STORE, "readonly")
      .objectStore(WALLPAPER_CACHE_STORE).get(`${uid}:${path}`);
    request.onsuccess = () => {
      const entry = request.result;
      if (!entry || Date.now() - entry.savedAt > WALLPAPER_CACHE_TTL || !(entry.blob instanceof Blob)) {
        if (entry) deleteCachedWallpaper(uid, path);
        resolve(null);
        return;
      }
      resolve(entry.blob);
    };
    request.onerror = () => resolve(null);
  });
}

// Restaura el último fondo privado de esta cuenta apenas Firebase confirma
// la identidad, sin esperar a que Firestore entregue wallpaperPath.
// La clave incluye el UID y la ruta se valida antes de mostrar el Blob.
async function restoreCachedWallpaperForUser(user) {
  if (!user?.uid || !isAllowedChatUser(user)) return;

  const uid = user.uid;
  const database = await openWallpaperCacheDb();
  if (!database || currentUser?.uid !== uid) return;

  const entry = await new Promise(resolve => {
    const request = database.transaction(WALLPAPER_CACHE_STORE, "readonly")
      .objectStore(WALLPAPER_CACHE_STORE).getAll();

    request.onsuccess = () => {
      const candidates = (request.result || []).filter(item =>
        item?.uid === uid &&
        typeof item.path === "string" &&
        item.path === `profiles/${uid}/wallpaper.jpg` &&
        item.blob instanceof Blob &&
        Date.now() - item.savedAt <= WALLPAPER_CACHE_TTL
      );
      candidates.sort((a, b) => b.savedAt - a.savedAt);
      resolve(candidates[0] || null);
    };
    request.onerror = () => resolve(null);
  });

  if (!entry || currentUser?.uid !== uid) return;
  publishWallpaperBlob(entry.blob, entry.path);
}

async function writeCachedWallpaper(uid, path, blob) {
  const database = await openWallpaperCacheDb();
  if (!database || !(blob instanceof Blob)) return;
  return new Promise(resolve => {
    const request = database.transaction(WALLPAPER_CACHE_STORE, "readwrite")
      .objectStore(WALLPAPER_CACHE_STORE)
      .put({ key: `${uid}:${path}`, uid, path, blob, savedAt: Date.now() });
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
  });
}

async function deleteCachedWallpaper(uid, path) {
  const database = await openWallpaperCacheDb();
  if (!database) return;
  return new Promise(resolve => {
    const request = database.transaction(WALLPAPER_CACHE_STORE, "readwrite")
      .objectStore(WALLPAPER_CACHE_STORE).delete(`${uid}:${path}`);
    request.onsuccess = request.onerror = () => resolve();
  });
}

async function deleteUserWallpaperCache(uid) {
  const database = await openWallpaperCacheDb();
  if (!database) return;
  return new Promise(resolve => {
    const transaction = database.transaction(WALLPAPER_CACHE_STORE, "readwrite");
    const store = transaction.objectStore(WALLPAPER_CACHE_STORE);
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      if (cursor.value?.uid === uid) cursor.delete();
      cursor.continue();
    };
    transaction.oncomplete = transaction.onerror = () => resolve();
  });
}

function publishWallpaperBlob(blob, path) {
  const oldUrl = privateProfileUrlCache.get(path);
  const wallpaperURL = URL.createObjectURL(blob);
  privateProfileUrlCache.set(path, wallpaperURL);

  // script.js aplica primero la URL nueva al fondo. Solo después revocamos
  // la anterior para evitar un frame en blanco durante el reemplazo.
  window.dispatchEvent(new CustomEvent("rolitas:wallpaper-saved", {
    detail: { wallpaperURL, wallpaperPath: path }
  }));

  if (oldUrl && oldUrl !== wallpaperURL) URL.revokeObjectURL(oldUrl);
}

async function dispatchPrivateWallpaper(path) {
  if (!path || !currentUser || !isAllowedChatUser(currentUser)) return;
  const uid = currentUser.uid;

  // Primero se muestra la copia local sin esperar a Firebase.
  try {
    const cachedBlob = await readCachedWallpaper(uid, path);
    if (cachedBlob && currentUser?.uid === uid) publishWallpaperBlob(cachedBlob, path);
  } catch (error) {
    console.warn("No se pudo leer el fondo temporal:", error);
  }

  // Después se comprueba Firebase para obtener la versión más reciente.
  try {
    const freshBlob = await downloadPrivateStorageObject(path, "profiles");
    if (currentUser?.uid !== uid) return;
    await writeCachedWallpaper(uid, path, freshBlob);
    if (currentUser?.uid === uid) publishWallpaperBlob(freshBlob, path);
  } catch (error) {
    console.error("No se pudo actualizar el fondo privado desde Firebase:", error);
  }
}

/* Fondo de pantalla privado: Firestore guarda solo wallpaperPath. */
window.addEventListener("rolitas:wallpaper-selected", async event => {
  const user = auth.currentUser;
  const blob = event.detail?.blob;
  if (!user || !isAllowedChatUser(user) || !(blob instanceof Blob)) return;

  const wallpaperPath = `profiles/${user.uid}/wallpaper.jpg`;
  let operation = "subida a Firebase Storage";
  try {
    invalidatePrivateProfileMediaUrl(wallpaperPath);
    await deleteCachedWallpaper(user.uid, wallpaperPath);
    const fileRef = storageRef(storage, wallpaperPath);
    await uploadBytes(fileRef, blob, {
      contentType: "image/jpeg",
      cacheControl: "private,no-store"
    });

    // Solo se escribe wallpaperPath. No enviar wallpaperURL ni siquiera
    // como deleteField(): las reglas estrictas pueden rechazar ese campo.
    operation = "guardado de wallpaperPath en Firestore";
    await updateDoc(doc(db, "profiles", user.uid), {
      wallpaperPath,
      updatedAt: serverTimestamp()
    });

    operation = "descarga de verificación del fondo privado";
    await dispatchPrivateWallpaper(wallpaperPath);
  } catch (error) {
    console.error(`Falló la ${operation}:`, {
      code: error?.code || "sin-codigo",
      message: error?.message || String(error),
      uid: user.uid,
      wallpaperPath
    });
    window.dispatchEvent(new CustomEvent("rolitas:wallpaper-error", {
      detail: {
        message: `No se pudo completar la ${operation}. ${error?.message || "Revisa las reglas de Firebase."}`
      }
    }));
  }
});

// Quitar el fondo también elimina su referencia persistente del perfil.
// El objeto permanece privado en Storage; no se vuelve público ni se altera ninguna regla.
window.addEventListener("rolitas:wallpaper-clear", async () => {
  const user = auth.currentUser;
  if (!user || !isAllowedChatUser(user)) return;
  try {
    await deleteCachedWallpaper(user.uid, `profiles/${user.uid}/wallpaper.jpg`);
    invalidatePrivateProfileMediaUrl(`profiles/${user.uid}/wallpaper.jpg`);
    await updateDoc(doc(db, "profiles", user.uid), {
      wallpaperPath: deleteField(),
      updatedAt: serverTimestamp()
    });
    window.dispatchEvent(new CustomEvent("rolitas:wallpaper-cleared"));
  } catch (error) {
    console.error("No se pudo quitar el fondo guardado:", error);
    window.dispatchEvent(new CustomEvent("rolitas:wallpaper-error", {
      detail: { message: error?.message || "No se pudo quitar el fondo de Firebase." }
    }));
  }
});

const realtimeDb = getDatabase(

  app,

  "https://nuestras-rolitas-default-rtdb.firebaseio.com"

);

/* ==========================================

   2. REFERENCIA DE MENSAJES

========================================== */

const messagesRef = collection(

  db,

  "chats",

  "rolitas-privado",

  "messages"

);

/* ==========================================
   NOTIFICACIONES PUSH EN SEGUNDO PLANO
========================================== */

const ROLITAS_VAPID_PUBLIC_KEY =
  "BP8068dcVde_HKQaZEZLJ_hRYZY6BccsS7MFBT4foIKPHOtm4CPbeAb_jFsonoyDi-ZFp4mok6Gi3W2pWYjZedA";

async function getPushDeviceId(endpoint) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function saveRolitasPushSubscription(user, subscription) {
  if (!user || !isAllowedChatUser(user)) {
    throw new Error("Inicia sesión con una cuenta autorizada para activar las notificaciones.");
  }

  const deviceId = await getPushDeviceId(subscription.endpoint);
  await setDoc(
    doc(db, "pushSubscriptions", user.uid, "devices", deviceId),
    {
      subscription: subscription.toJSON(),
      updatedAt: serverTimestamp(),
      userAgent: navigator.userAgent.slice(0, 300)
    },
    { merge: true }
  );

  return deviceId;
}

function isRolitasIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isRolitasStandalone() {
  return window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;
}

function setRolitasPushBannerState({ visible, message = "", success = false, busy = false, buttonText = "Activar notificaciones", description = "" } = {}) {
  const banner = document.getElementById("rolitas-push-banner");
  const feedback = document.querySelector(".rolitas-push-feedback");
  const button = document.getElementById("rolitas-push-enable");
  const descriptionNode = document.getElementById("rolitas-push-description");

  if (banner) banner.hidden = !visible;
  if (descriptionNode && description) descriptionNode.textContent = description;
  if (feedback) {
    feedback.textContent = message;
    feedback.classList.toggle("is-success", success);
    feedback.classList.toggle("is-error", Boolean(message) && !success);
  }
  if (button) {
    button.disabled = busy;
    button.textContent = busy ? "Activando..." : buttonText;
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map(char => char.charCodeAt(0)));
}

function sameApplicationServerKey(subscription, expectedKey) {
  const existingKey = subscription?.options?.applicationServerKey;
  if (!existingKey) return false;
  const existing = new Uint8Array(existingKey);
  return existing.length === expectedKey.length &&
    existing.every((value, index) => value === expectedKey[index]);
}

async function getRolitasPushRegistration() {
  await navigator.serviceWorker.register("/service-worker.js", { scope: "/" });
  return await navigator.serviceWorker.ready;
}

async function createOrRefreshRolitasSubscription(registration, user) {
  const expectedKey = urlBase64ToUint8Array(ROLITAS_VAPID_PUBLIC_KEY);
  const migrationKey = "rolitas-vapid-subscription-migrated-v3";
  let subscription = await registration.pushManager.getSubscription();

  // Fuerza una renovación única después del cambio de claves VAPID.
  // Así no se reutiliza una suscripción creada con la clave pública anterior.
  const migrationDone = localStorage.getItem(migrationKey) === "1";
  if (subscription && !migrationDone) {
    await subscription.unsubscribe();
    subscription = null;
  }

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: expectedKey
    });
  }

  await saveRolitasPushSubscription(user, subscription);
  localStorage.setItem(migrationKey, "1");
  return subscription;
}

async function refreshRolitasPushStatus() {
  const user = currentUser;
  if (!user || !isAllowedChatUser(user)) {
    setRolitasPushBannerState({ visible: false });
    window.rolitasWebPushReady = false;
    return;
  }

  window.rolitasWebPushReady = false;

  if (!("serviceWorker" in navigator) || !("PushManager" in window) ||
      typeof Notification === "undefined" || !window.isSecureContext) {
    setRolitasPushBannerState({
      visible: true,
      message: "Este navegador no admite notificaciones push.",
      description: "Abre Nuestras Rolitas desde Safari o un navegador compatible."
    });
    return;
  }

  // En iPhone/iPad Web Push requiere que la web esté instalada en la pantalla de inicio.
  if (isRolitasIOS() && !isRolitasStandalone()) {
    setRolitasPushBannerState({
      visible: true,
      buttonText: "Cómo instalar",
      description: "En iPhone, añade Nuestras Rolitas a la pantalla de inicio y ábrela desde su icono para activar las notificaciones."
    });
    return;
  }

  if (Notification.permission === "denied") {
    setRolitasPushBannerState({
      visible: true,
      buttonText: "Ver instrucciones",
      description: "Las notificaciones están bloqueadas. Debes permitirlas en los ajustes del sitio o de la aplicación web."
    });
    return;
  }

  if (Notification.permission !== "granted") {
    setRolitasPushBannerState({
      visible: true,
      buttonText: "Activar notificaciones",
      description: "Permite las notificaciones para recibir mensajes aunque no tengas abierto el chat."
    });
    return;
  }

  try {
    const registration = await getRolitasPushRegistration();
    if (currentUser?.uid !== user.uid) return;

    const subscription = await registration.pushManager.getSubscription();
    const migrationDone = localStorage.getItem("rolitas-vapid-subscription-migrated-v3") === "1";

    if (!subscription || !migrationDone) {
      setRolitasPushBannerState({
        visible: true,
        buttonText: "Registrar este dispositivo",
        description: "El permiso está concedido. Pulsa para actualizar el registro de este dispositivo."
      });
      return;
    }

    await saveRolitasPushSubscription(user, subscription);
    if (currentUser?.uid !== user.uid) return;

    window.rolitasWebPushReady = true;
    setRolitasPushBannerState({ visible: false });
  } catch (error) {
    console.error("No se pudo comprobar el registro de notificaciones:", error);
    setRolitasPushBannerState({
      visible: true,
      message: error?.message || "No pudimos verificar el registro en Firebase.",
      buttonText: "Reintentar",
      description: "No se pudo comprobar la suscripción. Revisa tu conexión e inténtalo nuevamente."
    });
  }
}

async function enableRolitasPush() {
  const user = currentUser;
  if (!user || !isAllowedChatUser(user)) {
    throw new Error("Inicia sesión con una cuenta autorizada para activar las notificaciones.");
  }
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("Este navegador no admite notificaciones push.");
  }
  if (!window.isSecureContext || typeof Notification === "undefined") {
    throw new Error("Las notificaciones necesitan una conexión HTTPS y un navegador compatible.");
  }

  if (isRolitasIOS() && !isRolitasStandalone()) {
    throw new Error("En iPhone, primero añade Nuestras Rolitas a la pantalla de inicio y ábrela desde el icono.");
  }

  let permission = Notification.permission;
  if (permission === "default") {
    // Debe ejecutarse como consecuencia directa del toque de la persona.
    permission = await Notification.requestPermission();
  }

  if (permission !== "granted") {
    if (permission === "denied") {
      throw new Error("El permiso está bloqueado. Actívalo en Ajustes del iPhone > Notificaciones > Nuestras Rolitas, si aparece, y vuelve a intentarlo.");
    }
    throw new Error("No concediste el permiso de notificaciones. Puedes volver a intentarlo.");
  }

  const registration = await getRolitasPushRegistration();
  if (currentUser?.uid !== user.uid) {
    throw new Error("La sesión cambió durante la activación. Vuelve a intentarlo.");
  }

  await createOrRefreshRolitasSubscription(registration, user);

  if (currentUser?.uid !== user.uid) {
    throw new Error("La sesión cambió durante la activación. Vuelve a intentarlo.");
  }

  window.rolitasWebPushReady = true;
  setRolitasPushBannerState({ visible: false });
  window.dispatchEvent(new CustomEvent("rolitas:push-ready"));
  return true;
}

async function handleEnableRolitasPush() {
  const button = document.getElementById("rolitas-push-enable");

  // En iPhone Safari normal, el botón explica cómo instalar la PWA.
  if (isRolitasIOS() && !isRolitasStandalone()) {
    setRolitasPushBannerState({
      visible: true,
      buttonText: "Cómo instalar",
      message: "Abre el menú Compartir de Safari y selecciona «Añadir a pantalla de inicio». Después abre la app desde el nuevo icono.",
      description: "Las notificaciones de iPhone funcionan cuando la aplicación web está instalada en la pantalla de inicio."
    });
    return;
  }

  setRolitasPushBannerState({
    visible: true,
    message: "Estamos activando las notificaciones...",
    busy: true
  });

  try {
    await enableRolitasPush();
  } catch (error) {
    console.error("No se pudo activar Web Push:", error);
    setRolitasPushBannerState({
      visible: true,
      message: error?.message || "No se pudieron activar las notificaciones.",
      buttonText: "Reintentar"
    });
  } finally {
    if (button) button.disabled = false;
  }
}

document.getElementById("rolitas-push-enable")?.addEventListener("click", handleEnableRolitasPush);
window.addEventListener("rolitas:enable-push", handleEnableRolitasPush);

function installRolitasPushBannerStyles() {
  if (document.getElementById("rolitas-push-banner-styles")) return;

  const style = document.createElement("style");
  style.id = "rolitas-push-banner-styles";
  style.textContent = `
    #rolitas-push-banner {
      display:none !important;
      display:flex;
      align-items:flex-start;
      gap:11px;
      margin:10px 10px 12px;
      padding:12px;
      border:1px solid rgba(194,126,165,.35);
      border-radius:15px;
      background:linear-gradient(135deg,#fff8fc 0%,#f9edf5 100%);
      color:#493747;
      box-shadow:0 4px 14px rgba(100,54,82,.07);
      box-sizing:border-box;
    }
    #rolitas-push-banner[hidden] { display:none !important; }
    #rolitas-push-banner .rolitas-push-icon {
      display:grid;
      place-items:center;
      flex:0 0 34px;
      width:34px;
      height:34px;
      border-radius:11px;
      background:#f0d8e7;
      color:#a34e7e;
      font-size:15px;
    }
    #rolitas-push-banner .rolitas-push-content { flex:1; min-width:0; }
    #rolitas-push-banner strong {
      display:block;
      margin:0 0 4px;
      color:#57394d;
      font-size:12px;
      font-weight:800;
    }
    #rolitas-push-banner p {
      margin:0;
      color:#806a7b;
      font-size:10px;
      line-height:1.45;
      overflow-wrap:anywhere;
    }
    #rolitas-push-banner .rolitas-push-feedback.is-error { color:#a34b55; }
    #rolitas-push-banner .rolitas-push-feedback.is-success { color:#287a55; }
    #rolitas-push-enable {
      display:inline-flex;
      align-items:center;
      justify-content:center;
      gap:7px;
      min-height:34px;
      margin-top:9px;
      padding:0 12px;
      border:0;
      border-radius:10px;
      background:linear-gradient(135deg,#c96da3,#a44d87);
      color:#fff;
      font-size:10px;
      font-weight:800;
      cursor:pointer;
    }
    #rolitas-push-enable:disabled { opacity:.65; cursor:wait; }
    @media(prefers-reduced-motion:reduce) {
      #rolitas-push-enable { transition:none; }
    }
    #rolitas-push-banner { display:none !important; }
  `;
  document.head.appendChild(style);
}
installRolitasPushBannerStyles();


/* ==========================================

   3. ELEMENTOS HTML

========================================== */

const authScreen = document.getElementById("auth-screen");

const authLoading = document.getElementById("auth-loading");

const privateContent = document.getElementById("private-content");

const chatGate = document.getElementById("chat-gate");

const loginForm = document.getElementById("chat-login");

const registerForm = document.getElementById("chat-register");

const loginError = document.getElementById("chat-login-error");

const registerError = document.getElementById("register-error");

const emailInput = document.getElementById("chat-email");

const passwordInput = document.getElementById("chat-password");

const registerEmail = document.getElementById("register-email");

const registerPassword = document.getElementById("register-password");

const showLoginButton = document.getElementById("show-login");

const showRegisterButton = document.getElementById("show-register");

const backLoginButton = document.getElementById("back-login");

const backRegisterButton = document.getElementById("back-register");

const room = document.getElementById("chat-room");

const logoutButton = document.getElementById("chat-logout");

const statusLabel = document.getElementById("chat-status");
const peerAvatar = document.getElementById("chat-peer-avatar");
const peerName = document.getElementById("chat-peer-name");
const profileForm = document.getElementById("rolitas-profile-form");
const profileNameInput = document.getElementById("rolitas-profile-name");
const profilePhotoInput = document.getElementById("rolitas-profile-photo");
const profileSettingsAvatar = document.getElementById("profile-settings-avatar");
const profileSaveButton = document.getElementById("rolitas-profile-save");
const profileFeedback = document.getElementById("rolitas-profile-feedback");
const profileOnboarding = document.getElementById("rolitas-profile-onboarding");
const onboardingForm = document.getElementById("rolitas-onboarding-form");
const onboardingNameInput = document.getElementById("rolitas-onboarding-name");
const onboardingPhotoInput = document.getElementById("rolitas-onboarding-photo");
const onboardingAvatar = document.getElementById("rolitas-onboarding-avatar");
const onboardingSaveButton = document.getElementById("rolitas-onboarding-save");
const onboardingFeedback = document.getElementById("rolitas-onboarding-feedback");

const messagesBox = document.getElementById("chat-messages");

const sendForm = document.getElementById("chat-send-form");

const messageInput = document.getElementById("chat-message-input");

const sendButton = document.getElementById("chat-send-button");

const sendError = document.getElementById("chat-send-error");

// Respuesta a un mensaje (se guarda junto al nuevo mensaje en Firestore).

let replyingTo = null;

let replyPreview = null;

let replyPreviewText = null;

let replyPreviewAuthor = null;

let replyCancelButton = null;

function ensureReplyComposer() {

  if (!sendForm || replyPreview) return;

  replyPreview = document.createElement("div");

  replyPreview.className = "chat-reply-composer";

  replyPreview.hidden = true;

  const accent = document.createElement("span");

  accent.className = "chat-reply-composer-accent";

  const content = document.createElement("div");

  content.className = "chat-reply-composer-content";

  replyPreviewAuthor = document.createElement("strong");

  replyPreviewAuthor.className = "chat-reply-composer-author";

  replyPreviewText = document.createElement("span");

  replyPreviewText.className = "chat-reply-composer-text";

  content.append(replyPreviewAuthor, replyPreviewText);

  replyCancelButton = document.createElement("button");

  replyCancelButton.type = "button";

  replyCancelButton.className = "chat-reply-cancel";

  replyCancelButton.setAttribute("aria-label", "Cancelar respuesta");

  replyCancelButton.textContent = "×";

  replyCancelButton.addEventListener("click", clearReplyTarget);

  replyPreview.append(accent, content, replyCancelButton);

  sendForm.parentNode.insertBefore(replyPreview, sendForm);

  const style = document.createElement("style");

  style.textContent = `

    .chat-reply-composer{display:flex;align-items:center;gap:9px;margin:8px 0 0;padding:9px 11px;border:1px solid #efd9e8;border-radius:12px;background:#fff7fb;color:#382b39}

    .chat-reply-composer[hidden]{display:none!important}

    .chat-reply-composer-accent{width:3px;align-self:stretch;border-radius:5px;background:#ad5689;flex:none}

    .chat-reply-composer-content{display:flex;min-width:0;flex:1;flex-direction:column;gap:2px}

    .chat-reply-composer-author{font-size:10px;color:#91416f}

    .chat-reply-composer-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:#806a7b}

    .chat-reply-cancel{border:0;background:transparent;color:#987b91;font-size:21px;line-height:1;cursor:pointer}

    .chat-reply-quote{display:flex;flex-direction:column;gap:2px;width:100%;margin:0 0 7px;padding:6px 8px;border:0;border-left:3px solid #ad5689;border-radius:5px;background:rgba(173,86,137,.09);text-align:left;cursor:pointer;color:inherit}

    .chat-reply-quote strong{font-size:9px;color:#91416f}

    .chat-reply-quote span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;opacity:.8}

    .chat-bubble{cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:pan-y;-webkit-user-select:none;user-select:none}
    .chat-bubble *:not(button):not(input):not(textarea){-webkit-user-select:none;user-select:none}

    .chat-bubble:active{filter:brightness(.985)}

    .chat-bubble--mine .chat-reply-quote{background:rgba(255,255,255,.55)}

    .chat-reply-target-highlight{outline:2px solid #c47ba6;outline-offset:3px;transition:outline .2s}
    .chat-bubble{position:relative;overflow:visible}

    /* Menú de reacciones: limpio, redondeado y fácil de tocar */
    .chat-reaction-picker{position:fixed;z-index:9999;left:8px;top:8px;display:flex;align-items:center;gap:5px;max-width:calc(100vw - 16px);box-sizing:border-box;padding:7px 9px;border:1px solid rgba(173,86,137,.18);border-radius:28px;background:rgba(255,255,255,.98);box-shadow:0 8px 26px rgba(66,35,58,.16);white-space:nowrap;backdrop-filter:blur(10px);animation:rolitasReactionIn .16s ease-out}
    .chat-reaction-picker[hidden]{display:none!important}
    .chat-reaction-button{display:grid;place-items:center;width:36px;height:36px;padding:0;border:0;border-radius:50%;background:transparent;font-size:23px;line-height:1;cursor:pointer;transition:transform .15s ease,background .15s ease}
    .chat-reaction-button:hover{background:#faedf4;transform:translateY(-2px) scale(1.1)}
    .chat-reaction-button:active{transform:scale(.92)}
    .chat-reaction-reply{width:auto;height:30px;padding:0 11px;border-left:1px solid #f0e2eb;border-radius:0 18px 18px 0;font-size:11px;font-weight:650;color:#91416f}

    /* Reacciones en el mismo renglón de la hora */
    #chat-messages .chat-bubble-meta{display:flex!important;align-items:center!important;justify-content:flex-start!important;flex-wrap:nowrap!important;gap:4px;width:100%;box-sizing:border-box}
    #chat-messages .chat-bubble-meta > time{display:inline-block!important;visibility:visible!important;opacity:1!important;margin-left:auto!important;flex:0 0 auto!important;white-space:nowrap!important}
    .chat-reaction-list{position:static;z-index:3;display:inline-flex;align-items:center;flex:0 0 auto;flex-wrap:nowrap;gap:3px;margin:0;padding:0;min-height:0;height:18px;line-height:1;vertical-align:middle;pointer-events:auto}
    .chat-reaction-chip{display:inline-grid;place-items:center;box-sizing:border-box;width:18px;height:18px;min-width:18px;padding:0;border:1px solid #f0dce8;border-radius:50%;background:linear-gradient(145deg,#fff 0%,#fff7fb 100%);box-shadow:0 1px 3px rgba(105,53,84,.10);font-size:11px;line-height:1;cursor:pointer;transition:transform .15s ease,border-color .15s ease,box-shadow .15s ease,background .15s ease}
    .chat-reaction-chip:hover{transform:translateY(-2px);border-color:#d99abc;box-shadow:0 4px 10px rgba(105,53,84,.13)}
    .chat-reaction-chip.is-mine{border:1.5px solid #c66b9e;background:#ffedf6;box-shadow:0 0 0 3px rgba(198,107,158,.10)}
    .chat-reaction-chip:focus-visible,.chat-reaction-button:focus-visible{outline:2px solid #bd76a0;outline-offset:2px}
    .chat-reaction-chip:disabled{opacity:.65;cursor:default}
    @keyframes rolitasReactionIn{from{opacity:0;transform:translateY(5px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}
    @media(prefers-reduced-motion:reduce){.chat-reaction-picker,.chat-reaction-button,.chat-reaction-chip{animation:none;transition:none}}
  `;

  document.head.appendChild(style);

}

function clearReplyTarget() {

  replyingTo = null;

  if (replyPreview) replyPreview.hidden = true;

  if (messageInput) messageInput.focus();

}

function installGameInviteCardStyles() {

  if (document.getElementById("rolitas-game-invite-card-styles")) return;

  const gameInviteStyle = document.createElement("style");

  gameInviteStyle.id = "rolitas-game-invite-card-styles";

  gameInviteStyle.textContent = `

    #chat-messages .chat-game-invite {

      display: flex;

      flex-direction: column;

      gap: 9px;

      width: min(100%, 280px);

      margin: 8px 0 2px;

      padding: 12px;

      box-sizing: border-box;

      border: 1px solid rgba(205, 105, 169, .32);

      border-radius: 15px;

      background: linear-gradient(145deg, rgba(198, 91, 160, .13), rgba(255, 255, 255, .045));

    }

    #chat-messages .chat-game-invite-title {

      color: #d66bb3;

      font-size: 13px;

      font-weight: 800;

    }

    #chat-messages .chat-game-invite-description {

      margin: 0;

      font-size: 11px;

      line-height: 1.45;

      opacity: .84;

    }

    #chat-messages .chat-game-invite-hint {

      display: flex;

      flex-direction: column;

      gap: 3px;

      padding: 8px 9px;

      border-radius: 9px;

      background: rgba(255, 255, 255, .07);

    }

    #chat-messages .chat-game-invite-hint-label {

      color: #bd6b9d;

      font-size: 9px;

      font-weight: 800;

      letter-spacing: .08em;

    }

    #chat-messages .chat-game-invite-hint-text {

      font-size: 11px;

      overflow-wrap: anywhere;

    }

    #chat-messages .chat-game-invite-play {

      min-height: 38px;

      border: 0;

      border-radius: 10px;

      padding: 8px 12px;

      background: linear-gradient(135deg, #df75bd, #a94f9b);

      color: #fff;

      font-size: 11px;

      font-weight: 800;

      cursor: pointer;

    }

    #chat-messages .chat-game-invite-play:active {

      transform: scale(.98);

    }

    #chat-messages .chat-jam-invite-join {

      width: 100%;
      min-height: 42px;
      margin-top: 3px;
      background: linear-gradient(135deg, #d879b8, #9b62c2);
      box-shadow: 0 5px 14px rgba(166, 91, 157, .22);
      letter-spacing: .06em;

    }

    #chat-messages .chat-jam-invite-join:disabled {
      opacity: .75;
      cursor: wait;
    }

    #chat-messages .chat-unread-divider {

      display: flex;

      align-items: center;

      justify-content: center;

      gap: 10px;

      margin: 12px 4px;

      color: #b66a98;

      font-size: 9px;

      font-weight: 800;

      letter-spacing: .09em;

      text-align: center;

    }

    #chat-messages .chat-unread-divider::before,

    #chat-messages .chat-unread-divider::after {

      content: "";

      height: 1px;

      flex: 1;

      background: rgba(182, 106, 152, .35);

    }

  `;

  document.head.appendChild(gameInviteStyle);

}

installGameInviteCardStyles();

function installMessageStatusStyles() {

  if (document.getElementById("rolitas-message-status-styles")) return;

  const style = document.createElement("style");

  style.id = "rolitas-message-status-styles";

  style.textContent = `

    #chat-messages .chat-bubble--mine .chat-bubble-meta .chat-message-status {

      display: inline-flex !important;

      visibility: visible !important;

      opacity: 1 !important;

      margin-left: 5px;

      font-size: 11px;

      line-height: 1;

      color: #9299a2;

      letter-spacing: -2px;

      vertical-align: middle;

      white-space: nowrap;

    }

    #chat-messages .chat-bubble--mine .chat-bubble-meta .chat-message-status.is-read {

      color: #2998f0 !important;

    }

    #chat-messages .chat-bubble--mine .chat-bubble-meta .chat-message-status.is-pending {

      color: #ad83a0 !important;

      font-size: 13px !important;

      letter-spacing: 0 !important;

      animation: rolitasPendingPulse 1.15s ease-in-out infinite;

    }

    @keyframes rolitasPendingPulse {

      0%, 100% { opacity: .55; }

      50% { opacity: 1; }

    }

    @media (prefers-reduced-motion: reduce) {

      #chat-messages .chat-bubble--mine .chat-bubble-meta .chat-message-status.is-pending {

        animation: none;

      }

    }

  `;

  document.head.appendChild(style);

}

installMessageStatusStyles();

function setReplyTarget(message) {

  replyingTo = {

    messageId: message.messageId || message.id,

    text: String(message.text || "").slice(0, 1000),

    senderUid: message.senderUid || "",

    senderName: message.senderUid === currentUser?.uid ? "Tú" : "La otra persona"

  };

  ensureReplyComposer();

  replyPreviewAuthor.textContent = `Respondiendo a ${replyingTo.senderName}`;

  replyPreviewText.textContent = replyingTo.text || "Mensaje";

  replyPreview.hidden = false;

  messageInput?.focus();
}

const CHAT_REACTIONS = ["❤️", "😂", "😡", "😭"];

function closeReactionPickers(except = null) {
  document.querySelectorAll(".chat-reaction-picker").forEach((picker) => {
    if (picker !== except) picker.hidden = true;
    // Los selectores se montan en body para escapar de contenedores con
    // transform/overflow; elimina los que pertenecían a mensajes ya retirados.
    if (picker !== except && picker._reactionAnchor && !picker._reactionAnchor.isConnected) {
      picker.remove();
    }
  });
}

// Cierra el menú al tocar fuera de él y de la burbuja que lo abrió.
// Se escucha en captura para que funcione también en zonas vacías del chat,
// el encabezado, el compositor y cualquier otra parte de la pantalla.
document.addEventListener("pointerdown", (event) => {
  const target = event.target;
  const activePicker = Array.from(
    document.querySelectorAll(".chat-reaction-picker")
  ).find((picker) => !picker.hidden);

  if (!activePicker) return;

  // Tocar el propio menú no debe cerrarlo antes de ejecutar el botón.
  if (activePicker.contains(target)) return;

  // La burbuja que abrió el menú se considera parte de su superficie.
  const anchor = activePicker._reactionAnchor;
  if (anchor?.isConnected && anchor.contains(target)) return;

  closeReactionPickers();
}, true);

// Escape también permite descartar el menú sin elegir una reacción.
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeReactionPickers();
});

async function toggleMessageReaction(messageId, emoji) {
  if (!currentUser || !messageId || !CHAT_REACTIONS.includes(emoji)) return;
  const reactionField = `reactions.${currentUser.uid}`;
  const messageRef = doc(messagesRef, messageId);
  try {
    // Cada usuario conserva una sola reacción por mensaje. Elegir la misma
    // reacción la elimina; elegir otra la reemplaza.
    const current = lastRenderedDocs.find((entry) => entry.id === messageId)?.data()?.reactions?.[currentUser.uid];
    await updateDoc(messageRef, {
      [reactionField]: current === emoji ? deleteField() : emoji
    });
  } catch (error) {
    console.error("No se pudo guardar la reacción:", error);
    if (sendError) sendError.textContent = "No se pudo guardar la reacción. Inténtalo de nuevo.";
  }
}

function createReactionList(data, messageId) {
  const reactions = data.reactions && typeof data.reactions === "object" ? data.reactions : {};
  const counts = new Map();
  for (const [uid, emoji] of Object.entries(reactions)) {
    if (!CHAT_REACTIONS.includes(emoji)) continue;
    const entry = counts.get(emoji) || { count: 0, mine: false };
    entry.count += 1;
    if (uid === currentUser?.uid) entry.mine = true;
    counts.set(emoji, entry);
  }
  if (!counts.size) return null;
  const list = document.createElement("div");
  list.className = "chat-reaction-list";
  for (const [emoji, info] of counts) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `chat-reaction-chip${info.mine ? " is-mine" : ""}`;
    chip.textContent = emoji;
    chip.title = info.mine ? "Quitar o cambiar tu reacción" : "Reaccionar";
    chip.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleMessageReaction(messageId, emoji);
    });
    list.appendChild(chip);
  }
  return list;
}

ensureReplyComposer();

/* ==========================================

   ADJUNTAR ARCHIVOS

========================================== */

let attachmentInput = null;

let attachmentButton = null;

let viewOnceButton = null;

let attachmentCancelButton = null;

let attachmentPreview = null;

let previewObjectUrls = [];

let sendAsViewOnce = false;

function ensureAttachmentPicker() {

  if (!sendForm || attachmentInput) return;

  attachmentInput = document.createElement("input");

  attachmentInput.type = "file";

  attachmentInput.multiple = true;

  attachmentInput.id = "chat-attachment-input";

  attachmentInput.hidden = true;

  // Sin atributo accept: permite seleccionar cualquier formato.

  attachmentButton = document.createElement("button");

  attachmentButton.type = "button";

  attachmentButton.className = "chat-attach-button";

  attachmentButton.textContent = "＋";

  attachmentButton.title = "Adjuntar fotos, videos o archivos";

  attachmentButton.setAttribute("aria-label", "Adjuntar archivos");

  viewOnceButton = document.createElement("button");
  viewOnceButton.type = "button";
  viewOnceButton.className = "chat-view-once-toggle";
  viewOnceButton.textContent = "1";
  viewOnceButton.title = "Enviar para ver una sola vez";
  viewOnceButton.setAttribute("aria-label", "Enviar para ver una sola vez");
  viewOnceButton.setAttribute("aria-pressed", "false");
  viewOnceButton.hidden = true;
  viewOnceButton.addEventListener("click", () => {
    sendAsViewOnce = !sendAsViewOnce;
    viewOnceButton.classList.toggle("is-active", sendAsViewOnce);
    viewOnceButton.setAttribute("aria-pressed", String(sendAsViewOnce));
    viewOnceButton.textContent = sendAsViewOnce ? "1 · Activado" : "1 · Ver una vez";
  });

  // Permite retirar la selección completa antes de enviar el archivo.
  attachmentCancelButton = document.createElement("button");
  attachmentCancelButton.type = "button";
  attachmentCancelButton.className = "chat-attachment-cancel";
  attachmentCancelButton.textContent = "×";
  attachmentCancelButton.title = "Quitar los archivos seleccionados";
  attachmentCancelButton.setAttribute("aria-label", "Cancelar archivos adjuntos");
  attachmentCancelButton.addEventListener("click", () => {
    attachmentInput.value = "";
    sendAsViewOnce = false;
    viewOnceButton.classList.remove("is-active");
    viewOnceButton.setAttribute("aria-pressed", "false");
    viewOnceButton.textContent = "1 · Ver una vez";
    renderAttachmentPreview();
    if (sendError) sendError.textContent = "";
  });

  attachmentPreview = document.createElement("div");
  attachmentPreview.className = "chat-attachment-preview";
  attachmentPreview.hidden = true;

  attachmentButton.addEventListener("click", () => attachmentInput.click());

  attachmentInput.addEventListener("change", () => {
    sendAsViewOnce = false;
    viewOnceButton.classList.remove("is-active");
    viewOnceButton.setAttribute("aria-pressed", "false");
    viewOnceButton.textContent = "1 · Ver una vez";
    renderAttachmentPreview();
  });

  const style = document.createElement("style");

  style.textContent = `

    .chat-attach-button{width:40px;height:40px;flex:0 0 40px;border:0;border-radius:50%;background:#f6e5ef;color:#a94f85;font-size:27px;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}

    .chat-attach-button:disabled,.chat-view-once-toggle:disabled{opacity:.5;cursor:wait}
    .chat-attachment-preview{position:relative;display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin:8px 0 5px;padding:9px 42px 9px 10px;border:1px solid #efdce8;border-radius:14px;background:#fff8fc;box-shadow:0 3px 12px rgba(112,65,91,.06)}
    .chat-attachment-preview[hidden]{display:none!important}
    .chat-attachment-preview-list{display:flex;align-items:center;gap:8px;flex:1;min-width:0;overflow-x:auto}
    .chat-attachment-preview-item{flex:0 0 54px;width:54px;height:54px;border-radius:10px;overflow:hidden;background:#f0e5ec;border:1px solid #ead4e1}
    .chat-attachment-preview-item img,.chat-attachment-preview-item video{width:100%;height:100%;object-fit:cover;display:block}
    .chat-attachment-preview-file{height:100%;display:grid;place-items:center;color:#9c5480;font-size:20px}
    .chat-attachment-preview-name{max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;color:#765b6d}
    .chat-view-once-toggle{display:inline-flex;align-items:center;justify-content:center;min-height:34px;padding:0 11px;border:1px solid #e5c4d7;border-radius:18px;background:#fff;color:#a94f85;font-size:11px;font-weight:750;cursor:pointer;white-space:nowrap}
    .chat-view-once-toggle[hidden]{display:none!important}
    .chat-view-once-toggle.is-active{background:linear-gradient(145deg,#b34f91,#7e3b78);border-color:#8e3e78;color:#fff;box-shadow:0 0 0 2px rgba(179,79,145,.12)}
    .chat-attachment-cancel{position:absolute;top:6px;right:6px;display:inline-flex;align-items:center;justify-content:center;width:25px;height:25px;min-height:25px;padding:0;border:1px solid #ead3e0;border-radius:50%;background:#fff;color:#98647f;font-size:19px;font-weight:500;line-height:1;cursor:pointer;white-space:nowrap;z-index:2}
    .chat-attachment-cancel:hover{background:#fff0f6;border-color:#d9a9c2;color:#8f3f70}
    .chat-attachment-cancel:active{transform:scale(.97)}

    .chat-attachment{display:flex;flex-direction:column;gap:6px;margin:2px 0 8px;max-width:min(100%,280px)}

    .chat-attachment img,.chat-attachment video{display:block;max-width:100%;max-height:300px;border-radius:10px;object-fit:contain;background:#f3edf1}

    .chat-attachment-file{display:flex;align-items:center;gap:8px;padding:9px 11px;border:1px solid rgba(150,100,130,.2);border-radius:10px;background:rgba(255,255,255,.55);overflow-wrap:anywhere}

    .chat-attachment-file a{color:#9d477b;font-size:12px;text-decoration:underline}

    .chat-attachment-name{font-size:11px;opacity:.8}

  `;

  document.head.appendChild(style);

  const previewList = document.createElement("div");
  previewList.className = "chat-attachment-preview-list";
  attachmentPreview.append(previewList, viewOnceButton, attachmentCancelButton);
  attachmentPreview._list = previewList;
  if (sendForm.parentNode) sendForm.parentNode.insertBefore(attachmentPreview, sendForm);

  const inputAnchor = messageInput || sendButton;

  if (inputAnchor && inputAnchor.parentNode === sendForm) {

    sendForm.insertBefore(attachmentButton, inputAnchor);

    

    sendForm.insertBefore(attachmentInput, attachmentButton.nextSibling);

  } else {

    sendForm.append(attachmentButton, attachmentInput);

  }

}


function renderAttachmentPreview() {
  if (!attachmentPreview || !attachmentInput) return;
  previewObjectUrls.forEach((url) => URL.revokeObjectURL(url));
  previewObjectUrls = [];

  const files = Array.from(attachmentInput.files || []);
  const list = attachmentPreview._list;
  if (!list) return;
  list.replaceChildren();

  if (!files.length) {
    attachmentPreview.hidden = true;
    viewOnceButton.hidden = true;
    attachmentCancelButton.hidden = true;
    sendAsViewOnce = false;
    return;
  }

  attachmentPreview.hidden = false;
  attachmentCancelButton.hidden = false;
  const hasPhotoOrVideo = files.some(file =>
    file.type.startsWith("image/") || file.type.startsWith("video/")
  );
  viewOnceButton.hidden = !hasPhotoOrVideo;

  files.slice(0, 5).forEach(file => {
    const item = document.createElement("div");
    item.className = "chat-attachment-preview-item";
    if (file.type.startsWith("image/") || file.type.startsWith("video/")) {
      const url = URL.createObjectURL(file);
      previewObjectUrls.push(url);
      const media = document.createElement(file.type.startsWith("video/") ? "video" : "img");
      media.src = url;
      if (media.tagName === "IMG") media.alt = file.name;
      if (media.tagName === "VIDEO") media.muted = true;
      item.appendChild(media);
    } else {
      const icon = document.createElement("span");
      icon.className = "chat-attachment-preview-file";
      icon.innerHTML = '<i class="fa-regular fa-file"></i>';
      item.appendChild(icon);
    }
    list.appendChild(item);
  });

  const label = document.createElement("span");
  label.className = "chat-attachment-preview-name";
  label.textContent = files.length === 1 ? files[0].name : `${files.length} archivos`;
  list.appendChild(label);
}

ensureAttachmentPicker();

function formatFileSize(bytes) {

  if (!Number.isFinite(bytes) || bytes < 0) return "";

  if (bytes < 1024) return `${bytes} B`;

  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

}

let imageViewerOverlay = null;

function ensureImageViewer() {

  if (imageViewerOverlay) return imageViewerOverlay;

  const style = document.createElement("style");

  style.id = "rolitas-image-viewer-styles";

  style.textContent = `

    .rolitas-image-viewer {

      position: fixed;

      inset: 0;

      z-index: 99999;

      display: flex;

      align-items: center;

      justify-content: center;

      padding: 24px;

      box-sizing: border-box;

      background: rgba(12, 8, 14, .92);

      cursor: zoom-out;

    }

    .rolitas-image-viewer[hidden] { display: none !important; }

    .rolitas-image-viewer img {

      display: block;

      max-width: min(96vw, 1500px);

      max-height: 92vh;

      width: auto;

      height: auto;

      object-fit: contain;

      border-radius: 10px;

      box-shadow: 0 12px 50px rgba(0,0,0,.45);

      cursor: default;

    }

    .rolitas-image-viewer-close {

      position: absolute;

      top: 14px;

      right: 18px;

      width: 44px;

      height: 44px;

      border: 0;

      border-radius: 50%;

      background: rgba(255,255,255,.16);

      color: #fff;

      font-size: 30px;

      line-height: 1;

      cursor: pointer;

    }

    .chat-attachment img { cursor: zoom-in; }

  `;

  document.head.appendChild(style);

  imageViewerOverlay = document.createElement("div");

  imageViewerOverlay.className = "rolitas-image-viewer";

  imageViewerOverlay.hidden = true;

  imageViewerOverlay.setAttribute("role", "dialog");

  imageViewerOverlay.setAttribute("aria-modal", "true");

  imageViewerOverlay.setAttribute("aria-label", "Vista ampliada de imagen");

  const closeButton = document.createElement("button");

  closeButton.type = "button";

  closeButton.className = "rolitas-image-viewer-close";

  closeButton.textContent = "×";

  closeButton.setAttribute("aria-label", "Cerrar imagen");

  const fullImage = document.createElement("img");

  fullImage.alt = "";

  const closeViewer = () => {

    imageViewerOverlay.hidden = true;

    fullImage.removeAttribute("src");

  };

  closeButton.addEventListener("click", closeViewer);

  imageViewerOverlay.addEventListener("click", (event) => {

    if (event.target === imageViewerOverlay) closeViewer();

  });

  fullImage.addEventListener("click", (event) => event.stopPropagation());

  document.addEventListener("keydown", (event) => {

    if (event.key === "Escape" && imageViewerOverlay && !imageViewerOverlay.hidden) {

      closeViewer();

    }

  });

  imageViewerOverlay.append(closeButton, fullImage);

  document.body.appendChild(imageViewerOverlay);

  imageViewerOverlay._showImage = (url, alt) => {

    fullImage.src = url;

    fullImage.alt = alt || "Imagen adjunta";

    imageViewerOverlay.hidden = false;

    closeButton.focus();

  };

  return imageViewerOverlay;

}


let viewOnceOverlay = null;

function ensureViewOnceViewer() {
  if (viewOnceOverlay) return viewOnceOverlay;

  const style = document.createElement("style");
  style.id = "rolitas-view-once-styles";
  style.textContent = `
    .rolitas-view-once-overlay{position:fixed;inset:0;z-index:1000000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:64px 18px 28px;box-sizing:border-box;background:radial-gradient(ellipse at 50% 42%,#211525 0%,#100c14 48%,#08070b 100%);color:#fff}
    .rolitas-view-once-overlay[hidden]{display:none!important}
    .rolitas-view-once-overlay,.rolitas-view-once-overlay *{-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none!important;-webkit-tap-highlight-color:transparent}
    .rolitas-view-once-overlay.is-protected-blackout{background:#000!important}
    .rolitas-view-once-overlay.is-protected-blackout *{visibility:hidden!important}
    @media print{.rolitas-view-once-overlay{display:none!important}}
    .rolitas-view-once-media-host{display:flex;align-items:center;justify-content:center;width:100%;height:100%;min-height:0}
    .rolitas-view-once-overlay .rolitas-once-media{display:block;width:auto;height:auto;max-width:min(94vw,1100px);max-height:calc(100dvh - 150px);object-fit:contain;border-radius:16px;background:#100d13;box-shadow:0 18px 65px rgba(0,0,0,.48);-webkit-user-drag:none;user-select:none;-webkit-user-select:none}
    .rolitas-view-once-overlay video{width:min(94vw,900px);max-height:calc(100dvh - 150px);background:#000}
    .rolitas-view-once-close{position:absolute;top:16px;right:17px;z-index:2;display:grid;place-items:center;width:44px;height:44px;border:1px solid rgba(255,255,255,.13);border-radius:50%;background:rgba(255,255,255,.12);color:#fff;font-size:28px;line-height:1;cursor:pointer;backdrop-filter:blur(12px)}
    .rolitas-view-once-close:hover{background:rgba(255,255,255,.22)}
    .rolitas-view-once-caption{margin:0;font-size:11px;line-height:1.4;color:rgba(255,255,255,.66);text-align:center}
    .chat-view-once-card{display:flex!important;align-items:center!important;gap:12px!important;width:min(100%,290px)!important;min-height:68px!important;margin:5px 0!important;padding:12px 14px!important;box-sizing:border-box!important;border:1px solid rgba(190,115,164,.34)!important;border-radius:16px!important;background:linear-gradient(135deg,#fff8fc 0%,#f7eaf3 100%)!important;color:#65465c!important;text-align:left!important;cursor:pointer!important;box-shadow:0 5px 16px rgba(105,53,84,.09)!important;transition:transform .16s ease,box-shadow .16s ease!important}
    .chat-view-once-card:hover{transform:translateY(-1px)!important;box-shadow:0 8px 20px rgba(105,53,84,.14)!important}
    .chat-view-once-card:active{transform:scale(.985)!important}
    .chat-view-once-card:disabled{opacity:.65!important;cursor:default!important;transform:none!important}
    .chat-view-once-icon{display:grid!important;place-items:center!important;width:44px!important;height:44px!important;flex:0 0 44px!important;border-radius:14px!important;background:linear-gradient(145deg,#c66aa2,#87518e)!important;color:#fff!important;font-size:22px!important;font-weight:800!important;box-shadow:0 4px 10px rgba(135,81,142,.2)!important}
    .chat-view-once-copy{display:flex!important;min-width:0!important;flex:1!important;flex-direction:column!important;gap:4px!important}
    .chat-view-once-copy strong{font-size:12px!important;font-weight:800!important;color:#68435d!important;line-height:1.25!important}
    .chat-view-once-copy small{font-size:10px!important;line-height:1.35!important;color:#98768d!important;opacity:1!important}
    body.rolitas-view-once-open{overflow:hidden!important}
    @media(max-width:520px){.rolitas-view-once-overlay{padding:58px 10px 22px}.rolitas-view-once-overlay .rolitas-once-media{max-width:96vw;max-height:calc(100dvh - 132px);border-radius:10px}.rolitas-view-once-overlay video{width:96vw;max-height:calc(100dvh - 132px)}}
  `;
  document.head.appendChild(style);

  viewOnceOverlay = document.createElement("div");
  viewOnceOverlay.className = "rolitas-view-once-overlay";
  viewOnceOverlay.hidden = true;
  viewOnceOverlay.setAttribute("role", "dialog");
  viewOnceOverlay.setAttribute("aria-modal", "true");
  viewOnceOverlay.setAttribute("aria-label", "Contenido de una sola visualización");

  const close = document.createElement("button");
  close.type = "button";
  close.className = "rolitas-view-once-close";
  close.textContent = "×";
  close.setAttribute("aria-label", "Cerrar contenido");

  const caption = document.createElement("p");
  caption.className = "rolitas-view-once-caption";
  caption.textContent = "Visualización única · Se cerrará al salir.";

  const mediaHost = document.createElement("div");
  mediaHost.className = "rolitas-view-once-media-host";

  const closeViewer = () => {
    const media = mediaHost.querySelector("video, img");
    const activeObjectUrl = media?.src || "";
    const video = mediaHost.querySelector("video");
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    mediaHost.replaceChildren();
    if (activeObjectUrl.startsWith("blob:")) {
      URL.revokeObjectURL(activeObjectUrl);
      for (const [path, cachedUrl] of privateMediaUrlCache.entries()) {
        if (cachedUrl === activeObjectUrl) privateMediaUrlCache.delete(path);
      }
    }
    viewOnceOverlay.hidden = true;
    document.body.classList.remove("rolitas-view-once-open");
  };

  close.addEventListener("click", closeViewer);

  // Protección reforzada de mejor esfuerzo para contenido de visualización única.
  // IMPORTANTE: una web no puede interceptar todos los atajos del SO ni las
  // capturas nativas; estos eventos solo cubren los casos que el navegador expone.
  const protectVisibleContent = (reason = "focus-lost") => {
    if (!viewOnceOverlay || viewOnceOverlay.hidden) return;
    // Cubrir primero el contenido y después destruir el recurso del visor.
    // Esto reduce la ventana en la que la imagen podría seguir visible.
    viewOnceOverlay.classList.add("is-protected-blackout");
    const media = mediaHost.querySelector("img,video");
    if (media) {
      media.style.visibility = "hidden";
      media.removeAttribute("src");
      if (media.tagName === "VIDEO") { try { media.pause(); media.load(); } catch (_) {} }
    }
    closeViewer();
    viewOnceOverlay.classList.remove("is-protected-blackout");
    // Evento interno opcional para auditoría/telemetría local; no contiene la foto.
    window.dispatchEvent(new CustomEvent("rolitas:view-once-protected", { detail: { reason } }));
  };

  const isViewOnceOpen = () => Boolean(viewOnceOverlay && !viewOnceOverlay.hidden);
  const handleCaptureShortcut = (event) => {
    if (!isViewOnceOpen()) return;
    const key = String(event.key || "").toLowerCase();
    const code = String(event.code || "").toLowerCase();
    const printScreen = key === "printscreen" || code === "printscreen";
    // Atajos conocidos en Windows/macOS/Linux. Muchos son interceptados por
    // el sistema antes de llegar a la página, por lo que esto no es garantía.
    const modifier = event.metaKey || event.ctrlKey;
    const macScreenshot = event.metaKey && event.shiftKey && ["3", "4", "5"].includes(key);
    const snippingShortcut = event.metaKey && event.shiftKey && key === "s";
    const browserDevTools = key === "f12" || (event.ctrlKey && event.shiftKey && ["i", "j", "c"].includes(key));
    const copyShortcut = modifier && key === "c";
    if (printScreen || macScreenshot || snippingShortcut || browserDevTools || copyShortcut) {
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      protectVisibleContent(printScreen ? "print-screen" : "capture-or-inspection-shortcut");
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) protectVisibleContent("document-hidden");
  }, true);
  window.addEventListener("blur", () => protectVisibleContent("window-blur"), true);
  window.addEventListener("pagehide", () => protectVisibleContent("pagehide"), true);
  window.addEventListener("beforeunload", () => protectVisibleContent("beforeunload"), true);
  document.addEventListener("freeze", () => protectVisibleContent("page-freeze"), true);
  document.addEventListener("webkitfullscreenchange", () => {
    if (!document.webkitFullscreenElement) protectVisibleContent("fullscreen-exit");
  }, true);
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement) protectVisibleContent("fullscreen-exit");
  }, true);
  window.addEventListener("beforeprint", () => protectVisibleContent("print-dialog"), true);
  document.addEventListener("keydown", handleCaptureShortcut, true);
  document.addEventListener("keyup", handleCaptureShortcut, true);
  ["contextmenu", "dragstart", "copy", "cut", "selectstart"].forEach((eventName) => {
    viewOnceOverlay.addEventListener(eventName, (event) => {
      event.preventDefault();
      event.stopPropagation();
    }, true);
  });
  viewOnceOverlay.addEventListener("touchstart", (event) => {
    // No permite mantener pulsada/arrastrar la foto para invocar acciones del navegador.
    if (event.touches && event.touches.length > 1) event.preventDefault();
  }, { passive: false, capture: true });
  viewOnceOverlay.addEventListener("gesturestart", (event) => event.preventDefault(), { passive: false });

  viewOnceOverlay.append(close, mediaHost, caption);
  document.body.appendChild(viewOnceOverlay);
  viewOnceOverlay._show = ({ url, type, name }) => {
    mediaHost.replaceChildren();
    let media;
    if (type.startsWith("video/")) {
      media = document.createElement("video");
      media.controls = true;
      media.autoplay = true;
      media.playsInline = true;
      media.setAttribute("controlsList", "nodownload noplaybackrate");
      media.addEventListener("ended", closeViewer, { once: true });
    } else {
      media = document.createElement("img");
      media.alt = name || "Foto de una sola visualización";
    }
    media.className = "rolitas-once-media";
    media.src = url;
    mediaHost.appendChild(media);
    viewOnceOverlay.hidden = false;
    document.body.classList.add("rolitas-view-once-open");
    close.focus();
    if (type.startsWith("video/")) {
      media.play().catch(() => {
        caption.textContent = "Pulsa reproducir para ver el video. Al terminar se cerrará.";
      });
    }
  };
  viewOnceOverlay._close = closeViewer;
  return viewOnceOverlay;
}

// Evita aperturas simultáneas desde varios clics de la misma pestaña.
const viewOnceOpening = new Set();

async function consumeViewOnceMessage(messageId, attachment, senderUid) {
  if (!currentUser || !messageId || !attachment?.viewOnce) return false;

  // El remitente conserva acceso a su copia. El límite de una apertura
  // se aplica individualmente a la cuenta destinataria.
  if (senderUid === currentUser.uid) return true;

  const messageRef = doc(messagesRef, messageId);

  // La decisión se toma leyendo el estado REAL del servidor dentro de una
  // transacción. Dos pestañas/dispositivos no pueden consumirlo dos veces.
  return await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(messageRef);
    if (!snapshot.exists()) return false;

    const data = snapshot.data();
    const storedAttachment = data.attachment || {};

    // Verificar que sigue siendo el mismo mensaje de visualización única
    // y que la persona autenticada no es quien lo envió.
    if (
      data.senderUid !== senderUid ||
      data.senderUid === currentUser.uid ||
      storedAttachment.viewOnce !== true ||
      !storedAttachment.storagePath ||
      storedAttachment.storagePath !== attachment.storagePath
    ) return false;

    const viewedBy = storedAttachment.viewedBy || {};
    if (Object.prototype.hasOwnProperty.call(viewedBy, currentUser.uid)) {
      return false;
    }

    transaction.update(messageRef, {
      [`attachment.viewedBy.${currentUser.uid}`]: serverTimestamp()
    });

    return true;
  });
}

async function openViewOnceAttachment(messageId, attachment, senderUid) {
  if (!attachment?.storagePath || !currentUser || !messageId) return;

  const isSender = senderUid === currentUser.uid;
  const alreadyViewed = Boolean(attachment.viewedBy?.[currentUser.uid]);

  if (!isSender && alreadyViewed) {
    if (sendError) sendError.textContent = "Este contenido ya fue abierto.";
    return;
  }

  if (viewOnceOpening.has(messageId)) return;
  viewOnceOpening.add(messageId);

  const card = messagesBox?.querySelector(
    `[data-message-id="${CSS.escape(messageId)}"] .chat-view-once-card`
  );
  if (card) {
    card.disabled = true;
    card.setAttribute("aria-busy", "true");
  }

  try {
    if (!isSender) {
      const consumed = await consumeViewOnceMessage(messageId, attachment, senderUid);
      if (!consumed) {
        if (sendError) sendError.textContent = "Este contenido ya fue abierto o no está disponible.";
        // No se muestra el contenido si Firestore no confirma el consumo.
        return;
      }
    }

    // Descargar con la sesión autenticada y las reglas privadas de Storage.
    const privateUrl = await getPrivateChatMediaUrl(attachment.storagePath);
    ensureViewOnceViewer()._show({
      url: privateUrl,
      type: attachment.contentType || "",
      name: attachment.name || "Contenido"
    });
  } catch (error) {
    console.error("No se pudo abrir el contenido de una sola visualización:", error);
    if (sendError) {
      sendError.textContent = error?.code === "permission-denied"
        ? "Firebase bloqueó el registro de visualización. Revisa las reglas de Firestore."
        : String(error?.code || "").startsWith("storage/")
          ? describeStorageError(error)
          : `No se pudo confirmar la apertura: ${error?.message || "error desconocido"}. Por seguridad, el contenido no se mostrará.`;
    }
  } finally {
    viewOnceOpening.delete(messageId);
    if (card && card.isConnected) {
      // Para el destinatario se mantiene bloqueado tras el intento exitoso.
      // Si falló la transacción, se habilita para permitir reintentar.
      const latest = lastRenderedDocs.find((entry) => entry.id === messageId)?.data();
      const consumed = Boolean(latest?.attachment?.viewedBy?.[currentUser?.uid]);
      card.disabled = !isSender && (consumed || alreadyViewed);
      card.removeAttribute("aria-busy");
    }
  }
}

function createAttachmentElement(attachment, messageId, senderUid) {
  const wrapper = document.createElement("div");
  wrapper.className = "chat-attachment";

  const storagePath = attachment?.storagePath || "";
  const type = attachment?.contentType || "";
  const name = attachment?.name || "Archivo adjunto";
  const isImageOrVideo = type.startsWith("image/") || type.startsWith("video/");

  // Los mensajes antiguos que solo guardan una URL/token requieren migración.
  if (!storagePath || !storagePath.startsWith("chat-media/")) {
    const unavailable = document.createElement("span");
    unavailable.className = "chat-attachment-name";
    unavailable.textContent = "Archivo antiguo: requiere migración privada.";
    wrapper.appendChild(unavailable);
    return wrapper;
  }

  if (attachment?.viewOnce && isImageOrVideo) {
    ensureViewOnceViewer();
    const isSender = senderUid === currentUser?.uid;
    const viewed = Boolean(attachment.viewedBy?.[currentUser?.uid]);
    const card = document.createElement("button");
    card.type = "button";
    card.className = "chat-view-once-card";
    card.disabled = !isSender && viewed;

    const icon = document.createElement("span");
    icon.className = "chat-view-once-icon";
    icon.textContent = "1";

    const copy = document.createElement("span");
    copy.className = "chat-view-once-copy";

    const heading = document.createElement("strong");
    heading.textContent = type.startsWith("video/")
      ? "Video · Ver una vez"
      : "Foto · Ver una vez";

    const sub = document.createElement("small");
    sub.textContent = viewed && !isSender
      ? "Ya abriste este contenido"
      : isSender
        ? (Object.keys(attachment.viewedBy || {}).length ? "Abierta" : "Enviada · Ver contenido")
        : "Pulsa para abrir · Solo una vez";

    copy.append(heading, sub);
    card.append(icon, copy);
    if (!viewed || isSender) {
      card.addEventListener("click", () =>
        openViewOnceAttachment(messageId, attachment, senderUid)
      );
    }
    wrapper.appendChild(card);
    return wrapper;
  }

  const loading = document.createElement("span");
  loading.className = "chat-attachment-name";
  loading.textContent = "Cargando archivo privado…";
  wrapper.appendChild(loading);

  getPrivateChatMediaUrl(storagePath).then(privateUrl => {
    if (!wrapper.isConnected) return;
    wrapper.replaceChildren();

    if (type.startsWith("image/")) {
      const image = document.createElement("img");
      image.src = privateUrl;
      image.alt = name;
      image.loading = "lazy";
      image.tabIndex = 0;
      image.setAttribute("role", "button");
      image.setAttribute("aria-label", `Ampliar imagen: ${name}`);
      const openImage = () => ensureImageViewer()._showImage(privateUrl, name);
      image.addEventListener("click", openImage);
      image.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openImage();
        }
      });
      wrapper.appendChild(image);

    } else if (type.startsWith("video/")) {
      const video = document.createElement("video");
      video.src = privateUrl;
      video.controls = true;
      video.preload = "metadata";
      video.playsInline = true;
      video.setAttribute("controlsList", "nodownload");
      wrapper.appendChild(video);

    } else {
      const fileRow = document.createElement("div");
      fileRow.className = "chat-attachment-file";
      const link = document.createElement("a");
      link.href = privateUrl;
      link.download = name;
      link.textContent = `📎 ${name}`;
      const details = document.createElement("span");
      details.className = "chat-attachment-name";
      details.textContent = formatFileSize(Number(attachment?.size || 0));
      fileRow.append(link, details);
      wrapper.appendChild(fileRow);
    }
  }).catch(error => {
    console.error("No se pudo descargar el archivo privado:", {
      code: error?.code || "sin-codigo",
      message: error?.message || String(error),
      storagePath
    });
    if (!wrapper.isConnected) return;
    const unavailable = document.createElement("span");
    unavailable.className = "chat-attachment-name";
    unavailable.textContent = describeStorageError(error);
    wrapper.replaceChildren(unavailable);
  });

  return wrapper;
}


/* ==========================================

   4. ESTADO DEL CHAT

========================================== */

let currentUser = null;

async function notifyPeerAboutMessage(messageData, messageId) {
  try {
    if (!currentUser || !isAllowedChatUser(currentUser)) return;

    const idToken = await getIdToken(currentUser);
    const response = await fetch("/.netlify/functions/send-push", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${idToken}`
      },
      body: JSON.stringify({
        messageId,
        text: String(
          messageData.text ||
          (messageData.attachment?.name
            ? `📎 ${messageData.attachment.name}`
            : "Te ha enviado un mensaje.")
        ).slice(0, 180),
        senderName: String(
          messageData.senderName || getOwnVisibleName()
        ).slice(0, 60)
      })
    });

    // Leer como texto para conservar el error real incluso si Netlify
    // devuelve una página HTML o una respuesta que no sea JSON.
    const responseBody = await response.text();
    let result = {};

    try {
      result = responseBody ? JSON.parse(responseBody) : {};
    } catch {
      result = { raw: responseBody.slice(0, 1200) };
    }

    if (!response.ok) {
      console.error("[PUSH ERROR]", {
        status: response.status,
        statusText: response.statusText,
        body: result,
        functionUrl: "/.netlify/functions/send-push"
      });
      return;
    }

    console.info("[PUSH RESULTADO COMPLETO]", {
  status: response.status,
  messageId,
  sent: result.sent,
  failed: result.failed,
  message: result.message,
  respuestaServidor: result
});

  } catch (error) {
    // Un fallo de push nunca debe impedir el envío ni la visualización
    // normal de los mensajes del chat.
    console.error("[PUSH NETWORK ERROR]", {
      messageId,
      errorCode: error?.code || null,
      errorMessage: error?.message || String(error)
    });
  }
}


let stopMessagesListener = null;

let stopCapsuleListener = null;

let stopPresenceListener = null;

let stopConnectionListener = null;

let presenceRefreshInterval = null;

let peerPresence = null;
let stopOwnProfileListener = null;
let stopPeerProfileListener = null;
let ownProfile = null;
let peerProfile = null;
let selectedProfilePhoto = null;
let removeProfilePhoto = false;
const DEFAULT_PROFILE_PHOTO = "img/foto.jpg";

function installChatProfileStyles() {
  if (document.getElementById("rolitas-chat-profile-styles")) return;
  const style = document.createElement("style");
  style.id = "rolitas-chat-profile-styles";
  style.textContent = `
    .rolitas-chat-topbar{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;padding:12px 14px!important;min-height:66px;box-sizing:border-box;border-bottom:1px solid rgba(160,115,145,.16)}
    .rolitas-chat-person{display:flex;align-items:center;gap:11px;min-width:0;flex:1}
    .rolitas-chat-avatar{width:42px;height:42px;flex:0 0 42px;border-radius:50%;object-fit:cover;background:#f0e1eb;border:1px solid rgba(173,86,137,.22)}
    .rolitas-chat-person-meta{display:flex;flex-direction:column;align-items:flex-start;gap:0!important;min-width:0}
    .rolitas-chat-person-meta strong{display:block;margin:0!important;padding:0!important;font-size:13.5px;font-weight:750;line-height:1.15;color:#493747;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .rolitas-chat-person-meta #chat-status{display:inline-flex!important;align-items:center;margin:3px 0 0!important;padding:0!important;min-height:0!important;font-size:11px;line-height:1.15}
    #chat-messages .chat-bubble{font-size:11.5px}
    #chat-messages .chat-bubble:not(:has(.chat-attachment,.chat-game-invite,.chat-jam-invite)){padding-top:calc(var(--chat-bubble-padding-y, 10px) - 2px);padding-bottom:calc(var(--chat-bubble-padding-y, 10px) - 2px)}
    .rolitas-chat-topbar .chat-logout{width:34px;height:34px;min-width:34px;border:0;border-radius:50%;background:#f8edf3;color:#a65383;display:grid;place-items:center}
    .rolitas-chat-topbar .chat-logout[hidden]{display:none!important}
    .rolitas-profile-onboarding{padding:24px 18px 28px;text-align:center;min-height:260px;box-sizing:border-box}
    .rolitas-profile-onboarding[hidden]{display:none!important}
    .rolitas-onboarding-avatar{position:relative;width:82px;height:82px;margin:8px auto 15px}
    .rolitas-onboarding-avatar img{width:100%;height:100%;object-fit:cover;border-radius:50%;border:3px solid #f0d9e7;box-shadow:0 5px 18px rgba(130,70,105,.14)}
    .rolitas-onboarding-avatar span{position:absolute;right:0;bottom:0;width:27px;height:27px;display:grid;place-items:center;border:2px solid #fff;border-radius:50%;background:#a94f85;color:#fff;font-size:11px}
    .rolitas-profile-onboarding h3{margin:0 0 7px;color:#493747;font-size:17px}
    .rolitas-profile-onboarding>p{max-width:270px;margin:0 auto 18px;color:#90788a;font-size:12px;line-height:1.5}
    .rolitas-profile-onboarding .rolitas-profile-form{text-align:left}
    #rolitas-onboarding-save{min-height:44px;margin-top:7px;border:0;border-radius:12px;background:linear-gradient(135deg,#c9679f,#95528f);color:#fff;font-size:12px;font-weight:800;cursor:pointer}
    #rolitas-onboarding-save:disabled{opacity:.6;cursor:wait}
    #rolitas-onboarding-feedback{min-height:15px;margin:0;text-align:center;font-size:11px;color:#8d5478}
    .rolitas-profile-settings{margin:4px 0 18px;padding:13px 14px;border:1px solid rgba(191,126,164,.22);border-radius:17px;background:var(--profile-card-bg,linear-gradient(145deg,#fffafd,#f6edf4));box-shadow:0 5px 16px rgba(70,38,61,.045);color:var(--profile-text,#513b4c)}
    .rolitas-profile-settings-heading{display:flex;align-items:center;gap:12px;margin:0!important}
    .rolitas-profile-preview{position:relative;width:52px;height:52px;flex:0 0 52px}
    .rolitas-profile-preview img{width:100%;height:100%;border-radius:50%;object-fit:cover;border:2px solid var(--profile-avatar-border,#fff);box-shadow:0 2px 10px #9b668333}
    .rolitas-profile-edit-icon{position:absolute;right:-2px;bottom:-2px;width:21px;height:21px;border-radius:50%;display:grid;place-items:center;background:#a94f85;color:#fff;font-size:10px;border:2px solid var(--profile-avatar-border,#fff)}
    .rolitas-profile-settings h3{margin:0 0 4px;font-size:14px;color:var(--profile-heading,#513b4c)}
    .rolitas-profile-settings p{margin:0;font-size:11px;color:var(--profile-muted,#90788a)}
    .rolitas-profile-edit-row{display:flex;align-items:center;gap:10px;min-width:0;flex:1}
    .rolitas-profile-edit-copy{min-width:0;flex:1}
    .rolitas-profile-edit-button{flex:0 0 auto;min-height:35px;padding:0 14px;border:1px solid rgba(174,82,137,.35);border-radius:11px;background:rgba(181,87,145,.10);color:var(--profile-action,#a34e80);font-size:11px;font-weight:800;cursor:pointer}
    .rolitas-profile-edit-button:active{transform:scale(.97)}
    .rolitas-profile-form{display:flex;flex-direction:column;gap:8px;width:100%;max-width:100%;box-sizing:border-box}
    .rolitas-profile-form>label:not(.rolitas-profile-photo-label){font-size:11px;font-weight:700;color:var(--profile-muted,#76576d);margin-top:5px}
    .rolitas-profile-form input[type=text]{width:100%;box-sizing:border-box;min-height:43px;padding:10px 12px;border:1px solid var(--profile-input-border,#ead4e1);border-radius:11px;background:var(--profile-input-bg,#fff);color:var(--profile-text,#493747);font:inherit;font-size:13px;outline:none}
    .rolitas-profile-form input[type=text]:focus{border-color:#c77ca5;box-shadow:0 0 0 3px #c77ca51c}
    .rolitas-profile-photo-label{display:flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:8px 12px;border:1px solid var(--profile-input-border,#e5c4d7);border-radius:11px;background:var(--profile-input-bg,#fff);color:var(--profile-action,#99527b);font-size:12px;font-weight:700;cursor:pointer}
    .rolitas-edit-photo-preview{display:flex;flex-direction:column;align-items:center;gap:7px;margin:4px 0 8px;padding:14px 10px 12px;border:1px solid var(--profile-input-border,#ead4e1);border-radius:15px;background:linear-gradient(145deg,rgba(201,103,159,.07),rgba(149,82,143,.04));text-align:center}
    .rolitas-edit-photo-preview img{display:block;width:104px;height:104px;object-fit:cover;border-radius:50%;border:3px solid var(--profile-avatar-border,#fff);box-shadow:0 5px 18px rgba(90,45,80,.18);cursor:zoom-in}
    .rolitas-edit-photo-preview img:focus-visible{outline:3px solid #c9679f;outline-offset:4px}
    .rolitas-edit-photo-preview small{font-size:10px;line-height:1.4;color:var(--profile-muted,#9a8494)}
    .rolitas-profile-hint{font-size:10px;color:var(--profile-muted,#9a8494)}
    .rolitas-profile-remove-photo{min-height:36px;padding:7px 11px;border:1px solid var(--profile-input-border,#ead4e1);border-radius:10px;background:transparent;color:var(--profile-action,#99527b);font-size:11px;font-weight:700;cursor:pointer}
    .rolitas-profile-remove-photo:active{transform:scale(.98)}
    #rolitas-profile-save{min-height:43px;margin-top:5px;border:0;border-radius:12px;background:linear-gradient(135deg,#c9679f,#95528f);color:#fff;font-size:12px;font-weight:800;cursor:pointer}
    #rolitas-profile-save:disabled{opacity:.6;cursor:wait}
    #rolitas-profile-feedback{min-height:14px;font-size:11px;color:var(--profile-muted,#8d5478)}
    .rolitas-profile-modal{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:22px;box-sizing:border-box;background:rgba(18,12,20,.58);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px)}
    .rolitas-profile-modal[hidden]{display:none!important}
    .rolitas-profile-modal-panel{position:relative;width:min(100%,370px);max-height:min(82dvh,620px);overflow:auto;padding:20px;border:1px solid var(--profile-modal-border,#ead8e4);border-radius:21px;background:var(--profile-modal-bg,#fffafd);color:var(--profile-text,#493747);box-shadow:0 22px 70px rgba(0,0,0,.25);box-sizing:border-box}
    .rolitas-profile-modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}
    .rolitas-profile-modal-head h3{margin:0;font-size:17px;color:var(--profile-heading,#513b4c)}
    .rolitas-profile-modal-close{width:32px;height:32px;border:0;border-radius:50%;background:var(--profile-close-bg,#f4e8f0);color:var(--profile-action,#99527b);font-size:22px;line-height:1;cursor:pointer}
    body[data-theme="dark"] .rolitas-profile-settings{--profile-card-bg:linear-gradient(145deg,rgba(38,27,42,.98),rgba(29,22,34,.98));--profile-text:#eee3ed;--profile-heading:#f7edf5;--profile-muted:#bca8bb;--profile-avatar-border:#4a394b;--profile-action:#e29ac5;--profile-input-bg:#211925;--profile-input-border:#59445a}
    body[data-theme="dark"] .rolitas-profile-modal-panel{--profile-modal-bg:#211925;--profile-modal-border:#59445a;--profile-text:#eee3ed;--profile-heading:#f7edf5;--profile-muted:#bca8bb;--profile-action:#e29ac5;--profile-input-bg:#170f1c;--profile-input-border:#59445a;--profile-close-bg:#3b2a3d}
    /* El módulo Mensajes conserva su apariencia clara habitual. */
    .rolitas-profile-onboarding{
      color:#493747;
      --onboarding-heading:#493747;
      --onboarding-muted:#90788a;
      --onboarding-input-bg:#fff;
      --onboarding-input-border:#ead4e1;
      --onboarding-input-text:#493747;
    }
    .rolitas-profile-onboarding h3{color:var(--onboarding-heading,#493747)}
    .rolitas-profile-onboarding>p,
    .rolitas-profile-onboarding .rolitas-profile-hint{color:var(--onboarding-muted,#90788a)}
    .rolitas-profile-onboarding input[type="text"]{
      background:var(--onboarding-input-bg,#fff);
      border-color:var(--onboarding-input-border,#ead4e1);
      color:var(--onboarding-input-text,#493747);
      color-scheme:light dark;
    }
    .rolitas-profile-onboarding input[aria-invalid="true"]{
      border-color:#d45b78!important;
      box-shadow:0 0 0 3px rgba(212,91,120,.12);
    }
    #rolitas-onboarding-feedback{color:var(--onboarding-muted,#8d5478)}
    /* Barra de escritura en su paleta clara original. */
    #chat-send-form{
      background:#fffafd;
      color:#59465a;
    }
    @media(prefers-reduced-motion:no-preference){.rolitas-chat-avatar{transition:opacity .2s ease}.rolitas-chat-avatar.is-loading{opacity:.55}}
  `;
  document.head.appendChild(style);
  setupProfileSettingsEditor();
}

let profileEditModal = null;
let profileEditButton = null;
let profileEditOriginalParent = null;
let profileEditOriginalNextSibling = null;

function closeProfileEditModal() {
  if (!profileEditModal) return;
  profileEditModal.hidden = true;
  document.body.classList.remove("rolitas-profile-modal-open");
}

function openProfileEditModal() {
  if (!profileEditModal || !profileForm) return;
  profileEditModal.hidden = false;
  document.body.classList.add("rolitas-profile-modal-open");
  setTimeout(() => profileNameInput?.focus(), 50);
}

function setupProfileSettingsEditor() {
  if (!profileForm || profileEditModal) return;
  const card = profileForm.closest(".rolitas-profile-settings");
  if (!card) return;

  const heading = card.querySelector(".rolitas-profile-settings-heading");
  if (!heading) return;

  // Compactar el bloque de Ajustes: avatar + descripción + botón Editar.
  const copy = heading.querySelector("div:last-child") || heading;
  const description = copy.querySelector("p");
  if (description) description.textContent = "Actualiza el nombre y la foto que ve la otra persona.";

  profileEditButton = document.createElement("button");
  profileEditButton.type = "button";
  profileEditButton.className = "rolitas-profile-edit-button";
  profileEditButton.textContent = "EDITAR";
  profileEditButton.addEventListener("click", openProfileEditModal);

  const row = document.createElement("div");
  row.className = "rolitas-profile-edit-row";
  while (heading.firstChild) row.appendChild(heading.firstChild);
  heading.appendChild(row);
  heading.appendChild(profileEditButton);

  profileEditModal = document.createElement("div");
  profileEditModal.className = "rolitas-profile-modal";
  profileEditModal.hidden = true;
  profileEditModal.setAttribute("role", "presentation");

  const panel = document.createElement("section");
  panel.className = "rolitas-profile-modal-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "rolitas-profile-modal-title");

  const modalHead = document.createElement("div");
  modalHead.className = "rolitas-profile-modal-head";
  const title = document.createElement("h3");
  title.id = "rolitas-profile-modal-title";
  title.textContent = "Editar perfil";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "rolitas-profile-modal-close";
  close.textContent = "×";
  close.setAttribute("aria-label", "Cerrar");
  close.addEventListener("click", closeProfileEditModal);
  modalHead.append(title, close);

  // Vista previa de la foto propia dentro del editor; tocarla la amplía en el visor.
  const photoPreview = document.createElement("div");
  photoPreview.className = "rolitas-edit-photo-preview";
  const photoPreviewImage = document.createElement("img");
  photoPreviewImage.id = "rolitas-edit-photo-preview-image";
  photoPreviewImage.alt = "Mi foto de perfil. Toca para ampliar";
  photoPreviewImage.src = profileSettingsAvatar?.currentSrc || profileSettingsAvatar?.src || DEFAULT_PROFILE_PHOTO;
  photoPreviewImage.tabIndex = 0;
  photoPreviewImage.setAttribute("role", "button");
  photoPreviewImage.setAttribute("aria-label", "Ampliar mi foto de perfil");
  const photoPreviewHint = document.createElement("small");
  photoPreviewHint.textContent = "Tu foto de perfil · Tócala para verla ampliada";
  const openOwnPhotoPreview = () => openRolitasPhotoViewer(photoPreviewImage.currentSrc || photoPreviewImage.src, "Mi foto de perfil");
  photoPreviewImage.addEventListener("click", openOwnPhotoPreview);
  photoPreviewImage.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openOwnPhotoPreview();
    }
  });
  photoPreview.append(photoPreviewImage, photoPreviewHint);
  const photoLabelForPreview = profileForm.querySelector('label[for="rolitas-profile-photo"]');
  if (photoLabelForPreview) photoLabelForPreview.insertAdjacentElement("beforebegin", photoPreview);
  else if (profilePhotoInput) profilePhotoInput.insertAdjacentElement("beforebegin", photoPreview);
  else profileForm.appendChild(photoPreview);

  // Opción explícita para quitar la foto personalizada y volver a img/foto.jpg.
  if (profilePhotoInput && !document.getElementById("rolitas-profile-remove-photo")) {
    const removePhotoButton = document.createElement("button");
    removePhotoButton.type = "button";
    removePhotoButton.id = "rolitas-profile-remove-photo";
    removePhotoButton.className = "rolitas-profile-remove-photo";
    removePhotoButton.textContent = "Quitar foto de perfil";
    removePhotoButton.addEventListener("click", () => {
      selectedProfilePhoto = null;
      removeProfilePhoto = true;
      profilePhotoInput.value = "";
      setProfilePhotoPreview(DEFAULT_PROFILE_PHOTO);
      if (profileFeedback) {
        profileFeedback.textContent = "Se usará la foto predeterminada.";
      }
    });
    const photoLabel = profileForm.querySelector('label[for="rolitas-profile-photo"]');
    if (photoLabel) photoLabel.insertAdjacentElement("afterend", removePhotoButton);
    else profilePhotoInput.insertAdjacentElement("afterend", removePhotoButton);
  }

  profileEditOriginalParent = profileForm.parentNode;
  profileEditOriginalNextSibling = profileForm.nextSibling;
  panel.append(modalHead, profileForm);
  profileEditModal.appendChild(panel);
  document.body.appendChild(profileEditModal);

  profileEditModal.addEventListener("click", event => {
    if (event.target === profileEditModal) closeProfileEditModal();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && profileEditModal && !profileEditModal.hidden) {
      closeProfileEditModal();
    }
  });
}

async function setProfilePhotoPreview(photoPathOrLocalUrl) {
  const editorPreview = document.getElementById("rolitas-edit-photo-preview-image");
  const targets = [profileSettingsAvatar, editorPreview].filter(Boolean);
  if (!photoPathOrLocalUrl) {
    for (const img of targets) img.src = DEFAULT_PROFILE_PHOTO;
    return;
  }
  if (/^(blob:|data:|https?:)/i.test(photoPathOrLocalUrl)) {
    // Solo para previsualización local o imagen predeterminada; no se persiste.
    for (const img of targets) img.src = photoPathOrLocalUrl;
    return;
  }
  try {
    const privateUrl = await getPrivateProfileMediaUrl(photoPathOrLocalUrl);
    for (const img of targets) img.src = privateUrl;
  } catch (error) {
    console.error("No se pudo cargar el avatar privado:", error);
    for (const img of targets) img.src = DEFAULT_PROFILE_PHOTO;
  }
}

/* Visor de fotos dentro de la misma página (sin abrir pestañas nuevas). */
function openRolitasPhotoViewer(url, alt = "Foto de perfil") {
  if (!url) return;
  let viewer = document.getElementById("rolitas-photo-viewer");
  if (!viewer) {
    viewer = document.createElement("div");
    viewer.id = "rolitas-photo-viewer";
    viewer.className = "rolitas-photo-viewer";
    viewer.hidden = true;
    viewer.innerHTML = `
      <button type="button" class="rolitas-photo-viewer-close" aria-label="Cerrar">×</button>
      <img class="rolitas-photo-viewer-image" alt="Foto de perfil ampliada">
    `;
    document.body.appendChild(viewer);
    viewer.querySelector(".rolitas-photo-viewer-close").addEventListener("click", () => {
      viewer.hidden = true;
      document.body.classList.remove("rolitas-photo-viewer-open");
    });
    viewer.addEventListener("click", event => {
      if (event.target === viewer) {
        viewer.hidden = true;
        document.body.classList.remove("rolitas-photo-viewer-open");
      }
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !viewer.hidden) {
        viewer.hidden = true;
        document.body.classList.remove("rolitas-photo-viewer-open");
      }
    });
    const style = document.createElement("style");
    style.id = "rolitas-photo-viewer-styles";
    style.textContent = `
      .rolitas-photo-viewer{
        position:fixed;inset:0;z-index:110000;display:grid;place-items:center;
        width:100%;height:100%;height:100dvh;box-sizing:border-box;overflow:auto;
        padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right))
          max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));
        background:rgba(8,5,12,.90);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);
        overscroll-behavior:contain;-webkit-overflow-scrolling:touch;
      }
      .rolitas-photo-viewer[hidden]{display:none!important}
      .rolitas-photo-viewer-image{
        display:block;width:auto;height:auto;max-width:min(90vw,560px);
        max-height:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 48px);
        object-fit:contain;object-position:center;border-radius:18px;
        box-shadow:0 18px 60px rgba(0,0,0,.4);
        -webkit-user-select:none;user-select:none;-webkit-user-drag:none;touch-action:pinch-zoom;
      }
      .rolitas-photo-viewer-close{
        position:absolute;top:max(16px,env(safe-area-inset-top));right:max(16px,env(safe-area-inset-right));
        z-index:2;display:grid;place-items:center;width:44px;height:44px;min-width:44px;min-height:44px;
        border:1px solid rgba(255,255,255,.25);border-radius:50%;background:rgba(255,255,255,.14);
        color:#fff;font-size:29px;line-height:1;cursor:pointer;touch-action:manipulation;
        -webkit-appearance:none;appearance:none;
      }
      body.rolitas-photo-viewer-open{overflow:hidden;overscroll-behavior:none}
      @supports not (height:100dvh){
        .rolitas-photo-viewer{height:100vh}
        .rolitas-photo-viewer-image{max-height:calc(100vh - 64px)}
      }
      @media(prefers-reduced-motion:reduce){
        .rolitas-photo-viewer,.rolitas-photo-viewer *{animation:none!important;transition:none!important}
      }
    `;
    document.head.appendChild(style);
  }
  const image = viewer.querySelector(".rolitas-photo-viewer-image");
  image.src = url;
  image.alt = alt;
  viewer.hidden = false;
  document.body.classList.add("rolitas-photo-viewer-open");
} 

if (profileSettingsAvatar) {
  profileSettingsAvatar.style.cursor = "zoom-in";
  profileSettingsAvatar.setAttribute("role", "button");
  profileSettingsAvatar.setAttribute("tabindex", "0");
  profileSettingsAvatar.setAttribute("aria-label", "Ampliar mi foto de perfil");
  profileSettingsAvatar.addEventListener("click", () =>
    openRolitasPhotoViewer(profileSettingsAvatar.currentSrc || profileSettingsAvatar.src, "Mi foto de perfil")
  );
  profileSettingsAvatar.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      profileSettingsAvatar.click();
    }
  });
}


// Apodo privado sincronizado en Firestore por cuenta y por contacto.
// Cada usuario solo puede leer/escribir su propio documento privado.
// localStorage se conserva como caché y para migrar apodos antiguos.
let peerNickname = "";
let stopPeerNicknameListener = null;
let peerNicknameSaveInProgress = false;

function getPeerNicknameStorageKey() {
  if (!currentUser?.uid) return "";
  const peerUid = Object.keys(CHAT_ALLOWED_USERS).find(uid => uid !== currentUser.uid);
  return peerUid ? `rolitas_peer_nickname_${currentUser.uid}_${peerUid}` : "";
}

function getPeerNicknameDocumentRef(user = currentUser) {
  if (!user?.uid || !isAllowedChatUser(user)) return null;
  const peerUid = Object.keys(CHAT_ALLOWED_USERS).find(uid => uid !== user.uid);
  if (!peerUid) return null;
  return doc(db, "privateSettings", user.uid, "peerNicknames", peerUid);
}

function loadPeerNickname() {
  const key = getPeerNicknameStorageKey();
  if (!key) return "";
  try {
    return (localStorage.getItem(key) || "").trim().slice(0, 35);
  } catch (error) {
    console.warn("No se pudo leer la caché local del apodo:", error);
    return "";
  }
}

function cachePeerNickname(value) {
  const key = getPeerNicknameStorageKey();
  if (!key) return;
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch (error) {
    // La nube es el almacenamiento principal; la caché local es opcional.
    console.warn("No se pudo actualizar la caché local del apodo:", error);
  }
}

function startPeerNicknameSync(user, peerUid) {
  if (stopPeerNicknameListener) stopPeerNicknameListener();
  stopPeerNicknameListener = null;
  if (!user || !peerUid || !isAllowedChatUser(user)) return;

  const nicknameRef = getPeerNicknameDocumentRef(user);
  if (!nicknameRef) return;

  // La caché local se muestra de inmediato mientras llega el estado de Firestore.
  peerNickname = loadPeerNickname();
  renderChatPeerProfile();

  stopPeerNicknameListener = onSnapshot(nicknameRef, async snapshot => {
    if (currentUser?.uid !== user.uid) return;

    if (snapshot.exists()) {
      const cloudValue = String(snapshot.data()?.nickname || "").trim().replace(/\s+/g, " ").slice(0, 35);
      peerNickname = cloudValue;
      cachePeerNickname(cloudValue);
      renderChatPeerProfile();
      return;
    }

    // Migración única: conserva en la nube los apodos creados con la versión anterior.
    const legacyValue = loadPeerNickname();
    if (legacyValue) {
      try {
        await setDoc(nicknameRef, {
          nickname: legacyValue,
          updatedAt: serverTimestamp()
        }, { merge: true });
      } catch (error) {
        console.error("No se pudo migrar el apodo local a Firestore:", error);
      }
    } else {
      peerNickname = "";
      renderChatPeerProfile();
    }
  }, error => {
    console.error("No se pudo sincronizar el apodo privado:", error);
    // Si la nube falla temporalmente, se conserva el valor local visible.
    peerNickname = loadPeerNickname();
    renderChatPeerProfile();
  });
}

function getPeerVisibleName() {
  return peerNickname || peerProfile?.displayName || "Contacto";
}

function getOwnVisibleName() {
  return ownProfile?.displayName || currentUser?.displayName || currentUser?.email?.split("@")[0] || "Mi persona";
}

function ensurePeerProfileModal() {
  if (document.getElementById("rolitas-peer-profile-modal")) return;

  const modal = document.createElement("div");
  modal.id = "rolitas-peer-profile-modal";
  modal.className = "rolitas-peer-profile-modal";
  modal.hidden = true;
  modal.innerHTML = `
    <div class="rolitas-peer-profile-backdrop" data-peer-modal-close></div>
    <section class="rolitas-peer-profile-card" role="dialog" aria-modal="true" aria-labelledby="rolitas-peer-profile-title">
      <button type="button" class="rolitas-peer-profile-close" aria-label="Cerrar" data-peer-modal-close>×</button>
      <img class="rolitas-peer-profile-large-photo" id="rolitas-peer-profile-large-photo" alt="Foto de perfil">
      <h3 id="rolitas-peer-profile-title">Perfil</h3>
      <p class="rolitas-peer-profile-description">Esta foto pertenece a la otra persona. El apodo solo lo verás tú.</p>
      <label for="rolitas-peer-nickname-input">Nombre o apodo para mostrarte</label>
      <input id="rolitas-peer-nickname-input" type="text" maxlength="35" placeholder="Ej. Mi persona favorita" autocomplete="off">
      <small>Si lo dejas vacío, aparecerá el nombre que esa persona eligió en su perfil.</small>
      <div class="rolitas-peer-profile-actions">
        <button type="button" id="rolitas-peer-nickname-clear" class="rolitas-peer-profile-secondary">Usar nombre original</button>
        <button type="button" id="rolitas-peer-nickname-save" class="rolitas-peer-profile-primary">Guardar</button>
      </div>
      <p id="rolitas-peer-nickname-feedback" role="status" aria-live="polite"></p>
    </section>`;
  document.body.appendChild(modal);

  const close = () => {
    modal.hidden = true;
    document.body.classList.remove("rolitas-peer-modal-open");
  };
  modal.querySelectorAll("[data-peer-modal-close]").forEach(button => {
    button.addEventListener("click", close);
  });
  modal.addEventListener("click", event => {
    if (event.target === modal) close();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !modal.hidden) close();
  });

  const save = async () => {
    const nicknameRef = getPeerNicknameDocumentRef();
    if (!nicknameRef || peerNicknameSaveInProgress) return;
    const input = document.getElementById("rolitas-peer-nickname-input");
    const feedback = document.getElementById("rolitas-peer-nickname-feedback");
    const saveButton = document.getElementById("rolitas-peer-nickname-save");
    const clearButton = document.getElementById("rolitas-peer-nickname-clear");
    const value = String(input?.value || "").trim().replace(/\s+/g, " ").slice(0, 35);

    peerNicknameSaveInProgress = true;
    if (saveButton) saveButton.disabled = true;
    if (clearButton) clearButton.disabled = true;
    if (feedback) feedback.textContent = "Guardando en la nube...";

    try {
      await setDoc(nicknameRef, {
        nickname: value,
        updatedAt: serverTimestamp()
      }, { merge: true });

      // Solo se confirma el guardado local/UI después de que Firestore responda.
      peerNickname = value;
      cachePeerNickname(value);
      renderChatPeerProfile();
      if (feedback) feedback.textContent = value
        ? "Apodo guardado y sincronizado en tus dispositivos."
        : "Apodo eliminado. Se mostrará el nombre original.";
      window.setTimeout(close, 650);
    } catch (error) {
      console.error("No se pudo guardar el apodo en Firestore:", error);
      if (feedback) feedback.textContent = error?.code === "permission-denied"
        ? "Firebase bloqueó el guardado. Actualiza las reglas de Firestore indicadas."
        : "No se pudo sincronizar. Revisa tu conexión e inténtalo otra vez.";
    } finally {
      peerNicknameSaveInProgress = false;
      if (saveButton) saveButton.disabled = false;
      if (clearButton) clearButton.disabled = false;
    }
  };

  document.getElementById("rolitas-peer-nickname-save")?.addEventListener("click", save);
  document.getElementById("rolitas-peer-nickname-clear")?.addEventListener("click", () => {
    const input = document.getElementById("rolitas-peer-nickname-input");
    if (input) input.value = "";
    save();
  });

  const style = document.createElement("style");
  style.id = "rolitas-peer-profile-modal-styles";
  style.textContent = `
    .rolitas-peer-profile-modal{position:fixed;inset:0;z-index:10050;display:grid;place-items:center;padding:20px;box-sizing:border-box}
    .rolitas-peer-profile-modal[hidden]{display:none!important}
    .rolitas-peer-profile-backdrop{position:absolute;inset:0;background:rgba(12,8,16,.68);backdrop-filter:blur(5px)}
    .rolitas-peer-profile-card{position:relative;z-index:1;width:min(100%,330px);box-sizing:border-box;padding:24px 20px 18px;border:1px solid var(--profile-input-border,#ead4e1);border-radius:22px;background:var(--profile-card-bg,#fffafd);color:var(--profile-text,#513b4c);box-shadow:0 18px 55px rgba(0,0,0,.28);text-align:center}
    .rolitas-peer-profile-close{position:absolute;top:10px;right:12px;width:30px;height:30px;border:0;border-radius:50%;background:rgba(160,110,145,.12);color:var(--profile-text,#513b4c);font-size:23px;line-height:1;cursor:pointer}
    .rolitas-peer-profile-large-photo{display:block;width:116px;height:116px;margin:0 auto 13px;border-radius:50%;object-fit:cover;border:3px solid var(--profile-avatar-border,#fff);box-shadow:0 5px 20px rgba(80,45,70,.18);background:#eee}
    .rolitas-peer-profile-card h3{margin:0 0 6px;font-size:17px;color:var(--profile-heading,#513b4c)}
    .rolitas-peer-profile-description{margin:0 0 18px;font-size:11px;line-height:1.45;color:var(--profile-muted,#90788a)}
    .rolitas-peer-profile-card label{display:block;margin:0 0 7px;text-align:left;font-size:11px;font-weight:750;color:var(--profile-heading,#513b4c)}
    .rolitas-peer-profile-card input{display:block;width:100%;height:42px;box-sizing:border-box;padding:0 12px;border:1px solid var(--profile-input-border,#ead4e1);border-radius:11px;background:var(--profile-input-bg,#fff);color:var(--profile-text,#513b4c);font:inherit;font-size:12px;outline:none}
    .rolitas-peer-profile-card input:focus{border-color:#b45b91;box-shadow:0 0 0 3px rgba(180,91,145,.12)}
    .rolitas-peer-profile-card small{display:block;margin:7px 0 15px;text-align:left;font-size:10px;line-height:1.4;color:var(--profile-muted,#90788a)}
    .rolitas-peer-profile-actions{display:flex;gap:8px}
    .rolitas-peer-profile-actions button{flex:1;min-height:39px;padding:0 9px;border-radius:10px;font-size:10px;font-weight:800;cursor:pointer}
    .rolitas-peer-profile-secondary{border:1px solid var(--profile-input-border,#ead4e1);background:transparent;color:var(--profile-action,#99527b)}
    .rolitas-peer-profile-primary{border:0;background:linear-gradient(135deg,#c9679f,#95528f);color:#fff}
    #rolitas-peer-nickname-feedback{min-height:14px;margin:9px 0 0;font-size:10px;color:var(--profile-action,#99527b)}
    .rolitas-peer-modal-open{overflow:hidden}
    [data-theme="dark"] .rolitas-peer-profile-card{--profile-card-bg:#211824;--profile-text:#f0e5ed;--profile-heading:#fff4fb;--profile-muted:#b9a6b6;--profile-input-bg:#17111b;--profile-input-border:#493448;--profile-action:#e18abd;--profile-avatar-border:#493448}
    [data-theme="light"] .rolitas-peer-profile-card{--profile-card-bg:#fffafd;--profile-text:#513b4c;--profile-heading:#513b4c;--profile-muted:#90788a;--profile-input-bg:#fff;--profile-input-border:#ead4e1;--profile-action:#99527b;--profile-avatar-border:#fff}
    .rolitas-chat-avatar{cursor:pointer}
    .rolitas-chat-avatar:focus-visible{outline:3px solid #bd6c9e;outline-offset:3px}
  `;
  document.head.appendChild(style);
}

function openPeerProfileModal() {
  if (!peerProfile && !peerAvatar?.src) return;
  ensurePeerProfileModal();
  const modal = document.getElementById("rolitas-peer-profile-modal");
  const image = document.getElementById("rolitas-peer-profile-large-photo");
  const input = document.getElementById("rolitas-peer-nickname-input");
  const title = document.getElementById("rolitas-peer-profile-title");
  const feedback = document.getElementById("rolitas-peer-nickname-feedback");
  if (image) {
    image.src = DEFAULT_PROFILE_PHOTO;
    const modalPhotoPath = peerProfile?.photoPath;
    if (modalPhotoPath) getPrivateProfileMediaUrl(modalPhotoPath)
      .then(url => { if (image.isConnected && peerProfile?.photoPath === modalPhotoPath) image.src = url; })
      .catch(error => console.error("No se pudo cargar la foto privada:", error));
    image.alt = `Foto de ${peerProfile?.displayName || "contacto"}`;
    image.style.cursor = "zoom-in";
    image.onclick = () => openRolitasPhotoViewer(
      image.currentSrc || image.src || DEFAULT_PROFILE_PHOTO,
      `Foto de ${peerProfile?.displayName || "contacto"}`
    );
  }
  if (title) title.textContent = peerProfile?.displayName || "Perfil";
  if (input) input.value = peerNickname;
  if (feedback) feedback.textContent = "";
  modal.hidden = false;
  document.body.classList.add("rolitas-peer-modal-open");
  input?.focus();
}

function renderChatPeerProfile() {
  installChatProfileStyles();
  if (peerName) peerName.textContent = getPeerVisibleName();
  if (peerAvatar) {
    peerAvatar.src = DEFAULT_PROFILE_PHOTO;
    const peerPhotoPath = peerProfile?.photoPath;
    if (peerPhotoPath) getPrivateProfileMediaUrl(peerPhotoPath)
      .then(url => { if (peerAvatar.isConnected && peerProfile?.photoPath === peerPhotoPath) peerAvatar.src = url; })
      .catch(error => console.error("No se pudo cargar el avatar privado:", error));
    peerAvatar.alt = peerProfile?.displayName ? `Foto de ${peerProfile.displayName}` : "Foto de perfil";
  }
}

if (peerAvatar && !peerAvatar.dataset.nicknameClickBound) {
  peerAvatar.dataset.nicknameClickBound = "true";
  peerAvatar.setAttribute("role", "button");
  peerAvatar.setAttribute("tabindex", "0");
  peerAvatar.setAttribute("aria-label", "Ver foto y cambiar el nombre del contacto");
  peerAvatar.addEventListener("click", openPeerProfileModal);
  peerAvatar.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openPeerProfileModal();
    }
  });
}

function stopProfileSync() {
  if (stopOwnProfileListener) stopOwnProfileListener();
  if (stopPeerProfileListener) stopPeerProfileListener();
  if (stopPeerNicknameListener) stopPeerNicknameListener();
  stopOwnProfileListener = null;
  stopPeerProfileListener = null;
  stopPeerNicknameListener = null;
  ownProfile = null;
  peerProfile = null;
}

function startProfileSync(user) {
  // Coste de lectura deliberado: un listener de documento para el perfil propio
  // y otro para el perfil de la otra cuenta. Firestore entrega el estado inicial
  // y solo vuelve a facturar lecturas cuando esos documentos cambian.
  // Los avatares se descargan desde photoPath mediante Firebase Auth; nunca se usan URL tokenizadas.
  stopProfileSync();
  if (!user) return;
  if (room) room.hidden = true;
  installChatProfileStyles();
  const otherUid = Object.keys(CHAT_ALLOWED_USERS).find(uid => uid !== user.uid);
  peerNickname = loadPeerNickname();
  startPeerNicknameSync(user, otherUid);
  stopOwnProfileListener = onSnapshot(doc(db, "profiles", user.uid), snapshot => {
    ownProfile = snapshot.exists() ? snapshot.data() : null;
    if (ownProfile?.wallpaperPath) {
      dispatchPrivateWallpaper(ownProfile.wallpaperPath);
    } else {
      // Si el perfil no tiene ruta guardada, no conservar un fondo antiguo local.
      window.dispatchEvent(new CustomEvent("rolitas:wallpaper-cleared"));
    }
    const profileReady = Boolean(ownProfile?.displayName);
    if (room) room.hidden = !profileReady;
    if (profileOnboarding) profileOnboarding.hidden = profileReady;
    if (profileNameInput && !profileNameInput.matches(":focus")) profileNameInput.value = ownProfile?.displayName || "";
    setProfilePhotoPreview(ownProfile?.photoPath || null);
    if (profileReady) {
      if (onboardingFeedback) onboardingFeedback.textContent = "";
      if (profileFeedback) profileFeedback.textContent = "";
      renderPeerPresence();
    } else {
      if (profileOnboarding) profileOnboarding.hidden = false;
      if (profileFeedback) profileFeedback.textContent = "Puedes cambiar tu nombre o foto desde aquí cuando quieras.";
      showStatus("Configura tu perfil para comenzar");
    }
  }, error => {
    console.error("No se pudo cargar tu perfil:", error);
    if (profileFeedback) profileFeedback.textContent = "No se pudo cargar el perfil. Revisa tu conexión.";
  });
  if (otherUid) {
    stopPeerProfileListener = onSnapshot(doc(db, "profiles", otherUid), snapshot => {
      peerProfile = snapshot.exists() ? snapshot.data() : null;
      renderChatPeerProfile();
    }, error => {
      console.error("No se pudo cargar el perfil de la otra persona:", error);
      renderChatPeerProfile();
    });
  }
  renderChatPeerProfile();
}

if (profilePhotoInput) {
  profilePhotoInput.addEventListener("change", () => {
    const file = profilePhotoInput.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      if (profileFeedback) profileFeedback.textContent = "Selecciona un archivo de imagen.";
      profilePhotoInput.value = "";
      return;
    }
    selectedProfilePhoto = file;
    removeProfilePhoto = false;
    const previewUrl = URL.createObjectURL(file);
    setProfilePhotoPreview(previewUrl);
    if (profileFeedback) profileFeedback.textContent = "Foto seleccionada. Guarda los cambios para publicarla.";
  });
}

if (onboardingAvatar) {
  onboardingAvatar.style.cursor = "zoom-in";
  onboardingAvatar.addEventListener("click", () =>
    openRolitasPhotoViewer(onboardingAvatar.currentSrc || onboardingAvatar.src, "Mi foto de perfil")
  );
}

if (onboardingPhotoInput) {
  onboardingPhotoInput.addEventListener("change", () => {
    const file = onboardingPhotoInput.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      if (onboardingFeedback) onboardingFeedback.textContent = "Selecciona una imagen válida.";
      onboardingPhotoInput.value = "";
      return;
    }
    if (onboardingAvatar) {
      onboardingAvatar.src = URL.createObjectURL(file);
      onboardingAvatar.style.cursor = "zoom-in";
    }
    if (onboardingFeedback) onboardingFeedback.textContent = "Foto seleccionada.";
  });
}

if (onboardingNameInput) {
  onboardingNameInput.addEventListener("input", () => {
    if (onboardingNameInput.value.trim().length >= 2) {
      onboardingNameInput.removeAttribute("aria-invalid");
      if (onboardingFeedback) onboardingFeedback.textContent = "";
    }
  });
}

if (onboardingForm) {
  // Evita el aviso nativo del navegador ("Completa este campo").
  // La validación se muestra dentro del diseño mediante onboardingFeedback.
  onboardingForm.noValidate = true;
  if (onboardingNameInput) {
    onboardingNameInput.required = false;
    onboardingNameInput.removeAttribute("required");
    onboardingNameInput.setAttribute("aria-required", "true");
    onboardingNameInput.setAttribute("autocomplete", "name");
  }

  onboardingForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!currentUser) return;
    const displayName = String(onboardingNameInput?.value || "").trim().replace(/\s+/g, " ");
    const file = onboardingPhotoInput?.files?.[0];
    if (displayName.length < 2) {
      if (onboardingFeedback) {
        onboardingFeedback.textContent = displayName
          ? "Escribe un nombre de al menos 2 caracteres."
          : "Escribe tu nombre para continuar.";
      }
      onboardingNameInput?.setAttribute("aria-invalid", "true");
      onboardingNameInput?.focus();
      return;
    }
    onboardingNameInput?.removeAttribute("aria-invalid");
    if (onboardingFeedback) onboardingFeedback.textContent = "";
    if (file && !file.type.startsWith("image/")) {
      if (onboardingFeedback) onboardingFeedback.textContent = "Selecciona un archivo de imagen válido.";
      return;
    }
    if (onboardingSaveButton) {
      onboardingSaveButton.disabled = true;
      onboardingSaveButton.textContent = "Guardando...";
    }
    if (onboardingFeedback) onboardingFeedback.textContent = "Guardando tu perfil...";
    try {
      let photoPath = null;
      if (file) {
        const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
        const photoPathForUpload = `profiles/${currentUser.uid}/avatar.${extension}`;
        invalidatePrivateProfileMediaUrl(photoPathForUpload);
        const fileRef = storageRef(storage, photoPathForUpload);
        await uploadBytes(fileRef, file, { contentType: file.type, cacheControl: "private,no-store" });
        photoPath = photoPathForUpload;
      }
      await setDoc(doc(db, "profiles", currentUser.uid), {
        uid: currentUser.uid,
        displayName,
        photoPath,
        photoURL: null,
        updatedAt: serverTimestamp()
      }, { merge: true });
      if (onboardingFeedback) onboardingFeedback.textContent = "¡Listo! Entrando al chat...";
      if (profileNameInput) profileNameInput.value = displayName;
      if (photoPath) setProfilePhotoPreview(photoPath);
      else setProfilePhotoPreview(null);
      if (profileOnboarding) profileOnboarding.hidden = true;
      if (room) room.hidden = false;
      if (onboardingPhotoInput) onboardingPhotoInput.value = "";
    } catch (error) {
      console.error("Error creando perfil inicial:", error);
      if (onboardingFeedback) onboardingFeedback.textContent = error?.message || "No se pudo guardar. Revisa tu conexión y las reglas de Firebase.";
    } finally {
      if (onboardingSaveButton) {
        onboardingSaveButton.disabled = false;
        onboardingSaveButton.textContent = "Guardar y entrar al chat";
      }
    }
  });
}

if (profileForm) {
  profileForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!currentUser) return;
    const displayName = String(profileNameInput?.value || "").trim().replace(/\s+/g, " ");
    if (displayName.length < 2) {
      if (profileFeedback) profileFeedback.textContent = "Escribe un nombre de al menos 2 caracteres.";
      profileNameInput?.focus();
      return;
    }
    if (profileSaveButton) { profileSaveButton.disabled = true; profileSaveButton.textContent = "Guardando..."; }
    if (profileFeedback) profileFeedback.textContent = "Guardando tu perfil...";
    try {
      let photoPath = (removeProfilePhoto || !ownProfile?.photoPath)
        ? null
        : ownProfile.photoPath;
      if (selectedProfilePhoto) {
        const extension = selectedProfilePhoto.type === "image/png" ? "png" : selectedProfilePhoto.type === "image/webp" ? "webp" : "jpg";
        const photoPathForUpload = `profiles/${currentUser.uid}/avatar.${extension}`;
        invalidatePrivateProfileMediaUrl(photoPathForUpload);
        const fileRef = storageRef(storage, photoPathForUpload);
        await uploadBytes(fileRef, selectedProfilePhoto, { contentType: selectedProfilePhoto.type, cacheControl: "private,no-store" });
        photoPath = `profiles/${currentUser.uid}/avatar.${extension}`;
      }

      await setDoc(doc(db, "profiles", currentUser.uid), {
        uid: currentUser.uid, displayName, photoPath, photoURL: null, updatedAt: serverTimestamp()
      }, { merge: true });
      selectedProfilePhoto = null;
      removeProfilePhoto = false;
      if (profilePhotoInput) profilePhotoInput.value = "";
      if (profileFeedback) profileFeedback.textContent = "¡Perfil guardado! La otra persona ya puede verlo.";
      closeProfileEditModal();
    } catch (error) {
      console.error("Error guardando perfil:", error);
      if (profileFeedback) profileFeedback.textContent = error?.message || "No se pudo guardar. Revisa las reglas de Firebase.";
    } finally {
      if (profileSaveButton) { profileSaveButton.disabled = false; profileSaveButton.textContent = "Guardar perfil"; }
    }
  });
}


// Estado local de lectura y control del scroll.

let lastRenderedDocs = [];

// Historial anterior al bloque que permanece escuchándose en tiempo real.

let olderMessagesDocs = [];

let oldestLoadedMessageDoc = null;

let loadingOlderMessages = false;

let hasMoreOlderMessages = true;

let latestLiveMessagesDocs = [];

let firstMessagesSnapshot = true;

let hasReceivedServerSnapshot = false;

let readBaselineReady = false;

let pendingInitialScroll = true;

let scrollUpdateFrame = null;

// Conserva la posición del chat aunque la aplicación esté oculta.

let savedChatScrollTop = null;

let hasUserScrolledChat = false;

let chatRestoreFrame = null;

/* ==========================================

   5. ESTADOS Y PANTALLAS

========================================== */

function showStatus(message) {

  if (statusLabel) {

    statusLabel.textContent = message;

  }

}

function hideAllScreens() {

  if (chatGate) chatGate.hidden = true;

  if (loginForm) loginForm.hidden = true;

  if (registerForm) registerForm.hidden = true;

  if (room) room.hidden = true;

}

function showGate() {

  if (privateContent) privateContent.hidden = true;

  if (authScreen) authScreen.hidden = false;

  if (authLoading) authLoading.hidden = true;

  hideAllScreens();

  if (chatGate) chatGate.hidden = false;

}

function showLogin() {

  if (privateContent) privateContent.hidden = true;

  if (authScreen) authScreen.hidden = false;

  if (authLoading) authLoading.hidden = true;

  hideAllScreens();

  if (loginForm) loginForm.hidden = false;

  if (loginError) loginError.textContent = "";

}

function showRegister() {

  if (privateContent) privateContent.hidden = true;

  if (authScreen) authScreen.hidden = false;

  if (authLoading) authLoading.hidden = true;

  hideAllScreens();

  if (registerForm) registerForm.hidden = false;

  if (registerError) registerError.textContent = "";

}

function showChat() {

  hideAllScreens();

  if (authScreen) authScreen.hidden = true;

  if (privateContent) privateContent.hidden = false;

  if (room) room.hidden = !Boolean(ownProfile?.displayName);
  if (profileOnboarding) profileOnboarding.hidden = Boolean(ownProfile?.displayName);

  if (logoutButton) logoutButton.hidden = false;

  if (ownProfile?.displayName) renderPeerPresence();

}

/* ==========================================

   6. PRESENCIA: EN LÍNEA / ÚLTIMA CONEXIÓN

========================================== */

const PRESENCE_PATH = "status";

const connectedRef = rtdbRef(realtimeDb, ".info/connected");

function installPresenceStyles() {

  if (document.getElementById("rolitas-presence-styles")) return;

  const style = document.createElement("style");

  style.id = "rolitas-presence-styles";

  style.textContent = `

    #chat-status.rolitas-presence {

      display: inline-flex;

      align-items: center;

      gap: 7px;

      min-height: 0;

      margin: 0;

      padding: 0;

      color: #9b8798;

      font-size: 0.88rem;

      line-height: 1.15;

    }

    .rolitas-presence-dot {

      width: 8px;

      height: 8px;

      flex: 0 0 8px;

      display: inline-block;

      border-radius: 50%;

      background: #aaa;

      box-shadow: 0 0 0 3px rgba(160,160,160,.12);

    }

    #chat-status.is-online {

      color: #269b68;

    }

    #chat-status.is-online .rolitas-presence-dot {

      background: #2bbd7e;

      box-shadow: 0 0 0 3px rgba(43,189,126,.14);

    }

    #chat-status.is-offline .rolitas-presence-dot {

      background: #a99aa6;

      box-shadow: 0 0 0 3px rgba(169,154,166,.12);

    }

  `;

  document.head.appendChild(style);

}

function formatLastSeen(timestamp) {
  const value = Number(timestamp);
  if (!Number.isFinite(value) || value <= 0) return "Últ. vez no disponible";
  const date = new Date(value);
  const now = new Date();
  const time = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", hour12: true }).format(date);
  const sameDay = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay) return `últ. vez hoy a las ${time}`;
  if (date.toDateString() === yesterday.toDateString()) return `últ. vez ayer a las ${time}`;
  const day = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short" }).format(date);
  return `últ. vez el ${day} a las ${time}`;
}

function renderPeerPresence() {

  if (!statusLabel) return;

  installPresenceStyles();

  statusLabel.classList.add("rolitas-presence");

  statusLabel.replaceChildren();

  const dot = document.createElement("span");

  dot.className = "rolitas-presence-dot";

  dot.setAttribute("aria-hidden", "true");

  const text = document.createElement("span");

  if (!peerPresence) {

    statusLabel.classList.remove("is-online", "is-offline");

    text.textContent = "Esperando conexión de la otra persona";

  } else if (peerPresence.state === "online") {

    statusLabel.classList.remove("is-offline");

    statusLabel.classList.add("is-online");

    text.textContent = "En línea";

  } else {

    statusLabel.classList.remove("is-online");

    statusLabel.classList.add("is-offline");

    text.textContent = formatLastSeen(peerPresence.last_changed);

  }

  statusLabel.append(dot, text);

}

function stopPresenceTracking() {

  if (stopPresenceListener) {

    stopPresenceListener();

    stopPresenceListener = null;

  }

  if (stopConnectionListener) {

    stopConnectionListener();

    stopConnectionListener = null;

  }

  if (presenceRefreshInterval) {

    clearInterval(presenceRefreshInterval);

    presenceRefreshInterval = null;

  }

  peerPresence = null;

  if (statusLabel) {

    statusLabel.classList.remove("is-online", "is-offline");

  }

}

function startPresenceTracking(user) {

  stopPresenceTracking();

  const myStatusRef = rtdbRef(

    realtimeDb,

    `${PRESENCE_PATH}/${user.uid}`

  );

  // Este chat solo tiene dos cuentas autorizadas. Consultar directamente

  // el UID contrario evita confundir registros antiguos de otras cuentas.

  const otherUserUid = Object.keys(CHAT_ALLOWED_USERS).find(

    (uid) => uid !== user.uid

  );

  if (!otherUserUid) {

    peerPresence = null;

    renderPeerPresence();

    console.error("No se encontró el UID autorizado de la otra persona.");

    return;

  }

  const otherStatusRef = rtdbRef(

    realtimeDb,

    `${PRESENCE_PATH}/${otherUserUid}`

  );

  // Escuchar exclusivamente la presencia de la otra cuenta autorizada.

  stopPresenceListener = onValue(

    otherStatusRef,

    (snapshot) => {

      peerPresence = snapshot.val() || null;

      renderPeerPresence();

    },

    (error) => {

      console.error("Error leyendo presencia:", error);

      showStatus("No se pudo consultar la conexión");

    }

  );

  // Detectar conexión y desconexión del dispositivo.

  stopConnectionListener = onValue(

    connectedRef,

    async (snapshot) => {

      if (currentUser?.uid !== user.uid) return;

      if (snapshot.val() === true) {

        try {

          await onDisconnect(myStatusRef).set({

            state: "offline",

            last_changed: rtdbServerTimestamp()

          });

          await set(myStatusRef, {

            state: "online",

            last_changed: rtdbServerTimestamp()

          });

        } catch (error) {

          console.error(

            "No se pudo actualizar la presencia:",

            error

          );

          showStatus("No se pudo actualizar el estado");

        }

      }

    }

  );

  presenceRefreshInterval = setInterval(() => {

    if (peerPresence?.state !== "online") {

      renderPeerPresence();

    }

  }, 60000);

}

async function markCurrentUserOffline(user) {

  if (!user) return;

  try {

    await set(

      rtdbRef(realtimeDb, `${PRESENCE_PATH}/${user.uid}`),

      {

        state: "offline",

        last_changed: rtdbServerTimestamp()

      }

    );

  } catch (error) {

    console.warn(

      "No se pudo guardar la última conexión:",

      error

    );

  }

}

/* ==========================================

   7. NAVEGACIÓN

========================================== */

showLoginButton?.addEventListener("click", () => {

  showLogin();

});

showRegisterButton?.addEventListener("click", () => {

  showRegister();

});

backLoginButton?.addEventListener("click", () => {

  loginForm?.reset();

  showGate();

});

backRegisterButton?.addEventListener("click", () => {

  registerForm?.reset();

  showGate();

});

/* ==========================================

   8. FECHA Y HORA DE LOS MENSAJES

========================================== */

function formatMessageDate(timestamp) {

  if (!timestamp?.toDate) {

    return "Enviando...";

  }

  return new Intl.DateTimeFormat("es-CO", {

    hour: "2-digit",

    minute: "2-digit",

    hour12: true

  }).format(timestamp.toDate());

}

/* ==========================================

   9. LECTURA Y DESPLAZAMIENTO DEL CHAT

========================================== */

function getReadStorageKey(user) {

  return `nuestrasRolitas:lastRead:v7:${user.uid}`;

}

function getTimestampMillis(value) {

  if (!value) return 0;

  if (typeof value.toMillis === "function") {

    return value.toMillis();

  }

  if (typeof value.seconds === "number") {

    return value.seconds * 1000;

  }

  const number = Number(value);

  return Number.isFinite(number) ? number : 0;

}

function getLastReadMillis() {

  if (!currentUser) return 0;

  const value = Number(

    localStorage.getItem(getReadStorageKey(currentUser)) || 0

  );

  return Number.isFinite(value) ? value : 0;

}

function saveLastReadMillis(value) {

  if (!currentUser || !value) return;

  const millis = getTimestampMillis(value);

  if (!millis) return;

  const key = getReadStorageKey(currentUser);

  const currentMarker = Number(localStorage.getItem(key) || 0);

  // La marca de lectura solo puede avanzar, nunca retroceder.

  // Así, mensajes antiguos no vuelven a aparecer como pendientes.

  const nextMarker = Math.max(

    Number.isFinite(currentMarker) ? currentMarker : 0,

    millis

  );

  localStorage.setItem(key, String(nextMarker));

}

function isNearChatBottom() {

  if (!messagesBox) return true;

  return (

    messagesBox.scrollHeight -

    messagesBox.scrollTop -

    messagesBox.clientHeight

  ) < 45;

}

function scrollChatTo(top) {

  if (!messagesBox) return;

  const previousBehavior = messagesBox.style.scrollBehavior;

  messagesBox.style.scrollBehavior = "auto";

  messagesBox.scrollTop = Math.max(0, top);

  requestAnimationFrame(() => {

    messagesBox.style.scrollBehavior = previousBehavior;

  });

}

function scrollChatToBottom() {

  if (!messagesBox) return;

  scrollChatTo(messagesBox.scrollHeight);

}

function isChatScreenVisible() {

  const screen = messagesBox?.closest('[data-app-screen="messages"]');

  return Boolean(

    messagesBox &&

    screen &&

    !screen.hidden &&

    messagesBox.getClientRects().length

  );

}

// Guardar la posición mientras el chat todavía está visible.
function saveChatScrollPosition() {

  if (!messagesBox || !isChatScreenVisible()) return;

  savedChatScrollTop = messagesBox.scrollTop;

}

// API usada por el navegador interno desde main.js antes de ocultar Mensajes.
window.saveChatScrollPosition = saveChatScrollPosition;
window.restoreChatScrollPosition = restoreChatScrollPosition;

function restoreChatScrollPosition() {

  if (!messagesBox || !isChatScreenVisible()) return;

  if (chatRestoreFrame) cancelAnimationFrame(chatRestoreFrame);

  chatRestoreFrame = requestAnimationFrame(() => {

    chatRestoreFrame = requestAnimationFrame(() => {

      chatRestoreFrame = null;

      if (!messagesBox || !isChatScreenVisible()) return;

      // Si todavía no existe una posición elegida por el usuario,

      // siempre iniciar al final de la conversación. No usar scrollTop=0

      // como posición guardada: al ocultar una pantalla el navegador puede

      // Cada vez que se vuelve a abrir Mensajes, comenzar en el mensaje más
      // reciente. La lectura de mensajes antiguos se conserva mientras el chat
      // permanece abierto, pero no se restaura al volver a entrar.
      userScrollIntentSinceRestore = false;
      pendingInitialScroll = false;
      scrollChatToBottom();
      savedChatScrollTop = messagesBox.scrollTop;
      markConversationReadIfAtBottom();

    });

  });

}

// Tras enviar contenido propio, llevar la conversación al mensaje recién enviado.
function scrollToLatestAfterSend() {
  if (!messagesBox) return;
  const moveToLatest = () => {
    if (!isChatScreenVisible()) return;
    userScrollIntentSinceRestore = false;
    pendingInitialScroll = false;
    scrollChatToBottom();
    savedChatScrollTop = messagesBox.scrollTop;
    markConversationReadIfAtBottom();
  };
  requestAnimationFrame(() => {
    moveToLatest();
    requestAnimationFrame(moveToLatest);
  });
  setTimeout(moveToLatest, 120);
  setTimeout(moveToLatest, 300);
}

const messagesScreen = messagesBox?.closest('[data-app-screen="messages"]');

if (messagesScreen && typeof MutationObserver !== "undefined") {

  const chatScreenObserver = new MutationObserver(() => {

    if (!messagesScreen.hidden) {

      restoreChatScrollPosition();

    }
    // No leer scrollTop después de ocultar la pantalla: algunos navegadores
    // lo convierten temporalmente en cero y eso manda el chat al historial antiguo.

  });

  chatScreenObserver.observe(messagesScreen, {

    attributes: true,

    attributeFilter: ["hidden"]

  });

}

function findFirstUnreadIncoming(docs, lastReadMillis) {

  return docs.find(doc => {

    const data = doc.data();

    const timestamp = getTimestampMillis(data.createdAt);

    return (

      data.senderUid !== currentUser.uid &&

      !data.readAt &&

      timestamp > lastReadMillis

    );

  }) || null;

}

function initializeReadMarkerIfNeeded(docs) {

  if (!currentUser) return;

  const key = getReadStorageKey(currentUser);

  // Guardar una sola vez el instante real de instalación/primer acceso

  // con conexión al servidor. Todo lo anterior queda como historial.

  // La marca persiste y no se reinicia al cerrar o volver a abrir el chat.

  if (localStorage.getItem(key) === null) {

    localStorage.setItem(key, String(Date.now()));

  }

}

// Controla escrituras repetidas mientras Firestore confirma los estados.

const receiptWritesInFlight = new Set();

async function updateMessageReceipt(messageId, fields) {
  if (!currentUser || !messageId) return;

  const key = `${currentUser.uid}:${messageId}:${Object.keys(fields).sort().join(",")}`;

  if (receiptWritesInFlight.has(key)) return;

  receiptWritesInFlight.add(key);

  try {
    const messageRef = doc(
      db,
      "chats",
      "rolitas-privado",
      "messages",
      messageId
    );

    await updateDoc(messageRef, fields);

    console.info("[RECEIPT OK]", {
      messageId,
      uid: currentUser.uid,
      fields: Object.keys(fields)
    });

  } catch (error) {
    console.error("[RECEIPT ERROR]", {
      uid: currentUser?.uid || null,
      messageId,
      fields: Object.keys(fields),
      errorCode: error?.code || "sin código",
      errorMessage: error?.message || "Sin mensaje de error"
    });

  } finally {
    receiptWritesInFlight.delete(key);
  }
}

function markIncomingMessagesDelivered(docs) {
  if (!currentUser) return;

  for (const item of docs) {
    const data = item.data();

    if (data.senderUid !== currentUser.uid && !data.deliveredAt) {
      updateMessageReceipt(item.id, {
        deliveredAt: serverTimestamp()
      });
    }
  }
}

function markIncomingMessagesRead(docs) {
  if (!currentUser || !isChatScreenVisible() || !isNearChatBottom()) {
    return;
  }

  for (const item of docs) {
    const data = item.data();

    if (data.senderUid !== currentUser.uid && !data.readAt) {
      const receipt = {
        readAt: serverTimestamp()
      };

      // Si aún no se registró la entrega, guardar ambos estados juntos.
      if (!data.deliveredAt) {
        receipt.deliveredAt = serverTimestamp();
      }

      updateMessageReceipt(item.id, receipt);
    }
  }
}

function markConversationReadIfAtBottom() {

  if (

    !currentUser ||

    !isChatScreenVisible() ||

    !lastRenderedDocs.length ||

    !isNearChatBottom()

  ) {

    return;

  }

  for (let i = lastRenderedDocs.length - 1; i >= 0; i--) {

    const data = lastRenderedDocs[i].data();

    if (

      data.senderUid !== currentUser.uid &&

      data.createdAt

    ) {

      saveLastReadMillis(data.createdAt);

      break;

    }

  }

  markIncomingMessagesRead(lastRenderedDocs);

}

function getVisibleMessageAnchor() {

  if (!messagesBox) return null;

  const boxTop = messagesBox.getBoundingClientRect().top;

  const bubbles = messagesBox.querySelectorAll(

    ".chat-bubble[data-message-id]"

  );

  for (const bubble of bubbles) {

    const rect = bubble.getBoundingClientRect();

    if (rect.bottom > boxTop + 2) {

      return {

        id: bubble.dataset.messageId,

        offset: rect.top - boxTop

      };

    }

  }

  return null;

}

function renderMessages(docs, { initial = false } = {}) {

  if (!messagesBox || !currentUser) return;

  // Los selectores se montan en body; retirar los que ya no tienen burbuja.
  closeReactionPickers();

  const screenVisible = isChatScreenVisible();

  // Construir la actualización fuera del chat visible y reconciliar por ID.
  // Así no se vacía toda la conversación en cada snapshot de Firestore.
  const renderTarget = document.createElement("div");

  const wasNearBottom = screenVisible ? isNearChatBottom() : false;

  const anchor = (!initial && screenVisible) ? getVisibleMessageAnchor() : null;

  const previousScrollTop = screenVisible

    ? messagesBox.scrollTop

    : (savedChatScrollTop ?? messagesBox.scrollTop);

  if (screenVisible && hasUserScrolledChat) {

    savedChatScrollTop = previousScrollTop;

  }

  if (!docs.length) {

    const empty = document.createElement("p");

    empty.className = "chat-empty";

    empty.textContent =

      "Todavía no hay mensajes. Puedes iniciar la conversación. 💗";

    messagesBox.replaceChildren(empty);

    if (screenVisible) scrollChatTo(0);

    savedChatScrollTop = 0;

    return;

  }

  let firstUnreadElement = null;

  const lastReadMillis = getLastReadMillis();

  for (const item of docs) {

    const data = item.data();

    const mine = data.senderUid === currentUser.uid;

    const bubble = document.createElement("article");

    bubble.className = `chat-bubble ${

      mine ? "chat-bubble--mine" : "chat-bubble--theirs"

    }`;

    bubble.dataset.messageId = item.id;
    bubble.dataset.renderSignature = JSON.stringify({
      text: data.text || "",
      type: data.type || "text",
      stickerId: data.stickerId || "",
      senderUid: data.senderUid || "",
      senderName: data.senderName || "",
      createdAt: getTimestampMillis(data.createdAt),
      readAt: getTimestampMillis(data.readAt),
      deliveredAt: getTimestampMillis(data.deliveredAt),
      attachment: data.attachment || null,
      gameInvite: data.gameInvite || null,
      jamInvite: data.jamInvite || null,
      replyTo: data.replyTo || null,
      reactions: data.reactions || null,
      pending: Boolean(item.metadata?.hasPendingWrites)
    });

    if (data.replyTo && typeof data.replyTo === "object") {

      const quote = document.createElement("button");

      quote.type = "button";

      quote.className = "chat-reply-quote";

      quote.dataset.replyTargetId = data.replyTo.messageId || "";

      const quoteAuthor = document.createElement("strong");

      quoteAuthor.textContent = data.replyTo.senderName || "Mensaje";

      const quoteText = document.createElement("span");

      quoteText.textContent = data.replyTo.text || "Mensaje";

      quote.append(quoteAuthor, quoteText);

      quote.addEventListener("click", () => {

        const target = messagesBox.querySelector(

          `[data-message-id="${CSS.escape(data.replyTo.messageId || "")}"]`

        );

        if (target) {

          const boxRect = messagesBox.getBoundingClientRect();

          const targetRect = target.getBoundingClientRect();

          const centeredTop = messagesBox.scrollTop + targetRect.top - boxRect.top -

            (messagesBox.clientHeight - targetRect.height) / 2;

          scrollChatTo(centeredTop);

          target.classList.add("chat-reply-target-highlight");

          setTimeout(() => target.classList.remove("chat-reply-target-highlight"), 1200);

        }

      });

      bubble.appendChild(quote);

    }

    // Invitación interactiva para unirse a una sesión de música compartida.
    // Solo la persona invitada ve el botón; quien envió la invitación no lo necesita.
    const jamInviteData = data.jamInvite && typeof data.jamInvite === "object"
      ? data.jamInvite
      : null;
    const isMusicJamInvite = !mine && jamInviteData &&
      (jamInviteData.type === "music" || jamInviteData.roomId);

    if (isMusicJamInvite) {

      const jamInviteCard = document.createElement("section");
      jamInviteCard.className = "chat-game-invite chat-jam-invite";
      jamInviteCard.dataset.jamInviteRoom = String(jamInviteData.roomId || "rolitas-privado");

      const jamInviteTitle = document.createElement("strong");
      jamInviteTitle.className = "chat-game-invite-title";
      jamInviteTitle.textContent = "🎧 Escuchar música juntos";

      const jamInviteDescription = document.createElement("p");
      jamInviteDescription.className = "chat-game-invite-description";
      jamInviteDescription.textContent = "Te está esperando en una sesión compartida. Únete para escuchar la misma música al mismo tiempo.";

      const jamJoinButton = document.createElement("button");
      jamJoinButton.type = "button";
      jamJoinButton.className = "chat-game-invite-play chat-jam-invite-join";
      jamJoinButton.textContent = "🎧 UNIRSE";
      jamJoinButton.setAttribute("aria-label", "Unirse a la sesión de música");

      jamJoinButton.addEventListener("click", (event) => {
        event.stopPropagation();
        jamJoinButton.disabled = true;
        jamJoinButton.textContent = "Conectando…";
        window.dispatchEvent(new CustomEvent("rolitas:join-jam", {
          detail: { roomId: String(jamInviteData.roomId || "rolitas-privado") }
        }));
      });

      jamInviteCard.append(jamInviteTitle, jamInviteDescription, jamJoinButton);
      bubble.appendChild(jamInviteCard);
    }

    if (data.gameInvite && typeof data.gameInvite === "object" && data.gameInvite.gameId) {

      const gameInviteData = data.gameInvite;

      const isHangmanInvite = gameInviteData.type === "hangman";

      const gameInviteCard = document.createElement("section");

      gameInviteCard.className = "chat-game-invite";

      const gameInviteTitle = document.createElement("strong");

      gameInviteTitle.className = "chat-game-invite-title";

      gameInviteTitle.textContent = isHangmanInvite

        ? "🎯 Desafío de ahorcado"

        : "🎨 Dibuja y adivina";

      const gameInviteDescription = document.createElement("p");

      gameInviteDescription.className = "chat-game-invite-description";

      gameInviteDescription.textContent = isHangmanInvite

        ? "Hay una palabra secreta esperándote. ¡Descúbrela!"

        : "Te han enviado un dibujo. ¡Entra y trata de adivinarlo!";

      gameInviteCard.append(gameInviteTitle, gameInviteDescription);

      if (gameInviteData.hint) {

        const gameInviteHint = document.createElement("div");

        gameInviteHint.className = "chat-game-invite-hint";

        const gameInviteHintLabel = document.createElement("small");

        gameInviteHintLabel.className = "chat-game-invite-hint-label";

        gameInviteHintLabel.textContent = "PISTA";

        const gameInviteHintText = document.createElement("span");

        gameInviteHintText.className = "chat-game-invite-hint-text";

        gameInviteHintText.textContent = String(gameInviteData.hint);

        gameInviteHint.append(gameInviteHintLabel, gameInviteHintText);

        gameInviteCard.appendChild(gameInviteHint);

      }

      const gameInvitePlayButton = document.createElement("button");

      gameInvitePlayButton.type = "button";

      gameInvitePlayButton.className = "chat-game-invite-play";

      gameInvitePlayButton.textContent = "🎮 Jugar ahora";

      gameInvitePlayButton.addEventListener("click", (event) => {

        event.stopPropagation();

        window.dispatchEvent(new CustomEvent("rolitas:open-game", {

          detail: { gameId: gameInviteData.gameId }

        }));

      });

      gameInviteCard.appendChild(gameInvitePlayButton);

      bubble.appendChild(gameInviteCard);

    }

    if (data.attachment && typeof data.attachment === "object") {

      bubble.appendChild(createAttachmentElement(data.attachment, item.id, data.senderUid));

    }

    if (data.type === "sticker" && typeof data.stickerId === "string") {

      const sticker = ROLITAS_STICKERS_BY_ID.get(data.stickerId);

      if (sticker) {
        const stickerImage = document.createElement("img");
        stickerImage.className = "chat-message-sticker";
        stickerImage.src = getRolitasStickerAssetUrl(sticker.file);
        stickerImage.alt = sticker.label;
        stickerImage.width = 168;
        stickerImage.height = 168;
        stickerImage.loading = "lazy";
        stickerImage.decoding = "async";
        stickerImage.draggable = false;
        bubble.appendChild(stickerImage);
      }

    }

    const body = document.createElement("p");

    body.className = "chat-bubble-text";

    body.textContent = data.text || "";

    if (!data.text) body.hidden = true;

    const meta = document.createElement("div");

    meta.className = "chat-bubble-meta";

    // La hora permanece como hija directa de meta para conservar sus estilos;
    // el margen automático la alinea a la derecha sin ocultarla.
    const time = document.createElement("time");

    time.textContent = formatMessageDate(data.createdAt);

    if (mine) {

      const checks = document.createElement("span");

      checks.className = "chat-message-status";

      checks.style.cssText = "display:inline-flex;visibility:visible;opacity:1;margin-left:5px;font-size:11px;line-height:1;color:#9299a2;letter-spacing:-2px;vertical-align:middle;white-space:nowrap";

      checks.setAttribute("aria-live", "polite");

      // Firestore marca hasPendingWrites mientras el mensaje todavía
      // está pendiente de confirmación del servidor. La burbuja ya se
      // muestra localmente, pero el indicador deja claro que sigue enviándose.
      if (item.metadata?.hasPendingWrites) {

        checks.textContent = "◷";

        checks.classList.add("is-pending");

        checks.setAttribute("aria-label", "Enviando");

        checks.title = "Enviando a Firebase";

      } else if (data.readAt) {

        checks.textContent = "✓✓";

        checks.classList.add("is-read");

        checks.style.color = "#2998f0";

        checks.setAttribute("aria-label", "Leído");

        checks.title = "Leído";

      } else if (data.deliveredAt) {

        checks.textContent = "✓✓";

        checks.setAttribute("aria-label", "Entregado");

        checks.title = "Entregado";

      } else {

        checks.textContent = "✓";

        checks.setAttribute("aria-label", "Enviado");

        checks.title = "Enviado";

      }

      meta.appendChild(checks);

    }

    meta.appendChild(time);

    bubble.append(body, meta);

    // Una pulsación breve abre reacciones; Responder queda dentro del menú.
    const replyMessage = () => {
      setReplyTarget({
        messageId: item.id,
        text: data.text || (data.type === "sticker" ? "Sticker" : ""),
        senderUid: data.senderUid || ""
      });
    };

    const reactionPicker = document.createElement("div");
    reactionPicker.className = "chat-reaction-picker";
    reactionPicker.hidden = true;
    reactionPicker.setAttribute("role", "group");
    reactionPicker.setAttribute("aria-label", "Reaccionar al mensaje");

    for (const emoji of CHAT_REACTIONS) {
      const reactionButton = document.createElement("button");
      reactionButton.type = "button";
      reactionButton.className = "chat-reaction-button";
      reactionButton.textContent = emoji;
      reactionButton.setAttribute("aria-label", `Reaccionar ${emoji}`);
      reactionButton.addEventListener("click", (event) => {
        event.stopPropagation();
        reactionPicker.hidden = true;
        toggleMessageReaction(item.id, emoji);
      });
      reactionPicker.appendChild(reactionButton);
    }

    const replyButton = document.createElement("button");
    replyButton.type = "button";
    replyButton.className = "chat-reaction-button chat-reaction-reply";
    replyButton.textContent = "Responder";
    replyButton.addEventListener("click", (event) => {
      event.stopPropagation();
      reactionPicker.hidden = true;
      replyMessage();
    });
    reactionPicker.appendChild(replyButton);

    // Portal en body: evita que transform, overflow o escalado del mockup
    // del teléfono alteren el containing block de position:fixed.
    reactionPicker._reactionAnchor = bubble;
    document.body.appendChild(reactionPicker);

    const placeReactionPicker = () => {
      if (!bubble.isConnected) return;
      const rect = bubble.getBoundingClientRect();
      reactionPicker.hidden = false;
      reactionPicker.style.visibility = "hidden";
      reactionPicker.style.left = "8px";
      reactionPicker.style.top = "8px";
      const pickerRect = reactionPicker.getBoundingClientRect();
      const margin = 8;
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const viewportHeight = document.documentElement.clientHeight || window.innerHeight;
      const safeWidth = Math.min(pickerRect.width, viewportWidth - margin * 2);
      reactionPicker.style.maxWidth = `${safeWidth}px`;
      const measured = reactionPicker.getBoundingClientRect();
      const left = Math.max(margin, Math.min(
        rect.left + (rect.width - measured.width) / 2,
        viewportWidth - measured.width - margin
      ));
      const above = rect.top - measured.height - 10;
      const below = rect.bottom + 10;
      let top = above >= margin ? above : below;
      if (top + measured.height > viewportHeight - margin) {
        top = Math.max(margin, rect.top - measured.height - 10);
      }
      top = Math.max(margin, Math.min(top, viewportHeight - measured.height - margin));
      reactionPicker.style.left = `${Math.round(left)}px`;
      reactionPicker.style.top = `${Math.round(top)}px`;
      reactionPicker.style.visibility = "visible";
    };

    const reactionList = createReactionList(data, item.id);
    // La reacción comparte la misma fila de metadatos que la hora y los checks.
    if (reactionList) meta.insertBefore(reactionList, time);

    let pressStartedAt = 0;
    let pointerStartX = 0;
    let pointerStartY = 0;
    let pressMoved = false;

    // El selector aparece únicamente al soltar una pulsación breve (menos de 1 s).
    // No hay iconos/stickers permanentes sobre las burbujas.
    bubble.addEventListener("contextmenu", (event) => {
      if (event.target.closest("button, a, input, textarea")) return;
      event.preventDefault();
      event.stopPropagation();
      closeReactionPickers(reactionPicker);
      placeReactionPicker();
    });

    bubble.addEventListener("selectstart", (event) => {
      if (!event.target.closest("button, input, textarea")) event.preventDefault();
    });

    bubble.addEventListener("pointerdown", (event) => {
      if (event.target.closest("button, a, input, textarea")) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      pressStartedAt = performance.now();
      pointerStartX = event.clientX;
      pointerStartY = event.clientY;
      pressMoved = false;
    });

    bubble.addEventListener("pointermove", (event) => {
      if (!pressStartedAt) return;
      if (Math.abs(event.clientX - pointerStartX) > 12 ||
          Math.abs(event.clientY - pointerStartY) > 12) {
        pressMoved = true;
      }
    }, { passive: true });

    bubble.addEventListener("pointerup", (event) => {
      if (!pressStartedAt) return;
      const pressDuration = performance.now() - pressStartedAt;
      pressStartedAt = 0;
      if (pressMoved || pressDuration >= 1000) return;
      if (event.target.closest("button, a, input, textarea")) return;
      closeReactionPickers(reactionPicker);
      placeReactionPicker();
    });

    bubble.addEventListener("pointercancel", () => {
      pressStartedAt = 0;
      pressMoved = false;
    });

    bubble.addEventListener("click", (event) => {
      if (event.target.closest("button, a, input, textarea")) return;
      // El gesto pointerup controla el selector para distinguir pulsaciones breves.
      event.preventDefault();
    });
    const timestamp = getTimestampMillis(data.createdAt);

    if (

      readBaselineReady &&

      !mine &&

      !data.readAt &&

      timestamp > lastReadMillis &&

      !firstUnreadElement

    ) {

      firstUnreadElement = bubble;

      const unreadDivider = document.createElement("div");

      unreadDivider.className = "chat-unread-divider";

      unreadDivider.textContent = "MENSAJES SIN LEER";

      unreadDivider.dataset.renderKey = "unread-divider";
      renderTarget.appendChild(unreadDivider);

      bubble.classList.add("chat-first-unread");

    }

    renderTarget.appendChild(bubble);

  }

  // Mantener en el DOM las burbujas que no cambiaron. Solo se reemplazan
  // mensajes nuevos o mensajes cuyo contenido/estado realmente se modificó.
  const existingById = new Map();
  for (const child of Array.from(messagesBox.children)) {
    const key = child.dataset.messageId
      ? `message:${child.dataset.messageId}`
      : child.dataset.renderKey
        ? `key:${child.dataset.renderKey}`
        : null;
    if (key) existingById.set(key, child);
  }

  const desiredNodes = Array.from(renderTarget.children).map((newNode) => {
    const key = newNode.dataset.messageId
      ? `message:${newNode.dataset.messageId}`
      : newNode.dataset.renderKey
        ? `key:${newNode.dataset.renderKey}`
        : null;
    const oldNode = key ? existingById.get(key) : null;

    if (
      oldNode &&
      oldNode.dataset.renderSignature === newNode.dataset.renderSignature
    ) {
      existingById.delete(key);
      return oldNode;
    }

    if (key) existingById.delete(key);
    return newNode;
  });

  // Reordenar sin vaciar el contenedor: el navegador conserva las burbujas
  // existentes y no produce el parpadeo de replaceChildren() en cada envío.
  desiredNodes.forEach((node, index) => {
    const currentAtIndex = messagesBox.children[index] || null;
    if (currentAtIndex !== node) {
      messagesBox.insertBefore(node, currentAtIndex);
    }
  });

  while (messagesBox.children.length > desiredNodes.length) {
    messagesBox.lastElementChild.remove();
  }

  // No medir ni desplazar elementos mientras la pantalla está oculta.

  if (!screenVisible) {

    if (initial) pendingInitialScroll = true;

    // No convertir el cero temporal de una pantalla oculta en una

    // posición válida de lectura.

    if (hasUserScrolledChat && savedChatScrollTop === null) {

      savedChatScrollTop = previousScrollTop;

    }

    return;

  }

  requestAnimationFrame(() => {

    if (!messagesBox.isConnected || !isChatScreenVisible()) {

      savedChatScrollTop = previousScrollTop;

      return;

    }

    if (initial) {

      // Al cargar el historial por primera vez, mostrar el final de la

      // conversación. La posición se guarda para las siguientes entradas.

      pendingInitialScroll = false;

      scrollChatToBottom();

      markConversationReadIfAtBottom();

      savedChatScrollTop = messagesBox.scrollTop;

      return;

    }

    if (wasNearBottom) {

      scrollChatToBottom();

      markConversationReadIfAtBottom();

      savedChatScrollTop = messagesBox.scrollTop;

      return;

    }

    // Si se leían mensajes antiguos, conservar el mismo mensaje visible.

    if (anchor) {

      const anchored = messagesBox.querySelector(

        `[data-message-id="${CSS.escape(anchor.id)}"]`

      );

      if (anchored) {

        const boxRect = messagesBox.getBoundingClientRect();

        const itemRect = anchored.getBoundingClientRect();

        scrollChatTo(

          messagesBox.scrollTop +

          itemRect.top -

          boxRect.top -

          anchor.offset

        );

        savedChatScrollTop = messagesBox.scrollTop;

        return;

      }

    }

    scrollChatTo(previousScrollTop);

    savedChatScrollTop = messagesBox.scrollTop;

  });

  requestAnimationFrame(updateJumpToLatestButton);

}

// Combina el historial paginado con los últimos mensajes en tiempo real.

function combineLoadedMessages(liveDocs = latestLiveMessagesDocs) {

  const unique = new Map();

  [...olderMessagesDocs, ...liveDocs].forEach(item => unique.set(item.id, item));

  return [...unique.values()].sort((a, b) =>

    getTimestampMillis(a.data().createdAt) - getTimestampMillis(b.data().createdAt)

  );

}

// Botón flotante para volver al final sin interrumpir la lectura.

let jumpToLatestButton = null;

function ensureJumpToLatestButton() {

  if (!room || jumpToLatestButton) return;

  jumpToLatestButton = document.createElement("button");

  jumpToLatestButton.type = "button";

  jumpToLatestButton.className = "chat-jump-latest";

  jumpToLatestButton.textContent = "↓ Ir al mensaje más reciente";

  jumpToLatestButton.setAttribute("aria-label", "Ir al mensaje más reciente");

  jumpToLatestButton.hidden = true;

  jumpToLatestButton.addEventListener("click", () => {

    scrollChatToBottom();

    savedChatScrollTop = messagesBox?.scrollTop ?? 0;

    markConversationReadIfAtBottom();

    updateJumpToLatestButton();

  });

  room.appendChild(jumpToLatestButton);

}

function updateJumpToLatestButton() {

  if (!jumpToLatestButton || !messagesBox) return;

  if (!isChatScreenVisible()) {
    jumpToLatestButton.hidden = true;
    return;
  }

  // Contar mensajes reales que quedan por debajo de la zona visible.
  // Así el botón no aparece por desplazamientos pequeños de 1–30 mensajes.
  const messageBubbles = Array.from(
    messagesBox.querySelectorAll(".chat-bubble")
  );

  if (!messageBubbles.length) {
    jumpToLatestButton.hidden = true;
    return;
  }

  const viewportBottom = messagesBox.getBoundingClientRect().bottom;

  const newerMessagesBelow = messageBubbles.filter((bubble) => {
    const rect = bubble.getBoundingClientRect();
    return rect.top >= viewportBottom;
  }).length;

  const SHOW_JUMP_AFTER_MESSAGES = 30;

  jumpToLatestButton.hidden =
    newerMessagesBelow <= SHOW_JUMP_AFTER_MESSAGES;

}

async function loadOlderMessages() {

  if (!currentUser || !messagesBox || loadingOlderMessages || !hasMoreOlderMessages || !oldestLoadedMessageDoc) return;

  loadingOlderMessages = true;

  const requestedUid = currentUser.uid;

  try {

    const olderQuery = query(

      messagesRef,

      orderBy("createdAt", "desc"),

      startAfter(oldestLoadedMessageDoc),

      limit(30)

    );

    const snapshot = await getDocs(olderQuery);

    if (currentUser?.uid !== requestedUid) return;

    const pageDocs = snapshot.docs;

    if (pageDocs.length) {

      olderMessagesDocs = [...pageDocs.reverse(), ...olderMessagesDocs];

      oldestLoadedMessageDoc = pageDocs[0];

    }

    hasMoreOlderMessages = pageDocs.length === 30;

    const combined = combineLoadedMessages();

    lastRenderedDocs = combined;

    // renderMessages conserva el mensaje que estaba visible antes de insertar

    // los anteriores, evitando saltos en la lectura.

    renderMessages(combined, { initial: false });

  } catch (error) {

    console.error("No se pudo cargar el historial anterior:", error);

    if (sendError) sendError.textContent = "No se pudieron cargar mensajes anteriores. Inténtalo de nuevo.";

  } finally {

    loadingOlderMessages = false;

  }

}

ensureJumpToLatestButton();

let userScrollIntentSinceRestore = false;

function registerUserChatScrollIntent() {

  if (!isChatScreenVisible()) return;

  hasUserScrolledChat = true;
  userScrollIntentSinceRestore = true;

  savedChatScrollTop = messagesBox.scrollTop;

}

messagesBox?.addEventListener("wheel", registerUserChatScrollIntent, { passive: true });

messagesBox?.addEventListener("touchmove", registerUserChatScrollIntent, { passive: true });

messagesBox?.addEventListener("keydown", (event) => {

  if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) {

    registerUserChatScrollIntent();

  }

});

messagesBox?.addEventListener("scroll", () => {

  if (hasUserScrolledChat && isChatScreenVisible()) {

    savedChatScrollTop = messagesBox.scrollTop;

  }

  if (scrollUpdateFrame) {

    cancelAnimationFrame(scrollUpdateFrame);

  }

  scrollUpdateFrame = requestAnimationFrame(() => {

    scrollUpdateFrame = null;

    markConversationReadIfAtBottom();

    updateJumpToLatestButton();

  });

  // La restauración programática de scroll no debe consultar páginas antiguas.
  if (
    userScrollIntentSinceRestore &&
    isChatScreenVisible() &&
    messagesBox.scrollTop < 70
  ) {
    userScrollIntentSinceRestore = false;
    loadOlderMessages();
  }

}, { passive: true });

/* ==========================================

   10. ESCUCHAR MENSAJES EN TIEMPO REAL

========================================== */

function startMessagesListener(user) {

  if (stopMessagesListener) {

    stopMessagesListener();

    stopMessagesListener = null;

  }

  currentUser = user;

  firstMessagesSnapshot = true;

  hasReceivedServerSnapshot = false;

  readBaselineReady = false;

  pendingInitialScroll = true;

  lastRenderedDocs = [];

  olderMessagesDocs = [];

  oldestLoadedMessageDoc = null;

  loadingOlderMessages = false;

  hasMoreOlderMessages = true;

  latestLiveMessagesDocs = [];

  // Traer los últimos 30 mensajes y ordenarlos

  // del más antiguo al más reciente.

  const recentMessages = query(

    messagesRef,

    orderBy("createdAt", "desc"),

    limit(30)

  );

  stopMessagesListener = onSnapshot(

    recentMessages,

    { includeMetadataChanges: true },

    (snapshot) => {

      if (currentUser?.uid !== user.uid) return;

      const isInitialSnapshot = firstMessagesSnapshot;

      firstMessagesSnapshot = false;

      // Firestore puede entregar primero una copia local incompleta y luego

      // la confirmación del servidor. No usar la copia local para establecer

      // el punto de lectura ni interpretar sus documentos históricos como nuevos.

      const isFromCache = snapshot.metadata?.fromCache === true;

      const isFirstServerSnapshot = !isFromCache && !hasReceivedServerSnapshot;

      const serverBaselineWasReady = hasReceivedServerSnapshot;

      if (isFirstServerSnapshot) {

        hasReceivedServerSnapshot = true;

      }

      const orderedDocs = [...snapshot.docs].reverse();

      if (!isInitialSnapshot && latestLiveMessagesDocs.length) {

        const currentIds = new Set(orderedDocs.map(item => item.id));

        const pushedOutOfLiveWindow = latestLiveMessagesDocs.filter(item => !currentIds.has(item.id));

        if (pushedOutOfLiveWindow.length) {

          const olderById = new Map(olderMessagesDocs.map(item => [item.id, item]));

          pushedOutOfLiveWindow.forEach(item => olderById.set(item.id, item));

          olderMessagesDocs = [...olderById.values()].sort((a, b) =>

            getTimestampMillis(a.data().createdAt) - getTimestampMillis(b.data().createdAt)

          );

        }

      }

      latestLiveMessagesDocs = orderedDocs;

      if (isInitialSnapshot) {

        oldestLoadedMessageDoc = snapshot.docs[snapshot.docs.length - 1] || null;

        hasMoreOlderMessages = snapshot.docs.length === 30;

      }

      const allLoadedDocs = combineLoadedMessages(orderedDocs);

      // La referencia inicial se establece solo con datos confirmados

      // por el servidor, nunca con una copia local posiblemente incompleta.

      if (isFirstServerSnapshot) {

        initializeReadMarkerIfNeeded(allLoadedDocs);

        readBaselineReady = true;

      }

      // Solo después de recibir la primera foto completa del servidor,

      // los documentos agregados se consideran mensajes realmente nuevos.

      if (serverBaselineWasReady && !isFromCache) {

        snapshot.docChanges().forEach(change => {

          if (change.type !== "added") return;

          const data = change.doc.data();

          if (data.senderUid === user.uid) return;

          window.dispatchEvent(

            new CustomEvent("rolitas:incoming-message", {

              detail: {

                messageId: change.doc.id,

                senderName: (!data.senderName || ["usuario", "nuevo mensaje", "mas", "contacto"].includes(String(data.senderName).trim().toLowerCase()))
                  ? getPeerVisibleName()
                  : data.senderName,

                senderPhoto: "",

                text: data.text
                  || (data.attachment?.name ? `📎 ${data.attachment.name}` : "")
                  || (data.gameInvite?.title ? `🎮 ${data.gameInvite.title}` : "")
                  || "Te ha enviado un mensaje."

              }

            })

          );

        });

      }

      lastRenderedDocs = allLoadedDocs;

      // La recepción del snapshot en este dispositivo confirma la entrega.

      markIncomingMessagesDelivered(allLoadedDocs);

      renderMessages(

        allLoadedDocs,

        { initial: isInitialSnapshot }

      );

      // Si la conversación ya está abierta y al final, marcar como leído.

      if (readBaselineReady && isChatScreenVisible() && isNearChatBottom()) {

        markIncomingMessagesRead(allLoadedDocs);

      }

    },

    (error) => {

      console.error("Error escuchando mensajes:", error);

      showStatus("Error al cargar mensajes");

      if (sendError) {

        sendError.textContent =

          "No se pudieron cargar los mensajes. Revisa las reglas de Firestore.";

      }

    }

  );

}

/* ==========================================

   11. REGISTRO DE CUENTAS

========================================== */

registerForm?.addEventListener("submit", async (event) => {

  event.preventDefault();

  if (registerError) {

    registerError.textContent =

      "El registro está deshabilitado. Solo pueden entrar las dos cuentas autorizadas.";

  }

});

/* ==========================================

   12. INICIO DE SESIÓN

========================================== */

loginForm?.addEventListener("submit", async (event) => {

  event.preventDefault();

  if (loginError) {

    loginError.textContent = "";

  }

  const email = emailInput?.value.trim() || "";

  const password = passwordInput?.value || "";

  if (!isAllowedChatEmail(email)) {

    if (loginError) loginError.textContent =

      "Este chat es privado y ese correo no está autorizado.";

    return;

  }

  try {

    if (loginError) {

      loginError.textContent = "Verificando acceso...";

    }

    const credential = await signInWithEmailAndPassword(auth, email, password);

    if (!isAllowedChatUser(credential.user)) {

      await signOut(auth);

      if (loginError) loginError.textContent =

        "La cuenta no coincide con las identidades autorizadas para este chat.";

      return;

    }

    if (passwordInput) {

      passwordInput.value = "";

    }

  } catch (error) {

    console.error("Error iniciando sesión:", error);

    const errors = {

      "auth/invalid-credential":

        "Correo o contraseña incorrectos.",

      "auth/user-not-found":

        "No existe una cuenta con ese correo.",

      "auth/wrong-password":

        "La contraseña es incorrecta.",

      "auth/invalid-email":

        "El correo electrónico no es válido.",

      "auth/too-many-requests":

        "Demasiados intentos. Inténtalo más tarde.",

      "auth/network-request-failed":

        "Comprueba tu conexión a internet."

    };

    if (loginError) {

      loginError.textContent =

        errors[error.code] ||

        "No se pudo iniciar sesión.";

    }

  }

});

/* ==========================================

   13. CERRAR SESIÓN

========================================== */

// Recuperación de contraseña con Firebase Authentication.

function installPasswordRecovery() {

  if (!loginForm || document.getElementById("chat-forgot-password")) return;

  const button = document.createElement("button");

  button.type = "button";

  button.id = "chat-forgot-password";

  button.textContent = "¿Olvidaste tu contraseña?";

  button.style.cssText =

    "display:block;margin:10px auto 0;padding:6px 10px;border:0;background:transparent;color:#ad5689;font:inherit;font-size:12px;text-decoration:underline;cursor:pointer";

  button.addEventListener("click", async () => {

    const email = emailInput?.value.trim() || "";

    if (!isAllowedChatEmail(email)) {

      if (loginError) loginError.textContent =

        "Escribe uno de los correos autorizados para recuperar la clave.";

      emailInput?.focus();

      return;

    }

    button.disabled = true;

    if (loginError) loginError.textContent = "Enviando enlace de recuperación...";

    try {

      await sendPasswordResetEmail(auth, email);

      if (loginError) loginError.textContent =

        "Solicitud enviada. Revisa la bandeja de entrada y spam del correo autorizado.";

    } catch (error) {

      console.error("Error enviando recuperación:", error);

      const errors = {

        "auth/invalid-email": "El correo no es válido.",

        "auth/user-not-found": "No existe una cuenta con ese correo.",

        "auth/too-many-requests": "Demasiados intentos. Inténtalo más tarde.",

        "auth/network-request-failed": "Comprueba tu conexión a internet."

      };

      if (loginError) loginError.textContent =

        errors[error.code] || "No se pudo enviar el enlace de recuperación.";

    } finally {

      button.disabled = false;

    }

  });

  (loginError || loginForm).insertAdjacentElement("afterend", button);

}

installPasswordRecovery();

logoutButton?.addEventListener("click", async () => {

  try {

    await markCurrentUserOffline(currentUser);

    await signOut(auth);

  } catch (error) {

    console.error("Error cerrando sesión:", error);

    showStatus("No se pudo cerrar la sesión");

  }

});

/* ==========================================
   STICKERS KAWAII — COLECCIÓN LOCAL Y BAJO CONSUMO
   - El catálogo vive en memoria; no consulta Firestore.
   - Las imágenes se solicitan solo al abrir el selector y al acercarse a la vista.
   - El DOM se construye una sola vez por sesión de página y se reutiliza al abrir/cerrar.
   - Firestore guarda únicamente el ID del sticker en el mensaje.
========================================== */
function getRolitasStickerAssetUrl(file) {
  // Resolver desde la ubicación real de chat.js, no desde la raíz del dominio.
  // Funciona también si Nuestras Rolitas se publica dentro de una subcarpeta.
  return new URL(`./assets/${encodeURIComponent(file)}`, import.meta.url).href;
}

const ROLITAS_STICKERS = [
  {id:"oso_hola",file:"oso_hola.webp",label:"Hola",category:"Ositos"},
  {id:"oso_risa",file:"oso_risa.webp",label:"Risa",category:"Ositos"},
  {id:"oso_llora",file:"oso_llora.webp",label:"Llorando",category:"Ositos"},
  {id:"oso_sueno",file:"oso_sueno.webp",label:"Sueño",category:"Ositos"},
  {id:"oso_amor",file:"oso_amor.webp",label:"Te quiero",category:"Ositos"},
  {id:"oso_beso",file:"oso_beso.webp",label:"Besito",category:"Ositos"},
  {id:"oso_corazon",file:"oso_corazon.webp",label:"Corazón",category:"Ositos"},
  {id:"oso_abrazo_almohada",file:"oso_abrazo_almohada.webp",label:"Abrazo",category:"Ositos"},
  {id:"conejo_hola",file:"conejo_hola.webp",label:"Hola",category:"Conejitos"},
  {id:"conejo_risa",file:"conejo_risa.webp",label:"Feliz",category:"Conejitos"},
  {id:"conejo_llora",file:"conejo_llora.webp",label:"Triste",category:"Conejitos"},
  {id:"conejo_dormido",file:"conejo_dormido.webp",label:"Dormido",category:"Conejitos"},
  {id:"conejo_flores",file:"conejo_flores.webp",label:"Flores",category:"Conejitos"},
  {id:"conejo_beso",file:"conejo_beso.webp",label:"Beso",category:"Conejitos"},
  {id:"gato_feliz",file:"gato_feliz.webp",label:"Gato feliz",category:"Animalitos"},
  {id:"gato_enojado",file:"gato_enojado.webp",label:"Enojado",category:"Animalitos"},
  {id:"gato_sorpresa",file:"gato_sorpresa.webp",label:"Sorpresa",category:"Animalitos"},
  {id:"gato_corazon",file:"gato_corazon.webp",label:"Amor",category:"Animalitos"},
  {id:"pollito_baila",file:"pollito_baila.webp",label:"Bailando",category:"Animalitos"},
  {id:"pollito_feliz",file:"pollito_feliz.webp",label:"Contento",category:"Animalitos"},
  {id:"rana_ok",file:"rana_ok.webp",label:"Ok",category:"Animalitos"},
  {id:"rana_duda",file:"rana_duda.webp",label:"¿Qué?",category:"Animalitos"},
  {id:"oso_conejo_abrazo",file:"oso_conejo_abrazo.webp",label:"Abrazo",category:"Amigos"},
  {id:"oso_conejo_juntos",file:"oso_conejo_juntos.webp",label:"Juntos",category:"Amigos"},
  {id:"duo_amigos",file:"duo_amigos.webp",label:"Amigos",category:"Amigos"},
  {id:"corazon_brillante",file:"corazon_brillante.webp",label:"Corazón",category:"Objetos"},
  {id:"corazon_roto",file:"corazon_roto.webp",label:"Corazón roto",category:"Objetos"},
  {id:"estrella_feliz",file:"estrella_feliz.webp",label:"Estrella",category:"Objetos"},
  {id:"nube_arcoiris",file:"nube_arcoiris.webp",label:"Arcoíris",category:"Objetos"},
  {id:"ramo_flores",file:"ramo_flores.webp",label:"Flores",category:"Objetos"},
  {id:"pastel",file:"pastel.webp",label:"Pastel",category:"Objetos"},
  {id:"regalo",file:"regalo.webp",label:"Regalo",category:"Objetos"},
  {id:"cafe",file:"cafe.webp",label:"Café",category:"Objetos"},
  {id:"pizza",file:"pizza.webp",label:"Pizza",category:"Objetos"},
  {id:"musica",file:"musica.webp",label:"Música",category:"Objetos"},
  {id:"celular_corazon",file:"celular_corazon.webp",label:"Mensaje",category:"Objetos"},
  {id:"fantasma_amor",file:"fantasma_amor.webp",label:"Fantasmita",category:"Objetos"},
  {id:"varita_magica",file:"varita_magica.webp",label:"Magia",category:"Objetos"},
  {id:"sol_feliz",file:"sol_feliz.webp",label:"Sol",category:"Objetos"},
  {id:"luna_dormida",file:"luna_dormida.webp",label:"Lunita",category:"Objetos"}
];
const ROLITAS_STICKERS_BY_ID = new Map(ROLITAS_STICKERS.map(sticker => [sticker.id, sticker]));
let rolitasStickerPickerInstalled = false;

function installRolitasStickerPicker() {
  if (rolitasStickerPickerInstalled || !sendForm || !messageInput) return;
  rolitasStickerPickerInstalled = true;

  const style = document.createElement("style");
  style.id = "rolitas-kawaii-stickers-style";
  style.textContent = `
    .rolitas-sticker-toggle{flex:0 0 42px;width:42px;height:42px;border:0;border-radius:14px;background:#fff0f7;color:#a64e80;font-size:21px;cursor:pointer;display:grid;place-items:center}
    .rolitas-sticker-toggle[aria-expanded="true"]{background:#f7dce9}
    .rolitas-sticker-panel{position:absolute;z-index:80;left:6px;right:6px;bottom:calc(100% + 8px);height:min(340px,44dvh);max-height:min(340px,44dvh);display:flex;flex-direction:column;gap:0;padding:10px 12px 10px;border:1px solid #efd8e6;border-radius:20px;background:#fffafd;box-shadow:0 14px 38px rgba(77,39,63,.22);color:#50384a;box-sizing:border-box;min-width:0;overflow:hidden}
    .rolitas-sticker-panel[hidden]{display:none!important}
.rolitas-sticker-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:minmax(82px,auto);gap:8px;overflow-y:auto;overflow-x:hidden;min-width:0;width:100%;min-height:0;flex:1 1 auto;overscroll-behavior:contain;padding:1px 3px 5px;align-content:start}
    .rolitas-sticker-item{width:100%;min-width:0;max-width:100%;height:82px;border:1px solid #f7eaf1;border-radius:15px;background:#fff;display:grid;place-items:center;padding:5px;cursor:pointer;overflow:hidden;box-shadow:0 2px 7px rgba(77,39,63,.045);transition:transform .14s ease,background .14s ease}
    .rolitas-sticker-item:active{background:#fff0f7;transform:scale(.96)}
    .rolitas-sticker-item img{display:block;width:100%;height:100%;max-width:76px;max-height:76px;object-fit:contain}
    .chat-message-sticker{display:block;width:clamp(112px,38vw,168px);height:auto;max-height:168px;object-fit:contain;margin:2px auto 5px;user-select:none;-webkit-user-drag:none}
    .chat-bubble:has(.chat-message-sticker){min-width:130px}
    .rolitas-sticker-composer{position:relative;width:100%;min-width:0}
    .rolitas-sticker-composer .chat-send-form{position:relative;width:100%;min-width:0}
    @media(max-width:390px){.rolitas-sticker-panel{left:4px;right:4px;padding:9px 10px 9px;gap:0;height:min(310px,42dvh);max-height:min(310px,42dvh)}.rolitas-sticker-grid{grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:76px;gap:7px}.rolitas-sticker-item{height:76px}.rolitas-sticker-item img{max-width:70px;max-height:70px}}
    @media(min-width:600px){.rolitas-sticker-panel{max-width:430px}.rolitas-sticker-grid{grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:90px}.rolitas-sticker-item{height:90px}.rolitas-sticker-item img{max-width:84px;max-height:84px}}
    @media(prefers-reduced-motion:reduce){.rolitas-sticker-item{transition:none}}
  `;
  document.head.appendChild(style);

  const panel = document.createElement("section");
  panel.className = "rolitas-sticker-panel";
  panel.id = "rolitas-sticker-panel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Selector de stickers");
  panel.innerHTML = `<div class="rolitas-sticker-grid"></div>`;
  // El panel debe posicionarse respecto al compositor, no respecto a todo
  // #chat-room. De lo contrario bottom:100% lo manda fuera de la pantalla.
  const stickerComposerParent = sendForm.parentElement;
  if (!stickerComposerParent) {
    rolitasStickerPickerInstalled = false;
    return;
  }

  const composer = document.createElement("div");
  composer.className = "rolitas-sticker-composer";
  composer.style.cssText = "position:relative;width:100%;min-width:0;";
  stickerComposerParent.insertBefore(composer, sendForm);
  composer.appendChild(panel);
  composer.appendChild(sendForm);

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "rolitas-sticker-toggle";
  toggle.id = "rolitas-sticker-toggle";
  toggle.textContent = "☺";
  toggle.title = "Mostrar u ocultar stickers";
  toggle.setAttribute("aria-label", "Mostrar u ocultar stickers");
  toggle.setAttribute("aria-controls", panel.id);
  toggle.setAttribute("aria-expanded", "false");
  sendForm.insertBefore(toggle, messageInput);

  const grid = panel.querySelector(".rolitas-sticker-grid");

  let stickerGridBuilt = false;
  let stickerImageObserver = null;

  function renderStickerGrid() {
    if (stickerGridBuilt) return;
    stickerGridBuilt = true;

    const fragment = document.createDocumentFragment();
    ROLITAS_STICKERS.forEach(sticker => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "rolitas-sticker-item";
      button.dataset.stickerId = sticker.id;
      button.title = sticker.label;
      button.setAttribute("aria-label", `Enviar sticker: ${sticker.label}`);
      const img = document.createElement("img");
      img.dataset.src = getRolitasStickerAssetUrl(sticker.file);
      img.alt = sticker.label;
      img.width = 72;
      img.height = 72;
      img.loading = "lazy";
      img.decoding = "async";
      img.fetchPriority = "low";
      button.appendChild(img);
      fragment.appendChild(button);
    });
    grid.replaceChildren(fragment);

    if ("IntersectionObserver" in window) {
      stickerImageObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const image = entry.target;
          if (image.dataset.src && !image.src) {
            image.src = image.dataset.src;
            image.removeAttribute("data-src");
          }
          observer.unobserve(image);
        });
      }, {
        root: grid,
        rootMargin: "120px 0px",
        threshold: 0.01
      });
      grid.querySelectorAll("img[data-src]").forEach(image => stickerImageObserver.observe(image));
    } else {
      // Compatibilidad con navegadores antiguos: carga diferida nativa.
      grid.querySelectorAll("img[data-src]").forEach(image => {
        image.loading = "lazy";
        image.src = image.dataset.src;
        image.removeAttribute("data-src");
      });
    }
  }

  function closeStickerPicker() {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  }
  toggle.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute("aria-expanded", String(!panel.hidden));
    if (!panel.hidden) renderStickerGrid();
  });
  grid.addEventListener("click", async event => {
    const button = event.target.closest("[data-sticker-id]");
    if (!button || !isAllowedChatUser(currentUser)) return;
    const sticker = ROLITAS_STICKERS_BY_ID.get(button.dataset.stickerId);
    if (!sticker || button.disabled) return;

    button.disabled = true;
    if (sendError) sendError.textContent = "";

    const sendingUser = currentUser;
    try {
      const messageData = {
        type: "sticker",
        stickerId: sticker.id,
        stickerLabel: sticker.label,
        text: "",
        senderUid: sendingUser.uid,
        senderName: getOwnVisibleName(),
        createdAt: serverTimestamp()
      };

      // Esperar confirmación de Firestore permite mostrar el error real
      // y evita aparentar que el sticker se envió cuando las reglas lo rechazan.
      const messageRef = await addDoc(messagesRef, messageData);
      closeStickerPicker();
      scrollToLatestAfterSend();

      Promise.resolve(notifyPeerAboutMessage(messageData, messageRef.id)).catch(error => {
        console.warn("No se pudo notificar el sticker:", error);
      });
    } catch (error) {
      console.error("No se pudo enviar el sticker:", error);
      if (currentUser?.uid === sendingUser.uid && sendError) {
        sendError.textContent = error?.code === "permission-denied"
          ? "Firebase rechazó el sticker. Revisa las reglas de Firestore actualizadas."
          : `No se pudo enviar el sticker. ${error?.message || "Comprueba tu conexión."}`;
      }
    } finally {
      button.disabled = false;
    }
  });
  document.addEventListener("pointerdown", event => {
    if (panel.hidden) return;
    if (panel.contains(event.target) || toggle.contains(event.target)) return;
    closeStickerPicker();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.hidden) closeStickerPicker();
  });
}
installRolitasStickerPicker();

/* ==========================================

   14. ENVIAR MENSAJES

========================================== */

sendForm?.addEventListener("submit", async (event) => {

  event.preventDefault();

  if (!isAllowedChatUser(currentUser)) {

    if (sendError) sendError.textContent = "Esta cuenta no está autorizada para enviar mensajes.";

    return;

  }

  const text = messageInput?.value.trim() || "";

  const selectedFiles = Array.from(attachmentInput?.files || []);

  if (!text && selectedFiles.length === 0) return;

  if (sendError) sendError.textContent = "";

  // TEXTO SIN ARCHIVOS: envío optimista.
  // Firestore actualiza primero su caché local y onSnapshot dibuja la
  // burbuja con hasPendingWrites=true, sin esperar la respuesta del servidor.
  if (selectedFiles.length === 0) {

    const sendingUser = currentUser;

    const replySnapshot = replyingTo ? { ...replyingTo } : null;

    const messageData = {

      text,

      senderUid: sendingUser.uid,

      senderName: getOwnVisibleName(),

      createdAt: serverTimestamp(),

      ...(replySnapshot ? { replyTo: replySnapshot } : {})

    };

    // Vaciar el compositor inmediatamente.
    if (messageInput) messageInput.value = "";

    clearReplyTarget();

    if (sendError) sendError.textContent = "";

    messageInput?.focus();

    try {

      // No usar await: el mensaje aparece desde la caché local de Firestore.
      const sendPromise = addDoc(messagesRef, messageData);
      sendPromise.then(messageRef => notifyPeerAboutMessage(messageData, messageRef.id)).catch(() => {});
      scrollToLatestAfterSend();

      sendPromise.catch((error) => {

        console.error("Firebase rechazó el mensaje:", error);

        if (currentUser?.uid === sendingUser.uid && sendError) {

          sendError.textContent =
            error.code === "permission-denied"
              ? "Firebase rechazó el mensaje por las reglas de Firestore."
              : `No se pudo enviar el mensaje. ${error.message || "Comprueba tu conexión."}`;

        }

      });

    } catch (error) {

      console.error("No se pudo iniciar el envío del mensaje:", error);

      if (sendError) {

        sendError.textContent = `No se pudo enviar el mensaje. ${error.message || "Inténtalo de nuevo."}`;

      }

    }

    return;

  }

  // ARCHIVOS: se conserva la subida a Storage antes de guardar su URL.
  if (sendButton) sendButton.disabled = true;

  if (attachmentButton) attachmentButton.disabled = true;

  try {

    for (let index = 0; index < selectedFiles.length; index++) {

      const file = selectedFiles[index];

      const safeName = file.name.replace(/[\\/:*?"<>|]/g, "_");

      const uniqueName = `${Date.now()}_${crypto.randomUUID()}_${safeName}`;

      const path = `chat-media/${currentUser.uid}/${uniqueName}`;

      const fileRef = storageRef(storage, path);

      if (sendError) {

        sendError.textContent = `Subiendo ${index + 1} de ${selectedFiles.length}: ${file.name}`;

      }

      const metadata = {

        contentType: file.type || "application/octet-stream",

        customMetadata: {

          originalName: file.name,

          ownerUid: currentUser.uid

        }

      };

      await uploadBytes(fileRef, file, metadata);

      const attachmentMessageData = {

        text: index === 0 ? text : "",

        senderUid: currentUser.uid,

        senderName: getOwnVisibleName(),

        createdAt: serverTimestamp(),

        attachment: {

          name: file.name,

          contentType: file.type || "application/octet-stream",

          size: file.size,

          storagePath: path,

          ...(sendAsViewOnce && (file.type.startsWith("image/") || file.type.startsWith("video/"))
            ? { viewOnce: true, viewedBy: {} }
            : {})

        },

        ...(index === 0 && replyingTo ? { replyTo: { ...replyingTo } } : {})

      };

      const attachmentMessageRef = await addDoc(messagesRef, attachmentMessageData);
      notifyPeerAboutMessage(attachmentMessageData, attachmentMessageRef.id);
      scrollToLatestAfterSend();

    }

    if (messageInput) messageInput.value = "";

    if (attachmentInput) attachmentInput.value = "";
    renderAttachmentPreview();

    sendAsViewOnce = false;
    if (viewOnceButton) {
      viewOnceButton.classList.remove("is-active");
      viewOnceButton.setAttribute("aria-pressed", "false");
      viewOnceButton.textContent = "1 · Ver una vez";
      viewOnceButton.title = "Enviar para ver una sola vez";
    }

    clearReplyTarget();

    if (sendError) sendError.textContent = "";

    messageInput?.focus();

  } catch (error) {

    console.error("Error enviando mensaje o archivo:", error);

    if (sendError) {

      const messages = {

        "storage/unauthorized": "Storage rechazó la subida. Revisa sus reglas.",

        "storage/canceled": "La subida fue cancelada.",

        "storage/unknown": "Storage tuvo un error al subir el archivo."

      };

      sendError.textContent =
        messages[error.code] ||
        `No se pudo enviar. ${error.message || "Revisa las reglas de Firebase."}`;

    }

  } finally {

    if (sendButton) sendButton.disabled = false;

    if (attachmentButton) attachmentButton.disabled = false;

  }

});

/* ==========================================

   15. CONTROL GLOBAL DE ACCESO FIREBASE

========================================== */

if (authScreen) {

  authScreen.hidden = false;

}

if (privateContent) {

  privateContent.hidden = true;

}

if (authLoading) {

  authLoading.hidden = false;

}

hideAllScreens();

// Mantiene la sesión en este navegador aunque se cierre la pestaña o el navegador.

// Firebase la conserva en almacenamiento local hasta cerrar sesión o borrar los datos del sitio.

async function startAuthSession() {

  try {

    await setPersistence(auth, browserLocalPersistence);

  } catch (error) {

    console.error("No se pudo establecer la sesión persistente:", error);

    if (authLoading) authLoading.hidden = true;

    if (authScreen) authScreen.hidden = false;

    showGate();

    showStatus("No se pudo restaurar la sesión. Inicia sesión nuevamente.");

    return;

  }

  onAuthStateChanged(auth, async (user) => {
  const previousUid = currentUser?.uid;
  if (!user) {
    clearPrivateChatMediaCache();
    clearPrivateProfileMediaCache();
    if (previousUid) await deleteUserWallpaperCache(previousUid);
  }


  stopPresenceTracking();
  stopProfileSync();

  currentUser = user;

  // Pintar primero la copia IndexedDB de esta cuenta. Firestore y Storage
  // sincronizan en segundo plano y actualizan el fondo si hay una versión nueva.
  if (user && isAllowedChatUser(user)) {
    void restoreCachedWallpaperForUser(user);
  } else {
    window.dispatchEvent(new CustomEvent("rolitas:wallpaper-cleared"));
  }

  if (stopMessagesListener) {

    stopMessagesListener();

    stopMessagesListener = null;

  }

  stopCapsuleSync();

  if (messagesBox) {

    messagesBox.replaceChildren();

  }

  lastRenderedDocs = [];

  olderMessagesDocs = [];

  oldestLoadedMessageDoc = null;

  loadingOlderMessages = false;

  hasMoreOlderMessages = true;

  latestLiveMessagesDocs = [];

  savedChatScrollTop = null;

  hasUserScrolledChat = false;
  userScrollIntentSinceRestore = false;

  pendingInitialScroll = true;

  if (chatRestoreFrame) {

    cancelAnimationFrame(chatRestoreFrame);

    chatRestoreFrame = null;

  }

  if (scrollUpdateFrame) {

    cancelAnimationFrame(scrollUpdateFrame);

    scrollUpdateFrame = null;

  }

  if (sendError) {

    sendError.textContent = "";

  }

  if (user && !isAllowedChatUser(user)) {

    window.dispatchEvent(new CustomEvent("rolitas:auth-state", {
      detail: { user: null }
    }));

    await signOut(auth);

    currentUser = null;

    showGate();

    showStatus("Cuenta no autorizada para este chat");

    return;

  }

  window.dispatchEvent(new CustomEvent("rolitas:auth-state", {
    detail: { user: user && isAllowedChatUser(user) ? user : null }
  }));

  if (user) {

    showChat();

    refreshRolitasPushStatus();

    startProfileSync(user);

    startMessagesListener(user);

    startPresenceTracking(user);

    // Preparar la interfaz sin descargar/sincronizar recuerdos todavía.
    // El listener se iniciará al abrir la pantalla de Cápsula.
    installCapsuleSharedUi();

  } else {

    currentUser = null;

    peerPresence = null;

    if (statusLabel) {

      statusLabel.classList.remove(

        "is-online",

        "is-offline",

        "rolitas-presence"

      );

      statusLabel.textContent = "Conversación privada";

    }

    if (logoutButton) {

      logoutButton.hidden = true;

    }

    showGate();

    showStatus("Inicia sesión para continuar");

  }

  });

}

startAuthSession();

/* ==========================================
   16. CÁPSULA COMPARTIDA: DIARIO DE RECUERDOS
   Los recuerdos se guardan en Firestore.
   Solo se permite leer y crear; no hay borrado
   ni edición desde esta aplicación.
========================================== */

const capsuleEntriesRef = collection(db, "capsuleEntries");
let capsuleCurrentEntries = [];
let capsuleUiInstalled = false;

function capsuleFormatDate(value) {
  const date = value?.toDate ? value.toDate() : new Date(value || 0);
  if (Number.isNaN(date.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(date);
}

function installCapsuleSharedUi() {
  if (capsuleUiInstalled) return true;

  const screen = document.querySelector('[data-app-screen="capsula"]');
  if (!screen) {
    console.warn("Cápsula: no se encontró la pantalla creada por script.js.");
    return false;
  }

  const appGrid = document.querySelector(".app-grid");
  const compose = screen.querySelector(".capsule-compose");
  const archive = screen.querySelector(".capsule-archive");
  const list = screen.querySelector("#capsule-list");
  const feedback = screen.querySelector("#capsule-feedback");
  const titleInput = screen.querySelector("#capsule-title");
  const messageInput = screen.querySelector("#capsule-message");
  const saveButton = screen.querySelector("#capsule-save");

  if (!compose || !archive || !list || !saveButton || !titleInput || !messageInput) {
    console.warn("Cápsula: faltan elementos de la interfaz. Revisa la sección Cápsula de script.js.");
    return false;
  }

  if (appGrid && !appGrid.querySelector('[data-open-app="capsula"]')) {
    const iconButton = document.createElement("button");
    iconButton.type = "button";
    iconButton.className = "app-icon";
    iconButton.dataset.openApp = "capsula";
    iconButton.innerHTML = `
      <span class="app-icon-image capsule-home-icon" aria-hidden="true">
        <i class="fa-solid fa-book-open"></i>
      </span>
      <span class="app-icon-label">Cápsula</span>`;
    appGrid.appendChild(iconButton);
  }

  // Reutilizar el único menú que ya crea script.js.
  // Antes se insertaba otro menú encima y por eso aparecían dos tarjetas iguales.
  const choice = screen.querySelector("#capsule-choice");
  const viewButton = screen.querySelector("#capsule-view");
  const writeButton = screen.querySelector("#capsule-write");

  if (!choice || !viewButton || !writeButton) {
    console.warn("Cápsula: no se encontró el menú original de opciones.");
    return false;
  }

  viewButton.dataset.capsuleChoice = "view";
  writeButton.dataset.capsuleChoice = "write";

  compose.hidden = true;
  archive.hidden = true;
  list.replaceChildren();

  const style = document.createElement("style");
  style.id = "rolitas-capsule-no-delete";
  style.textContent = `
    .capsule-delete,[data-delete-capsule]{display:none!important}
    .capsule-screen .capsule-small-back,
    .capsule-screen .capsule-back{display:none!important}
    .capsule-change-choice{display:none!important}
    .capsule-sync-note{display:none!important}
    .capsule-screen,
    .capsule-screen * { scrollbar-width:none; }
    .capsule-screen::-webkit-scrollbar,
    .capsule-screen *::-webkit-scrollbar { display:none;width:0;height:0; }
  `;
  if (!document.getElementById(style.id)) document.head.appendChild(style);

  function showChoice() {
    choice.hidden = false;
    compose.hidden = true;
    archive.hidden = true;
  }

  function showView(view) {
    choice.hidden = true;
    compose.hidden = view !== "write";
    archive.hidden = view !== "view";
    if (view === "write") titleInput.focus({ preventScroll: true });
  }

  choice.addEventListener("click", event => {
    const button = event.target.closest("[data-capsule-choice]");
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    showView(button.dataset.capsuleChoice);
  }, true);

  screen.querySelectorAll("[data-capsule-menu]").forEach(button => {
    button.addEventListener("click", event => {
      event.preventDefault();
      showChoice();
    });
  });

  // Al volver a abrir Cápsula, mostrar solamente el menú original.
  // La sincronización de Firestore se activa únicamente mientras la pantalla
  // está abierta y se detiene al salir, evitando mantener 200 recuerdos
  // escuchándose en segundo plano durante toda la sesión.
  const observer = new MutationObserver(() => {
    if (!screen.hidden) {
      showChoice();
      if (currentUser && isAllowedChatUser(currentUser)) {
        startCapsuleSync(currentUser);
      }
    } else {
      stopCapsuleSync();
    }
  });
  observer.observe(screen, { attributes: true, attributeFilter: ["hidden"] });

  // Capturar antes que los listeners antiguos: no guardar localmente ni borrar.
  document.addEventListener("click", async event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const deleteButton = target.closest(
      "#capsule-list [data-delete-capsule], #capsule-list .capsule-delete"
    );
    if (deleteButton) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (feedback) feedback.textContent = "Los recuerdos de nuestra Cápsula no se pueden borrar.";
      return;
    }

    const clickedSave = target.closest("#capsule-save");
    if (!clickedSave) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    if (!isAllowedChatUser(currentUser)) {
      if (feedback) feedback.textContent = "Inicia sesión con una de las dos cuentas autorizadas para guardar recuerdos.";
      return;
    }

    const title = titleInput.value.trim().slice(0, 70);
    const message = messageInput.value.trim().slice(0, 1200);
    if (!title || !message) {
      if (feedback) feedback.textContent = "Escribe un título y un recuerdo antes de guardarlo.";
      return;
    }

    clickedSave.disabled = true;
    if (feedback) feedback.textContent = "Guardando nuestro recuerdo...";
    try {
      await addDoc(capsuleEntriesRef, {
        title,
        message,
        authorUid: currentUser.uid,
        authorEmail: currentUser.email || "",
        createdAt: serverTimestamp()
      });

      titleInput.value = "";
      messageInput.value = "";
      const counter = screen.querySelector("#capsule-counter");
      if (counter) counter.textContent = "0 / 1200";
      if (feedback) feedback.textContent = "Nuestro recuerdo quedó guardado. Ahora los dos podemos verlo. ♥";
      showView("view");
    } catch (error) {
      console.error("No se pudo guardar el recuerdo compartido:", error);
      if (feedback) feedback.textContent = "No se pudo guardar. Revisa las reglas de Firestore para capsuleEntries.";
    } finally {
      clickedSave.disabled = false;
    }
  }, true);

  capsuleUiInstalled = true;

  // Cubrir también el caso en que Cápsula ya esté visible al instalar la UI.
  if (!screen.hidden && currentUser && isAllowedChatUser(currentUser)) {
    startCapsuleSync(currentUser);
  }

  return true;
}

function renderSharedCapsuleEntries(snapshot) {
  const screen = document.querySelector('[data-app-screen="capsula"]');
  const list = screen?.querySelector("#capsule-list");
  const empty = screen?.querySelector("#capsule-empty");
  const total = screen?.querySelector("#capsule-total");
  if (!list || !empty || !total) return;

  capsuleCurrentEntries = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
  list.replaceChildren();
  empty.hidden = capsuleCurrentEntries.length > 0;
  total.textContent = String(capsuleCurrentEntries.length);

  const fragment = document.createDocumentFragment();
  capsuleCurrentEntries.forEach(entry => {
    const article = document.createElement("article");
    article.className = "capsule-entry";

    const date = document.createElement("span");
    date.className = "capsule-entry-date";
    date.textContent = capsuleFormatDate(entry.createdAt);

    const heading = document.createElement("h3");
    heading.textContent = String(entry.title || "Un recuerdo");

    const message = document.createElement("p");
    message.textContent = String(entry.message || "");

    const author = document.createElement("span");
    author.className = "capsule-entry-author";
    author.textContent = entry.authorUid === currentUser?.uid
      ? "Lo guardaste tú"
      : "Lo guardó la otra persona";
    author.style.cssText = "display:block;margin-top:10px;color:#f0b2cf;font-size:11px;font-weight:700;letter-spacing:.1px";

    article.append(date, heading, message, author);
    fragment.appendChild(article);
  });
  list.appendChild(fragment);
}

let capsuleListenerUserUid = null;

function startCapsuleSync(user) {
  if (!isAllowedChatUser(user)) return;
  installCapsuleSharedUi();

  // Evitar abrir dos listeners para la misma cuenta si coinciden varios
  // eventos de navegación o una actualización de la interfaz.
  if (stopCapsuleListener && capsuleListenerUserUid === user.uid) return;

  if (stopCapsuleListener) {
    stopCapsuleListener();
    stopCapsuleListener = null;
    capsuleListenerUserUid = null;
  }

  const capsuleQuery = query(capsuleEntriesRef, orderBy("createdAt", "desc"), limit(200));
  capsuleListenerUserUid = user.uid;
  stopCapsuleListener = onSnapshot(
    capsuleQuery,
    (snapshot) => {
      if (currentUser?.uid !== user.uid) return;
      renderSharedCapsuleEntries(snapshot);
    },
    (error) => {
      console.error("Error sincronizando Cápsula:", error);
      const feedback = document.querySelector('[data-app-screen="capsula"] #capsule-feedback');
      if (feedback) feedback.textContent = "No se pudieron cargar los recuerdos. Revisa las reglas de Firestore.";
    }
  );
}

function stopCapsuleSync() {
  if (stopCapsuleListener) {
    stopCapsuleListener();
    stopCapsuleListener = null;
  }
  capsuleListenerUserUid = null;
  capsuleCurrentEntries = [];
}


/* Protección disuasoria del visor de una sola visualización.
   Los navegadores web no permiten bloquear de forma fiable capturas del SO. */
document.addEventListener("visibilitychange", () => {
  if (document.hidden && viewOnceOverlay && !viewOnceOverlay.hidden) {
    viewOnceOverlay._close?.();
  }
});
document.addEventListener("keydown", (event) => {
  if (!viewOnceOverlay || viewOnceOverlay.hidden) return;
  if (event.key === "PrintScreen") {
    event.preventDefault();
    viewOnceOverlay._close?.();
  }
});
document.addEventListener("contextmenu", (event) => {
  if (viewOnceOverlay && !viewOnceOverlay.hidden) event.preventDefault();
});

window.addEventListener("beforeunload", () => {
  previewObjectUrls.forEach(url => URL.revokeObjectURL(url));
});



/* ==========================================================
   MENSAJES — RESTAURAR APARIENCIA NORMAL (MODO CLARO)
   Independiente del tema global del teléfono.
========================================================== */
(function restoreMessagesLightAppearance() {
  const id = "rolitas-messages-light-mode";
  if (document.getElementById(id)) return;
  const style = document.createElement("style");
  style.id = id;
  style.textContent = `
    #auth-screen, #private-content, #chat-room,
    #profileOnboarding, .rolitas-profile-onboarding,
    #chat-messages, #chat-send-form {
      color-scheme: light !important;
    }

    #auth-screen, #private-content, #chat-room,
    .rolitas-profile-onboarding {
      --onboarding-heading:#493747;
      --onboarding-muted:#90788a;
      --onboarding-input-bg:#fff;
      --onboarding-input-border:#ead4e1;
      --onboarding-input-text:#493747;
    }

    .rolitas-profile-onboarding,
    .rolitas-profile-onboarding .rolitas-profile-onboarding-card {
      background:#fffafd !important;
      color:#493747 !important;
      border-color:#ead4e1 !important;
    }
    .rolitas-profile-onboarding h3,
    .rolitas-profile-onboarding label {
      color:#493747 !important;
    }
    .rolitas-profile-onboarding p,
    .rolitas-profile-onboarding small,
    .rolitas-profile-onboarding .rolitas-profile-hint {
      color:#90788a !important;
    }
    .rolitas-profile-onboarding input[type="text"],
    .rolitas-profile-onboarding input[type="email"],
    .rolitas-profile-onboarding textarea {
      background:#fff !important;
      color:#493747 !important;
      border-color:#ead4e1 !important;
      color-scheme:light !important;
    }
    #chat-messages {
      background:#fffafd !important;
      color:#59465a !important;
    }
    #chat-send-form {
      background:#fffafd !important;
      color:#59465a !important;
      border-color:#f0dce8 !important;
    }
    #chat-send-form input,
    #chat-send-form textarea {
      background:#fff !important;
      color:#59465a !important;
      border-color:#ead4e1 !important;
      color-scheme:light !important;
    }
    #chat-send-form input::placeholder,
    #chat-send-form textarea::placeholder {
      color:#aa91a4 !important;
      opacity:1;
    }
  `;
  document.head.appendChild(style);
})();

