import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from './AuthContext';

const Navigation = () => {
  const { user, logout } = useAuth();
  const isStaff = user && (user.role === 'admin' || user.role === 'authority');

  return (
    <nav className="bg-gray-800 text-white p-4">
      <div className="container mx-auto flex justify-between items-center">
        <Link to="/" className="text-xl font-bold">CleanMap</Link>

        <div className="flex items-center space-x-4">
          <Link to="/" className="hover:text-gray-300">Home</Link>
          <Link to="/dashboard" className="hover:text-gray-300">Dashboard</Link>
          <Link to="/community" className="hover:text-gray-300">Community</Link>
          {isStaff && (
            <Link to="/admin" className="text-green-300 hover:text-green-200 font-medium">
              Admin
            </Link>
          )}

          {user ? (
            <div className="flex items-center space-x-4">
              <span>Hello, {user.name}</span>
              <button
                onClick={() => logout()}
                className="bg-red-500 hover:bg-red-600 py-1 px-3 rounded"
              >
                Logout
              </button>
            </div>
          ) : (
            <>
              <Link to="/login" className="hover:text-gray-300">Login</Link>
              <Link to="/register" className="hover:text-gray-300">Register</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navigation;