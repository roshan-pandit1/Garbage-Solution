import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navigation from './Navigation';
import LoginForm from './LoginForm';
import RegistrationForm from './RegistrationForm';
import Dashboard from './Dashboard';
import './App.css';

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-100">
        <Navigation />
        
        <main className="container mx-auto py-8">
          <Routes>
            <Route path="/" element={
              <div className="max-w-4xl mx-auto text-center">
                <h1 className="text-4xl font-bold mb-4">CleanMap - Garbage Solution</h1>
                <p className="text-lg mb-6">Helping communities track and manage garbage collection</p>
                <div className="bg-white p-6 rounded-lg shadow-md">
                  <h2 className="text-2xl font-semibold mb-4">Welcome to CleanMap</h2>
                  <p className="mb-4">This is a platform for tracking garbage collection points and community clean-up activities.</p>
                  <p>Features include:</p>
                  <ul className="list-disc list-inside text-left mt-2">
                    <li>Interactive map of garbage collection points</li>
                    <li>User registration and authentication</li>
                    <li>Reporting system for new garbage spots</li>
                    <li>Statistics and progress tracking</li>
                  </ul>
                </div>
              </div>
            } />
            
            <Route path="/login" element={<LoginForm />} />
            <Route path="/register" element={<RegistrationForm />} />
            <Route path="/dashboard" element={<Dashboard />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;