require("dotenv").config();
const express = require("express");
const { Telegraf, Markup } = require("telegraf");
const app = express();
app.use(express.static("public"));
app.get("/health", (_req,res)=>res.send("XROS GAMES online"));
app.listen(process.env.PORT || 3000);
if (process.env.BOT_TOKEN) {
  const bot = new Telegraf(process.env.BOT_TOKEN);
  const url = process.env.WEB_APP_URL;
  bot.start(ctx => ctx.reply("🎮 Ласкаво просимо до XROS GAMES!", url
    ? Markup.inlineKeyboard([[Markup.button.webApp("Грати в Zombie Survival", url)]])
    : Markup.inlineKeyboard([[Markup.button.callback("Гра налаштовується", "wait")]])));
  bot.command("play", ctx => url
    ? ctx.reply("Запускай гру:", Markup.inlineKeyboard([[Markup.button.webApp("🎮 Грати", url)]]))
    : ctx.reply("Гра ще налаштовується."));
  bot.command("help", ctx => ctx.reply("/start — меню\n/play — гра\n/help — допомога"));
  bot.action("wait", ctx => ctx.answerCbQuery("Гра ще налаштовується."));
  bot.launch();
  process.once("SIGINT",()=>bot.stop("SIGINT"));
  process.once("SIGTERM",()=>bot.stop("SIGTERM"));
} else {
  console.log("Set BOT_TOKEN in your hosting provider's private Secrets.");
}
