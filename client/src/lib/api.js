import axios from 'axios';

// Get base URL from environment or fallback to localhost
const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach tokens and workspace ID
api.interceptors.request.use(
  (config) => {
    // Attempt to read token from localStorage
    const token = localStorage.getItem('token');
    
    // Attempt to read workspace ID from localStorage or other storage
    // You can adjust the key based on how the auth system stores it
    const workspaceId = localStorage.getItem('workspaceId');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    if (workspaceId) {
      config.headers['x-workspace-id'] = workspaceId;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for global error handling (optional, but good practice)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // E.g., handle 401 Unauthorized globally
    if (error.response && error.response.status === 401) {
      // localStorage.removeItem('token');
      // window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);
