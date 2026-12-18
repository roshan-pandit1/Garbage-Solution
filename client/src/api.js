export const SERVER_ORIGIN = import.meta.env.VITE_SERVER_ORIGIN || 'http://localhost:5000';
const API_BASE_URL = SERVER_ORIGIN + '/api';

const request = async (endpoint, options = {}) => {
  const { method = 'GET', token, body, isFormData = false } = options;
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (!isFormData && body) headers['Content-Type'] = 'application/json';

  const response = await fetch(API_BASE_URL + endpoint, {
    method,
    headers,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || 'Request failed (' + response.status + ')');
  }
  return data;
};

export const api = {
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
  register: (userData) => request('/auth/register', { method: 'POST', body: userData }),
  logout: (token) => request('/auth/logout', { method: 'POST', token }),
  getProfile: (token) => request('/auth/profile', { token }),

  getReports: (token, filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params.append(k, String(v));
    });
    const qs = params.toString() ? '?' + params.toString() : '';
    return request('/reports' + qs, { token });
  },

  getMyReports: (token) => request('/reports/my?limit=50', { token }),

  createReport: (token, payload) => {
    const formData = new FormData();
    formData.append('garbageType', payload.garbageType);
    formData.append('priority', payload.priority);
    if (payload.description) formData.append('description', payload.description);
    formData.append(
      'location',
      JSON.stringify({
        coordinates: [Number(payload.longitude), Number(payload.latitude)],
        address: payload.address || '',
      })
    );
    if (payload.imageFile) formData.append('image', payload.imageFile);

    return request('/reports', { method: 'POST', token, body: formData, isFormData: true });
  },

  updateReportStatus: (token, id, status) =>
    request('/reports/' + id + '/status', { method: 'PUT', token, body: { status } }),

  uploadAfterImage: (token, id, imageFile, markResolved = true) => {
    const formData = new FormData();
    formData.append('image', imageFile);
    formData.append('markResolved', String(markResolved));
    return request('/reports/' + id + '/after-image', {
      method: 'POST',
      token,
      body: formData,
      isFormData: true,
    });
  },

  deleteReport: (token, id) => request('/reports/' + id, { method: 'DELETE', token }),

  getStats: (token) => request('/reports/stats', { token }),
  getLeaderboard: (token) => request('/reports/leaderboard', { token }),

  // Admin portal endpoints
  getUsers: (token) => request('/admin/users', { token }),
  updateUserRole: (token, userId, payload) =>
    request('/admin/users/' + userId + '/role', { method: 'PUT', token, body: payload }),

  exportReportsCsv: async (token, filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.append(k, String(v));
    });
    const qs = params.toString() ? '?' + params.toString() : '';
    const response = await fetch(API_BASE_URL + '/admin/reports/export' + qs, {
      headers: { Authorization: 'Bearer ' + token },
    });
    if (!response.ok) {
      throw new Error('CSV export failed (' + response.status + ')');
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cleanmap-reports.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};

export default api;