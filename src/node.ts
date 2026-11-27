import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { httpTransport } from './catalog.js';
import { fail, isObject } from './types.js';
import type { Transport } from './catalog.js';

/** Read local files and delegate HTTP(S) requests to the browser-safe transport. */
export const nodeTransport: Transport = {
  async read(uri) {
    let url: URL;
    try { url = new URL(uri); } catch { url = pathToFileURL(uri); }
    if (url.protocol !== 'file:') return httpTransport.read(url.href);
    let value: unknown;
    try { value = JSON.parse(await readFile(fileURLToPath(url), 'utf8')); }
    catch (error) {
      if (error instanceof SyntaxError) return fail('INVALID_JSON', 'Invalid JSON');
      const code = (error as NodeJS.ErrnoException).code;
      return fail(code === 'ENOENT' ? 'NOT_FOUND' : 'READ_ERROR', String(error));
    }
    if (!isObject(value)) return fail('INVALID_JSON', 'Expected object');
    return { document: value, uri: url.href };
  },
};
