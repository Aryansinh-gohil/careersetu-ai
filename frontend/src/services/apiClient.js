import axios from 'axios';
import { useAuthStore } from '../stores/authStore.js';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function normalizeApiError(error) {
  if (error?.response?.data?.error) {
    return {
      status: error.response.status,
      code: error.response.data.error.code || 'API_ERROR',
      message: error.response.data.error.message || 'Request failed',
      details: error.response.data.error.details || [],
    };
  }
  if (error?.code === 'ECONNABORTED') {
    return {
      status: 408,
      code: 'TIMEOUT',
      message: 'Request timed out. Please try again.',
      details: [],
    };
  }
  if (!error?.response) {
    return {
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the server. Check your connection.',
      details: [],
    };
  }
  return {
    status: error.response.status,
    code: 'HTTP_ERROR',
    message: error.message || 'Unexpected error occurred',
    details: [],
  };
}

let refreshPromise = null;

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    const isAuthRoute =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/register') ||
      originalRequest?.url?.includes('/auth/refresh');

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthRoute) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${API_BASE_URL}/auth/refresh`, {}, { withCredentials: true, timeout: 10000 })
            .then((res) => {
              const newToken = res.data?.data?.accessToken || null;
              useAuthStore.getState().setAccessToken(newToken);
              return newToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const refreshedToken = await refreshPromise;
        if (refreshedToken) {
          originalRequest.headers.Authorization = `Bearer ${refreshedToken}`;
        }
        return apiClient(originalRequest);
      } catch {
        useAuthStore.getState().clearAuthSession();
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  }
);
