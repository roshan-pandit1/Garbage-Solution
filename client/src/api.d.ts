import type {
  AdminUser,
  LeaderboardEntry,
  Report,
  ReportStats,
  ReportStatus,
  User,
  UserRole,
} from './types/cleanmap';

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
  count?: number;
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
  uploadAfterImage: (token: string, id: string, imageFile: File, markResolved?: boolean) => Promise<{ success: boolean; data: Report }>;
  deleteReport: (token: string, id: string) => Promise<{ success: boolean }>;
  getStats: (token: string) => Promise<{ success: boolean; data: ReportStats }>;
  getLeaderboard: (token: string) => Promise<ApiListResponse<LeaderboardEntry>>;
  getUsers: (token: string) => Promise<ApiListResponse<AdminUser>>;
  updateUserRole: (token: string, userId: string, payload: { role?: UserRole; isActive?: boolean }) => Promise<{ success: boolean; data: AdminUser }>;
  exportReportsCsv: (token: string, filters?: Record<string, string | undefined>) => Promise<void>;
};

export default api;