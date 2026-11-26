# Examples

See `examples/authoring.mjs` for a caller-owned in-memory sink. Run after `npm run build`. For reading local files import `nodeTransport` from `scripts/node-transport.mjs` in a repository checkout and pass it to `Catalog.open`. Browser applications can supply their own fetch-based transport; browser bundling and CORS behavior have not been tested.
