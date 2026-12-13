import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

async function getFfmpegBin() {
  try {
    const mod = await import("ffmpeg-static");
    if (mod?.default) return mod.default;
  } catch {}
  return "ffmpeg";
}

async function processSquareMedia(buffer, isVideo) {
  const tmpDir = os.tmpdir();
  const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const ext = isVideo ? "mp4" : "jpg";
  const inputPath = path.join(tmpDir, `sq_in_${id}.${ext}`);
  const outputPath = path.join(tmpDir, `sq_out_${id}.${ext}`);
  const ffmpegBin = await getFfmpegBin();

  await fs.promises.writeFile(inputPath, buffer);

  try {
    // قص الحواف السوداء إن وجدت ثم تربيع متناسق بدون مطّ
    const vf = isVideo
      ? "crop=iw:ih-2*(ih/10):0:(ih/10),crop='min(iw,ih)':'min(iw,ih)',scale=720:720:flags=lanczos,setsar=1"
      : "crop='min(iw,ih)':'min(iw,ih)',scale=1080:1080:flags=lanczos,setsar=1";

    const args = isVideo
      ? [
          "-y",
          "-i",
          inputPath,
          "-vf",
          "crop='min(iw,ih)':'min(iw,ih)',scale=720:720:flags=lanczos,setsar=1",
          "-c:v",
          "libx264",
          "-preset",
          "ultrafast",
          "-crf",
          "25",
          "-c:a",
          "aac",
          "-b:a",
          "128k",
          "-movflags",
          "+faststart",
          outputPath,
        ]
      : [
          "-y",
          "-i",
          inputPath,
          "-vf",
          vf,
          "-q:v",
          "3",
          outputPath,
        ];

    await execFileAsync(ffmpegBin, args, { timeout: 60000 });
    return await fs.promises.readFile(outputPath);
  } finally {
    await fs.promises.unlink(inputPath).catch(() => {});
    await fs.promises.unlink(outputPath).catch(() => {});
  }
}

const handler = async (m, { conn, text, command }) => {
  const q = m.quoted ? m.quoted : m;
  const mime = (q.msg || q).mimetype || q.mimetype || "";

  if (!/image|video/.test(mime)) {
    return m.reply(
      `*⪩ لازم ترد على صورة أو فيديو: ↯ •*\n` +
      `── ⋅ ⋅ ── 🪻 ── ⋅ ⋅ ── \n\n` +
      `⦑ ➊ ⦒ ⦂ .${command} ↜ ⟦ رد على صورة أو فيديو ⟧\n` +
      `⦑ ➋ ⦒ ⦂ .${command} نص ↜ ⟦ إضافة كابشن اختياري ⟧\n` +
      `⦑ ➌ ⦒ ⦂ مثال ↜ ⟦ .${command} شادو ⟧\n\n` +
      `── ⋅ ⋅ ── 🪻 ── ⋅ ⋅ ── \n` +
      `> ⦂ 𝐬𝐡𝐚𝐝𝐨𝐰 ↚ 𝐛𝐲 : 𝐕𝐈𝐈𝟕 ╷`
    );
  }

  try {
    const buffer = await q.download();
    if (!buffer) {
      return m.reply(
        `*⪩ فشل تحميل الملف: ↯ •*\n` +
        `── ⋅ ⋅ ── 🪻 ── ⋅ ⋅ ── \n\n` +
        `⦑ ➊ ⦒ ⦂ حاول تاني\n\n` +
        `── ⋅ ⋅ ── 🪻 ── ⋅ ⋅ ── \n` +
        `> ⦂ 𝐬𝐡𝐚𝐝𝐨𝐰 ↚ 𝐛𝐲 : 𝐕𝐈𝐈𝟕 ╷`
      );
    }

    const isVideo = /video/.test(mime);
    const squaredBuffer = await processSquareMedia(buffer, isVideo);

    if (isVideo) {
      await conn.sendMessage(
        m.chat,
        { video: squaredBuffer, caption: text || "" },
        { quoted: m }
      );
    } else {
      await conn.sendMessage(
        m.chat,
        { image: squaredBuffer, caption: text || "" },
        { quoted: m }
      );
    }
  } catch (e) {
    console.error("خطأ في أمر مربع:", e);
    return m.reply(
      `*⪩ فشل تحويل الملف إلى مربع: ↯ •*\n` +
      `── ⋅ ⋅ ── 🪻 ── ⋅ ⋅ ── \n\n` +
      `⦑ ➊ ⦒ ⦂ ${e?.message || e}\n\n` +
      `── ⋅ ⋅ ── 🪻 ── ⋅ ⋅ ── \n` +
      `> ⦂ 𝐬𝐡𝐚𝐝𝐨𝐰 ↚ 𝐛𝐲 : 𝐕𝐈𝐈𝟕 ╷`
    );
  }
};

handler.help = ["مربع"];
handler.usage = ["مربع"];
handler.command = ["مربع"];
handler.category = "tools";
export default handler;
