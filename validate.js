#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = __dirname;
const LIVE_PR_URL = 'https://github.com/vercel/next.js/pull/92176/files';

function log(message) {
  console.log(message);
}

function checkManifest() {
  const manifestPath = path.join(ROOT, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  if (!manifest.background?.service_worker) {
    throw new Error('manifest.json is missing background.service_worker');
  }

  const workerPath = path.join(ROOT, manifest.background.service_worker);
  if (!fs.existsSync(workerPath)) {
    throw new Error(`Referenced service worker is missing: ${manifest.background.service_worker}`);
  }

  log(`✓ manifest.json parsed (version ${manifest.version})`);
  log(`✓ service worker present at ${manifest.background.service_worker}`);
}

function checkSyntax(file) {
  execFileSync(process.execPath, ['--check', file], {
    cwd: ROOT,
    stdio: 'pipe'
  });
  log(`✓ syntax check passed: ${file}`);
}

async function checkLiveGithubDom() {
  const response = await fetch(LIVE_PR_URL, {
    headers: {
      'user-agent': 'github-pr-review-helper-validator'
    }
  });

  if (!response.ok) {
    throw new Error(`Live PR fetch failed with status ${response.status}`);
  }

  const html = await response.text();

  const checks = [
    { label: 'Files changed container', pattern: /id="files"/ },
    { label: 'File containers', pattern: /class="file / },
    { label: 'Diff anchors', pattern: /href="#diff-/ }
  ];

  for (const check of checks) {
    if (!check.pattern.test(html)) {
      throw new Error(`Live DOM check failed: ${check.label} not found on ${LIVE_PR_URL}`);
    }
    log(`✓ live DOM check passed: ${check.label}`);
  }

  const fileCount = (html.match(/class="file /g) || []).length;
  log(`✓ live DOM sample contains ${fileCount} file section(s): ${LIVE_PR_URL}`);
}

async function main() {
  checkManifest();
  checkSyntax('popup.js');
  checkSyntax('githubPage.js');
  checkSyntax('service-worker.js');
  await checkLiveGithubDom();
  log('All validation checks passed.');
}

main().catch((error) => {
  console.error(`Validation failed: ${error.message}`);
  process.exitCode = 1;
});
