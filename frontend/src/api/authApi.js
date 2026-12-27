import { apiClient } from './client';
export async function registerRequest(payload) {
  const { data } = await apiClient.post('/auth/register', payload);
  return data;
}
export async function loginRequest(payload) {
  const { data } = await apiClient.post('/auth/login', payload);
  return data;
}
export async function refreshRequest() {
  const { data } = await apiClient.post('/auth/refresh');
  return data;
}
export async function logoutRequest() {
  await apiClient.post('/auth/logout');
}
