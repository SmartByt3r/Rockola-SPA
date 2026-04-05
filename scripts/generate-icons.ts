import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const root = join(import.meta.dirname, '..');
const iconAppSvg = readFileSync(join(root, 'public/icons/icon-app.svg'));
const appleSvg = readFileSync(join(root, 'public/icons/apple-touch-icon.svg'));

await sharp(iconAppSvg).resize(192, 192).png().toFile(join(root, 'public/icons/icon-192.png'));
await sharp(iconAppSvg).resize(512, 512).png().toFile(join(root, 'public/icons/icon-512.png'));
await sharp(appleSvg).resize(180, 180).png().toFile(join(root, 'public/icons/apple-touch-icon.png'));

writeFileSync(join(root, 'public/icons/.generated'), 'generated');
