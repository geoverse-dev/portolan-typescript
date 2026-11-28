# Development and distribution

Install the project and its local browser once:

```sh
make install
make install-browser
```

Run the regular local gate with `make check`. It runs type checking, unit coverage, Chromium tests, a clean consumer install, examples, and the package dry run. Run `make check-all` to include the pinned shared Conformance profiles.

The coverage gate requires at least 85% for lines and branches. Tests use Node's built-in test runner and c8. Browser tests use Playwright with a deterministic local HTTP server. They do not use live external catalogs.

CI checks Node 20, 22, and 24. Separate jobs run Chromium and the shared profiles. Conformance reports are workflow artifacts and are not versioned.

The manual release-candidate workflow verifies a package artifact but cannot publish it. Publication requires a separate maintainer decision and workflow change.
