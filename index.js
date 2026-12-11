const express = require("express");
const { RtcTokenBuilder, RtcRole } = require("agora-token");

const app = express();
const PORT = process.env.PORT || 3000;

const APP_ID = process.env.AGORA_APP_ID;
const APP_CERTIFICATE = process.env.AGORA_APP_CERTIFICATE;

app.get("/rtc-token", (req, res) => {
  const channelName = req.query.channelName;
  const uid = parseInt(req.query.uid || "0", 10);
  const expireSeconds = parseInt(req.query.expire || "3600", 10);

  if (!APP_ID || !APP_CERTIFICATE) {
    return res.status(500).json({ error: "Missing Agora credentials on server" });
  }

  if (!channelName) {
    return res.status(400).json({ error: "channelName is required" });
  }

  const token = RtcTokenBuilder.buildTokenWithUid(
    APP_ID,
    APP_CERTIFICATE,
    channelName,
    uid,
    RtcRole.PUBLISHER,
    expireSeconds,
    expireSeconds
  );

  return res.json({ token, channelName, uid });
});

app.get("/version.json", (req, res) => {
  res.json({
    latestVersionCode: 2,
    latestVersionName: "1.1",
    changelog: "- Improved unread messages counter\n- Added contact info and verification code\n- Added online update check",
    downloadUrl: "https://aqrab-token-server.onrender.com/aqrab-v1.1.apk"
  });
});

app.listen(PORT, () => {
  console.log(`Aqrab Agora token server running on port ${PORT}`);
});
