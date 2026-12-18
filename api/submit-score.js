
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

function verifyTelegramData(initData) {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");

  if (!hash || !process.env.TELEGRAM_BOT_TOKEN) return null;

  params.delete("hash");

  const authDate = Number(params.get("auth_date"));

  if (!authDate || Date.now() / 1000 - authDate > 86400) {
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

  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(calculatedHash, "hex");

  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    return JSON.parse(params.get("user"));
  } catch {
    return null;
  }
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { initData, score, runId } = req.body || {};

    if (
      typeof initData !== "string" ||
      typeof runId !== "string" ||
      !/^[a-f0-9-]{36}$/i.test(runId) ||
      !Number.isSafeInteger(score) ||
      score < 0 ||
      score > 1000000
    ) {
      return res.status(400).json({ error: "Invalid data" });
    }

    const user = verifyTelegramData(initData);

    if (!user || !user.id) {
      return res.status(401).json({ error: "Invalid Telegram data" });
    }

    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    const telegramId = String(user.id);
    const username = user.username
      ? `@${user.username}`
      : user.first_name || "Гравець";

    const { data: existing, error: findError } = await supabase
      .from("leaderboard")
      .select("id, score, coins")
      .eq("telegram_id", telegramId)
      .maybeSingle();

    if (findError) throw findError;

    if (!existing) {
      const { error } = await supabase
        .from("leaderboard")
        .insert({
          telegram_id: telegramId,
          username,
          score,
          coins: 0
        });

      if (error) throw error;
    } else {
      const { error } = await supabase
        .from("leaderboard")
        .update({
          username,
          score: Math.max(Number(existing.score || 0), score)
        })
        .eq("id", existing.id);

      if (error) throw error;
    }

    const { data: balance, error: balanceError } = await supabase
      .from("leaderboard")
      .select("coins")
      .eq("telegram_id", telegramId)
      .single();

    if (balanceError) throw balanceError;

    return res.status(200).json({
      success: true,
      coins: Number(balance.coins || 0),
      message: "Рекорд збережено"
    });

  } catch (error) {
    console.error("Submit score error:", error);

    return res.status(500).json({
      error: "Could not save score"
    });
  }
};
