import axios from "axios";

const defaultApiBase =
  typeof window !== "undefined"
    ? `${window.location.origin}/api`
    : "http://127.0.0.1:4000/api";

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || defaultApiBase
});
