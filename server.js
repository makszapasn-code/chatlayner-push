const express = require("express");
const admin = require("firebase-admin");

function loadServiceAccount() {
  if (process.env.SERVICE_ACCOUNT_JSON) {
    return JSON.parse(process.env.SERVICE_ACCOUNT_JSON);
  }
  return require("./serviceAccountKey.json");
}

const serviceAccount = loadServiceAccount();

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: "https://chatlayner-41f30-default-rtdb.firebaseio.com"
});

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ ok: true, service: "chatlayner-push" });
});

app.post("/send-push", async (req, res) => {
  try {
    const { targetUserId, title, body, data = {} } = req.body || {};
    if (!targetUserId) {
      return res.status(400).json({ error: "targetUserId required" });
    }

    const snap = await admin.database().ref(`users/${targetUserId}/fcmToken`).get();
    const token = snap.val();
    if (!token) {
      return res.status(404).json({ error: "no fcmToken" });
    }

    const isCall = data.type === "incoming_call";
    await admin.messaging().send({
      token: String(token).trim(),
      data: Object.fromEntries(
        Object.entries({
          ...data,
          title: String(title || "ChatLayner"),
          body: String(body || "")
        }).map(([k, v]) => [k, String(v ?? "")])
      ),
      android: {
        priority: "high",
        ttl: isCall ? 45000 : 86400000,
        notification: {
          channelId: isCall ? "calls_channel_v2" : "messages_channel_v1",
          title: String(title || "ChatLayner"),
          body: String(body || "Новое уведомление"),
          sound: "default"
        }
      }
    });

    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.listen(process.env.PORT || 3000, () => {
  console.log("Push server started");
});
