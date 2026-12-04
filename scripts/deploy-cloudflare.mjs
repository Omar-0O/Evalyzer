import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const MAX_ASSET_BYTES = 25 * 1024 * 1024;
const COMPATIBILITY_DATE = '2026-12-04';

const EDGE_HEADERS = [
  '/*',
  '  Strict-Transport-Security: max-age=31536000; includeSubDomains',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  X-Frame-Options: SAMEORIGIN',
  '  Permissions-Policy: camera=(self), microphone=(self), geolocation=(self)',
  '',
  '/',
  '  Cache-Control: no-cache, no-store, must-revalidate',
  '',
  '/index.html',
  '  Cache-Control: no-cache, no-store, must-revalidate',
  '',
  '/flutter_bootstrap.js',
  '  Cache-Control: no-cache, no-store, must-revalidate',
  '',
  '/flutter_service_worker.js',
  '  Cache-Control: no-cache, no-store, must-revalidate',
  '',
  '/version.json',
  '  Cache-Control: no-cache, no-store, must-revalidate',
  '',
  '/manifest.json',
  '  Cache-Control: no-cache, no-store, must-revalidate',
  '',
  '/assets/*',
  '  Cache-Control: public, max-age=31536000, immutable',
  '',
  '/canvaskit/*',
  '  Cache-Control: public, max-age=31536000, immutable',
].join('\n');

const TARGETS = {
  consumer: {
    workerName: 'evalyzer-consumer',
    assetsDir: path.join(ROOT_DIR, 'apps', 'mobile', 'build', 'web'),
  },
  portal: {
    workerName: 'evalyzer-portal',
    assetsDir: path.join(ROOT_DIR, 'apps', 'portal', 'dist'),
  },
};

const TARGET_ALIASES = {
  mobile: 'consumer',
};

const MIME_MAP = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain',
};

function parseArgs(argv) {
  let target = 'all';
  let dryRun = false;
  for (const arg of argv) {
    if (arg.startsWith('--target=')) {
      target = arg.slice('--target='.length).trim().toLowerCase();
    } else if (arg === '--dry-run') {
      dryRun = true;
    }
  }
  return { target, dryRun };
}

function walkAssets(rootDir, curDir = rootDir, manifest = {}, hashIndex = {}) {
  for (const entry of fs.readdirSync(curDir, { withFileTypes: true })) {
    const fullPath = path.join(curDir, entry.name);
    if (entry.isDirectory()) {
      walkAssets(rootDir, fullPath, manifest, hashIndex);
      continue;
    }
    const stat = fs.statSync(fullPath);
    if (stat.size > MAX_ASSET_BYTES) {
      console.warn(`Skipping asset > 25 MiB: ${fullPath} (${stat.size} bytes)`);
      continue;
    }
    const rel = '/' + path.relative(rootDir, fullPath).replace(/\\/g, '/');
    const buf = fs.readFileSync(fullPath);
    const ext = path.extname(fullPath);
    const hash = crypto
      .createHash('sha256')
      .update(buf.toString('base64') + ext)
      .digest('hex')
      .slice(0, 32);
    manifest[rel] = { hash, size: stat.size };
    hashIndex[hash] = { fullPath, ext: ext.toLowerCase() };
  }
  return { manifest, hashIndex };
}

async function cfRequest(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(`Cloudflare API error (${res.status}) at ${url}: ${JSON.stringify(data.errors || data)}`);
  }
  return data.result;
}

async function deployTarget(key, { accountId, apiToken, apiOrigin, workerCode, dryRun }) {
  const resolvedKey = TARGET_ALIASES[key] || key;
  const cfg = TARGETS[resolvedKey];
  if (!cfg) {
    throw new Error(`Unknown target "${key}". Valid targets: all, consumer, portal`);
  }
  if (!fs.existsSync(cfg.assetsDir)) {
    throw new Error(`Build directory missing for "${key}": ${cfg.assetsDir}`);
  }
  const indexPath = path.join(cfg.assetsDir, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`index.html missing in ${cfg.assetsDir}`);
  }

  const { manifest, hashIndex } = walkAssets(cfg.assetsDir);
  const entries = Object.values(manifest);
  const totalBytes = entries.reduce((sum, item) => sum + item.size, 0);

  if (dryRun) {
    console.log(
      JSON.stringify({
        dryRun: true,
        target: resolvedKey,
        workerName: cfg.workerName,
        assetsDir: path.relative(ROOT_DIR, cfg.assetsDir).replace(/\\/g, '/'),
        fileCount: entries.length,
        totalBytes,
        compatibilityDate: COMPATIBILITY_DATE,
      })
    );
    return;
  }

  const baseUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}`;
  const authHeaders = { Authorization: `Bearer ${apiToken}` };

  const session = await cfRequest(`${baseUrl}/workers/scripts/${cfg.workerName}/assets-upload-session`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ manifest }),
  });

  let completionJwt = session.jwt;
  const buckets = session.buckets || [];
  for (let i = 0; i < buckets.length; i++) {
    const form = new FormData();
    for (const hash of buckets[i]) {
      const info = hashIndex[hash];
      if (!info) throw new Error(`Missing local asset for hash ${hash}`);
      const buf = fs.readFileSync(info.fullPath);
      const mime = MIME_MAP[info.ext] || 'application/octet-stream';
      form.append(hash, new Blob([buf.toString('base64')], { type: mime }), path.basename(info.fullPath));
    }

    const uploadResult = await cfRequest(`${baseUrl}/workers/assets/upload?base64=true`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.jwt}` },
      body: form,
    });
    if (uploadResult?.jwt) {
      completionJwt = uploadResult.jwt;
    }
    console.log(`[${cfg.workerName}] Uploaded asset bucket ${i + 1}/${buckets.length} (${buckets[i].length} files)`);
  }

  const bindings = [{ type: 'assets', name: 'ASSETS' }];
  const metadata = {
    main_module: 'worker.js',
    compatibility_date: COMPATIBILITY_DATE,
    observability: { enabled: true, traces: { enabled: true } },
    assets: {
      jwt: completionJwt,
      config: {
        not_found_handling: 'single-page-application',
        run_worker_first: ['/api', '/api/*', '/products/*'],
        _headers: EDGE_HEADERS,
      },
    },
    bindings,
  };

  if (apiOrigin) {
    bindings.push({ type: 'plain_text', name: 'API_ORIGIN', text: apiOrigin });
  } else {
    metadata.keep_bindings = ['plain_text'];
  }

  const scriptForm = new FormData();
  scriptForm.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  scriptForm.append('worker.js', new Blob([workerCode], { type: 'application/javascript+module' }), 'worker.js');

  await cfRequest(`${baseUrl}/workers/scripts/${cfg.workerName}`, {
    method: 'PUT',
    headers: authHeaders,
    body: scriptForm,
  });

  await cfRequest(`${baseUrl}/workers/scripts/${cfg.workerName}/subdomain`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled: true }),
  });

  console.log(`[${cfg.workerName}] Deployed ${entries.length} assets (${totalBytes} bytes) cleanly.`);
}

async function main() {
  const { target, dryRun } = parseArgs(process.argv.slice(2));
  const workerPath = path.join(ROOT_DIR, 'cloudflare', 'worker.js');
  if (!fs.existsSync(workerPath)) {
    throw new Error(`Worker script missing at ${workerPath}`);
  }
  const workerCode = fs.readFileSync(workerPath, 'utf8');

  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const apiOrigin = (process.env.EVALYZER_API_ORIGIN || '').trim();

  if (!dryRun && (!accountId || !apiToken)) {
    throw new Error('CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are required unless --dry-run is set.');
  }

  const targetKeys = target === 'all' ? Object.keys(TARGETS) : [target];
  for (const key of targetKeys) {
    await deployTarget(key, { accountId, apiToken, apiOrigin, workerCode, dryRun });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
