import admin from "firebase-admin";
import * as webpush from "web-push";

const allowedUsers = {
  "ZdFf6SgJ41gaEpt7Yl9qMBVQrsm1": "8pYAVJvtRXhExidqcs9RjxuLAUk2",
  "8pYAVJvtRXhExidqcs9RjxuLAUk2": "ZdFf6SgJ41gaEpt7Yl9qMBVQrsm1"
};

function getAdminApp() {
  if (admin.apps.length) return admin.app();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error("Falta FIREBASE_SERVICE_ACCOUNT en Netlify.");
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
  return admin.app();
}

const response = (statusCode, data) => ({
  statusCode,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  body: JSON.stringify(data)
});

export async function handler(event) {
  if (event.httpMethod !== "POST") return response(405, { error: "Método no permitido." });

  try {
    const header = event.headers.authorization || event.headers.Authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) return response(401, { error: "Falta autenticación." });

    const app = getAdminApp();
    const decoded = await admin.auth(app).verifyIdToken(token);
    const recipientUid = allowedUsers[decoded.uid];
    if (!recipientUid) return response(403, { error: "Cuenta no autorizada." });

    const input = JSON.parse(event.body || "{}");
    const messageId = String(input.messageId || "").slice(0, 160);
    if (!messageId) return response(400, { error: "Falta el ID del mensaje." });

    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    if (!publicKey || !privateKey) return response(500, { error: "Faltan las claves VAPID en Netlify." });

    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:admin@example.com",
      publicKey,
      privateKey
    );

    const db = admin.firestore(app);
    const devices = await db.collection("pushSubscriptions").doc(recipientUid).collection("devices").get();
    if (devices.empty) return response(200, { sent: 0, message: "El destinatario aún no tiene dispositivos suscritos." });

    const payload = JSON.stringify({
      title: String(input.senderName || "Nuestras Rolitas").slice(0, 60),
      body: String(input.text || "Te ha enviado un mensaje.").slice(0, 180),
      icon: "/img/icon-192.png",
      badge: "/img/icon-192.png",
      tag: `nuestras-rolitas-${messageId}`,
      data: { url: "/", messageId }
    });

    let sent = 0;
    const expired = [];
    await Promise.all(devices.docs.map(async item => {
      const subscription = item.data()?.subscription;
      if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) return;
      try {
        await webpush.sendNotification(subscription, payload, { TTL: 3600 });
        sent++;
      } catch (error) {
        if (error.statusCode === 404 || error.statusCode === 410) expired.push(item.ref);
        else console.error("Web Push error:", error.statusCode, error.message);
      }
    }));
    await Promise.all(expired.map(ref => ref.delete()));
    return response(200, { sent });
  } catch (error) {
    console.error("send-push:", error);
    return response(500, { error: "Error interno al enviar la notificación." });
  }
}
