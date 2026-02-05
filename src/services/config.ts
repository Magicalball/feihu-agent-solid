import { DEFAULT_API_BASE_URL } from '../constants';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL;

export const getAuthHeaders = () => ({
  'Content-Type': 'application/json',
});

