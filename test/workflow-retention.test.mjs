// Image retention: the deploy workflow prunes old local images only after the
// public site verify succeeds and keeps the rollback window; the CI image job
// cleans its uniquely tagged image; deploy/prune-images.sh keeps current,
// previous and latest while pruning older sha-* tags best-effort. Offline: the
// script test puts a fake docker binary first on PATH.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const deployYml = readFileSync(join(ROOT, '.github/workflows/deploy.yml'), 'utf8');
const ciYml = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8');
const pruneScript = readFileSync(join(ROOT, 'deploy/prune-images.sh'), 'utf8');

const job = (workflow, name) => {
  const lines = workflow.split('\n');
  const start = lines.findIndex((line) => line === `  ${name}:`);
  assert.ok(start >= 0, `workflow defines job ${name}`);
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^ {2}[^\s#]/.test(lines[i])) { end = i; break; }
  }
  const body = lines.slice(start, end);
  const steps = [];
  let current = null;
  for (const line of body) {
    if (/^ {6}- /.test(line)) {
      current = [line];
      steps.push(current);
    } else if (current) {
      current.push(line);
    }
  }
  return { text: body.join('\n'), steps: steps.map((step) => step.join('\n')) };
};
const stepName = (step) => (step.match(/^ {6}- name:\s*(.+?)\s*$/m) || [])[1] || '';
const findStep = (jobInfo, name) => {
  const index = jobInfo.steps.findIndex((step) => stepName(step) === name);
  assert.ok(index >= 0, `job has step "${name}"`);
  return { index, text: jobInfo.steps[index] };
};

// --------------------------------------------------------------- deploy.yml
const deployJob = job(deployYml, 'deploy');
assert.match(deployJob.text, /^\s+OPENOID_KEEP_IMAGES:\s*5\s*$/m, 'deploy job defaults OPENOID_KEEP_IMAGES to 5');

const verify = findStep(deployJob, 'Verify the public site');
const prune = findStep(deployJob, 'Prune old local images');
assert.ok(prune.index > verify.index, 'prune runs after the public site verify step');
assert.equal(deployJob.steps.filter((step) => /prune/i.test(stepName(step))).length, 1, 'there is one prune step');
assert.ok(
  !job(deployYml, 'build').steps.some((step) => /prune/i.test(stepName(step))),
  'the PR image build job does not prune',
);

assert.match(prune.text, /^ {8}if:\s*success\(\)\s*$/m, 'prune runs only on a successful deploy');
assert.doesNotMatch(prune.text, /\b(always|failure|cancelled)\(\)/, 'prune has no always/failure/cancelled condition');
assert.match(
  prune.text,
  /PREVIOUS_IMAGE:\s*\$\{\{\s*steps\.previous\.outputs\.image\s*\}\}/,
  'prune receives the previous image recorded for rollback',
);
assert.match(prune.text, /run:\s*deploy\/prune-images\.sh\s*$/m, 'prune runs deploy/prune-images.sh');

// -------------------------------------------------------- deploy/prune-images.sh
assert.match(pruneScript, /OPENOID_KEEP_IMAGES:-5/, 'script default is 5 images');
assert.match(pruneScript, /-lt 2\b/, 'script rejects keep counts below 2');
assert.match(pruneScript, /OPENOID_TAG/, 'script protects the deployed tag');
assert.match(pruneScript, /PREVIOUS_IMAGE/, 'script protects the previous rollback tag');
assert.match(pruneScript, /:latest/, 'script protects :latest');
assert.match(pruneScript, /reference=\$\{repo\}:sha-\*/, 'script only selects sha-* tags');
assert.match(pruneScript, /docker rmi "\$tag" \|\|/, 'docker rmi is best effort');
assert.match(pruneScript, /docker image prune -f\s*$/m, 'script prunes dangling images');
assert.doesNotMatch(pruneScript, /prune\s+(-a|--all)\b/, 'script never prunes all unused images');

// ------------------------------------------------------------------- ci.yml
const ciImage = job(ciYml, 'image');
assert.match(ciImage.text, /^\s+CONTAINER:\s*openoid-ci-\$\{\{\s*github\.run_id\s*\}\}\s*$/m);
assert.match(
  ciImage.text,
  /^\s+IMAGE:\s*openoid:ci-\$\{\{\s*github\.run_id\s*\}\}\s*$/m,
  'CI tags its image per run',
);
const buildImage = findStep(ciImage, 'Build image');
assert.match(buildImage.text, /docker build -t "\$IMAGE" \./, 'CI builds its unique tag');
assert.doesNotMatch(buildImage.text, /docker build -t openoid:ci /, 'CI does not build the shared legacy tag');
const runImage = findStep(ciImage, 'Run image');
assert.match(runImage.text, /"\$IMAGE"/, 'CI runs its unique tag');
assert.doesNotMatch(runImage.text, /openoid:ci\b/, 'CI does not run the shared legacy tag');

const cleanup = findStep(ciImage, 'Cleanup');
assert.match(cleanup.text, /^ {8}if:\s*always\(\)\s*$/m, 'CI cleanup runs always');
const logsAt = cleanup.text.indexOf('docker logs');
const containerRmAt = cleanup.text.indexOf('docker rm -f "$CONTAINER"');
const imageRmAt = cleanup.text.indexOf('docker rmi "$IMAGE"');
assert.ok(logsAt >= 0 && logsAt < containerRmAt && containerRmAt < imageRmAt, 'CI cleanup prints logs before removing container and image');
assert.match(cleanup.text, /docker rmi "\$IMAGE" 2>\/dev\/null \|\| true/, 'CI removes its image best effort');
assert.match(cleanup.text, /docker rmi openoid:ci 2>\/dev\/null \|\| true/, 'CI best-effort removes the legacy shared tag');

// --------------------------------------------------- prune script with fake docker
const REPO = 'ghcr.io/eduardoneville/openoid';
const ref = (tag) => `${REPO}:${tag}`;
const base = mkdtempSync(join(tmpdir(), 'openoid-retention-'));

const fakeDocker = `#!/bin/sh
printf '%s\\n' "$*" >> "$DOCKER_LOG"
if [ "$1" = "rmi" ]; then
  if [ -n "\${FAIL_RMI_TAG:-}" ] && [ "$2" = "$FAIL_RMI_TAG" ]; then
    echo "conflict: image is in use" >&2
    exit 1
  fi
  exit 0
fi
case "$*" in
  *"image prune -f"*) exit 0 ;;
  *"image ls"*"reference=${REPO}:sha-*"*)
    if printf '%s\\n' "$*" | grep -q 'CreatedAt'; then
      cat "$FAKE_IMAGES"
    else
      cut -d'|' -f2- "$FAKE_IMAGES"
    fi
    exit 0
    ;;
esac
echo "unexpected docker invocation: $*" >&2
exit 1
`;

const images = (entries) => entries.map(([date, tag]) => `${date}|${REPO}:${tag}`).join('\n') + '\n';

const binDir = join(base, 'bin');
const imagesFile = join(base, 'images');
const logFile = join(base, 'docker.log');
mkdirSync(binDir, { recursive: true });
writeFileSync(join(binDir, 'docker'), fakeDocker);
chmodSync(join(binDir, 'docker'), 0o755);

const run = ({ imageList, keep, tag = 'sha-current', previous = '', failRmi = '' }) => {
  writeFileSync(imagesFile, imageList);
  writeFileSync(logFile, '');
  const env = {
    ...process.env,
    PATH: `${binDir}:${process.env.PATH}`,
    OPENOID_TAG: tag,
    PREVIOUS_IMAGE: previous,
    FAKE_IMAGES: imagesFile,
    DOCKER_LOG: logFile,
    FAIL_RMI_TAG: failRmi,
  };
  if (keep === undefined) delete env.OPENOID_KEEP_IMAGES;
  else env.OPENOID_KEEP_IMAGES = String(keep);
  const result = spawnSync('sh', [join(ROOT, 'deploy/prune-images.sh')], { env, encoding: 'utf8' });
  const log = readFileSync(logFile, 'utf8').trim();
  const commands = log ? log.split('\n') : [];
  const pruned = commands.filter((line) => line.startsWith('rmi ')).map((line) => line.slice(4));
  return { ...result, commands, pruned };
};

try {
  // Default keep=5 on an unsorted list: the five newest survive, the rest go.
  const seven = images([
    ['2026-12-13 10:00:00 +0000 UTC', 'sha-fourth'],
    ['2026-12-16 10:00:00 +0000 UTC', 'sha-current'],
    ['2026-12-14 10:00:00 +0000 UTC', 'sha-third'],
    ['2026-12-11 10:00:00 +0000 UTC', 'sha-sixth'],
    ['2026-12-15 10:00:00 +0000 UTC', 'sha-previous'],
    ['2026-12-12 10:00:00 +0000 UTC', 'sha-fifth'],
    ['2026-12-10 10:00:00 +0000 UTC', 'sha-seventh'],
  ]);
  const defaultRun = run({ imageList: seven, previous: `${REPO}:sha-previous` });
  assert.equal(defaultRun.status, 0, `default prune succeeds: ${defaultRun.stderr}`);
  assert.deepEqual(defaultRun.pruned.sort(), [ref('sha-seventh'), ref('sha-sixth')], 'default keeps the five newest sha-* tags');
  assert.equal(defaultRun.commands.at(-1), 'image prune -f', 'dangling prune runs last');
  assert.ok(!defaultRun.commands.some((line) => /\bprune\b.*(-a|--all)/.test(line)), 'no prune -a');

  // Previous rollback tag stays even when it is older than the newest N tags.
  const olderPrevious = images([
    ['2026-12-16 10:00:00 +0000 UTC', 'sha-current'],
    ['2026-12-15 10:00:00 +0000 UTC', 'sha-newer'],
    ['2026-12-14 10:00:00 +0000 UTC', 'sha-middle'],
    ['2026-12-10 10:00:00 +0000 UTC', 'sha-previous'],
  ]);
  const rollbackRun = run({ imageList: olderPrevious, keep: 2, previous: `${REPO}:sha-previous` });
  assert.equal(rollbackRun.status, 0, `rollback-preserving prune succeeds: ${rollbackRun.stderr}`);
  assert.deepEqual(rollbackRun.pruned, [ref('sha-middle')], 'previous tag survives outside the newest N');
  assert.ok(!rollbackRun.pruned.includes(ref('sha-previous')), 'previous rollback tag is never removed');

  // A failing rmi (in-use tag) is best effort and dangling prune still runs.
  const failRun = run({
    imageList: olderPrevious,
    keep: 2,
    previous: `${REPO}:sha-previous`,
    failRmi: ref('sha-middle'),
  });
  assert.equal(failRun.status, 0, `best-effort prune succeeds despite a failed rmi: ${failRun.stderr}`);
  assert.deepEqual(failRun.pruned, [ref('sha-middle')], 'the in-use tag was attempted');
  assert.match(failRun.stdout, /warning: could not remove/, 'the skipped tag is reported');
  assert.equal(failRun.commands.at(-1), 'image prune -f', 'dangling prune still runs after a skipped rmi');

  // N < 2 is rejected before touching Docker, since rollback needs a previous tag.
  const badRun = run({ imageList: seven, keep: 1, previous: `${REPO}:sha-previous` });
  assert.notEqual(badRun.status, 0, 'keep=1 is rejected');
  assert.match(badRun.stderr, />= 2/, 'the error explains the >= 2 floor');
  assert.deepEqual(badRun.commands, [], 'rejected keep count runs no docker commands');
} finally {
  rmSync(base, { recursive: true, force: true });
}

console.log('✓ workflow retention: deploy prune ordering/success gate, script keep/rollback behavior, CI unique-tag cleanup');
