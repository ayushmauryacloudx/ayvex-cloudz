import { useAuth } from '../contexts/AuthContext';

export const useApi = () => {
  const { getAuthToken } = useAuth();

  const request = async (endpoint: string, method: string = 'GET', body?: any) => {
    const token = await getAuthToken();
    if (!token) throw new Error("Not authenticated");

    const headers: Record<string, string> = {
      'Authorization': `Bearer ${token}`
    };

    if (body) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(`/api${endpoint}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `API error: ${response.status}`);
    }

    return response.json();
  };

  return { request };
};
