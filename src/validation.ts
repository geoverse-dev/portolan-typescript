import { Catalog } from './catalog.js';
import { isObject, PortolanError, str } from './types.js';

export type SupportedSpecVersion = '0.2.0' | '0.3.0';
export type ValidationSeverity = 'error' | 'warning';

export interface ValidationFinding {
  readonly code: string;
  readonly severity: ValidationSeverity;
  readonly path: string;
  readonly message: string;
}

export interface MetadataValidationResult {
  readonly specVersion: SupportedSpecVersion | null;
  readonly valid: boolean;
  readonly findings: readonly ValidationFinding[];
  readonly checkedScopes: readonly ['json-structure', 'stac-core-metadata', 'portolan-metadata', 'portolan-structure'];
  readonly uncheckedScopes: readonly ['asset-bytes', 'live-hosting'];
}

const PROFILE = /^https:\/\/schemas\.portolan-sdi\.org\/portolan\/v([^/]+)\/schema\.json$/;
const CHECKED = ['json-structure', 'stac-core-metadata', 'portolan-metadata', 'portolan-structure'] as const;
const UNCHECKED = ['asset-bytes', 'live-hosting'] as const;

/** Validate the metadata rules covered by Metadata Validation Profile v1. */
export async function validateMetadata(catalog: Catalog): Promise<MetadataValidationResult> {
  const declared = catalog.stacExtensions
    .map(value => PROFILE.exec(value)?.[1])
    .find((value): value is string => value !== undefined);
  if (declared !== undefined && declared !== '0.2.0' && declared !== '0.3.0') {
    throw new PortolanError('UNSUPPORTED_PROFILE', `Unsupported Portolan profile ${declared}`);
  }

  const specVersion = declared ?? null;
  const findings: ValidationFinding[] = [];
  if (specVersion === null) {
    findings.push(finding('PTL-CNF-001', 'error', 'catalog.stac_extensions', 'A Portolan profile declaration is required'));
  }

  const documents = [catalog, ...(await catalog.collections())];
  for (const document of documents) {
    if (!str(document.data.title)) {
      findings.push(finding('PTL-TTL-001', 'error', `${document.href}.title`, 'A title is required'));
    }
    for (const asset of document.assets()) {
      if (!isAbsoluteHttps(asset.originalHref)) {
        const hasHttpsAlternate = hasHttpsAssetAlternate(asset.data);
        const severity: ValidationSeverity = specVersion === '0.3.0' && hasHttpsAlternate ? 'warning' : 'error';
        findings.push(finding('PTL-AST-002', severity, `${document.href}.assets.${asset.key}.href`, 'An absolute asset HREF must use HTTPS'));
      }
    }
  }

  return {
    specVersion,
    valid: findings.every(value => value.severity !== 'error'),
    findings,
    checkedScopes: CHECKED,
    uncheckedScopes: UNCHECKED,
  };
}

const finding = (code: string, severity: ValidationSeverity, path: string, message: string): ValidationFinding => ({ code, severity, path, message });
const isAbsoluteHttps = (href: string): boolean => href.startsWith('https://');

function hasHttpsAssetAlternate(asset: Record<string, unknown>): boolean {
  const alternate = asset.alternate;
  if (!isObject(alternate)) return false;
  return Object.values(alternate).some(value => isObject(value) && typeof value.href === 'string' && value.href.startsWith('https://'));
}
