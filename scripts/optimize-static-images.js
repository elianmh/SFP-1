import { readdir, stat } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import sharp from 'sharp';

const IMAGE_ROOT = join(process.cwd(), 'public', 'images');
const SOURCE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png']);
const MAX_WIDTH = 1600;

async function collectImages(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) return collectImages(fullPath);
    return SOURCE_EXTENSIONS.has(extname(entry.name).toLowerCase()) ? [fullPath] : [];
  }));
  return nested.flat();
}

const sourceFiles = await collectImages(IMAGE_ROOT);
let sourceBytes = 0;
let optimizedBytes = 0;

for (const sourcePath of sourceFiles) {
  const extension = extname(sourcePath);
  const outputPath = sourcePath.slice(0, -extension.length) + '.webp';
  const inputSize = (await stat(sourcePath)).size;

  await sharp(sourcePath, { failOn: 'error' })
    .rotate()
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: 80, effort: 5 })
    .toFile(outputPath);

  const outputSize = (await stat(outputPath)).size;
  sourceBytes += inputSize;
  optimizedBytes += outputSize;
  console.log(`${relative(process.cwd(), sourcePath)} -> ${relative(process.cwd(), outputPath)} (${inputSize} -> ${outputSize} bytes)`);
}

const savedPercent = sourceBytes
  ? Math.round((1 - optimizedBytes / sourceBytes) * 100)
  : 0;
console.log(`Optimized ${sourceFiles.length} static images: ${sourceBytes} -> ${optimizedBytes} bytes (${savedPercent}% smaller).`);