export type MessageRole = 'user' | 'assistant' | 'system' | 'unknown';

export interface ConversationMessage {
  id: string;
  role: MessageRole;
  content: string;
  sourceLabel?: string;
}

export type FindingCategory =
  | 'private_key'
  | 'cloud_credential'
  | 'api_key'
  | 'auth_header'
  | 'env_secret'
  | 'email'
  | 'phone'
  | 'identifier'
  | 'ip_address'
  | 'file_path'
  | 'person'
  | 'organization'
  | 'location'
  | 'contextual_secret'
  | 'manual';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type ReviewStatus = 'pending' | 'accepted' | 'rejected';

export type FindingSourceKind =
  | 'deterministic'
  | 'browser-local'
  | 'ollama-local'
  | 'cloud-byok'
  | 'manual';

export interface FindingProvenance {
  kind: FindingSourceKind;
  providerName: string;
  modelId?: string;
  /** True if the finding was produced before a subsequent edit invalidated it. */
  stale?: boolean;
}

export interface Finding {
  id: string;
  messageId: string;
  detectorId: string;
  category: FindingCategory;
  start: number;
  end: number;
  confidence: ConfidenceLevel;
  status: ReviewStatus;
  /** Preview label shown in UI without logging raw secret to console/storage. */
  maskedPreview: string;
  reason: string;
  /** Original matched value kept strictly in memory for replacement & pseudonym consistency. */
  value: string;
  provenance?: FindingProvenance;
}

export interface DetectionStats {
  durationMs: number;
  scannedChars: number;
  truncated: boolean;
  totalFindings: number;
  byCategory: Record<string, number>;
}

export interface DetectionResult {
  findings: Finding[];
  stats: DetectionStats;
}

export interface ExportFileEntry {
  path: string;
  role: MessageRole;
  messageId: string;
  content: string;
  bytes: number;
}

export interface ExportValidationIssue {
  level: 'error' | 'warning';
  code: string;
  message: string;
}

export interface ExportPreview {
  files: ExportFileEntry[];
  issues: ExportValidationIssue[];
  unresolvedPendingCount: number;
  acceptedRedactionCount: number;
  residualMatchCount: number;
  residualMediumCount: number;
}

export interface ImportResult {
  messages: ConversationMessage[];
  format: 'json-array' | 'json-messages' | 'markdown-headings' | 'role-prefixes' | 'plain-text';
  warnings: string[];
}

export interface CategoryMeta {
  id: FindingCategory;
  label: string;
  placeholderPrefix: string;
  defaultAccepted: boolean;
  description: string;
}

export const CATEGORY_META: Record<FindingCategory, CategoryMeta> = {
  private_key: {
    id: 'private_key',
    label: 'Private Key',
    placeholderPrefix: 'PRIVATE_KEY',
    defaultAccepted: true,
    description: 'PEM-encoded RSA, EC, OpenSSH, or PGP private key blocks.',
  },
  cloud_credential: {
    id: 'cloud_credential',
    label: 'Cloud / DB URI',
    placeholderPrefix: 'CREDENTIAL',
    defaultAccepted: true,
    description: 'Connection URIs containing embedded credentials or cloud secret assignments.',
  },
  api_key: {
    id: 'api_key',
    label: 'API Key / Token',
    placeholderPrefix: 'SECRET',
    defaultAccepted: true,
    description: 'Known token prefixes (GitHub, OpenAI, Anthropic, AWS, Google, Slack, JWT).',
  },
  auth_header: {
    id: 'auth_header',
    label: 'Auth Header',
    placeholderPrefix: 'AUTH_TOKEN',
    defaultAccepted: true,
    description: 'HTTP Authorization, Bearer, Basic, or X-API-Key header values.',
  },
  env_secret: {
    id: 'env_secret',
    label: 'Env Secret',
    placeholderPrefix: 'ENV_SECRET',
    defaultAccepted: true,
    description: 'Environment variable assignments whose names indicate secrets or passwords.',
  },
  email: {
    id: 'email',
    label: 'Email Address',
    placeholderPrefix: 'EMAIL',
    defaultAccepted: false,
    description: 'Standard email addresses that may identify individuals.',
  },
  phone: {
    id: 'phone',
    label: 'Phone Number',
    placeholderPrefix: 'PHONE',
    defaultAccepted: false,
    description: 'International and Indian phone number formats.',
  },
  identifier: {
    id: 'identifier',
    label: 'Personal ID',
    placeholderPrefix: 'ID',
    defaultAccepted: false,
    description: 'Common government/personal identifier formats (PAN, Aadhaar, SSN).',
  },
  ip_address: {
    id: 'ip_address',
    label: 'IP Address',
    placeholderPrefix: 'IP',
    defaultAccepted: false,
    description: 'IPv4 and IPv6 addresses (excluding obvious loopback/example ranges when flagged).',
  },
  file_path: {
    id: 'file_path',
    label: 'Local Path',
    placeholderPrefix: 'PATH',
    defaultAccepted: false,
    description: 'User-specific Windows, macOS, or Linux home/SSH/env file paths.',
  },
  person: {
    id: 'person',
    label: 'Person Name',
    placeholderPrefix: 'PERSON',
    defaultAccepted: false,
    description: 'Personal names flagged by contextual AI/NER review.',
  },
  organization: {
    id: 'organization',
    label: 'Organisation',
    placeholderPrefix: 'ORG',
    defaultAccepted: false,
    description: 'Company, customer, or internal organisation names flagged by AI/NER review.',
  },
  location: {
    id: 'location',
    label: 'Location / Address',
    placeholderPrefix: 'LOCATION',
    defaultAccepted: false,
    description: 'Physical addresses or sensitive locations flagged by AI/NER review.',
  },
  contextual_secret: {
    id: 'contextual_secret',
    label: 'Contextual Risk',
    placeholderPrefix: 'CONTEXT',
    defaultAccepted: false,
    description: 'Unusual credentials or confidential context flagged by LLM review.',
  },
  manual: {
    id: 'manual',
    label: 'Manual',
    placeholderPrefix: 'REDACTED',
    defaultAccepted: true,
    description: 'Custom redaction span added manually during human review.',
  },
};
