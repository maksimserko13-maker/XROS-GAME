
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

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
  },
  phantom_character: {
    title: "Персонаж ФАНТОМ",
    description: "Ексклюзивний персонаж XROS GAMES",
    price: 100
  }
};

const GAME_URL = "https://xros-game.vercel.app";

function verifyWebhookSecret(req) {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  const received = req.headers["x-telegram-bot-api-secret-token"];

  if (!expected || !received) return false;

  const a = Buffer.from(expected);
  const b = Buffer.from(received);

  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function getSupabase() {
  return createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    }
  );
}

async function telegram(method, body) {
  const response = await fetch(
    `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }
  );

  const result = await response.json();

  if (!response.ok || !result.ok) {
    throw new Error("Telegram API error: " + JSON.stringify(result));
  }

  return result;
}

async function sendMessage(chatId, text, replyMarkup) {
  return telegram("sendMessage", {
    chat_id: chatId,
    text,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {})
  });
}

const MAIN_MENU = {
  keyboard: [
    [{ text: "🎮 Відкрити гру", web_app: { url: GAME_URL } }],
    [
      { text: "🛒 Магазин" },
      { text: "💰 Баланс" }
    ],
    [{ text: "🏆 Рейтинг" }]
  ],
  resize_keyboard: true,
  is_persistent: true
};

const SHOP_MENU = {
  inline_keyboard: [
    [{ text: "🧥 Elite Skin — 100 ⭐", callback_data: "buy:elite_skin" }],
    [{ text: "🔫 Weapon Skin — 75 ⭐", callback_data: "buy:weapon_skin" }],
    [{ text: "🔥 Fire Effect — 50 ⭐", callback_data: "buy:fire_effect" }],
    [{ text: "👤 ФАНТОМ — 100 ⭐", callback_data: "buy:phantom_character" }]
  ]
};

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).send("Method not allowed");
  }

  if (!verifyWebhookSecret(req)) {
    return res.status(401).send("Unauthorized");
  }

  try {
    const update = req.body || {};

    // ПОКУПКА ТОВАРУ
    if (update.callback_query) {
      const query = update.callback_query;
      const chatId = query.message?.chat?.id;
      const telegramId = String(query.from.id);
      const itemId = String(query.data || "").replace("buy:", "");
      const product = PRODUCTS[itemId];

      await telegram("answerCallbackQuery", {
        callback_query_id: query.id,
        text: product ? "Перевіряємо товар..." : "Невідомий товар."
      });

      if (!product || !chatId || !query.data?.startsWith("buy:")) {
        return res.status(200).json({ ok: true });
      }

      const supabase = getSupabase();

      // ПЕРЕВІРЯЄМО, ЧИ ТОВАР ВЖЕ ПРИДБАНИЙ
      const { data: existingItem, error: existingError } = await supabase
        .from("player_exclusives")
        .select("item_id")
        .eq("telegram_id", telegramId)
        .eq("item_id", itemId)
        .maybeSingle();

      if (existingError) {
        console.error("Exclusive lookup error:", existingError.message);

        await sendMessage(
          chatId,
          "❌ Не вдалося перевірити твої покупки. Спробуй пізніше."
        );

        return res.status(200).json({ ok: true });
      }

      if (existingItem) {
        await sendMessage(
          chatId,
          "✅ Ти вже маєш цей товар!\n\n🎁 " + product.title
        );

        return res.status(200).json({ ok: true });
      }

      const payload = [
        "xros",
        telegramId,
        itemId,
        crypto.randomUUID()
      ].join(":");

      const { error: insertError } = await supabase
        .from("star_orders")
        .insert({
          payload,
          telegram_id: telegramId,
          item_id: itemId,
          amount: product.price,
          currency: "XTR",
          status: "pending"
        });

      if (insertError) {
        console.error("Order insert error:", insertError.message);

        await sendMessage(
          chatId,
          "❌ Не вдалося створити замовлення. Спробуй пізніше."
        );

        return res.status(200).json({ ok: true });
      }

      try {
        await telegram("sendInvoice", {
          chat_id: chatId,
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
        });
      } catch (invoiceError) {
        console.error("Invoice error:", invoiceError.message);

        await supabase
          .from("star_orders")
          .update({ status: "failed" })
          .eq("payload", payload)
          .eq("status", "pending");

        await sendMessage(
          chatId,
          "❌ Не вдалося створити рахунок. Спробуй пізніше."
        );
      }

      return res.status(200).json({ ok: true });
    }

    // ПЕРЕВІРКА ПЛАТЕЖУ
    if (update.pre_checkout_query) {
      const query = update.pre_checkout_query;
      const parts = String(query.invoice_payload || "").split(":");

      const telegramId = parts[1];
      const itemId = parts[2];
      const product = PRODUCTS[itemId];

      let valid = Boolean(
        parts[0] === "xros" &&
        telegramId &&
        product &&
        String(query.from.id) === telegramId
      );

      if (valid) {
        const supabase = getSupabase();

        const { data, error } = await supabase
          .from("star_orders")
          .select("payload, telegram_id, item_id, amount, currency, status")
          .eq("payload", query.invoice_payload)
          .maybeSingle();

        valid = Boolean(
          !error &&
          data &&
          data.telegram_id === telegramId &&
          data.item_id === itemId &&
          Number(data.amount) === product.price &&
          data.currency === "XTR" &&
          data.status === "pending"
        );

        if (valid) {
          const { data: owned, error: ownedError } = await supabase
            .from("player_exclusives")
            .select("item_id")
            .eq("telegram_id", telegramId)
            .eq("item_id", itemId)
            .maybeSingle();

          valid = !ownedError && !owned;
        }
      }

      await telegram("answerPreCheckoutQuery", {
        pre_checkout_query_id: query.id,
        ok: valid,
        ...(!valid ? {
          error_message: "Замовлення недійсне або товар уже придбаний."
        } : {})
      });

      return res.status(200).json({ ok: true });
    }

    // УСПІШНА ОПЛАТА
    if (update.message?.successful_payment) {
      const payment = update.message.successful_payment;
      const telegramId = String(update.message.from.id);
      const parts = String(payment.invoice_payload || "").split(":");

      const payloadUserId = parts[1];
      const itemId = parts[2];
      const product = PRODUCTS[itemId];

      if (
        parts[0] !== "xros" ||
        payment.currency !== "XTR" ||
        !product ||
        Number(payment.total_amount) !== product.price ||
        payloadUserId !== telegramId ||
        !payment.telegram_payment_charge_id
      ) {
        return res.status(400).send("Invalid payment");
      }

      const supabase = getSupabase();

      const { data: order, error: orderError } = await supabase
        .from("star_orders")
        .select("*")
        .eq("payload", payment.invoice_payload)
        .maybeSingle();

      if (orderError || !order) {
        return res.status(400).send("Order not found");
      }

      if (
        order.telegram_id !== telegramId ||
        order.item_id !== itemId ||
        Number(order.amount) !== product.price ||
        order.currency !== "XTR"
      ) {
        return res.status(400).send("Order mismatch");
      }

      const { error: grantError } = await supabase.rpc(
        "grant_star_exclusive",
        {
          p_payload: payment.invoice_payload,
          p_telegram_id: telegramId,
          p_item_id: itemId,
          p_charge_id: payment.telegram_payment_charge_id
        }
      );

      if (grantError) {
        console.error("Exclusive grant error:", grantError.message);
        return res.status(500).send("Grant failed");
      }

      await sendMessage(
        update.message.chat.id,
        "✅ ОПЛАТА УСПІШНА!\n\n" +
        "🎁 Товар: " + product.title + "\n" +
        "⭐ Сплачено: " + product.price + " Stars\n\n" +
        "Товар додано до твого профілю XROS GAMES!\n\n" +
        "Дякуємо за підтримку!"
      );

      return res.status(200).json({ ok: true });
    }

    // КОМАНДИ ТА МЕНЮ
    if (update.message?.text) {
      const chatId = update.message.chat.id;
      const telegramId = String(update.message.from.id);
      const message = update.message.text.trim();

      if (message.startsWith("/start")) {
        await sendMessage(
          chatId,
          "🧟 Вітаємо у XROS GAMES — Zombie Survival!\n\n🎮 Твоя пригода починається тут.\n\nОбирай потрібний розділ у меню нижче!",
          MAIN_MENU
        );

      } else if (message === "🛒 Магазин") {
        await sendMessage(
          chatId,
          "🛒 МАГАЗИН XROS GAMES\n\nОбирай товар для покупки за Telegram Stars ⭐",
          SHOP_MENU
        );

      } else if (message === "💰 Баланс") {
        const supabase = getSupabase();

        const { data: player, error } = await supabase
          .from("leaderboard")
          .select("coins")
          .eq("telegram_id", telegramId)
          .maybeSingle();

        if (error) {
          console.error("Balance lookup error:", error.message);

          await sendMessage(
            chatId,
            "❌ Не вдалося отримати баланс. Спробуй пізніше."
          );

        } else if (!player) {
          await sendMessage(
            chatId,
            "👤 Твій профіль ще не знайдено.\n\n🎮 Відкрий гру та зіграй перший раз, щоб створити профіль.",
            {
              inline_keyboard: [[
                { text: "🎮 Відкрити гру", web_app: { url: GAME_URL } }
              ]]
            }
          );

        } else {
          await sendMessage(
            chatId,
            "💰 ТВОЇ МОНЕТИ XROS GAMES\n\n" +
            "🪙 Баланс: " +
            (Number(player.coins) || 0).toLocaleString("uk-UA") +
            " монет\n\n🎮 Продовжуй виживати та заробляти монети!",
            MAIN_MENU
          );
        }

      } else if (message === "🏆 Рейтинг") {
        const supabase = getSupabase();

        const { data: players, error } = await supabase
          .from("leaderboard")
          .select("username, score, coins")
          .order("score", { ascending: false })
          .order("coins", { ascending: false })
          .limit(10);

        if (error) {
          console.error("Leaderboard error:", error.message);

          await sendMessage(
            chatId,
            "❌ Не вдалося завантажити рейтинг. Спробуй пізніше."
          );

        } else if (!players || players.length === 0) {
          await sendMessage(
            chatId,
            "🏆 РЕЙТИНГ XROS GAMES\n\nПоки що гравців немає. Будь першим!",
            MAIN_MENU
          );

        } else {
          const ranking = players.map((player, index) => {
            const name = player.username || "Гравець";
            const score = Number(player.score) || 0;
            const coins = Number(player.coins) || 0;

            const medal = [
              "🥇",
              "🥈",
              "🥉"
            ][index] || `${index + 1}.`;

            return (
              medal + " " + name + "\n" +
              "   🏆 Рекорд: " + score.toLocaleString("uk-UA") + "\n" +
              "   🪙 Монети: " + coins.toLocaleString("uk-UA")
            );
          }).join("\n\n");

          await sendMessage(
            chatId,
            "🏆 ТОП-10 ГРАВЦІВ XROS GAMES\n\n" +
            ranking +
            "\n\n🎮 Грай, заробляй монети та потрапляй у ТОП!",
            MAIN_MENU
          );
        }

      } else if (message === "🎮 Відкрити гру") {
        await sendMessage(
          chatId,
          "🎮 Натисни кнопку нижче, щоб перейти до XROS GAMES.",
          {
            inline_keyboard: [[
              { text: "ЗАПУСТИТИ ГРУ", web_app: { url: GAME_URL } }
            ]]
          }
        );

      } else {
        await sendMessage(
          chatId,
          "🎮 Обери потрібний розділ у меню нижче.",
          MAIN_MENU
        );
      }

      return res.status(200).json({ ok: true });
    }

    return res.status(200).json({ ok: true });

  } catch (error) {
    console.error("Telegram webhook error:", error);
    return res.status(500).send("Server error");
  }
};
