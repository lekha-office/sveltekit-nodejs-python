/**
 * Canonical TypeScript contracts shared across server and client packages.
 * Stateless by design: contains only pure types and interfaces.
 */

export type AppEnvironment = 'development' | 'staging' | 'production' | 'test';

export interface PublicAppFeatures {
  offlineSync: boolean;
  registration: boolean;
  demoMode: boolean;
  pythonService?: boolean;
}

export interface PublicAppLimits {
  maxNoteTitleLength: number;
  maxNoteBodyLength: number;
  syncBatchMaxLimit: number;
}

/**
 * Strictly allowlisted public runtime configuration returned by GET /app-config.
 * Server is the single source of truth; client never reads .env directly.
 */
export interface PublicAppConfig {
  appName: string;
  appEnv: AppEnvironment;
  apiBaseUrl: string;
  version: string;
  minClientVersion: string;
  features: PublicAppFeatures;
  limits: PublicAppLimits;
}

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
}

export interface AuthSessionResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken?: string;
  csrfToken: string;
}

export interface NoteItem {
  id: string;
  userId: string;
  title: string;
  content: string;
  completed: boolean;
  updatedAt: string;
  createdAt: string;
  /** Client-only optimistic flag indicating pending sync */
  pendingSync?: boolean;
}

export type SyncMutationType = 'upsert_note' | 'delete_note';

export interface SyncMutation {
  id?: number;
  mutationId: string;
  type: SyncMutationType;
  entityId: string;
  payload?: {
    title?: string;
    content?: string;
    completed?: boolean;
    updatedAt?: string;
  };
  timestamp: string;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiErrorDetail;
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  version: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
}
