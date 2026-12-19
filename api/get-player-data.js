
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

    const telegramId = String(user.id);

    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    // АДМІН-ПАНЕЛЬ
    if (req.method === "POST" && req.body?.action) {
      if (
        !process.env.ADMIN_TELEGRAM_ID ||
        telegramId !== String(process.env.ADMIN_TELEGRAM_ID)
      ) {
        return res.status(403).json({
          success: false,
          error: "Admin access denied"
        });
      }

      const { action, amount, itemId } = req.body;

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
    }

    // ЗАВАНТАЖЕННЯ ПЕРСОНАЖІВ І ПРЕДМЕТІВ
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
        ownedItems: owned,
        coins: playerResult.data.coins
      });
    }

    // БАЛАНС, ПОКРАЩЕННЯ ТА ВИДАНІ ПРЕДМЕТИ
    const [balanceResult, upgradesResult, ownedResult] = await Promise.all([
      supabase
        .from("leaderboard")
        .select("coins")
        .eq("telegram_id", telegramId)
        .maybeSingle(),

      supabase
        .from("player_upgrades")
        .select("damage, fire_rate, speed, health")
        .eq("telegram_id", telegramId)
        .maybeSingle(),

      supabase
        .from("player_exclusives")
        .select("item_id")
        .eq("telegram_id", telegramId)
    ]);

    if (
      balanceResult.error ||
      upgradesResult.error ||
      ownedResult.error
    ) {
      throw new Error("Database read failed");
    }

    const ownedItems = (ownedResult.data || []).map(item => item.item_id);

    return res.status(200).json({
      success: true,
      coins: Number(balanceResult.data?.coins || 0),
      upgrades: upgradesResult.data || {
        damage: 0,
        fire_rate: 0,
        speed: 0,
        health: 0
      },
      ownedItems
    });

  } catch (error) {
    console.error("Get player data error:", error);

    return res.status(500).json({
      success: false,
      error: "Server error"
    });
  }
};
