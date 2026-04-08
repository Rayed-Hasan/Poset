// =============================================================================
// Centralized API Client — Axios with Auth Interceptors
// client/src/lib/api.js
// =============================================================================

import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export const api = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000, // 30s timeout
});

// Request interceptor — attach JWT + workspace ID from localStorage
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    const workspaceId = localStorage.getItem("workspaceId");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (workspaceId) {
      config.headers["x-workspace-id"] = workspaceId;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor — handle 401 globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid — clear auth and redirect
      localStorage.removeItem("token");
      localStorage.removeItem("workspaceId");

      // Only redirect if we're not already on auth pages
      const path = window.location.pathname;
      if (!path.startsWith("/login") && !path.startsWith("/signup")) {
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  }
);
