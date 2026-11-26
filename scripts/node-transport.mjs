import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {httpTransport,PortolanError,isObject} from '../dist/index.js';
export const nodeTransport={async read(source){const uri=/^[a-z][a-z0-9+.-]*:/i.test(source)?source:pathToFileURL(resolve(source)).href;if(/^https?:/.test(uri))return httpTransport.read(uri);if(!uri.startsWith('file:'))throw new PortolanError('UNSUPPORTED_PROTOCOL','Unsupported protocol');let raw;try{raw=await readFile(fileURLToPath(uri),'utf8');}catch(e){throw new PortolanError(e.code==='ENOENT'?'NOT_FOUND':'READ_ERROR',e.message);}let document;try{document=JSON.parse(raw);}catch{throw new PortolanError('INVALID_JSON','Invalid JSON');}if(!isObject(document))throw new PortolanError('INVALID_JSON','Expected object');return {document,uri};}};
