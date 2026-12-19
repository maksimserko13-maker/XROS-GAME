
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

const PRODUCTS = {
  elite_skin: 100,
  weapon_skin: 75,
  fire_effect: 50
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

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).send("Method not allowed");
  }

  if (!verifyWebhookSecret(req)) {
    return res.status(401).send("Unauthorized");
  }

  try {
    const update = req.body || {};

    // Перевірка платежу Telegram Stars.
    if (update.pre_checkout_query) {
      const query = update.pre_checkout_query;
      const parts = String(query.invoice_payload || "").split(":");

      const telegramId = parts[1];
      const itemId = parts[2];
      const price = PRODUCTS[itemId];

      let valid = Boolean(
        telegramId &&
        itemId &&
        price &&
        String(query.from.id) === telegramId
      );

      if (valid) {
        const supabase = createClient(
          process.env.SUPABASE_URL,
          process.env.SUPABASE_SERVICE_ROLE_KEY
        );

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
          Number(data.amount) === Number(price) &&
          data.currency === "XTR" &&
          data.status === "pending"
        );
      }

      await telegram("answerPreCheckoutQuery", {
        pre_checkout_query_id: query.id,
        ok: valid,
        ...(!valid ? {
          error_message: "Замовлення недійсне. Спробуйте ще раз."
        } : {})
      });

      return res.status(200).json({ ok: true });
    }

    // Підтвердження успішної оплати.
    if (update.message?.successful_payment) {
      const payment = update.message.successful_payment;
      const telegramId = String(update.message.from.id);
      const parts = String(payment.invoice_payload || "").split(":");

      const payloadUserId = parts[1];
      const itemId = parts[2];
      const price = PRODUCTS[itemId];

      if (
        payment.currency !== "XTR" ||
        !price ||
        Number(payment.total_amount) !== price ||
        payloadUserId !== telegramId ||
        !payment.telegram_payment_charge_id
      ) {
        return res.status(400).send("Invalid payment");
      }

      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY
      );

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
        Number(order.amount) !== price ||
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

      return res.status(200).json({ ok: true });
    }

    // Обробка повідомлень і меню.
    if (update.message?.text) {
      const chatId = update.message.chat.id;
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
          "🛒 МАГАЗИН XROS GAMES\n\nВідкрий гру, щоб переглянути доступні предмети та покупки.",
          {
            inline_keyboard: [[
              { text: "🎮 Відкрити гру", web_app: { url: GAME_URL } }
            ]]
          }
        );
      } else if (message === "💰 Баланс") {
        await sendMessage(
          chatId,
          "💰 Щоб переглянути свій баланс монет, відкрий гру.",
          {
            inline_keyboard: [[
              { text: "🎮 Відкрити гру", web_app: { url: GAME_URL } }
            ]]
          }
        );
      } else if (message === "🏆 Рейтинг") {
        await sendMessage(
          chatId,
          "🏆 РЕЙТИНГ ГРАВЦІВ\n\nТаблицю рекордів можна буде переглянути у грі.",
          {
            inline_keyboard: [[
              { text: "🎮 Відкрити гру", web_app: { url: GAME_URL } }
            ]]
          }
        );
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
