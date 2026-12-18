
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
  try {
    const isGet = req.method === "GET";
    const isPost = req.method === "POST";

    if (!isGet && !isPost) {
      return res.status(405).json({ error: "Method not allowed" });
    }

    const initData = isGet
      ? req.query.initData
      : req.body?.initData;

    const user = verifyTelegramData(initData);

    if (!user || !user.id) {
      return res.status(401).json({ error: "Invalid Telegram data" });
    }

    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    const telegramId = String(user.id);

    // ЗАВАНТАЖЕННЯ БАЛАНСУ ТА ПРОГРЕСУ
    if (isGet) {
      const { data, error } = await supabase
        .from("leaderboard")
        .select("coins, highest_wave")
        .eq("telegram_id", telegramId)
        .maybeSingle();

      if (error) throw error;

      return res.status(200).json({
        success: true,
        coins: Number(data?.coins || 0),
        highestWave: Number(data?.highest_wave || 1)
      });
    }

    // НАРАХУВАННЯ МОНЕТ І ЗБЕРЕЖЕННЯ ХВИЛІ
    const { runId, score, wave } = req.body || {};

    if (
      typeof runId !== "string" ||
      !/^[a-f0-9-]{36}$/i.test(runId) ||
      !Number.isSafeInteger(score) ||
      score < 0 ||
      score > 1000000 ||
      !Number.isSafeInteger(wave) ||
      wave < 1 ||
      wave > 10000
    ) {
      return res.status(400).json({ error: "Invalid data" });
    }

    const username = user.username
      ? `@${user.username}`
      : user.first_name || "Гравець";

    const coinsAwarded = Math.floor(score / 20);

    const { error: runError } = await supabase
      .from("game_runs")
      .insert({
        telegram_id: telegramId,
        run_id: runId,
        coins_awarded: coinsAwarded
      });

    if (runError) {
      if (runError.code === "23505") {
        return res.status(409).json({
          error: "Ця гра вже була зарахована"
        });
      }
      throw runError;
    }

    const { data: existing, error: findError } = await supabase
      .from("leaderboard")
      .select("id, score, coins, highest_wave")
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
          coins: coinsAwarded,
          highest_wave: wave
        });

      if (error) throw error;
    } else {
      const { error } = await supabase
        .from("leaderboard")
        .update({
          username,
          score: Math.max(Number(existing.score || 0), score),
          coins: Number(existing.coins || 0) + coinsAwarded,
          highest_wave: Math.max(
            Number(existing.highest_wave || 1),
            wave
          )
        })
        .eq("id", existing.id);

      if (error) throw error;
    }

    const { data: balance, error: balanceError } = await supabase
      .from("leaderboard")
      .select("coins, highest_wave")
      .eq("telegram_id", telegramId)
      .single();

    if (balanceError) throw balanceError;

    return res.status(200).json({
      success: true,
      coinsAwarded,
      coins: Number(balance.coins || 0),
      highestWave: Number(balance.highest_wave || 1)
    });

  } catch (error) {
    console.error("Claim coins error:", error);

    return res.status(500).json({
      error: "Could not claim coins"
    });
  }
};
