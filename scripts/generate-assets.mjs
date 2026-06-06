import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import pngToIco from "png-to-ico";

const root = process.cwd();
const assetsDir = path.join(root, "assets");

await fs.mkdir(assetsDir, { recursive: true });

const iconSvg = `
<svg width="1024" height="1024" viewBox="0 0 1024 1024" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="1024" height="1024" rx="230" fill="#F7F9FC"/>
  <rect x="132" y="132" width="760" height="760" rx="196" fill="url(#g)"/>
  <rect x="248" y="232" width="504" height="520" rx="104" fill="white" fill-opacity="0.96"/>
  <rect x="310" y="332" width="320" height="68" rx="34" fill="#3B82F6"/>
  <rect x="310" y="458" width="260" height="68" rx="34" fill="#10B981"/>
  <rect x="310" y="584" width="384" height="68" rx="34" fill="#F97316"/>
  <path d="M248 784L742 214" stroke="white" stroke-width="64" stroke-linecap="round" stroke-opacity="0.55"/>
  <defs>
    <linearGradient id="g" x1="152" y1="142" x2="850" y2="876" gradientUnits="userSpaceOnUse">
      <stop stop-color="#3B82F6"/>
      <stop offset="0.52" stop-color="#10B981"/>
      <stop offset="1" stop-color="#F97316"/>
    </linearGradient>
  </defs>
</svg>`;

await fs.writeFile(path.join(assetsDir, "icon.svg"), iconSvg.trim(), "utf-8");

const sizes = [16, 24, 32, 48, 64, 128, 256, 512, 1024];
const pngPaths = [];

for (const size of sizes) {
  const out = path.join(assetsDir, `icon-${size}.png`);
  await sharp(Buffer.from(iconSvg)).resize(size, size).png().toFile(out);
  pngPaths.push(out);
}

await sharp(Buffer.from(iconSvg)).resize(512, 512).png().toFile(path.join(assetsDir, "icon.png"));

const icoBuffer = await pngToIco(pngPaths.filter((file) => /icon-(16|24|32|48|64|128|256)\.png$/.test(file)));
await fs.writeFile(path.join(assetsDir, "icon.ico"), icoBuffer);

console.log("Generated LumaWeek Planner assets.");
