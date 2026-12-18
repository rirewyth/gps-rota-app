/**
 * Drop any single-shot AI video (e.g. from Kling, Veo, Runway) and run:
 *   node scripts/update-sequence.mjs path/to/video.mp4
 * It extracts 180 optimized WebP frames into public/sequence/ for scroll scrubbing.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const inputVideo = process.argv[2];
if (!inputVideo || !fs.existsSync(inputVideo)) {
  console.error("Usage: node scripts/update-sequence.mjs <path-to-video.mp4>");
  process.exit(1);
}

const seqDir = path.resolve("public/sequence");
fs.mkdirSync(seqDir, { recursive: true });
for (const f of fs.readdirSync(seqDir)) {
  if (f.endsWith(".webp")) fs.unlinkSync(path.join(seqDir, f));
}

execFileSync("ffmpeg", [
  "-y",
  "-i", inputVideo,
  "-vf", "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,fps=30",
  "-frames:v", "180",
  "-c:v", "libwebp",
  "-q:v", "80",
  "-start_number", "1",
  path.join(seqDir, "frame_%03d.webp")
], { stdio: "inherit" });

console.log(`Updated sequence frames in ${seqDir}`);
