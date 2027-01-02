import axios from "axios";
import { auth } from "./firebase";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/v1",
  headers: { "Content-Type": "application/json" },
});

// Automatically attach Firebase ID Token to every request
api.interceptors.request.use(async (config) => {
  if (auth?.currentUser) {
    const token = await auth.currentUser.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authAPI = {
  syncUser: (name) => api.post("/auth/sync", { name }),
};

export const userAPI = {
  getProfile: () => api.get("/users/me"),
  updateProfile: (data) => api.patch("/users/me", data),
  saveBankAccount: (data) => api.put("/users/bank-account", data),
  deleteAccount: (force = false) => api.delete(`/users/me?force=${force}`),
};

export const hundiAPI = {
  list: () => api.get("/hundis"),
  create: (data) => api.post("/hundis", data),
  rename: (id, title) => api.patch(`/hundis/${id}`, { title }),
  startBreakGlass: (id) => api.post(`/hundis/${id}/break-glass`),
  cancelBreakGlass: (id) => api.post(`/hundis/${id}/cancel-break-glass`),
};

export const txAPI = {
  list: (hundiId) => api.get("/transactions", { params: hundiId ? { hundiId } : {} }),
  deposit: (data) => api.post("/transactions/deposit", data),
};

export default api;
