import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import api from './api';

const GARBAGE_TYPES = ['plastic', 'glass', 'metal', 'paper', 'organic', 'electronic', 'hazardous', 'other'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];

const ReportForm = ({ selectedCoords, onCreated }) => {
  const { token } = useAuth();
  const [garbageType, setGarbageType] = useState('plastic');
  const [priority, setPriority] = useState('medium');
  const [description, setDescription] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [address, setAddress] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (selectedCoords) {
      setLatitude(selectedCoords.lat.toFixed(6));
      setLongitude(selectedCoords.lng.toFixed(6));
    }
  }, [selectedCoords]);

  const detectLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setError('');
      },
      () => setError('Location access denied. Click on the map or enter coordinates manually.')
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!latitude || !longitude) {
      setError('Please detect GPS or click a point on the map.');
      return;
    }

    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      await api.createReport(token, {
        garbageType,
        priority,
        description,
        latitude,
        longitude,
        address,
        imageFile,
      });
      setDescription('');
      setAddress('');
      setImageFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setNotice('Report submitted! +10 Eco Points awarded.');
      if (onCreated) onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow-md space-y-4">
      <h2 className="text-xl font-bold">Submit Garbage Report</h2>
      {error && <div className="p-3 bg-red-100 text-red-700 rounded text-sm">{error}</div>}
      {notice && <div className="p-3 bg-green-100 text-green-700 rounded text-sm">{notice}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Waste Category</label>
          <select
            value={garbageType}
            onChange={(e) => setGarbageType(e.target.value)}
            className="w-full border rounded px-3 py-2 capitalize"
          >
            {GARBAGE_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Priority</label>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="w-full border rounded px-3 py-2 capitalize"
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-sm font-medium">Location (Click map or use GPS)</label>
          <button
            type="button"
            onClick={detectLocation}
            className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded hover:bg-blue-200"
          >
            Use My GPS
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input
            type="number"
            step="any"
            placeholder="Latitude"
            value={latitude}
            onChange={(e) => setLatitude(e.target.value)}
            className="border rounded px-3 py-2 text-sm"
            required
          />
          <input
            type="number"
            step="any"
            placeholder="Longitude"
            value={longitude}
            onChange={(e) => setLongitude(e.target.value)}
            className="border rounded px-3 py-2 text-sm"
            required
          />
        </div>
      </div>

      <input
        type="text"
        placeholder="Landmark / Address (optional)"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        className="w-full border rounded px-3 py-2 text-sm"
      />

      <textarea
        rows={3}
        placeholder="Describe the garbage spot..."
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className="w-full border rounded px-3 py-2 text-sm"
      />

      <div>
        <label className="block text-sm font-medium mb-1">Photo (JPEG / PNG / WebP, max 5MB)</label>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => setImageFile(e.target.files && e.target.files[0] ? e.target.files[0] : null)}
          className="text-sm"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full bg-green-600 text-white py-2 rounded font-medium hover:bg-green-700 disabled:opacity-50"
      >
        {submitting ? 'Submitting...' : 'Submit Report'}
      </button>
    </form>
  );
};

export default ReportForm;