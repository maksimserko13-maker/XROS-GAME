
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

function verifyTelegram(initData) {
  if (!initData || !process.env.TELEGRAM_BOT_TOKEN) {
    return null;
  }

  const params = new URLSearchParams(initData);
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
    const { initData, action, amount, itemId } = req.body || {};

    const user = verifyTelegram(initData);

    if (!user || !user.id) {
      return res.status(401).json({
        success: false,
        error: "Invalid Telegram authorization"
      });
    }

    if (
      !process.env.ADMIN_TELEGRAM_ID ||
      String(user.id) !== String(process.env.ADMIN_TELEGRAM_ID)
    ) {
      return res.status(403).json({
        success: false,
        error: "Admin access denied"
      });
    }

    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    const telegramId = String(user.id);

    if (action === "grant_coins") {
      const coinsToAdd = Number(amount);

      if (
        !Number.isSafeInteger(coinsToAdd) ||
        coinsToAdd < 1 ||
        coinsToAdd > 1000000
      ) {
        return res.status(400).json({
          success: false,
          error: "Invalid coin amount"
        });
      }

      const { data: player, error: readError } = await supabase
        .from("leaderboard")
        .select("coins")
        .eq("telegram_id", telegramId)
        .maybeSingle();

      if (readError || !player) {
        return res.status(404).json({
          success: false,
          error: "Player not found"
        });
      }

      const newBalance = Number(player.coins || 0) + coinsToAdd;

      const { error: updateError } = await supabase
        .from("leaderboard")
        .update({ coins: newBalance })
        .eq("telegram_id", telegramId);

      if (updateError) {
        throw updateError;
      }

      return res.status(200).json({
        success: true,
        action: "grant_coins",
        added: coinsToAdd,
        coins: newBalance
      });
    }

    if (action === "grant_item") {
      const allowedItems = [
        "sokol",
        "tin",
        "titan",
        "phantom_character",
        "elite_skin",
        "weapon_skin",
        "fire_effect"
      ];

      if (!allowedItems.includes(itemId)) {
        return res.status(400).json({
          success: false,
          error: "Invalid item"
        });
      }

      const { error } = await supabase
        .from("player_exclusives")
        .upsert(
          {
            telegram_id: telegramId,
            item_id: itemId
          },
          {
            onConflict: "telegram_id,item_id",
            ignoreDuplicates: true
          }
        );

      if (error) {
        throw error;
      }

      return res.status(200).json({
        success: true,
        action: "grant_item",
        itemId
      });
    }

    return res.status(400).json({
      success: false,
      error: "Unknown admin action"
    });

  } catch (error) {
    console.error("Admin tools error:", error);

    return res.status(500).json({
      success: false,
      error: "Admin server error"
    });
  }
};
