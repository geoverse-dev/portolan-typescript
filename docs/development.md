# Development and distribution

Run `npm ci`, `npm run check`, `npm run conformance:all`, and `npm pack --dry-run`. TypeScript strict mode and declaration generation are enabled. Tests use Node's built-in test runner. CI checks Node 20, 22, and 24. A separate job runs the pinned shared profiles and uploads their reports.

Coverage, a real browser runner, and a separate consumer install test remain release gates. The target is at least 85% line and branch coverage. Do not publish until those gates pass and a maintainer explicitly approves publication.
