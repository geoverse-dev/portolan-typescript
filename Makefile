.PHONY: install install-browser build typecheck lint test coverage test-browser consumer examples conformance check check-all pack clean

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

check: typecheck coverage test-browser consumer examples pack

check-all: check conformance

clean:
	node scripts/clean.mjs
