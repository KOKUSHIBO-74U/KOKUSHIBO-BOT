import { exec } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import { promisify } from "util";

const execAsync = promisify(exec);

async function detectBlackBars(inputPath, isVideo) {
  try {
    const cmd = isVideo
      ? `ffmpeg -i "${inputPath}" -vf "cropdetect=24:16:0" -frames:v 30 -f null - 2>&1`
      : `ffmpeg -i "${inputPath}" -vf "cropdetect=24:16:0" -frames:v 1 -f null - 2>&1`;

    const { stdout, stderr } = await execAsync(cmd);
    const output = `${stdout}\n${stderr}`;
    const matches = [...output.matchAll(/crop=(\d+:\d+:\d+:\d+)/g)];
    return matches.length ? matches[matches.length - 1][1] : null;
  } catch {
    return null;
  }
}

async function processSquareMedia(buffer, isVideo) {
  const tmpDir = os.tmpdir();
  const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const extIn = isVideo ? "mp4" : "jpg";
  const extOut = isVideo ? "mp4" : "jpg";
  const inputPath = path.join(tmpDir, `shadow_in_${id}.${extIn}`);
  const outputPath = path.join(tmpDir, `shadow_out_${id}.${extOut}`);

  await fs.promises.writeFile(inputPath, buffer);

  try {
    const cropSpec = await detectBlackBars(inputPath, isVideo);

    // 1) قص الحواف السوداء إن وُجدت
    // 2) تحويل إلى مربع متناسق عبر القص المركزي ثم ضبط الأبعاد
    const filters = [];
    if (cropSpec) {
      filters.push(`crop=${cropSpec}`);
    }
    filters.push(
      `crop='min(iw,ih)':'min(iw,ih)'`,
      isVideo ? `scale=720:720:flags=lanczos,setsar=1` : `scale=1080:1080:flags=lanczos,setsar=1`
    );

    const vf = filters.join(",");

    const ffmpegCmd = isVideo
      ? `ffmpeg -y -i "${inputPath}" -vf "${vf}" -c:v libx264 -preset fast -crf 23 -c:a aac -b:a 128k -movflags +faststart "${outputPath}"`
      : `ffmpeg -y -i "${inputPath}" -vf "${vf}" -q:v 2 "${outputPath}"`;

    await execAsync(ffmpegCmd);
    return await fs.promises.readFile(outputPath);
  } finally {
    await fs.promises.unlink(inputPath).catch(() => {});
    await fs.promises.unlink(outputPath).catch(() => {});
  }
}

const handler = async (m, { conn, text, command }) => {
  const q = m.quoted || m;
  const mime = q.mimetype || q.msg?.mimetype || "";

  if (!/image|video/.test(mime))
    return m.reply(
      `*⪩ لازم ترد على صورة أو فيديو: ↯ •*\n` +
      `── ⋅ ⋅ ── 🪻 ── ⋅ ⋅ ── \n\n` +
      `⦑ ➊ ⦒ ⦂ .${command} ↜ ⟦ رد على صورة أو فيديو ⟧\n` +
      `⦑ ➋ ⦒ ⦂ .${command} نص ↜ ⟦ إضافة كابشن اختياري ⟧\n` +
      `⦑ ➌ ⦒ ⦂ مثال ↜ ⟦ .${command} شادو ⟧\n\n` +
      `── ⋅ ⋅ ── 🪻 ── ⋅ ⋅ ── \n` +
      `> ⦂ 𝐬𝐡𝐚𝐝𝐨𝐰 ↚ 𝐛𝐲 : 𝐕𝐈𝐈𝟕 ╷`
    );

  try {
    const buffer = await q.download();
    if (!buffer)
      return m.reply(
        `*⪩ فشل تحميل الملف: ↯ •*\n` +
        `── ⋅ ⋅ ── 🪻 ── ⋅ ⋅ ── \n\n` +
        `⦑ ➊ ⦒ ⦂ حاول تاني\n\n` +
        `── ⋅ ⋅ ── 🪻 ── ⋅ ⋅ ── \n` +
        `> ⦂ 𝐬𝐡𝐚𝐝𝐨𝐰 ↚ 𝐛𝐲 : 𝐕𝐈𝐈𝟕 ╷`
      );

    const isVideo = /video/.test(mime);
    const squaredBuffer = await processSquareMedia(buffer, isVideo);

    if (isVideo) {
      await conn.sendMessage(
        m.chat,
        {
          video: squaredBuffer,
          caption: text || "",
        },
        { quoted: m }
      );
    } else {
      await conn.sendMessage(
        m.chat,
        {
          image: squaredBuffer,
          caption: text || "",
        },
        { quoted: m }
      );
    }
  } catch (e) {
    console.error("خطأ في أمر مربع:", e);
    return m.reply(
      `*⪩ فشل تحويل الملف إلى مربع: ↯ •*\n` +
      `── ⋅ ⋅ ── 🪻 ── ⋅ ⋅ ── \n\n` +
      `⦑ ➊ ⦒ ⦂ ${e.message}\n\n` +
      `── ⋅ ⋅ ── 🪻 ── ⋅ ⋅ ── \n` +
      `> ⦂ 𝐬𝐡𝐚𝐝𝐨𝐰 ↚ 𝐛𝐲 : 𝐕𝐈𝐈𝟕 ╷`
    );
  }
};

handler.usage = ["مربع"];
handler.command = ["مربع"];
handler.category = "tools";
export default handler;
