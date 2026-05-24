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

  if (!manifest.permissions?.includes('storage')) {
    throw new Error('manifest.json is missing the "storage" permission required for mode persistence');
  }

  log(`✓ manifest.json parsed (version ${manifest.version})`);
  log(`✓ service worker present at ${manifest.background.service_worker}`);
  log(`✓ storage permission present`);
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

  const classicChecks = [
    { label: 'Diff anchors', pattern: /href="#diff-/ }
  ];

  for (const check of classicChecks) {
    if (!check.pattern.test(html)) {
      throw new Error(`Live DOM check failed: ${check.label} not found on ${LIVE_PR_URL}`);
    }
    log(`✓ live DOM check passed: ${check.label}`);
  }

  const hasClassicContainer = /id="files"/.test(html);
  const hasNewContainer = /diff-comparison-viewer-container/.test(html);

  if (hasClassicContainer) {
    log(`✓ classic UI container (#files) detected`);
  }

  if (hasNewContainer) {
    log(`✓ new UI container (diff-comparison-viewer-container) detected`);
  }

  if (!hasClassicContainer && !hasNewContainer) {
    log(`⚠ neither classic nor new UI container found — GitHub may have changed again`);
  }

  log(`✓ live DOM validation completed for: ${LIVE_PR_URL}`);
}

async function main() {
  checkManifest();
  checkSyntax('classicMode.js');
  checkSyntax('newMode.js');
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
