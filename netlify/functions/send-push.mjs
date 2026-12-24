import { getApps, initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import * as webpush from "web-push";

const allowedUsers = Object.freeze({
  "ZdFf6SgJ41gaEpt7Yl9qMBVQrsm1": "8pYAVJvtRXhExidqcs9RjxuLAUk2",
  "8pYAVJvtRXhExidqcs9RjxuLAUk2": "ZdFf6SgJ41gaEpt7Yl9qMBVQrsm1"
});

const PUSH_TTL_SECONDS = 60 * 60;
const MAX_ERROR_TEXT = 500;

const response = (statusCode, data) => ({
  statusCode,
  headers: {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  },
  body: JSON.stringify(data)
});

function getHeader(event, name) {
  const headers = event.headers || {};
  const target = name.toLowerCase();
  const key = Object.keys(headers).find(
    headerName => headerName.toLowerCase() === target
  );
  return key ? String(headers[key] || "") : "";
}

function getAdminApp() {
  const existingApps = getApps();
  if (existingApps.length > 0) return existingApps[0];

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    throw new Error("Falta FIREBASE_SERVICE_ACCOUNT en las variables de Netlify.");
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
    serviceAccount.private_key =
      serviceAccount.private_key.replace(/\\n/g, "\n");
  }

  if (
    !serviceAccount.project_id ||
    !serviceAccount.client_email ||
    !serviceAccount.private_key
  ) {
    throw new Error(
      "FIREBASE_SERVICE_ACCOUNT está incompleta. Debe incluir project_id, client_email y private_key."
    );
  }

  return initializeApp({
    credential: cert(serviceAccount),
    projectId: serviceAccount.project_id
  });
}

function endpointHost(endpoint) {
  try {
    return new URL(endpoint).host;
  } catch {
    return "unavailable";
  }
}

// Elimina URLs y posibles credenciales del texto antes de devolverlo/loguearlo.
function sanitizeText(value) {
  if (value === undefined || value === null) return null;

  return String(value)
    .replace(/https?:\/\/\S+/gi, "[URL ocultada]")
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [oculto]")
    .replace(/[\r\n\t]+/g, " ")
    .slice(0, MAX_ERROR_TEXT);
}

function getErrorInfo(error, subscription) {
  return {
    name: String(error?.name || "Error").slice(0, 80),
    code: error?.code ?? null,
    statusCode: Number(error?.statusCode || 0),
    message: sanitizeText(error?.message || error || "Error desconocido"),
    // En web-push, body suele contener la explicación del servicio push.
    providerBody: sanitizeText(error?.body),
    // Solo registramos el host, nunca la URL completa del endpoint.
    endpointHost: endpointHost(subscription?.endpoint)
  };
}

function classifyFailure(statusCode, error) {
  if (statusCode === 404 || statusCode === 410) return "subscription_expired";
  if (statusCode === 401 || statusCode === 403) return "push_service_rejected_request";
  if (statusCode === 400) return "invalid_subscription_or_payload";
  if (statusCode === 413) return "payload_too_large";
  if (statusCode === 429) return "push_service_rate_limited";
  if (statusCode >= 500) return "push_service_error";
  if (statusCode === 0) {
    return error?.code
      ? `transport_error_${String(error.code).slice(0, 50)}`
      : "network_or_unknown_transport_error";
  }
  return "unknown_push_error";
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return response(405, { error: "Método no permitido." });
  }

  try {
    // 1. Autenticar al remitente.
    const authorization = getHeader(event, "authorization");
    const token = authorization.startsWith("Bearer ")
      ? authorization.slice(7).trim()
      : "";

    if (!token) {
      return response(401, { error: "Falta autenticación." });
    }

    const app = getAdminApp();
    const decoded = await getAuth(app).verifyIdToken(token);
    const recipientUid = allowedUsers[decoded.uid];

    if (!recipientUid) {
      return response(403, { error: "Cuenta no autorizada." });
    }

    // 2. Validar la solicitud.
    let input;
    try {
      input = JSON.parse(event.body || "{}");
    } catch {
      return response(400, {
        error: "El cuerpo de la solicitud no contiene JSON válido."
      });
    }

    const messageId = String(input.messageId || "").trim().slice(0, 160);
    if (!messageId) {
      return response(400, { error: "Falta el ID del mensaje." });
    }

    // 3. Configuración VAPID.
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;

    if (!publicKey || !privateKey) {
      console.error("[send-push] Faltan las variables VAPID.");
      return response(500, {
        error: "La configuración de notificaciones push está incompleta."
      });
    }

    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:admin@example.com",
      publicKey.trim(),
      privateKey.trim()
    );

    // 4. Buscar las suscripciones del destinatario.
    const db = getFirestore(app);
    const devicesSnapshot = await db
      .collection("pushSubscriptions")
      .doc(recipientUid)
      .collection("devices")
      .get();

    if (devicesSnapshot.empty) {
      return response(200, {
        sent: 0,
        failed: 0,
        removedExpired: 0,
        cleanupFailed: 0,
        diagnostics: [],
        message: "El destinatario aún no tiene dispositivos suscritos."
      });
    }

    // 5. Contenido de la notificación.
    const payload = JSON.stringify({
      title: String(input.senderName || "Nuestras Rolitas").slice(0, 60),
      body: String(input.text || "Te ha enviado un mensaje.").slice(0, 180),
      icon: "/img/icon-192.png",
      badge: "/img/icon-192.png",
      tag: `nuestras-rolitas-${messageId}`,
      data: {
        url: "/",
        messageId
      }
    });

    // 6. Enviar a cada suscripción de forma independiente.
    const expiredRefs = [];
    const sendResults = await Promise.allSettled(
      devicesSnapshot.docs.map(async item => {
        const subscription = item.data()?.subscription;

        if (
          !subscription?.endpoint ||
          !subscription?.keys?.p256dh ||
          !subscription?.keys?.auth
        ) {
          return {
            deviceId: item.id,
            ok: false,
            statusCode: 0,
            category: "incomplete_subscription",
            endpointHost: endpointHost(subscription?.endpoint),
            message: "Faltan endpoint, keys.p256dh o keys.auth."
          };
        }

        try {
          const pushResponse = await webpush.sendNotification(
            subscription,
            payload,
            { TTL: PUSH_TTL_SECONDS }
          );

          return {
            deviceId: item.id,
            ok: true,
            statusCode: Number(pushResponse?.statusCode || 201),
            category: "accepted_by_push_service",
            endpointHost: endpointHost(subscription.endpoint),
            message: "El servicio Push aceptó la notificación."
          };
        } catch (error) {
          const info = getErrorInfo(error, subscription);

          if (info.statusCode === 404 || info.statusCode === 410) {
            expiredRefs.push(item.ref);
          }

          const diagnostic = {
            deviceId: item.id,
            ok: false,
            statusCode: info.statusCode,
            category: classifyFailure(info.statusCode, error),
            errorName: info.name,
            errorCode: info.code,
            endpointHost: info.endpointHost,
            message: info.message,
            providerBody: info.providerBody
          };

          console.error("[send-push] Rechazo del servicio Push:", diagnostic);
          return diagnostic;
        }
      })
    );

    // 7. Recoger también fallos inesperados de cada tarea.
    const diagnostics = sendResults.map((result, index) => {
      if (result.status === "fulfilled") return result.value;

      const info = getErrorInfo(result.reason);
      const subscription =
        devicesSnapshot.docs[index]?.data()?.subscription;

      return {
        deviceId: devicesSnapshot.docs[index]?.id || "unknown",
        ok: false,
        statusCode: info.statusCode,
        category: classifyFailure(info.statusCode, result.reason),
        errorName: info.name,
        errorCode: info.code,
        endpointHost: info.endpointHost || endpointHost(subscription?.endpoint),
        message: info.message,
        providerBody: info.providerBody
      };
    });

    const sent = diagnostics.filter(item => item.ok).length;
    const failed = diagnostics.length - sent;

    // 8. Borrar solo suscripciones que el proveedor declaró vencidas.
    const uniqueExpiredRefs = [
      ...new Map(expiredRefs.map(ref => [ref.path, ref])).values()
    ];

    const cleanupResults = await Promise.allSettled(
      uniqueExpiredRefs.map(ref => ref.delete())
    );

    const removedExpired = cleanupResults.filter(
      result => result.status === "fulfilled"
    ).length;
    const cleanupFailed = cleanupResults.length - removedExpired;

    cleanupResults.forEach((result, index) => {
      if (result.status === "rejected") {
        console.error("[send-push] No se pudo borrar suscripción vencida:", {
          error: sanitizeText(result.reason?.message || result.reason)
        });
      }
    });

    console.info("[send-push] Resultado:", {
      recipientUid,
      messageId,
      sent,
      failed,
      removedExpired,
      cleanupFailed,
      diagnostics
    });

    return response(200, {
      sent,
      failed,
      removedExpired,
      cleanupFailed,
      ttlSeconds: PUSH_TTL_SECONDS,
      deliveryNote:
        "sent significa aceptada por el servicio Push; no confirma que el dispositivo la haya mostrado.",
      diagnostics
    });

  } catch (error) {
    const info = getErrorInfo(error);

    console.error("[send-push] ERROR INTERNO:", info);

    return response(500, {
      error: "Error interno al enviar la notificación.",
      code: error?.code || error?.name || "INTERNAL_ERROR"
    });
  }
}
