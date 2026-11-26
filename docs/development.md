# Development and distribution

Run `npm install`, `npm test`, `npm pack --dry-run`. TypeScript strict mode and declaration generation are enabled. Tests use Node's built-in test runner. CI runs build and tests on Node 22 and 24. Before release, generate and commit the npm lockfile, add lint and coverage gates (target 85% line and branch coverage as in sibling SDKs), pin and execute conformance in CI, and verify package exports and browser compatibility. Do not publish until acceptance criteria are met. No credentials or automated publication are configured.
