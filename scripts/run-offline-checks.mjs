/** All current source-level checks. Does not start MongoDB, Next.js, or a browser. */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isolation = Number(process.versions.node.split('.')[0]) >= 24 ? '--test-isolation=none' : '--experimental-test-isolation=none';
const result = spawnSync(process.execPath, ['--import', 'tsx', '--experimental-vm-modules', '--test', isolation,
  'tests/offline/tb65-report-submission.test.mjs',
  'tests/offline/tb66-original-photo.test.mjs',
  'tests/offline/tb67-my-reports.test.mjs',
  'tests/offline/tb68-public-reports.test.mjs',
  'tests/offline/tb69-report-details.test.mjs',
  'tests/offline/tb70-status-history.test.mjs',
  'tests/offline/backend-logic.test.mjs',
  'tests/offline/tb79-admin-statistics.test.mjs',
  'tests/offline/tb80-flag-moderation.test.mjs',
  'tests/offline/tb81-repair-evidence.test.mjs',
  'tests/offline/tb82-photo-storage.test.mjs',
  'tests/offline/municipality-client.test.mjs',
  'tests/offline/photo-compression.test.ts',
  'tests/offline/photo-compression-storage.test.mjs',
], {
  cwd: root,
  stdio: 'inherit',
  windowsHide: true,
  // The normal regression must never substitute a review proposal for installed source.
  env: { ...process.env, TB65_USE_PROPOSAL: '0', PHOTO_COMPRESSION_USE_PROPOSAL: '0' },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
