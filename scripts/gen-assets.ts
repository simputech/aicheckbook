/**
 * Generate iOS and Android app icon / splash PNGs from the SVG source.
 *
 * Run after installing sharp:
 *   npm install -D sharp
 *   npx tsx scripts/gen-assets.ts
 *
 * Outputs:
 *   ios/App/App/Assets.xcassets/AppIcon.appiconset/*.png
 *   android/app/src/main/res/mipmap-*/ic_launcher*.png
 *   public/icons/*.png  (web PWA icons)
 */
import sharp from "sharp";
import { readFileSync, mkdirSync, writeFileSync } from "fs";
import { resolve, join } from "path";

const ROOT = resolve(__dirname, "..");
const SVG = readFileSync(join(ROOT, "public/icon.svg"));

// ─── iOS icon sizes ───────────────────────────────────────────────────────────
const IOS_SIZES = [
  { size: 20, scale: 1 }, { size: 20, scale: 2 }, { size: 20, scale: 3 },
  { size: 29, scale: 1 }, { size: 29, scale: 2 }, { size: 29, scale: 3 },
  { size: 40, scale: 1 }, { size: 40, scale: 2 }, { size: 40, scale: 3 },
  { size: 60, scale: 2 }, { size: 60, scale: 3 },
  { size: 76, scale: 1 }, { size: 76, scale: 2 },
  { size: 83.5, scale: 2 },
  { size: 1024, scale: 1 },
];

// ─── Android icon sizes ───────────────────────────────────────────────────────
const ANDROID_DENSITIES: Record<string, number> = {
  "mipmap-mdpi": 48,
  "mipmap-hdpi": 72,
  "mipmap-xhdpi": 96,
  "mipmap-xxhdpi": 144,
  "mipmap-xxxhdpi": 192,
};

// ─── Web PWA sizes ────────────────────────────────────────────────────────────
const WEB_SIZES = [192, 512];

async function generate() {
  // iOS
  const iosDir = join(ROOT, "ios/App/App/Assets.xcassets/AppIcon.appiconset");
  mkdirSync(iosDir, { recursive: true });

  const iosContents: { images: object[] } = { images: [] };

  for (const { size, scale } of IOS_SIZES) {
    const px = Math.round(size * scale);
    const filename = `icon-${px}.png`;
    await sharp(SVG).resize(px, px).png().toFile(join(iosDir, filename));
    iosContents.images.push({
      size: `${size}x${size}`,
      idiom: size >= 76 ? "ipad" : "iphone",
      filename,
      scale: `${scale}x`,
    });
  }

  // 1024 goes in both
  iosContents.images.push({
    size: "1024x1024",
    idiom: "ios-marketing",
    filename: "icon-1024.png",
    scale: "1x",
  });

  writeFileSync(join(iosDir, "Contents.json"), JSON.stringify({ images: iosContents.images, info: { version: 1, author: "xcode" } }, null, 2));
  console.log("✓ iOS icons");

  // Android
  const androidBase = join(ROOT, "android/app/src/main/res");
  for (const [density, px] of Object.entries(ANDROID_DENSITIES)) {
    const dir = join(androidBase, density);
    mkdirSync(dir, { recursive: true });
    await sharp(SVG).resize(px, px).png().toFile(join(dir, "ic_launcher.png"));
    // Round icon (same image — Android uses the shape mask)
    await sharp(SVG).resize(px, px).png().toFile(join(dir, "ic_launcher_round.png"));
  }
  console.log("✓ Android icons");

  // Web PWA
  const webDir = join(ROOT, "public/icons");
  mkdirSync(webDir, { recursive: true });
  for (const px of WEB_SIZES) {
    await sharp(SVG).resize(px, px).png().toFile(join(webDir, `icon-${px}.png`));
  }
  // Apple touch icon
  await sharp(SVG).resize(180, 180).png().toFile(join(ROOT, "public/apple-touch-icon.png"));
  // Favicon
  await sharp(SVG).resize(32, 32).png().toFile(join(ROOT, "public/favicon-32.png"));
  console.log("✓ Web PWA icons");
}

generate().catch(console.error);
