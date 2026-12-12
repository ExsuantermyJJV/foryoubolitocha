import admin from "firebase-admin";
import * as webpush from "web-push";

const allowedUsers = Object.freeze({
  "ZdFf6SgJ41gaEpt7Yl9qMBVQrsm1": "8pYAVJvtRXhExidqcs9RjxuLAUk2",
  "8pYAVJvtRXhExidqcs9RjxuLAUk2": "ZdFf6SgJ41gaEpt7Yl9qMBVQrsm1"
});

const response = (statusCode, data) => ({
  statusCode,
  headers: {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  },
  body: JSON.stringify(data)
});

function getHeader(event, name) {
  const target = name.toLowerCase();
  const headers = event.headers || {};
  const key = Object.keys(headers).find(item => item.toLowerCase() === target);
  return key ? headers[key] : "";
}

function getAdminApp() {
  if (admin.apps.length) return admin.app();

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT no está configurada.");
  }

  let serviceAccount;
  try {
    serviceAccount = JSON.parse(raw);
  } catch (error) {
    throw new Error(
      `FIREBASE_SERVICE_ACCOUNT no contiene JSON válido: ${error.message}`
    );
  }

  if (serviceAccount.private_key) {
    serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
  }

  if (!serviceAccount.project_id || !serviceAccount.client_email || !serviceAccount.private_key) {
    throw new Error(
      "FIREBASE_SERVICE_ACCOUNT está incompleta: requiere project_id, client_email y private_key."
    );
  }

  return admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: serviceAccount.project_id
  });
}

function getErrorInfo(error) {
  return {
    name: error?.name || "Error",
    message: error?.message || String(error),
    code: error?.code || null,
    statusCode: error?.statusCode || null,
    stack: error?.stack || null
  };
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return response(405, { error: "Método no permitido." });
  }

  try {
    const authorization = getHeader(event, "authorization");
    const token = authorization.startsWith("Bearer ")
      ? authorization.slice(7).trim()
      : "";

    if (!token) {
      return response(401, { error: "Falta autenticación." });
    }

    // 1. Inicializar Firebase Admin y validar el token del usuario.
    const app = getAdminApp();
    const decoded = await admin.auth(app).verifyIdToken(token);

    const recipientUid = allowedUsers[decoded.uid];
    if (!recipientUid) {
      return response(403, { error: "Cuenta no autorizada." });
    }

    // 2. Validar el cuerpo de la solicitud.
    let input;
    try {
      input = JSON.parse(event.body || "{}");
    } catch {
      return response(400, { error: "El cuerpo de la solicitud no contiene JSON válido." });
    }

    const messageId = String(input.messageId || "").trim().slice(0, 160);
    if (!messageId) {
      return response(400, { error: "Falta el ID del mensaje." });
    }

    // 3. Validar las claves VAPID.
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;

    if (!publicKey || !privateKey) {
      console.error("[send-push] Faltan VAPID_PUBLIC_KEY o VAPID_PRIVATE_KEY.");
      return response(500, {
        error: "La configuración de notificaciones push está incompleta."
      });
    }

    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:admin@example.com",
      publicKey.trim(),
      privateKey.trim()
    );

    // 4. Consultar los dispositivos del destinatario.
    const db = admin.firestore(app);
    const devicesSnapshot = await db
      .collection("pushSubscriptions")
      .doc(recipientUid)
      .collection("devices")
      .get();

    if (devicesSnapshot.empty) {
      return response(200, {
        sent: 0,
        message: "El destinatario aún no tiene dispositivos suscritos."
      });
    }

    const payload = JSON.stringify({
      title: String(input.senderName || "Nuestras Rolitas").slice(0, 60),
      body: String(input.text || "Te ha enviado un mensaje.").slice(0, 180),
      icon: "/img/icon-192.png",
      badge: "/img/icon-192.png",
      tag: `nuestras-rolitas-${messageId}`,
      data: { url: "/", messageId }
    });

    // 5. Enviar a todos los dispositivos registrados.
    let sent = 0;
    let failed = 0;
    const expiredRefs = [];

    const results = await Promise.allSettled(
      devicesSnapshot.docs.map(async item => {
        const subscription = item.data()?.subscription;

        if (
          !subscription?.endpoint ||
          !subscription?.keys?.p256dh ||
          !subscription?.keys?.auth
        ) {
          console.warn("[send-push] Suscripción incompleta:", item.id);
          failed++;
          return;
        }

        try {
          await webpush.sendNotification(subscription, payload, { TTL: 3600 });
          sent++;
        } catch (error) {
          failed++;

          const status = Number(error?.statusCode || 0);
          console.error("[send-push] Error Web Push:", {
            deviceId: item.id,
            statusCode: status,
            message: error?.message || String(error)
          });

          if (status === 404 || status === 410) {
            expiredRefs.push(item.ref);
          }
        }
      })
    );

    // Reportar fallos inesperados en tareas de envío.
    results.forEach((result, index) => {
      if (result.status === "rejected") {
        console.error("[send-push] Fallo inesperado en dispositivo:", {
          deviceId: devicesSnapshot.docs[index]?.id,
          error: getErrorInfo(result.reason)
        });
      }
    });

    // Eliminar suscripciones vencidas sin hacer fallar todo el envío.
    const cleanup = await Promise.allSettled(
      expiredRefs.map(ref => ref.delete())
    );

    cleanup.forEach(result => {
      if (result.status === "rejected") {
        console.error("[send-push] No se pudo eliminar una suscripción vencida:", 
          getErrorInfo(result.reason)
        );
      }
    });

    return response(200, {
      sent,
      failed,
      removedExpired: expiredRefs.length
    });

  } catch (error) {
    // El detalle queda en Netlify Function logs; no se exponen credenciales al navegador.
    console.error("[send-push] ERROR INTERNO:", getErrorInfo(error));

    return response(500, {
      error: "Error interno al enviar la notificación.",
      code: error?.code || error?.name || "INTERNAL_ERROR"
    });
  }
}
