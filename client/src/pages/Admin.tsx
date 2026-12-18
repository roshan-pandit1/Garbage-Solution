import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { SERVER_ORIGIN } from '../api';
import { useAuth } from '../AuthContext';
import { useReportSocket } from '../hooks/useReportSocket';
import type { AdminUser, Report, ReportStatus, UserRole } from '../types/cleanmap';

const ROLES: UserRole[] = ['user', 'authority', 'admin'];
const STATUSES: ReportStatus[] = ['pending', 'verified', 'in_progress', 'resolved', 'rejected'];
const GARBAGE_TYPES = ['plastic', 'glass', 'metal', 'paper', 'organic', 'electronic', 'hazardous', 'other'];

const Admin: React.FC = () => {
  const { user, token, loading } = useAuth();
  const navigate = useNavigate();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [exportStatus, setExportStatus] = useState<string>('');
  const [exportType, setExportType] = useState<string>('');
  const [markResolved, setMarkResolved] = useState<boolean>(true);
  const [uploadingId, setUploadingId] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [notice, setNotice] = useState<string>('');

  const isStaff = Boolean(user && (user.role === 'admin' || user.role === 'authority'));
  const isAdmin = Boolean(user && user.role === 'admin');
  const currentUserId = user ? String(user._id || user.id || '') : '';

  const loadAdminData = useCallback(async () => {
    if (!token || !isStaff) return;
    try {
      const [usersRes, reportsRes] = await Promise.all([
        api.getUsers(token),
        api.getReports(token, { limit: 100 }),
      ]);
      setUsers(usersRes.data || []);
      setReports(reportsRes.data || []);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data.');
    }
  }, [token, isStaff]);

  const { status: socketStatus, toast, clearToast } = useReportSocket({
    enabled: Boolean(isStaff && token),
    token,
    onEvent: loadAdminData,
  });

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (loading) return <div className="text-center py-12">Loading session...</div>;

  if (!isStaff) {
    return (
      <div className="max-w-md mx-auto p-6 bg-white rounded-lg shadow-md">
        <h2 className="text-2xl font-bold mb-3">Admin Portal</h2>
        <p className="text-red-600 text-sm">Admin or Authority permissions are required.</p>
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="mt-4 bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const handleUserUpdate = async (userId: string, payload: { role?: UserRole; isActive?: boolean }) => {
    if (!token) return;
    setError('');
    setNotice('');
    try {
      await api.updateUserRole(token, userId, payload);
      setNotice('User permissions updated.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user.');
    }
  };

  const handleAfterUpload = async (reportId: string, file: File) => {
    if (!token) return;
    setUploadingId(reportId);
    setError('');
    setNotice('');
    try {
      await api.uploadAfterImage(token, reportId, file, markResolved);
      setNotice(
        markResolved
          ? 'Cleanup proof uploaded and report marked resolved.'
          : 'Cleanup proof uploaded.'
      );
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload cleanup photo.');
    } finally {
      setUploadingId('');
    }
  };

  const handleExport = async () => {
    if (!token) return;
    setError('');
    try {
      await api.exportReportsCsv(token, {
        status: exportStatus || undefined,
        garbageType: exportType || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV export failed.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 space-y-6">
      <div className="bg-white rounded-lg shadow-md p-6 flex flex-wrap justify-between items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold">Admin Operations Portal</h1>
            <span
              className={
                socketStatus === 'connected'
                  ? 'text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium'
                  : 'text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 font-medium'
              }
            >
              {socketStatus === 'connected' ? 'Live' : 'Offline'}
            </span>
          </div>
          <p className="text-sm text-gray-600">
            Manage roles, upload before/after cleanup proof, and export municipal CSV reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={exportType}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setExportType(e.target.value)}
            className="border rounded px-2.5 py-2 text-sm capitalize"
          >
            <option value="">All Categories</option>
            {GARBAGE_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <select
            value={exportStatus}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setExportStatus(e.target.value)}
            className="border rounded px-2.5 py-2 text-sm capitalize"
          >
            <option value="">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s.replace('_', ' ')}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleExport}
            className="bg-green-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-green-700"
          >
            Export CSV
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 rounded text-sm flex justify-between items-center">
          <span>{toast}</span>
          <button type="button" onClick={clearToast} className="text-xs font-semibold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {error && <div className="p-3 bg-red-100 text-red-700 rounded text-sm">{error}</div>}
      {notice && <div className="p-3 bg-green-100 text-green-700 rounded text-sm">{notice}</div>}

      <section className="bg-white rounded-lg shadow-md p-6">
        <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
          <h2 className="text-lg font-bold">Before / After Cleanup Verification ({reports.length})</h2>
          <label className="inline-flex items-center gap-2 text-xs text-gray-700">
            <input
              type="checkbox"
              checked={markResolved}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMarkResolved(e.target.checked)}
            />
            Automatically mark resolved on upload
          </label>
        </div>

        <div className="space-y-4">
          {reports.map((r) => (
            <div
              key={r._id}
              className="border rounded-lg p-4 flex flex-wrap justify-between items-center gap-4"
            >
              <div className="space-y-1">
                <p className="font-semibold capitalize">
                  {r.garbageType} &middot;{' '}
                  <span className="text-xs px-2 py-0.5 rounded bg-gray-100">
                    {r.status.replace('_', ' ')}
                  </span>
                </p>
                <p className="text-sm text-gray-700">{r.description || 'No description'}</p>
                <div className="flex items-center gap-4 pt-2">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Before</p>
                    {r.images && r.images[0] ? (
                      <img
                        src={SERVER_ORIGIN + r.images[0].url}
                        alt="Before cleanup"
                        className="w-24 h-20 object-cover rounded border"
                      />
                    ) : (
                      <div className="w-24 h-20 rounded border bg-gray-50 flex items-center justify-center text-xs text-gray-400">
                        None
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">After Cleanup</p>
                    {r.afterImages && r.afterImages[0] ? (
                      <img
                        src={SERVER_ORIGIN + r.afterImages[0].url}
                        alt="After cleanup"
                        className="w-24 h-20 object-cover rounded border border-green-400"
                      />
                    ) : (
                      <div className="w-24 h-20 rounded border bg-gray-50 flex items-center justify-center text-xs text-gray-400">
                        Pending
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {uploadingId === r._id ? 'Uploading...' : 'Upload After Photo (JPEG/PNG/WebP)'}
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploadingId === r._id}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    const file = e.target.files?.[0];
                    if (file) void handleAfterUpload(r._id, file);
                    e.target.value = '';
                  }}
                  className="text-xs"
                />
              </div>
            </div>
          ))}
          {reports.length === 0 && (
            <p className="text-sm text-gray-500">No reports submitted yet.</p>
          )}
        </div>
      </section>

      <section className="bg-white rounded-lg shadow-md p-6 overflow-x-auto">
        <h2 className="text-lg font-bold mb-4">User Management ({users.length})</h2>
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="border-b text-gray-600">
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Email</th>
              <th className="py-2 pr-4">Eco Points</th>
              <th className="py-2 pr-4">Role</th>
              <th className="py-2 pr-4">Status</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const isSelf = u._id === currentUserId;
              const active = u.isActive !== false;
              return (
                <tr key={u._id} className="border-b last:border-0">
                  <td className="py-2.5 pr-4 font-medium">{u.name}</td>
                  <td className="py-2.5 pr-4 text-gray-600">{u.email}</td>
                  <td className="py-2.5 pr-4 text-green-700 font-semibold">{u.ecoPoints || 0}</td>
                  <td className="py-2.5 pr-4">
                    {isAdmin && !isSelf ? (
                      <select
                        value={u.role}
                        onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                          void handleUserUpdate(u._id, { role: e.target.value as UserRole })
                        }
                        className="border rounded px-2 py-1 text-xs capitalize"
                      >
                        {ROLES.map((role) => (
                          <option key={role} value={role}>{role}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="capitalize text-xs px-2 py-1 bg-gray-100 rounded">
                        {u.role}{isSelf ? ' (you)' : ''}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-4">
                    {isAdmin && !isSelf ? (
                      <button
                        type="button"
                        onClick={() => void handleUserUpdate(u._id, { isActive: !active })}
                        className={
                          active
                            ? 'text-xs px-2 py-1 rounded bg-green-100 text-green-700 hover:bg-green-200'
                            : 'text-xs px-2 py-1 rounded bg-red-100 text-red-700 hover:bg-red-200'
                        }
                      >
                        {active ? 'Active' : 'Deactivated'}
                      </button>
                    ) : (
                      <span className="text-xs px-2 py-1 rounded bg-gray-100 text-gray-700">
                        {active ? 'Active' : 'Deactivated'}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
};

export default Admin;