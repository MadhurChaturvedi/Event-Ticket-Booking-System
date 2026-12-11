import { User } from '../types/api';
import { apiClient } from './client';

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export async function registerRequest(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: User }> {
  const { data } = await apiClient.post<{ user: User }>('/auth/register', payload);
  return data;
}

export async function loginRequest(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>('/auth/login', payload);
  return data;
}

export async function refreshRequest(): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>('/auth/refresh');
  return data;
}

export async function logoutRequest(): Promise<void> {
  await apiClient.post('/auth/logout');
}
