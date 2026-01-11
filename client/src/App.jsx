import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import { LayoutDashboard, Rocket, Settings as SettingsIcon, Zap, ShieldAlert } from 'lucide-react';
import Dashboard from './pages/Dashboard';
import Optimizer from './pages/Optimizer';
import Settings from './pages/Settings';
import './App.css';

function App() {
  return (
    <Router>
      <div className="app-container">
        <aside className="sidebar glass">
          <div className="logo-section">
            <Zap className="logo-icon" size={32} />
            <h2>YT-Opti</h2>
          </div>

          <nav className="nav-links">
            <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <LayoutDashboard size={20} />
              <span>Dashboard</span>
            </NavLink>
            <NavLink to="/optimizer" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Rocket size={20} />
              <span>Optimizer</span>
            </NavLink>
            <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <SettingsIcon size={20} />
              <span>Settings</span>
            </NavLink>
          </nav>

          <div className="sidebar-footer">
            <div className="status-badge">
              <div className="status-dot" />
              <span>AI Engine Active</span>
            </div>
          </div>
        </aside>

        <main className="main-content">
          <header className="top-header">
            <div className="search-bar" />
            <div className="user-profile">
              <div className="avatar" />
              <span>Administrator</span>
            </div>
          </header>

          <div className="content-body">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/optimizer" element={<Optimizer />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          </div>
        </main>
      </div>

      <style dangerouslySetInnerHTML={{
        __html: `
        .avatar {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: linear-gradient(45deg, var(--primary), var(--secondary));
          border: 2px solid var(--border);
        }
        .sidebar-footer {
          margin-top: auto;
          padding-top: 24px;
          border-top: 1px solid var(--border);
        }
      `}} />
    </Router>
  );
}

export default App;
