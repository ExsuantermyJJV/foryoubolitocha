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

  getDownloadURL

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

    .chat-bubble{cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:pan-y}

    .chat-bubble:active{filter:brightness(.985)}

    .chat-bubble--mine .chat-reply-quote{background:rgba(255,255,255,.55)}

    .chat-reply-target-highlight{outline:2px solid #c47ba6;outline-offset:3px;transition:outline .2s}
    .chat-bubble{position:relative;overflow:visible}

    /* Menú de reacciones: limpio, redondeado y fácil de tocar */
    .chat-reaction-picker{position:absolute;z-index:40;left:8px;bottom:calc(100% + 8px);display:flex;align-items:center;gap:5px;padding:7px 9px;border:1px solid rgba(173,86,137,.18);border-radius:28px;background:rgba(255,255,255,.98);box-shadow:0 8px 26px rgba(66,35,58,.16);white-space:nowrap;backdrop-filter:blur(10px);animation:rolitasReactionIn .16s ease-out}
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
  });
}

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
    .rolitas-view-once-overlay{position:fixed;inset:0;z-index:1000000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:22px;box-sizing:border-box;background:#09070d;color:#fff}
    .rolitas-view-once-overlay[hidden]{display:none!important}
    .rolitas-view-once-overlay .rolitas-once-media{display:block;max-width:96vw;max-height:78vh;object-fit:contain;border-radius:12px;-webkit-user-drag:none;user-select:none;-webkit-user-select:none}\n    .rolitas-view-once-overlay::after{content:"NUESTRAS ROLITAS · CONTENIDO PRIVADO";position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;pointer-events:none;color:rgba(255,255,255,.16);font-size:clamp(12px,2vw,20px);font-weight:800;letter-spacing:.12em;text-align:center;transform:rotate(-24deg);text-shadow:0 1px 2px #000;opacity:.75}
    .rolitas-view-once-overlay video{width:min(96vw,850px);background:#000}
    .rolitas-view-once-close{position:absolute;top:16px;right:17px;width:44px;height:44px;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;font-size:28px;cursor:pointer}
    .rolitas-view-once-caption{font-size:12px;color:rgba(255,255,255,.8);text-align:center}
    .chat-view-once-card{display:flex;align-items:center;gap:12px;width:min(100%,260px);padding:13px 14px;box-sizing:border-box;border:1px solid rgba(190,115,164,.28);border-radius:15px;background:linear-gradient(135deg,rgba(190,115,164,.13),rgba(255,255,255,.07));color:inherit;text-align:left;cursor:pointer}
    .chat-view-once-card:disabled{opacity:.68;cursor:default}
    .chat-view-once-icon{display:grid;place-items:center;width:42px;height:42px;flex:0 0 42px;border-radius:13px;background:linear-gradient(145deg,#c66aa2,#87518e);color:white;font-size:21px}
    .chat-view-once-copy{display:flex;min-width:0;flex-direction:column;gap:3px}
    .chat-view-once-copy strong{font-size:12px}
    .chat-view-once-copy small{font-size:10px;opacity:.72}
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
  caption.textContent = "Este contenido ya no podrá volver a abrirse desde el chat.";

  const mediaHost = document.createElement("div");
  mediaHost.className = "rolitas-view-once-media-host";

  const closeViewer = () => {
    const media = mediaHost.querySelector("video");
    if (media) {
      media.pause();
      media.removeAttribute("src");
      media.load();
    }
    mediaHost.replaceChildren();
    viewOnceOverlay.hidden = true;
    document.body.classList.remove("rolitas-view-once-open");
  };

  close.addEventListener("click", closeViewer);

  // Protección disuasoria del navegador: cerrar el visor al perder foco,
  // cambiar de pestaña o recibir Impr Pant. No bloquea capturas nativas.
  const protectVisibleContent = () => {
    if (!viewOnceOverlay || viewOnceOverlay.hidden) return;
    closeViewer();
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) protectVisibleContent();
  });
  window.addEventListener("blur", protectVisibleContent);
  document.addEventListener("keydown", (event) => {
    if (event.key === "PrintScreen" && viewOnceOverlay && !viewOnceOverlay.hidden) {
      event.preventDefault();
      protectVisibleContent();
    }
  }, true);
  viewOnceOverlay.addEventListener("contextmenu", (event) => event.preventDefault());
  viewOnceOverlay.addEventListener("dragstart", (event) => event.preventDefault());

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
      !storedAttachment.url ||
      storedAttachment.url !== attachment.url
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
  if (!attachment?.url || !currentUser || !messageId) return;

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

    ensureViewOnceViewer()._show({
      url: attachment.url,
      type: attachment.contentType || "",
      name: attachment.name || "Contenido"
    });
  } catch (error) {
    console.error("No se pudo abrir el contenido de una sola visualización:", error);
    if (sendError) {
      sendError.textContent = error.code === "permission-denied"
        ? "Firebase bloqueó el registro de visualización. Revisa las reglas de Firestore."
        : "No se pudo confirmar la apertura. Por seguridad, el contenido no se mostrará.";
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

  const url = attachment?.url || "";

  const type = attachment?.contentType || "";

  const name = attachment?.name || "Archivo adjunto";

  const isImageOrVideo = type.startsWith("image/") || type.startsWith("video/");

  if (attachment?.viewOnce && isImageOrVideo) {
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
    heading.textContent = type.startsWith("video/") ? "Video · Ver una vez" : "Foto · Ver una vez";
    const sub = document.createElement("small");
    sub.textContent = viewed && !isSender
      ? "Ya abriste este contenido"
      : isSender
        ? (Object.keys(attachment.viewedBy || {}).length ? "Abierta" : "Enviada · Ver contenido")
        : "Pulsa para abrir · Solo una vez";
    copy.append(heading, sub);
    card.append(icon, copy);
    if (!viewed || isSender) {
      card.addEventListener("click", () => openViewOnceAttachment(messageId, attachment, senderUid));
    }
    wrapper.appendChild(card);

  } else if (url && type.startsWith("image/")) {

    const image = document.createElement("img");

    image.src = url;

    image.alt = name;

    image.loading = "lazy";

    image.tabIndex = 0;

    image.setAttribute("role", "button");

    image.setAttribute("aria-label", `Ampliar imagen: ${name}`);

    const openImage = () => ensureImageViewer()._showImage(url, name);

    image.addEventListener("click", openImage);

    image.addEventListener("keydown", (event) => {

      if (event.key === "Enter" || event.key === " ") {

        event.preventDefault();

        openImage();

      }

    });

    wrapper.appendChild(image);

  } else if (url && type.startsWith("video/")) {

    const video = document.createElement("video");

    video.src = url;

    video.controls = true;

    video.preload = "metadata";

    video.playsInline = true;

    wrapper.appendChild(video);

  } else {

    const fileRow = document.createElement("div");

    fileRow.className = "chat-attachment-file";

    const link = document.createElement("a");

    link.href = url || "#";

    link.target = "_blank";

    link.rel = "noopener noreferrer";

    link.textContent = `📎 ${name}`;

    if (!url) link.removeAttribute("href");

    const details = document.createElement("span");

    details.className = "chat-attachment-name";

    details.textContent = formatFileSize(Number(attachment?.size || 0));

    fileRow.append(link, details);

    wrapper.appendChild(fileRow);

  }

  return wrapper;

}

/* ==========================================

   4. ESTADO DEL CHAT

========================================== */

let currentUser = null;

let stopMessagesListener = null;

let stopCapsuleListener = null;

let stopPresenceListener = null;

let stopConnectionListener = null;

let presenceRefreshInterval = null;

let peerPresence = null;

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

  if (room) room.hidden = false;

  if (logoutButton) logoutButton.hidden = false;

  showStatus("Conectado · chat");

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

      min-height: 18px;

      color: #9b8798;

      font-size: 0.88rem;

      line-height: 1.35;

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

  if (!timestamp || !Number.isFinite(Number(timestamp))) {

    return "Última conexión no disponible";

  }

  const elapsed = Math.max(0, Date.now() - Number(timestamp));

  const minutes = Math.floor(elapsed / 60000);

  if (minutes < 1) return "Última vez hace un momento";

  if (minutes === 1) return "Última vez hace 1 minuto";

  if (minutes < 60) {

    return `Última vez hace ${minutes} minutos`;

  }

  const hours = Math.floor(minutes / 60);

  if (hours === 1) return "Última vez hace 1 hora";

  if (hours < 24) return `Última vez hace ${hours} horas`;

  const days = Math.floor(hours / 24);

  if (days === 1) return "Última vez hace 1 día";

  return `Última vez hace ${days} días`;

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

      // reportar cero aunque el usuario nunca haya elegido esa posición.

      if (pendingInitialScroll || !hasUserScrolledChat || savedChatScrollTop === null) {

        scrollChatToBottom();

        pendingInitialScroll = false;

        savedChatScrollTop = messagesBox.scrollTop;

        markConversationReadIfAtBottom();

        return;

      }

      userScrollIntentSinceRestore = false;
      scrollChatTo(savedChatScrollTop);

    });

  });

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

    await updateDoc(doc(db, "chats", "rolitas-privado", "messages", messageId), fields);

  } catch (error) {

    console.warn("No se pudo actualizar el estado del mensaje:", error);

  } finally {

    receiptWritesInFlight.delete(key);

  }

}

function markIncomingMessagesDelivered(docs) {

  if (!currentUser) return;

  for (const item of docs) {

    const data = item.data();

    if (data.senderUid !== currentUser.uid && !data.deliveredAt) {

      updateMessageReceipt(item.id, { deliveredAt: serverTimestamp() });

    }

  }

}

function markIncomingMessagesRead(docs) {

  if (!currentUser || !isChatScreenVisible() || !isNearChatBottom()) return;

  for (const item of docs) {

    const data = item.data();

    if (data.senderUid !== currentUser.uid && !data.readAt) {

      const receipt = { readAt: serverTimestamp() };

      // Si aún no se registró la entrega, guardar ambos estados juntos.

      if (!data.deliveredAt) receipt.deliveredAt = serverTimestamp();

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
    if (!mine && data.jamInvite && typeof data.jamInvite === "object" && data.jamInvite.type === "music") {

      const jamInviteCard = document.createElement("section");
      jamInviteCard.className = "chat-game-invite chat-jam-invite";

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
          detail: { roomId: String(data.jamInvite.roomId || "rolitas-privado") }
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

    // Tocar el mensaje responde. Mantenerlo presionado abre el menú de
    // reacciones y la opción Responder, evitando que ambos gestos choquen.
    const replyMessage = () => {
      setReplyTarget({
        messageId: item.id,
        text: data.text || "",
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
    bubble.appendChild(reactionPicker);

    const reactionList = createReactionList(data, item.id);
    // La reacción comparte la misma fila de metadatos que la hora y los checks.
    if (reactionList) meta.insertBefore(reactionList, time);

    let longPressTimer = null;
    let longPressTriggered = false;
    let pointerStartX = 0;
    let pointerStartY = 0;

    bubble.addEventListener("pointerdown", (event) => {
      if (event.target.closest("button")) return;
      longPressTriggered = false;
      pointerStartX = event.clientX;
      pointerStartY = event.clientY;
      clearTimeout(longPressTimer);
      longPressTimer = setTimeout(() => {
        longPressTriggered = true;
        closeReactionPickers(reactionPicker);
        reactionPicker.hidden = false;
      }, 550);
    });

    const cancelLongPress = () => {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    };

    bubble.addEventListener("pointermove", (event) => {
      if (Math.abs(event.clientX - pointerStartX) > 10 || Math.abs(event.clientY - pointerStartY) > 10) {
        cancelLongPress();
      }
    }, { passive: true });
    bubble.addEventListener("pointerup", cancelLongPress);
    bubble.addEventListener("pointerleave", cancelLongPress);
    bubble.addEventListener("pointercancel", cancelLongPress);
    bubble.addEventListener("click", (event) => {
      if (event.target.closest("button")) return;
      if (longPressTriggered) {
        longPressTriggered = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      closeReactionPickers();
      replyMessage();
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

                senderName: data.senderName || "Nuevo mensaje",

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

      senderName: "Usuario",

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

      const downloadURL = await getDownloadURL(fileRef);

      await addDoc(messagesRef, {

        text: index === 0 ? text : "",

        senderUid: currentUser.uid,

        senderName: "Usuario",

        createdAt: serverTimestamp(),

        attachment: {

          name: file.name,

          contentType: file.type || "application/octet-stream",

          size: file.size,

          url: downloadURL,

          storagePath: path,

          ...(sendAsViewOnce && (file.type.startsWith("image/") || file.type.startsWith("video/"))
            ? { viewOnce: true, viewedBy: {} }
            : {})

        },

        ...(index === 0 && replyingTo ? { replyTo: { ...replyingTo } } : {})

      });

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

  stopPresenceTracking();

  currentUser = user;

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

    startMessagesListener(user);

    startPresenceTracking(user);

    startCapsuleSync(user);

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
  const observer = new MutationObserver(() => {
    if (!screen.hidden) showChoice();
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

function startCapsuleSync(user) {
  if (!isAllowedChatUser(user)) return;
  installCapsuleSharedUi();

  if (stopCapsuleListener) {
    stopCapsuleListener();
    stopCapsuleListener = null;
  }

  const capsuleQuery = query(capsuleEntriesRef, orderBy("createdAt", "desc"), limit(200));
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
