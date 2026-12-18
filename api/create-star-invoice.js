
const crypto = require("crypto");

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

const PRODUCTS = {
  elite_skin: {
    title: "Елітний скін",
    description: "Ексклюзивний скін XROS GAMES",
    price: 100
  },
  weapon_skin: {
    title: "Ексклюзивна зброя",
    description: "Особливий вигляд зброї",
    price: 75
  },
  fire_effect: {
    title: "Вогняна аура",
    description: "Ексклюзивний ефект персонажа",
    price: 50
  }
};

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
    const { initData, itemId } = req.body || {};

    const user = verifyTelegram(initData);

    if (!user || !user.id) {
      return res.status(401).json({
        success: false,
        error: "Invalid Telegram authorization"
      });
    }

    const product = PRODUCTS[itemId];

    if (!product) {
      return res.status(400).json({
        success: false,
        error: "Invalid product"
      });
    }

    if (!process.env.TELEGRAM_BOT_TOKEN) {
      throw new Error("Telegram bot token is missing");
    }

    const payload = [
      "xros",
      String(user.id),
      itemId,
      crypto.randomUUID()
    ].join(":");

    const telegramResponse = await fetch(
      `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/createInvoiceLink`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          title: product.title,
          description: product.description,
          payload,
          currency: "XTR",
          prices: [
            {
              label: product.title,
              amount: product.price
            }
          ]
        })
      }
    );

    const result = await telegramResponse.json();

    if (!telegramResponse.ok || !result.ok || !result.result) {
      console.error("Telegram invoice error:", result);

      return res.status(502).json({
        success: false,
        error: "Не вдалося створити рахунок Telegram Stars"
      });
    }

    return res.status(200).json({
      success: true,
      invoiceLink: result.result,
      itemId,
      price: product.price
    });

  } catch (error) {
    console.error("Create Stars invoice error:", error);

    return res.status(500).json({
      success: false,
      error: "Server error"
    });
  }
};
