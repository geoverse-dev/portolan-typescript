import { rm } from 'node:fs/promises';

for (const path of ['coverage', 'dist', 'playwright-report', 'test-results', 'artifacts']) {
  await rm(path, { recursive: true, force: true });
}
