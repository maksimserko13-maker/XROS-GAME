
const crypto = require("crypto");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed"
    });
  }

  const adminKey = process.env.WEBHOOK_SETUP_KEY;
  const suppliedKey = req.headers["x-setup-key"];

  if (!adminKey || !suppliedKey) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized"
    });
  }

  const a = Buffer.from(String(adminKey));
  const b = Buffer.from(String(suppliedKey));

  if (
    a.length !== b.length ||
    !crypto.timingSafeEqual(a, b)
  ) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized"
    });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;

  if (!token || !secret) {
    return res.status(500).json({
      success: false,
      error: "Missing server configuration"
    });
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${token}/setWebhook`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          url: "https://xros-game.vercel.app/api/telegram-webhook",
          secret_token: secret,
          allowed_updates: [
            "message",
            "pre_checkout_query",
            "callback_query"
          ],
          drop_pending_updates: false
        })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.ok) {
      console.error("Telegram setWebhook error:", result);

      return res.status(502).json({
        success: false,
        error: "Telegram webhook setup failed"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Telegram webhook configured"
    });

  } catch (error) {
    console.error("Webhook setup error:", error);

    return res.status(500).json({
      success: false,
      error: "Server error"
    });
  }
};
