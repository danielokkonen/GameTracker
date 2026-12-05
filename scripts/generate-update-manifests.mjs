// Forge's makers emit no update manifests, so this generates electron-updater's
// latest.yml / latest-linux.yml from a built installer. Usage:
//   node scripts/generate-update-manifests.mjs <win32|linux> <installerPath> [outputDir]

import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const manifestNames = {
  win32: 'latest.yml',
  linux: 'latest-linux.yml',
};

const [platform, artifactPath, outputDir = process.cwd()] = process.argv.slice(2);

if (!manifestNames[platform] || !artifactPath) {
  console.error('Usage: node scripts/generate-update-manifests.mjs <win32|linux> <installerPath> [outputDir]');
  process.exit(1);
}

const packageJson = JSON.parse(await fs.readFile(path.resolve('package.json'), 'utf8'));
const artifact = await fs.readFile(path.resolve(artifactPath));
const fileName = path.basename(artifactPath);

const sha512 = createHash('sha512').update(artifact).digest('base64');
const manifest = [
  `version: ${packageJson.version}`,
  'files:',
  `  - url: ${fileName}`,
  `    sha512: ${sha512}`,
  `    size: ${artifact.byteLength}`,
  `path: ${fileName}`,
  `sha512: ${sha512}`,
  `releaseDate: '${new Date().toISOString()}'`,
  '',
].join('\n');

const manifestPath = path.resolve(outputDir, manifestNames[platform]);
await fs.mkdir(path.dirname(manifestPath), { recursive: true });
await fs.writeFile(manifestPath, manifest);

console.log(`Wrote ${manifestPath}`);
