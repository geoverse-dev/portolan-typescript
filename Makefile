.PHONY: install install-browser build typecheck lint test coverage test-browser consumer examples conformance check check-all pack package-list publish-dry-run release-check publish-first clean

install:
	npm ci

install-browser:
	npx playwright install chromium

build:
	npm run build

typecheck:
	npm run typecheck

lint:
	npm run lint

test:
	npm test

coverage:
	npm run test:coverage

test-browser:
	npm run test:browser

consumer:
	npm run test:consumer

examples: build
	node examples/authoring.mjs

conformance:
	npm run conformance:all

pack:
	npm pack --dry-run

package-list:
	npm pack --dry-run --json

publish-dry-run:
	npm publish --dry-run --access public --tag next

release-check: check-all package-list publish-dry-run

publish-first: release-check
	@test "$(CONFIRM_PUBLISH)" = "1" || { echo "Set CONFIRM_PUBLISH=1 after reviewing the package." >&2; exit 2; }
	@version=$$(node -p "require('./package.json').version"); \
		test "$$(git describe --exact-match --tags HEAD)" = "v$$version" || { echo "HEAD must have the exact tag v$$version." >&2; exit 2; }
	@test -z "$$(git status --porcelain)" || { echo "The worktree must be clean." >&2; exit 2; }
	npm publish --access public --tag next

check: typecheck coverage test-browser consumer examples pack

check-all: check conformance

clean:
	node scripts/clean.mjs
