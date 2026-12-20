export type GoogleStatus = {
  /** Server hat Google-Zugangsdaten (GOOGLE_CLIENT_ID usw.) */
  configured: boolean;
  connected: boolean;
  email: string | null;
  lastSyncedAt: string | null;
  error: string | null;
};
