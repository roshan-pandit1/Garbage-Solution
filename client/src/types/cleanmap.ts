export type UserRole = 'user' | 'authority' | 'admin';

export type ReportStatus = 'pending' | 'verified' | 'in_progress' | 'resolved' | 'rejected';

export type ReportPriority = 'low' | 'medium' | 'high' | 'critical';

export interface User {
  _id?: string;
  id?: string;
  name: string;
  email: string;
  role: UserRole;
  ecoPoints?: number;
  isActive?: boolean;
}

export interface AdminUser {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  ecoPoints?: number;
  isActive?: boolean;
  createdAt?: string;
}

export interface ReportImage {
  url: string;
  publicId?: string;
}

export interface Report {
  _id: string;
  garbageType: string;
  description?: string;
  priority: ReportPriority;
  status: ReportStatus;
  location: {
    type: 'Point';
    coordinates: [number, number];
    address?: string;
  };
  images?: ReportImage[];
  afterImages?: ReportImage[];
  reporter?: Pick<User, '_id' | 'name' | 'email' | 'role'>;
  createdAt: string;
  resolvedAt?: string;
}

export interface StatBucket {
  name: string;
  count: number;
}

export interface ReportStats {
  total: number;
  byStatus: StatBucket[];
  byType: StatBucket[];
}

export interface LeaderboardEntry {
  _id: string;
  name: string;
  ecoPoints: number;
  role: UserRole;
}