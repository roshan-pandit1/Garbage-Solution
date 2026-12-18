import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useAuth } from './AuthContext';
import api, { SERVER_ORIGIN } from './api';
import GarbageMap from './GarbageMap';
import ReportForm from './ReportForm';
import { useReportSocket } from './hooks/useReportSocket';

const STATUSES = ['pending', 'verified', 'in_progress', 'resolved', 'rejected'];

const Dashboard = () => {
  const { user, token, loading, logout, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [reports, setReports] = useState([]);
  const [stats, setStats] = useState({ total: 0, byStatus: [], byType: [] });
  const [statusFilter, setStatusFilter] = useState('');
  const [scope, setScope] = useState('all');
  const [selectedCoords, setSelectedCoords] = useState(null);
  const [error, setError] = useState('');

  const isStaff = user && (user.role === 'admin' || user.role === 'authority');

  const loadData = useCallback(async () => {
    if (!token) return;
    try {
      const reportCall =
        scope === 'mine'
          ? api.getMyReports(token)
          : api.getReports(token, { status: statusFilter, limit: 100 });

      const [reportsRes, statsRes] = await Promise.all([reportCall, api.getStats(token)]);
      let list = reportsRes.data || [];
      if (scope === 'mine' && statusFilter) {
        list = list.filter((r) => r.status === statusFilter);
      }
      setReports(list);
      setStats(statsRes.data || { total: 0, byStatus: [], byType: [] });
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [token, statusFilter, scope]);

  const { status: socketStatus, toast, clearToast } = useReportSocket({
    enabled: Boolean(user && token),
    token,
    onEvent: loadData,
  });

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) return <div className="text-center py-12">Loading session...</div>;

  if (!user) {
    return (
      <div className="max-w-md mx-auto p-6 bg-white rounded-lg shadow-md">
        <h2 className="text-2xl font-bold mb-4">Dashboard</h2>
        <p className="text-red-500">You must be logged in to view this page.</p>
        <button
          onClick={() => navigate('/login')}
          className="mt-4 bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700"
        >
          Go to Login
        </button>
      </div>
    );
  }

  const handleCreated = async () => {
    await Promise.all([loadData(), refreshProfile(token).catch(() => {})]);
  };

  const handleStatusChange = async (id, nextStatus) => {
    try {
      await api.updateReportStatus(token, id, nextStatus);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteReport(token, id);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 space-y-6">
      <div className="bg-white rounded-lg shadow-md p-6 flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Welcome, {user.name}</h1>
          <p className="text-sm text-gray-600">
            {user.email} &middot; Role: <span className="capitalize font-medium">{user.role}</span>
            {' '} &middot; Eco Points: <span className="font-semibold text-green-700">{user.ecoPoints || 0}</span>
          </p>
        </div>
        <button
          onClick={async () => { await logout(); navigate('/'); }}
          className="bg-red-500 text-white py-2 px-4 rounded hover:bg-red-600"
        >
          Logout
        </button>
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-4 rounded-lg shadow-md">
          <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold">Live Garbage Map ({reports.length})</h2>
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
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setScope(scope === 'all' ? 'mine' : 'all')}
                className="border rounded px-2.5 py-1 text-sm bg-gray-50 hover:bg-gray-100"
              >
                {scope === 'all' ? 'Showing: All' : 'Showing: My Reports'}
              </button>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border rounded px-2 py-1 text-sm capitalize"
              >
                <option value="">All Statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s.replace('_', ' ')}</option>
                ))}
              </select>
            </div>
          </div>
          <GarbageMap
            reports={reports}
            selectedCoords={selectedCoords}
            onSelectCoords={setSelectedCoords}
          />
        </div>

        <ReportForm selectedCoords={selectedCoords} onCreated={handleCreated} />
      </div>

      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-lg font-bold mb-4">Report Analytics (Total: {stats.total})</h2>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.byType}>
              <XAxis dataKey="name" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#16a34a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-lg font-bold mb-4">Recent Reports</h2>
        <div className="space-y-3">
          {reports.map((report) => {
            const reporterId = report.reporter && report.reporter._id;
            const currentUserId = user._id || user.id;
            const isOwner = reporterId && currentUserId && reporterId === currentUserId;
            return (
              <div
                key={report._id}
                className="border rounded-lg p-4 flex flex-wrap justify-between items-center gap-4"
              >
                <div className="flex items-center gap-4">
                  {report.images && report.images[0] && report.images[0].url && (
                    <img
                      src={SERVER_ORIGIN + report.images[0].url}
                      alt="Report"
                      className="w-16 h-16 object-cover rounded"
                    />
                  )}
                  <div>
                    <p className="font-semibold capitalize">
                      {report.garbageType} &middot;{' '}
                      <span className="text-sm font-normal text-gray-600">
                        Priority: {report.priority}
                      </span>
                    </p>
                    <p className="text-sm text-gray-700">{report.description || 'No description'}</p>
                    <p className="text-xs text-gray-500">
                      Reported by {(report.reporter && report.reporter.name) || 'Citizen'} &middot;{' '}
                      {new Date(report.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {isStaff ? (
                    <select
                      value={report.status}
                      onChange={(e) => handleStatusChange(report._id, e.target.value)}
                      className="border rounded px-2 py-1 text-sm capitalize"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>{s.replace('_', ' ')}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="px-2 py-1 text-xs rounded bg-gray-100 capitalize">
                      {report.status.replace('_', ' ')}
                    </span>
                  )}

                  {(isOwner || isStaff) && (
                    <button
                      onClick={() => handleDelete(report._id)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {reports.length === 0 && (
            <p className="text-sm text-gray-500">No reports found for this filter.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;