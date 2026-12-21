const express = require("express");
const fs = require("fs");
const path = require("path");
const { RtcTokenBuilder, RtcRole } = require("agora-token");
const { initializeApp, cert } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");

const app = express();
const PORT = process.env.PORT || 3000;

const APP_ID = process.env.AGORA_APP_ID;
const APP_CERTIFICATE = process.env.AGORA_APP_CERTIFICATE;
const EXPIRE_SECONDS = 3600;

// مفتاح حساب الخدمة من متغيرات البيئة فقط، لا تضعه داخل المستودع
initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = getFirestore();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// المتصل قد يطلب التوكن قبل وصول مستند المكالمة إلى Firestore
async function findCall(callId) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const snap = await db.collection("calls").doc(callId).get();
    if (snap.exists) return snap.data();
    await sleep(1000);
  }
  return null;
}

app.get("/rtc-token", async (req, res) => {
  try {
    if (!APP_ID || !APP_CERTIFICATE) {
      return res.status(500).json({ error: "Missing Agora credentials on server" });
    }

    const idToken = (req.get("Authorization") || "").replace(/^Bearer /, "");
    let user;
    try {
      user = await getAuth().verifyIdToken(idToken, true);
    } catch {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const channelName = String(req.query.channelName || "");
    const match = /^aqrab_([A-Za-z0-9]{10,40})$/.exec(channelName);
    if (!match) {
      return res.status(400).json({ error: "Invalid channelName" });
    }

    const call = await findCall(match[1]);
    const allowed =
      call &&
      call.channelName === channelName &&
      (call.callerId === user.uid || call.calleeId === user.uid) &&
      ["ringing", "accepted"].includes(call.status);
    if (!allowed) {
      return res.status(403).json({ error: "Forbidden" });
    }

    const uid = 0;
    const token = RtcTokenBuilder.buildTokenWithUid(
      APP_ID,
      APP_CERTIFICATE,
      channelName,
      uid,
      RtcRole.PUBLISHER,
      EXPIRE_SECONDS,
      EXPIRE_SECONDS
    );

    return res.json({ token, channelName, uid });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

app.get("/version.json", (req, res) => {
  try {
    const filePath = path.join(__dirname, "version.json");
    res.json(JSON.parse(fs.readFileSync(filePath, "utf8")));
  } catch (err) {
    res.status(500).json({ error: "Failed to read version.json" });
  }
});

app.listen(PORT, () => {
  console.log(`Aqrab Agora token server running on port ${PORT}`);
});
