import React, { useState, useEffect } from 'react';
import { Calendar as CalendarIcon, RefreshCcw, MoreVertical, LayoutGrid, List, Trash2, Trash } from 'lucide-react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';

const Dashboard = () => {
    const [activeTab, setActiveTab] = useState('new');
    const [videos, setVideos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [selectedIds, setSelectedIds] = useState([]);

    useEffect(() => {
        fetchVideos();
    }, [page, limit, activeTab]);

    const fetchVideos = async () => {
        setLoading(true);
        try {
            const res = await axios.get('/api/videos', {
                params: {
                    page,
                    limit,
                    source: activeTab.toUpperCase()
                }
            });
            setVideos(res.data.data);
            setTotal(res.data.total);
        } catch (err) {
            console.error('Error fetching videos:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to remove this from the queue?')) return;
        try {
            await axios.delete(`/api/videos/${id}`);
            fetchVideos();
        } catch (err) {
            console.error('Delete failed:', err);
            alert('Delete failed');
        }
    };

    const handleBulkDelete = async (ids = 'SELECTED') => {
        const targetIds = ids === 'ALL' ? 'ALL' : selectedIds;
        const msg = ids === 'ALL'
            ? `Are you sure you want to delete ALL ${activeTab.toUpperCase()} videos?`
            : `Are you sure you want to delete ${selectedIds.length} selected videos?`;

        if (targetIds !== 'ALL' && targetIds.length === 0) return;
        if (!window.confirm(msg)) return;

        try {
            await axios.post('/api/videos/bulk', {
                action: 'delete',
                ids: targetIds,
                source: ids === 'ALL' ? activeTab.toUpperCase() : null
            });
            setSelectedIds([]);
            fetchVideos();
        } catch (err) {
            alert('Bulk delete failed');
        }
    };

    const toggleSelect = (id) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const toggleSelectAll = () => {
        if (selectedIds.length === videos.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(videos.map(v => v.id));
        }
    };

    const statistics = [
        { label: 'Pending', count: total, color: 'var(--text-secondary)' },
        { label: 'Page', count: `${page}/${Math.ceil(total / limit) || 1}`, color: '#3b82f6' },
        { label: 'View Limit', count: limit, color: 'var(--primary)' },
        { label: 'Selected', count: selectedIds.length, color: 'var(--secondary)' },
    ];

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="dashboard-page"
        >
            <div className="flex justify-between items-start">
                <div>
                    <h1>Unified Dashboard</h1>
                    <p className="text-secondary mt-1">Monitor and manage your content optimization flow</p>
                </div>
                <div className="flex items-center gap-md">
                    <div className="flex glass p-1 gap-sm">
                        <button
                            className={`tab-btn ${activeTab === 'new' ? 'active' : ''}`}
                            onClick={() => { setActiveTab('new'); setPage(1); }}
                        >
                            <CalendarIcon size={16} />
                            Calendar (New)
                        </button>
                        <button
                            className={`tab-btn ${activeTab === 'old' ? 'active' : ''}`}
                            onClick={() => { setActiveTab('old'); setPage(1); }}
                        >
                            <RefreshCcw size={16} />
                            Renovate (Old)
                        </button>
                    </div>
                </div>
            </div>

            <div className="stats-grid mt-8">
                {statistics.map((stat, i) => (
                    <motion.div
                        key={stat.label}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: i * 0.1 }}
                        className="glass p-6 flex flex-col gap-sm relative overflow-hidden group"
                    >
                        <div className="stat-glow" style={{ background: stat.color }} />
                        <span className="text-secondary font-medium">{stat.label}</span>
                        <h2 className="text-3xl font-black">{stat.count}</h2>
                    </motion.div>
                ))}
            </div>

            <div className="flex justify-between items-center mt-8">
                <div className="flex gap-md items-center">
                    {selectedIds.length > 0 && (
                        <button className="btn-danger flex gap-sm items-center py-2 px-4 text-xs" onClick={() => handleBulkDelete('SELECTED')}>
                            <Trash2 size={14} /> Delete Selected ({selectedIds.length})
                        </button>
                    )}
                    <button className="btn-outline flex gap-sm items-center py-2 px-4 text-xs opacity-50 hover:opacity-100" onClick={() => handleBulkDelete('ALL')}>
                        <Trash size={14} /> Clear All {activeTab.toUpperCase()} Queue
                    </button>
                </div>

                <div className="flex gap-md items-center">
                    <span className="text-xs text-secondary">Show:</span>
                    <select
                        className="glass text-xs py-1 px-2 rounded-lg border-border"
                        value={limit}
                        onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
                    >
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                    </select>
                </div>
            </div>

            <AnimatePresence mode="wait">
                <motion.div
                    key={activeTab + page}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="glass mt-4 overflow-hidden"
                >
                    <table className="video-table">
                        <thead>
                            <tr>
                                <th style={{ width: '40px' }}>
                                    <input
                                        type="checkbox"
                                        checked={videos.length > 0 && selectedIds.length === videos.length}
                                        onChange={toggleSelectAll}
                                    />
                                </th>
                                <th>Video Information</th>
                                <th>Status</th>
                                <th>Channel Path</th>
                                <th>Scheduled At</th>
                                <th style={{ textAlign: 'right' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="6" className="placeholder-row">Gathering data...</td></tr>
                            ) : videos.length === 0 ? (
                                <tr><td colSpan="6" className="placeholder-row">Your queue is empty</td></tr>
                            ) : (
                                videos.map((video, i) => (
                                    <motion.tr
                                        key={video.id}
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: i * 0.05 }}
                                        className={selectedIds.includes(video.id) ? 'row-selected' : ''}
                                    >
                                        <td>
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.includes(video.id)}
                                                onChange={() => toggleSelect(video.id)}
                                            />
                                        </td>
                                        <td>
                                            <div className="flex gap-md">
                                                <div className="video-thumb">
                                                    {video.thumbnail ? (
                                                        <img src={video.thumbnail} alt={video.title} className="thumb-img" />
                                                    ) : (
                                                        <div className="thumb-placeholder" />
                                                    )}
                                                </div>
                                                <div>
                                                    <p className="video-title">{video.title || video.filename}</p>
                                                    <p className="text-xs text-secondary">{video.youtube_id || 'LOCAL_QUEUE'}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <span className={`status-pill ${video.status.toLowerCase()}`}>
                                                {video.status}
                                            </span>
                                        </td>
                                        <td>
                                            <span className="path-label">
                                                {video.source}
                                            </span>
                                        </td>
                                        <td className="text-secondary font-medium">
                                            {video.scheduled_at
                                                ? new Date(video.scheduled_at).toLocaleString('en-US', {
                                                    month: 'short',
                                                    day: 'numeric',
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                    hour12: false
                                                })
                                                : <span className="opacity-50 italic">Not Scheduled</span>}
                                        </td>
                                        <td style={{ textAlign: 'right' }}>
                                            <div className="flex justify-end gap-sm items-center">
                                                {video.status === 'PENDING' ? (
                                                    <div className="relative schedule-dropdown-wrapper">
                                                        <select
                                                            className="schedule-dropdown"
                                                            defaultValue=""
                                                            onChange={async (e) => {
                                                                const action = e.target.value;
                                                                e.target.value = ""; // Reset

                                                                if (action === 'auto') {
                                                                    // Auto Schedule using Automation Rules
                                                                    await axios.patch(`/api/videos/${video.id}`, { status: 'GENERATING' });
                                                                    fetchVideos();
                                                                    setTimeout(async () => {
                                                                        await axios.patch(`/api/videos/${video.id}`, { status: 'SCHEDULED' });
                                                                        fetchVideos();
                                                                    }, 2000);
                                                                } else if (action === 'custom') {
                                                                    // Open date picker
                                                                    const dateInput = document.getElementById(`date-${video.id}`);
                                                                    if (dateInput) dateInput.showPicker();
                                                                }
                                                            }}
                                                        >
                                                            <option value="" disabled>Schedule Video ▾</option>
                                                            <option value="auto">⚡ Auto Schedule (Use Rules)</option>
                                                            <option value="custom">📅 Pick Custom Date...</option>
                                                        </select>

                                                        {/* Hidden date input */}
                                                        <input
                                                            id={`date-${video.id}`}
                                                            type="datetime-local"
                                                            className="hidden-date-picker"
                                                            min={new Date().toISOString().slice(0, 16)}
                                                            onChange={async (e) => {
                                                                const newDate = e.target.value;
                                                                if (!newDate) return;
                                                                try {
                                                                    await axios.patch(`/api/videos/${video.id}`, {
                                                                        scheduled_at: new Date(newDate).toISOString(),
                                                                        status: 'SCHEDULED'
                                                                    });
                                                                    fetchVideos();
                                                                } catch (err) {
                                                                    alert('Failed to schedule');
                                                                }
                                                            }}
                                                        />
                                                    </div>
                                                ) : (
                                                    <span className="text-xs opacity-50 italic px-3">
                                                        {video.status === 'SCHEDULED' ? 'Ready' : video.status}
                                                    </span>
                                                )}

                                                <button
                                                    className="icon-btn text-danger-low"
                                                    onClick={() => handleDelete(video.id)}
                                                    title="Delete from Queue"
                                                >
                                                    <Trash2 size={16} className="text-danger" />
                                                </button>
                                            </div>
                                        </td>
                                    </motion.tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </motion.div>
            </AnimatePresence>

            {/* Pagination Controls */}
            <div className="flex justify-between items-center mt-6">
                <span className="text-xs text-secondary">
                    Showing {((page - 1) * limit) + 1} - {Math.min(page * limit, total)} of {total} results
                </span>
                <div className="flex gap-sm">
                    <button
                        className="btn-outline px-4 py-2 text-xs"
                        disabled={page === 1}
                        onClick={() => setPage(prev => prev - 1)}
                    >
                        Previous
                    </button>
                    <button
                        className="btn-primary px-4 py-2 text-xs"
                        disabled={page * limit >= total}
                        onClick={() => setPage(prev => prev + 1)}
                    >
                        Next
                    </button>
                </div>
            </div>

            <style dangerouslySetInnerHTML={{
                __html: `
        .dashboard-page { padding-bottom: 40px; }
        .mt-1 { margin-top: 4px; }
        .mt-8 { margin-top: 32px; }
        .p-1 { padding: 4px; }
        .p-6 { padding: 24px; }
        .text-3xl { font-size: 2rem; }
        .font-black { font-weight: 900; }
        .text-xs { font-size: 12px; }
        
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 24px;
        }

        .stat-glow {
          position: absolute;
          top: -20px;
          right: -20px;
          width: 60px;
          height: 60px;
          filter: blur(40px);
          opacity: 0.15;
          transition: opacity 0.3s ease;
        }

        .group:hover .stat-glow { opacity: 0.4; }
        
        .tab-btn {
          padding: 10px 20px;
          background: transparent;
          color: var(--text-secondary);
          border-radius: 16px;
          font-size: 14px;
        }
        
        .tab-btn.active {
          background: rgba(255, 255, 255, 0.08);
          color: var(--text-primary);
        }
        
        .video-table {
          width: 100%;
          border-collapse: collapse;
        }
        
        .video-table th {
          text-align: left;
          padding: 20px 24px;
          border-bottom: 1px solid var(--border);
          color: var(--text-secondary);
          font-size: 13px;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        
        .video-table td {
          padding: 20px 24px;
          border-bottom: 1px solid var(--border);
          transition: background 0.2s ease;
        }

        .video-table tr:hover td { background: rgba(255, 255, 255, 0.02); }
        
        .placeholder-row {
          text-align: center;
          padding: 80px 0 !important;
          color: var(--text-secondary);
        }

        .video-thumb {
          width: 80px;
          height: 45px;
          background: var(--surface);
          border-radius: 8px;
          position: relative;
          overflow: hidden;
        }
        
        .video-thumb::after {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(45deg, transparent, rgba(255,255,255,0.05));
        }

        .video-title {
          font-weight: 600;
          color: var(--text-primary);
          margin-bottom: 2px;
        }
        
        .status-pill {
          padding: 6px 14px;
          border-radius: 100px;
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        
        .status-pill.pending { background: rgba(156, 163, 175, 0.1); color: #9ca3af; }
        .status-pill.generating { background: rgba(59, 130, 246, 0.1); color: #3b82f6; }
        .status-pill.scheduled { background: rgba(139, 92, 246, 0.1); color: var(--primary); }
        .status-pill.deployed { background: rgba(16, 185, 129, 0.1); color: var(--secondary); }
        
        .path-label {
          background: var(--surface);
          color: var(--text-secondary);
          padding: 4px 10px;
          border-radius: 6px;
          font-size: 11px;
          font-weight: 800;
          border: 1px solid var(--border);
        }

        .icon-btn {
          color: var(--text-secondary);
          padding: 8px;
          border-radius: 10px;
        }
        .icon-btn:hover { background: var(--surface); color: var(--text-primary); }

        .schedule-dropdown {
          background: var(--surface);
          color: var(--text-primary);
          border: 1px solid var(--border);
          border-radius: 8px;
          padding: 8px 12px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          min-width: 180px;
        }

        .schedule-dropdown:hover {
          border-color: var(--primary);
          background: var(--surface-hover);
        }

        .schedule-dropdown option {
          background: var(--surface);
          color: var(--text-primary);
          padding: 8px;
        }

        .hidden-date-picker {
          position: absolute;
          opacity: 0;
          pointer-events: none;
          width: 1px;
          height: 1px;
        }
      `}} />
        </motion.div>
    );
};

export default Dashboard;
