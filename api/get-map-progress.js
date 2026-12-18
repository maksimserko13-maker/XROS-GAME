
const { createClient } = require("@supabase/supabase-js");
const crypto = require("crypto");

function verifyTelegram(initData) {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");

  if (!hash) return null;

  params.delete("hash");

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secret = crypto
    .createHmac("sha256", "WebAppData")
    .update(process.env.TELEGRAM_BOT_TOKEN)
    .digest();

  const calculatedHash = crypto
    .createHmac("sha256", secret)
    .update(dataCheckString)
    .digest("hex");

  if (!crypto.timingSafeEqual(
    Buffer.from(calculatedHash, "hex"),
    Buffer.from(hash, "hex")
  )) return null;

  const authDate = Number(params.get("auth_date"));

  if (!authDate || Date.now() / 1000 - authDate > 86400) {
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
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const user = verifyTelegram(req.query.initData || "");

    if (!user) {
      return res.status(401).json({ error: "Invalid Telegram data" });
    }

    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    const { data, error } = await supabase
      .from("leaderboard")
      .select("highest_wave")
      .eq("telegram_id", String(user.id))
      .maybeSingle();

    if (error) throw error;

    const highestWave = data?.highest_wave || 1;

    return res.status(200).json({
      success: true,
      highestWave,
      unlockedMaps: {
        classic: true,
        city: highestWave >= 50,
        base: highestWave >= 100,
        lab: highestWave >= 200
      }
    });
  } catch (error) {
    return res.status(500).json({ error: "Server error" });
  }
};
