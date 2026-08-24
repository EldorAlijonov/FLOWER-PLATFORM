import { createApiClient } from '@flower-platform/api-client';

const defaultApiHost = typeof window === 'undefined' ? 'localhost' : window.location.hostname;

export const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ?? `http://${defaultApiHost}:3000/api`;

export const apiClient = createApiClient({
  baseUrl: apiBaseUrl,
});
