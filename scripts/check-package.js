const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const consumer = fs.mkdtempSync(path.join(os.tmpdir(), 'notti-consumer-'));
try {
  const packed = execFileSync(
    'npm',
    ['pack', '--ignore-scripts', '--json', '--pack-destination', consumer],
    { cwd: root, encoding: 'utf8' }
  );
  const [{ filename }] = JSON.parse(packed);
  fs.writeFileSync(path.join(consumer, 'package.json'), JSON.stringify({ private: true }));
  // This consumer compiles the public declarations. The native demo supplies the runtime peer.
  execFileSync(
    'npm',
    [
      'install',
      '--offline',
      '--ignore-scripts',
      '--legacy-peer-deps',
      '--no-package-lock',
      '--no-audit',
      '--no-fund',
      './' + filename,
    ],
    { cwd: consumer, stdio: 'inherit' }
  );
  const installed = path.join(consumer, 'node_modules', 'nativescript-notti');
  const manifest = JSON.parse(fs.readFileSync(path.join(installed, 'package.json'), 'utf8'));
  for (const entry of [
    manifest.main + '.android.js',
    manifest.main + '.ios.js',
    manifest.types,
    'platforms/android/include.gradle',
    'platforms/ios/Podfile',
    'platforms/ios/src/NottiNativeScript.swift',
  ]) {
    assert.ok(fs.statSync(path.join(installed, entry)).isFile(), entry);
  }

  const dist = path.join(installed, 'dist');
  for (const file of fs.readdirSync(dist, { recursive: true }).filter((f) => f.endsWith('.js'))) {
    const map = JSON.parse(fs.readFileSync(path.join(dist, file + '.map'), 'utf8'));
    assert.ok(map.sources.length > 0, file);
    assert.equal(map.sourcesContent?.length, map.sources.length, file);
    assert.ok(
      map.sourcesContent.every((source) => typeof source === 'string' && source.length > 0),
      file
    );
  }

  fs.copyFileSync(
    path.join(__dirname, 'fixtures/package-consumer.ts'),
    path.join(consumer, 'app.ts')
  );
  execFileSync(
    process.execPath,
    [
      require.resolve('typescript/bin/tsc'),
      '--strict',
      '--noEmit',
      '--module',
      'esnext',
      '--moduleResolution',
      'bundler',
      '--target',
      'es2022',
      'app.ts',
    ],
    { cwd: consumer, stdio: 'inherit' }
  );
  console.log('Packed platform entries, native assets, source maps and public types passed.');
} finally {
  fs.rmSync(consumer, { recursive: true, force: true });
}
