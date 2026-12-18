import type { LeaderboardEntry, Report, ReportStats, ReportStatus, User } from './types/cleanmap';

export const SERVER_ORIGIN: string;

export interface AuthResponse {
  success: boolean;
  message: string;
  token: string;
  user: User;
}

export interface ApiListResponse<T> {
  success: boolean;
  message?: string;
  data: T[];
}

export const api: {
  login: (credentials: { email: string; password: string }) => Promise<AuthResponse>;
  register: (userData: { name: string; email: string; password: string; phone?: string }) => Promise<AuthResponse>;
  logout: (token: string) => Promise<{ success: boolean; message: string; revoked?: boolean }>;
  getProfile: (token: string) => Promise<{ success: boolean; user: User }>;
  getReports: (token: string, filters?: Record<string, string | number | undefined>) => Promise<ApiListResponse<Report>>;
  getMyReports: (token: string) => Promise<ApiListResponse<Report>>;
  createReport: (token: string, payload: Record<string, unknown>) => Promise<{ success: boolean; data: Report }>;
  updateReportStatus: (token: string, id: string, status: ReportStatus) => Promise<{ success: boolean; data: Report }>;
  deleteReport: (token: string, id: string) => Promise<{ success: boolean }>;
  getStats: (token: string) => Promise<{ success: boolean; data: ReportStats }>;
  getLeaderboard: (token: string) => Promise<ApiListResponse<LeaderboardEntry>>;
};

export default api;