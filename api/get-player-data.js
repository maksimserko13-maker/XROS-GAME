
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
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed"
    });
  }

  try {
    const initData = req.method === "GET"
      ? req.query.initData
      : req.body?.initData;

    const user = verifyTelegram(initData || "");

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

    const telegramId = String(user.id);

    if (req.method === "POST") {
      const [ownedResult, playerResult] = await Promise.all([
        supabase
          .from("player_exclusives")
          .select("item_id")
          .eq("telegram_id", telegramId),

        supabase
          .from("leaderboard")
          .select("coins")
          .eq("telegram_id", telegramId)
          .maybeSingle()
      ]);

      if (ownedResult.error || playerResult.error) {
        console.error(
          "Get characters error:",
          ownedResult.error?.message || playerResult.error?.message
        );

        return res.status(500).json({
          success: false,
          error: "Could not load characters"
        });
      }

      if (!playerResult.data) {
        return res.status(404).json({
          success: false,
          error: "Player not found"
        });
      }

      const owned = (ownedResult.data || []).map(item => item.item_id);

      return res.status(200).json({
        success: true,
        characters: {
          sokol: owned.includes("sokol"),
          tin: owned.includes("tin"),
          titan: owned.includes("titan"),
          phantom: owned.includes("phantom_character")
        },
        coins: playerResult.data.coins
      });
    }

    const [balanceResult, upgradesResult] = await Promise.all([
      supabase
        .from("leaderboard")
        .select("coins")
        .eq("telegram_id", telegramId)
        .maybeSingle(),

      supabase
        .from("player_upgrades")
        .select("damage, fire_rate, speed, health")
        .eq("telegram_id", telegramId)
        .maybeSingle()
    ]);

    if (balanceResult.error || upgradesResult.error) {
      throw new Error("Database read failed");
    }

    return res.status(200).json({
      success: true,
      coins: Number(balanceResult.data?.coins || 0),
      upgrades: upgradesResult.data || {
        damage: 0,
        fire_rate: 0,
        speed: 0,
        health: 0
      }
    });

  } catch (error) {
    console.error("Get player data error:", error);

    return res.status(500).json({
      success: false,
      error: "Server error"
    });
  }
};
