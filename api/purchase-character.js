
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

function verifyTelegram(initData) {
  const params = new URLSearchParams(initData || "");
  const hash = params.get("hash");

  if (!hash || !process.env.TELEGRAM_BOT_TOKEN) return null;

  params.delete("hash");

  const authDate = Number(params.get("auth_date"));

  if (!authDate || Math.abs(Date.now() / 1000 - authDate) > 86400) {
    return null;
  }

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secretKey = crypto
    .createHmac("sha256", "WebAppData")
    .update(process.env.TELEGRAM_BOT_TOKEN)
    .digest();

  const calculatedHash = crypto
    .createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex");

  const hashBuffer = Buffer.from(hash, "hex");
  const calculatedBuffer = Buffer.from(calculatedHash, "hex");

  if (
    hashBuffer.length !== calculatedBuffer.length ||
    !crypto.timingSafeEqual(hashBuffer, calculatedBuffer)
  ) {
    return null;
  }

  try {
    return JSON.parse(params.get("user"));
  } catch {
    return null;
  }
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed"
    });
  }

  try {
    const { initData, character } = req.body || {};

    const user = verifyTelegram(initData || "");

    if (!user || !user.id) {
      return res.status(401).json({
        success: false,
        error: "Invalid Telegram authorization"
      });
    }

    const allowedCharacters = [
      "sokol",
      "tin",
      "titan"
    ];

    if (!allowedCharacters.includes(character)) {
      return res.status(400).json({
        success: false,
        error: "Invalid character"
      });
    }

    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    const { data, error } = await supabase.rpc(
      "purchase_character",
      {
        p_telegram_id: String(user.id),
        p_character: character
      }
    );

    if (error) {
      console.error("Character purchase error:", error.message);

      return res.status(500).json({
        success: false,
        error: "Purchase failed"
      });
    }

    if (!data.success) {
      return res.status(400).json(data);
    }

    return res.status(200).json(data);

  } catch (error) {
    console.error("Character API error:", error);

    return res.status(500).json({
      success: false,
      error: "Server error"
    });
  }
};
