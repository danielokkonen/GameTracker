import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import type { ForgeConfig } from '@electron-forge/shared-types';
import MakerNsisBase from 'electron-forge-maker-nsis';
import type { ForgeMakerOptions, NsisOptions, PackagerOptions, PublishOptions } from 'app-builder-lib';
import { MakerZIP } from '@electron-forge/maker-zip';
import { MakerDeb } from '@electron-forge/maker-deb';
import type { MakerDebConfig } from '@electron-forge/maker-deb';
import { VitePlugin } from '@electron-forge/plugin-vite';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';
import { UPDATE_FEED_OWNER, UPDATE_FEED_REPO } from './src/backend/constants/updater';

const llamaPlatformPackage = `@node-llama-cpp/${process.platform}-${process.arch}`;

function isModuleDir(dir: string): boolean {
  const parent = path.dirname(dir);
  return (
    path.basename(parent) === 'node_modules' ||
    (path.basename(parent).startsWith('@') && path.basename(path.dirname(parent)) === 'node_modules')
  );
}

function findModuleRoot(entryPath: string): string {
  let dir = path.dirname(entryPath);
  while (true) {
    if (isModuleDir(dir)) {
      if (!fs.existsSync(path.join(dir, 'package.json'))) throw new Error(`No package.json in module dir ${dir}`);
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) throw new Error(`No module root found above ${entryPath}`);
    dir = parent;
  }
}

// Every runtime module the packaged app needs lives outside the Vite bundle and must be seeded here; the
// transitive walk then picks up each root's dependency closure.
const runtimeModuleSpecs = ['node-llama-cpp', 'electron-updater'];

function collectShippedModuleDirs(): string[] {
  const projectRoot = process.cwd();
  const seenRoots = new Set<string>();
  const moduleDirs: string[] = [];
  const queue: Array<{ spec: string; fromDir: string }> = runtimeModuleSpecs.map((spec) => ({ spec, fromDir: projectRoot }));

  for (let i = 0; i < queue.length; i++) {
    const { spec, fromDir } = queue[i];
    if (spec.startsWith('@node-llama-cpp/') && spec !== llamaPlatformPackage) continue;

    let entryPath: string;
    try {
      entryPath = createRequire(path.join(fromDir, 'noop.js')).resolve(spec);
    } catch {
      continue; // Optional dependency not installed for this platform.
    }
    const moduleRoot = findModuleRoot(entryPath);
    if (seenRoots.has(moduleRoot)) continue;
    seenRoots.add(moduleRoot);
    moduleDirs.push(path.relative(projectRoot, moduleRoot));

    const pkg = JSON.parse(fs.readFileSync(path.join(moduleRoot, 'package.json'), 'utf8'));
    for (const dep of [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.optionalDependencies ?? {})]) {
      queue.push({ spec: dep, fromDir: moduleRoot });
    }
  }

  return moduleDirs;
}

const shippedModuleDirs = new Set(collectShippedModuleDirs());
const traversalDirs = new Set(['node_modules']);
for (const dir of [...shippedModuleDirs]) {
  const parts = dir.split(path.sep);
  if (parts[1]?.startsWith('@')) traversalDirs.add(parts.slice(0, 2).join('/'));
}

const inDir = (file: string, dir: string) => {
  const posixDir = `/${dir.split(path.sep).join('/')}`;
  return file === posixDir || file.startsWith(`${posixDir}/`);
};

const nlcBuildOnlyPaths = [
  'node_modules/node-llama-cpp/llama/gitRelease.bundle',
  'node_modules/node-llama-cpp/llama/localBuilds',
  'node_modules/node-llama-cpp/llama/llama.cpp',
  'node_modules/node-llama-cpp/llama/xpack/store',
  'node_modules/node-llama-cpp/llama/xpack/xpacks',
];

const isShippedNodeModulesPath = (file: string) => {
  if (nlcBuildOnlyPaths.some((dir) => inDir(file, dir))) return false;
  return (
    [...shippedModuleDirs].some((dir) => inDir(file, dir)) ||
    [...traversalDirs].some((dir) => file === `/${dir.split(path.sep).join('/')}`)
  );
};

const bundledAppDirs = ['/.vite', '/assets/icons'];

const isBundledAppPath = (file: string) => bundledAppDirs.some((dir) => file === dir || file.startsWith(`${dir}/`));

// Packager derives the binary name from `productName`; without this the .deb's /usr/bin entry and the Windows
// installer's executable would point at a name that no longer matches package.json `name`.
const executableName = 'game-tracker';
const iconBasePath = path.resolve('assets/icon');
const iconIcoPath = path.resolve('assets/icon.ico');
const desktopTemplatePath = path.resolve('assets/linux/desktop.ejs');
const iconsDir = path.resolve('assets/icons');

// electron-updater reads resources/app-update.yml unconditionally when it resolves the download cache
// directory (getOrCreateDownloadHelper), even though the feed URL is configured programmatically — and
// Forge's makers never generate it (that's an electron-builder step). Ship it from the same constants
// the service uses so the packaged apps have one source of truth for the feed.
const appUpdateYml = [
  'provider: github',
  `owner: ${UPDATE_FEED_OWNER}`,
  `repo: ${UPDATE_FEED_REPO}`,
  `updaterCacheDirName: ${executableName}-updater`,
  '',
].join('\n');

// Every `assets/icons/<resolution>.png` is installed as a hicolor icon named after the package, which is what the
// desktop entry's `Icon=` resolves against on Linux.
const debIconMap = Object.fromEntries(
  fs.readdirSync(iconsDir)
    .filter((file) => file.endsWith('.png'))
    .map((file) => [path.basename(file, '.png'), path.join(iconsDir, file)]),
);

// Explicit artifact name keeps CI collection deterministic across electron-builder versions.
// `installerIcon` is the 26.x name for what older electron-builder called `setupIcon`.
const nsisOptions: NsisOptions = {
  artifactName: '${name}-Setup-${version}.${ext}',
  installerIcon: iconIcoPath,
};

// electron-builder 26 treats a tagged CI build as an implicit publish trigger and uploads the
// artifacts itself, which fails without GH_TOKEN. Our workflow publishes releases through the
// softprops action instead, so the maker opts out with electron-builder's explicit `publish: "never"`.
class MakerNsisNoImplicitPublish extends MakerNsisBase {
  getBuildOptions(options: ForgeMakerOptions): PackagerOptions & PublishOptions {
    return { ...super.getBuildOptions(options), publish: 'never' };
  }
}

const debOptions: NonNullable<MakerDebConfig['options']> = {
  genericName: 'Game Library',
  categories: ['Game', 'Utility'],
  desktopTemplate: desktopTemplatePath,
  // electron-installer-debian accepts either a single image or a `<resolution> -> png` map; Forge's types only model the former.
  icon: debIconMap as unknown as string,
};

const config: ForgeConfig = {
  packagerConfig: {
    // Native binaries must sit outside the asar: dlopen needs real file paths for the addon's $ORIGIN-based RUNPATH to
    // find sibling .so files. node-llama-cpp resolves its binding under `.asar.unpacked/`, exactly where these land.
    asar: {
      unpackDir: `node_modules/${llamaPlatformPackage}`,
    },
    // Without this, the pruner keeps the whole production closure (react, @mui, ...) that Vite already bundles into `.vite`.
    prune: false,
    // `file` is empty for the project root, which must always be kept.
    ignore: (file) => !!file && !(isBundledAppPath(file) || isShippedNodeModulesPath(file)),
    executableName,
    icon: iconBasePath,
    appCopyright: 'Copyright © 2024 Daniel Okkonen',
    // Runs once per packaged target after it is moved to its final directory, before the makers run —
    // the deb and NSIS packages both pick the file up from their resources/ directory.
    afterComplete: [
      async ({ buildPath }) => {
        await fs.promises.writeFile(path.join(buildPath, 'resources', 'app-update.yml'), appUpdateYml);
      },
    ],
  },
  rebuildConfig: {},
  makers: [
    ...(process.platform === 'win32' ? [new MakerNsisNoImplicitPublish(nsisOptions)] : []),
    ...(process.platform === 'darwin' ? [new MakerZIP({}, ['darwin'])] : []),
    ...(process.platform === 'linux' ? [new MakerDeb({ options: debOptions })] : []),
  ],
  plugins: [
    new VitePlugin({
      build: [
        {
          entry: 'src/main.ts',
          config: 'vite.main.config.mts',
        },
        {
          entry: 'src/preload.ts',
          config: 'vite.preload.config.mts',
        },
      ],
      renderer: [
        {
          name: 'main_window',
          config: 'vite.renderer.config.mts',
        },
      ],
    }),
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
