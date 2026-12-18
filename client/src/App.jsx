import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navigation from './Navigation';
import LoginForm from './LoginForm';
import RegistrationForm from './RegistrationForm';
import Dashboard from './Dashboard';
import Community from './pages/Community';
import Admin from './pages/Admin';
import './App.css';

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-100">
        <Navigation />

        <main className="container mx-auto py-8">
          <Routes>
            <Route
              path="/"
              element={
                <div className="max-w-4xl mx-auto text-center">
                  <h1 className="text-4xl font-bold mb-4">CleanMap - Garbage Solution</h1>
                  <p className="text-lg mb-6">Helping communities track and manage garbage collection</p>
                  <div className="bg-white p-6 rounded-lg shadow-md">
                    <h2 className="text-2xl font-semibold mb-4">Welcome to CleanMap</h2>
                    <p className="mb-4">
                      A community platform for reporting waste hotspots, verifying municipal cleanups, and tracking neighborhood progress.
                    </p>
                    <ul className="list-disc list-inside text-left mt-2 space-y-1">
                      <li>Interactive Leaflet map with live Socket.IO report updates</li>
                      <li>Photo reporting with GPS capture and automatic WebP optimization</li>
                      <li>Redis-backed response caching, JWT logout revocation, and Eco Points leaderboard</li>
                      <li>Admin portal with before/after cleanup photos, role management, and CSV export</li>
                    </ul>
                  </div>
                </div>
              }
            />
            <Route path="/login" element={<LoginForm />} />
            <Route path="/register" element={<RegistrationForm />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/community" element={<Community />} />
            <Route path="/admin" element={<Admin />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;