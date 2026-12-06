#!/usr/bin/env node
// Compares two same-size PNG screenshots and writes a diff image.
// Usage: node scripts/pixeldiff.mjs <reference.png> <build.png> [diff.png] [threshold=0.1]
// Prints the mismatched pixel count and ratio as JSON so results can be logged per screen.
import { readFileSync, writeFileSync } from 'node:fs';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const [refPath, buildPath, diffPath = 'diff.png', thresholdArg = '0.1'] = process.argv.slice(2);
if (!refPath || !buildPath) {
  console.error('usage: node scripts/pixeldiff.mjs <reference.png> <build.png> [diff.png] [threshold]');
  process.exit(2);
}

const ref = PNG.sync.read(readFileSync(refPath));
const build = PNG.sync.read(readFileSync(buildPath));
if (ref.width !== build.width || ref.height !== build.height) {
  console.error(`size mismatch: reference ${ref.width}x${ref.height}, build ${build.width}x${build.height}`);
  process.exit(1);
}

const diff = new PNG({ width: ref.width, height: ref.height });
const mismatched = pixelmatch(ref.data, build.data, diff.data, ref.width, ref.height, {
  threshold: Number(thresholdArg),
  includeAA: false,
});
writeFileSync(diffPath, PNG.sync.write(diff));

const total = ref.width * ref.height;
console.log(JSON.stringify({ reference: refPath, build: buildPath, diff: diffPath, mismatched, ratio: +(mismatched / total).toFixed(5) }));
