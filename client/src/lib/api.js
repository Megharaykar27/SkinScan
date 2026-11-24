import axios from "axios";

// Local: API on port 5003. In production set VITE_API_URL to the API's address.
export const API_ORIGIN = (import.meta.env.VITE_API_URL || "http://localhost:5003").replace(/\/$/, "");
const API = axios.create({ baseURL: `${API_ORIGIN}/api` });

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("ss_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
API.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem("ss_token")) {
      localStorage.removeItem("ss_token");
      localStorage.removeItem("ss_user");
      window.dispatchEvent(new Event("ss:logout"));
    }
    return Promise.reject(err);
  }
);

// Image paths from the API are relative ("/uploads/..."); make them full URLs
export const img = (path) => (path ? (/^(https?:|blob:|data:)/.test(path) ? path : API_ORIGIN + path) : "");

export const errorMessage = (err) =>
  err?.response?.data?.message || (err?.request && !err?.response ? "Can't reach the SkinScan server. Is it running?" : "Something went wrong.");

export default API;
