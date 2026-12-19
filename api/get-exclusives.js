const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

function verifyTelegram(initData) {
  const params = new URLSearchParams(initData || "");
  const hash = params.get("hash");

  if (!hash) return null;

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
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed"
    });
  }

  try {
    const user = verifyTelegram(req.query.initData);

    if (!user || !user.id) {
      return res.status(401).json({
        success: false,
        error: "Invalid Telegram authorization"
      });
    }

    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    const { data, error } = await supabase
      .from("player_exclusives")
      .select("item_id, purchased_at")
      .eq("telegram_id", String(user.id))
      .order("purchased_at", { ascending: false });

    if (error) {
      console.error("Get exclusives error:", error.message);
      throw new Error("Database read failed");
    }

    return res.status(200).json({
      success: true,
      exclusives: data || []
    });

  } catch (error) {
    console.error("Get exclusives error:", error);

    return res.status(500).json({
      success: false,
      error: "Server error"
    });
  }
};
