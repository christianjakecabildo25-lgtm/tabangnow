import axios from 'axios';
import { API_URL } from './config';
import { getToken } from './storage';

const api = axios.create({ baseURL: API_URL, timeout: 15000 });

// Add the saved token to every request
api.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Turns any error into a short message for the screen
export function errorMessage(err) {
  if (err.response) {
    const data = err.response.data || {};
    if (data.errors && data.errors.length) {
      return data.errors.map((e) => e.msg || e.message).join('\n');
    }
    return data.message || `Request failed (${err.response.status})`;
  }
  if (err.request) return 'Cannot reach the server. Is the backend running and on the same Wi-Fi?';
  return err.message || 'Something went wrong';
}

export default api;