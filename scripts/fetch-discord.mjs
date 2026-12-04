// Discord の指定チャンネルに投稿された画像を images/discord/ に保存し、
// images.json（ファイル名の配列・古い順）に追記する。
// 表示側は script.js の Gallery が images.json を新しい順に並べる。
import fs from "node:fs/promises";

const DIR = "images/discord";
const LIST = `${DIR}/images.json`;
const OK_EXT = ["jpg", "jpeg", "png", "gif", "webp"];

const token = process.env.DISCORD_TOKEN;
const channelId = process.env.DISCORD_CHANNEL_ID;
if (!token || !channelId) {
  throw new Error("DISCORD_TOKEN と DISCORD_CHANNEL_ID を設定してください");
}

await fs.mkdir(DIR, { recursive: true });

let files = [];
try {
  files = JSON.parse(await fs.readFile(LIST, "utf8"));
} catch {
  files = [];
}
// 保存済みの添付ファイルID（ファイル名の拡張子より前）
const known = new Set(files.map((f) => String(f).split(".")[0]));

const res = await fetch(
  `https://discord.com/api/v10/channels/${channelId}/messages?limit=100`,
  { headers: { Authorization: `Bot ${token}` } }
);
if (!res.ok) {
  throw new Error(`Discord API ${res.status}: ${await res.text()}`);
}

// API は新しい順で返すので、古い順にして追記する
const messages = (await res.json()).reverse();

let added = 0;
for (const message of messages) {
  for (const a of message.attachments ?? []) {
    const ext = a.filename.split(".").pop().toLowerCase();
    if (!a.content_type?.startsWith("image/")) continue;
    if (!OK_EXT.includes(ext) || known.has(a.id)) continue;

    const img = await fetch(a.url);
    if (!img.ok) {
      console.warn(`skip ${a.filename}: ${img.status}`);
      continue;
    }
    const name = `${a.id}.${ext}`;
    await fs.writeFile(`${DIR}/${name}`, Buffer.from(await img.arrayBuffer()));
    files.push(name);
    known.add(a.id);
    added++;
  }
}

await fs.writeFile(LIST, JSON.stringify(files, null, 2) + "\n");
console.log(`added ${added} image(s), total ${files.length}`);
