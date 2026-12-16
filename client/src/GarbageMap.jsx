import React from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { SERVER_ORIGIN } from './api';

const STATUS_COLORS = {
  pending: '#ef4444',
  verified: '#f59e0b',
  in_progress: '#3b82f6',
  resolved: '#10b981',
  rejected: '#6b7280',
};

const createPin = (color) =>
  L.divIcon({
    className: '',
    html:
      '<div style="width:16px;height:16px;border-radius:9999px;background:' +
      color +
      ';border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45);"></div>',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });

const LocationPicker = ({ onSelect }) => {
  useMapEvents({
    click(e) {
      if (onSelect) onSelect({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
};

const GarbageMap = ({ reports = [], selectedCoords, onSelectCoords }) => {
  const defaultCenter = [28.6139, 77.209];

  return (
    <div className="h-[440px] w-full rounded-lg overflow-hidden border border-gray-200 shadow-sm">
      <MapContainer center={defaultCenter} zoom={12} className="h-full w-full">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <LocationPicker onSelect={onSelectCoords} />

        {selectedCoords && (
          <Marker position={[selectedCoords.lat, selectedCoords.lng]} icon={createPin('#111827')}>
            <Popup>Selected report location</Popup>
          </Marker>
        )}

        {reports.map((report) => {
          const coords = report.location && report.location.coordinates;
          if (!coords || coords.length !== 2) return null;
          const [lng, lat] = coords;

          return (
            <Marker
              key={report._id}
              position={[lat, lng]}
              icon={createPin(STATUS_COLORS[report.status] || '#ef4444')}
            >
              <Popup>
                <div className="w-48 text-sm">
                  <p className="font-bold capitalize">{report.garbageType} waste</p>
                  <p className="text-xs text-gray-600 capitalize">
                    Status: {report.status.replace('_', ' ')} | Priority: {report.priority}
                  </p>
                  {report.location.address && (
                    <p className="text-xs text-gray-500 mt-0.5">{report.location.address}</p>
                  )}
                  {report.description && <p className="mt-1 text-gray-800">{report.description}</p>}
                  {report.images && report.images[0] && report.images[0].url && (
                    <img
                      src={SERVER_ORIGIN + report.images[0].url}
                      alt="Reported garbage"
                      className="mt-2 h-24 w-full object-cover rounded"
                    />
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
};

export default GarbageMap;