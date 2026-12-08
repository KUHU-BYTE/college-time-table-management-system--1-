import axios from 'axios';

let inMemoryAuthToken: string | null = null;

export function setApiAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getApiAuthToken(): string | null {
  return inMemoryAuthToken;
}

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const isGitHubPages =
  typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io');

const apiBaseUrl = configuredApiUrl || '/api';

export const api = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (isGitHubPages && !configuredApiUrl) {
    return Promise.reject(
      new Error(
        'API is not configured. Set the VITE_API_URL GitHub Actions variable to your deployed Render API URL ending in /api.'
      )
    );
  }
  if (inMemoryAuthToken) {
    config.headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  return config;
});

export function extractErrorMessage(err: unknown, fallback = 'An unexpected error occurred.'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: string; message?: string } | undefined;
    if (data?.error) return data.error;
    if (data?.message) return data.message;
    if (err.response?.status === 405) {
      return 'Login request was rejected (HTTP 405). Verify VITE_API_URL points to the Render API URL ending in /api.';
    }
    if (err.response?.status === 404) {
      return 'Login API was not found (HTTP 404). Verify VITE_API_URL and redeploy the frontend.';
    }
    if (err.response?.status === 503) {
      return 'The login API is unavailable or still starting. Wait a minute and try again.';
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export default api;
