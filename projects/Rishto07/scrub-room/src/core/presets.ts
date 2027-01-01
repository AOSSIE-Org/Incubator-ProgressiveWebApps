import type { FindingCategory } from './types';

export type RedactionPresetId = 'strict' | 'bug-report' | 'minimal';

export interface RedactionPreset {
  id: RedactionPresetId;
  label: string;
  description: string;
  /** Categories automatically marked accepted when this preset is applied. */
  acceptCategories: FindingCategory[];
}

export const REDACTION_PRESETS: RedactionPreset[] = [
  {
    id: 'strict',
    label: 'Strict Public Share',
    description: 'Auto-redacts all secrets, credentials, emails, phones, IDs, IPs, and local paths.',
    acceptCategories: [
      'private_key',
      'cloud_credential',
      'api_key',
      'auth_header',
      'env_secret',
      'email',
      'phone',
      'identifier',
      'ip_address',
      'file_path',
    ],
  },
  {
    id: 'bug-report',
    label: 'Bug Report / Stack Trace',
    description: 'Redacts secrets, tokens, emails, and user paths while keeping non-secret context readable.',
    acceptCategories: [
      'private_key',
      'cloud_credential',
      'api_key',
      'auth_header',
      'env_secret',
      'email',
      'file_path',
    ],
  },
  {
    id: 'minimal',
    label: 'Minimal Secrets Only',
    description: 'Redacts only high-severity keys, credentials, auth headers, and env secrets.',
    acceptCategories: [
      'private_key',
      'cloud_credential',
      'api_key',
      'auth_header',
      'env_secret',
    ],
  },
];

const PRESET_STORAGE_KEY = 'scrubroom:redaction-preset';

export function loadSavedPresetId(): RedactionPresetId {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(PRESET_STORAGE_KEY) : null;
    if (raw === 'strict' || raw === 'bug-report' || raw === 'minimal') return raw;
  } catch {
    // ignore storage errors
  }
  return 'bug-report';
}

export function savePresetId(id: RedactionPresetId): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PRESET_STORAGE_KEY, id);
    }
  } catch {
    // ignore storage errors
  }
}
