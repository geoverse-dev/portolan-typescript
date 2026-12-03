export type JsonValue = null | boolean | number | bigint | string | JsonValue[] | JsonObject;
export interface JsonObject { [key: string]: JsonValue }
export const isObject = (v: unknown): v is JsonObject => v !== null && typeof v === 'object' && !Array.isArray(v);
export const clone = <T>(v: T): T => structuredClone(v);
export class PortolanError extends Error { constructor(public readonly code: string, message: string) { super(message); this.name = 'PortolanError'; } }
export const fail = (code: string, message: string): never => { throw new PortolanError(code, message); };
export const str = (v: unknown): string | null => typeof v === 'string' ? v : null;
export const compare = (a:string,b:string):number => a < b ? -1 : a > b ? 1 : 0;
