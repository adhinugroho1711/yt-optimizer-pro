import React, { useState, useEffect } from 'react';
import {
    Calendar as CalendarIcon, RefreshCcw, MoreVertical, LayoutGrid, List,
    Trash2, Trash, Check, X, Wand2, Eye, Send, Clock, Play
} from 'lucide-react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';

const Dashboard = () => {
    const [activeTab, setActiveTab] = useState('new');
    const [videoType, setVideoType] = useState('VIDEO'); // 'VIDEO' or 'SHORT'
    const [videos, setVideos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [selectedIds, setSelectedIds] = useState([]);

    // Review Modal State
    const [reviewVideo, setReviewVideo] = useState(null);
    const [isOptimizing, setIsOptimizing] = useState(false);

    useEffect(() => {
        fetchVideos();
    }, [page, limit, activeTab, videoType]);

    const fetchVideos = async () => {
        setLoading(true);
        try {
            const res = await axios.get('/api/videos', {
                params: {
                    page,
                    limit,
                    source: activeTab.toUpperCase(),
                    type: videoType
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

    const handleBulkAction = async (action, ids = 'SELECTED') => {
        const targetIds = ids === 'ALL' ? 'ALL' : selectedIds;
        if (targetIds !== 'ALL' && targetIds.length === 0) return;

        const confirmMsg = {
            delete: `Are you sure you want to delete ${targetIds === 'ALL' ? 'ALL' : targetIds.length} videos?`,
            publish: `Are you sure you want to PUBLISH ${targetIds === 'ALL' ? 'ALL' : targetIds.length} videos immediately?`,
            schedule: `Are you sure you want to apply AUTO-SCHEDULE to ${targetIds === 'ALL' ? 'ALL' : targetIds.length} videos?`
        }[action];

        if (!window.confirm(confirmMsg)) return;

        try {
            await axios.post('/api/videos/bulk', {
                action,
                ids: targetIds,
                source: ids === 'ALL' ? activeTab.toUpperCase() : null,
                type: ids === 'ALL' ? videoType : null
            });
            setSelectedIds([]);
            fetchVideos();
            alert(`Bulk ${action} successful!`);
        } catch (err) {
            alert(`Bulk ${action} failed`);
        }
    };

    const handleOptimizeClick = async (video) => {
        setIsOptimizing(true);
        try {
            const res = await axios.post('/api/ai/optimize-preview', {
                title: video.title || video.filename,
                description: video.original_description || video.description || "No description provided."
            });

            if (res.data.success) {
                const opt = res.data.optimized;
                setReviewVideo({
                    ...video,
                    original_title: video.title || video.filename,
                    original_description: video.original_description || video.description || "No description provided.",
                    original_tags: video.original_tags || "none",
                    optimized_title: opt.title,
                    optimized_description: opt.description,
                    optimized_tags: Array.isArray(opt.tags) ? opt.tags.join(', ') : opt.tags
                });
            }
        } catch (err) {
            console.error(err);
            alert('A.I Optimization failed: ' + (err.response?.data?.error || err.message));
        } finally {
            setIsOptimizing(false);
        }
    };

    const handleSaveAsDraft = async () => {
        try {
            await axios.patch(`/api/videos/${reviewVideo.id}`, {
                title: reviewVideo.optimized_title,
                original_title: reviewVideo.original_title,
                original_description: reviewVideo.original_description,
                original_tags: reviewVideo.original_tags,
                optimized_title: reviewVideo.optimized_title,
                optimized_description: reviewVideo.optimized_description,
                optimized_tags: reviewVideo.optimized_tags,
                status: 'AWAITING_REVIEW'
            });
            setReviewVideo(null);
            fetchVideos();
            alert('Optimized version saved as Draft!');
        } catch (err) {
            alert('Save failed');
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
                    <div className="flex items-center gap-sm">
                        <h1>Unified Dashboard V1.1</h1>
                        <span className="version-badge">V1.1.0</span>
                    </div>
                    <p className="text-secondary mt-1">Monitor and manage your content optimization flow</p>
                </div>
                <div className="flex flex-col gap-sm items-end">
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
                    <div className="flex glass p-1 gap-sm">
                        <button
                            className={`tab-btn ${videoType === 'VIDEO' ? 'active' : ''}`}
                            onClick={() => { setVideoType('VIDEO'); setPage(1); }}
                            style={{ padding: '6px 12px', fontSize: '11px' }}
                        >
                            Videos
                        </button>
                        <button
                            className={`tab-btn ${videoType === 'SHORT' ? 'active' : ''}`}
                            onClick={() => { setVideoType('SHORT'); setPage(1); }}
                            style={{ padding: '6px 12px', fontSize: '11px' }}
                        >
                            Shorts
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
                        <>
                            <button className="btn-primary flex gap-sm items-center py-2 px-4 text-xs" onClick={() => handleBulkAction('publish')}>
                                <Send size={14} /> Publish Now ({selectedIds.length})
                            </button>
                            <button className="btn-outline flex gap-sm items-center py-2 px-4 text-xs" onClick={() => handleBulkAction('schedule')}>
                                <Clock size={14} /> Scheduled Bulk ({selectedIds.length})
                            </button>
                            <button className="btn-danger flex gap-sm items-center py-2 px-4 text-xs" onClick={() => handleBulkAction('delete')}>
                                <Trash2 size={14} /> Delete
                            </button>
                        </>
                    )}
                    <button className="btn-outline flex gap-sm items-center py-2 px-4 text-xs opacity-50 hover:opacity-100" onClick={() => handleBulkAction('delete', 'ALL')}>
                        <Trash size={14} /> Clear Queue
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
                    </select>
                </div>
            </div>

            <AnimatePresence mode="wait">
                <motion.div
                    key={activeTab + videoType + page}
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
                                <th>Thumbnail & Status</th>
                                <th>Video Title</th>
                                <th>A.I Description</th>
                                <th>Target Tags</th>
                                <th>Path</th>
                                <th>Scheduled At</th>
                                <th style={{ textAlign: 'right' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="8" className="placeholder-row">Gathering data...</td></tr>
                            ) : videos.length === 0 ? (
                                <tr><td colSpan="8" className="placeholder-row">Your queue is empty</td></tr>
                            ) : (
                                videos.map((video, i) => (
                                    <motion.tr
                                        key={video.id}
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: i * 0.05 }}
                                        className={`${selectedIds.includes(video.id) ? 'row-selected' : ''} ${video.status === 'AWAITING_REVIEW' ? 'bg-primary-low/10' : ''}`}
                                    >
                                        <td>
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.includes(video.id)}
                                                onChange={() => toggleSelect(video.id)}
                                            />
                                        </td>
                                        <td>
                                            <div className="flex flex-col gap-sm">
                                                <div className="video-thumb">
                                                    {video.thumbnail ? (
                                                        <img src={video.thumbnail} alt={video.title} className="thumb-img" />
                                                    ) : (
                                                        <div className="thumb-placeholder" />
                                                    )}
                                                </div>
                                                <span className={`status-pill ${video.status.toLowerCase()}`}>
                                                    {video.status}
                                                </span>
                                            </div>
                                        </td>
                                        <td style={{ maxWidth: '200px' }}>
                                            <p className="video-title text-sm truncate">{video.title || video.filename}</p>
                                        </td>
                                        <td style={{ maxWidth: '250px' }}>
                                            <p className="text-[11px] text-secondary line-clamp-2 opacity-80 leading-relaxed">
                                                {video.optimized_description || "Pending optimization review..."}
                                            </p>
                                        </td>
                                        <td style={{ maxWidth: '200px' }}>
                                            <div className="flex gap-1 flex-wrap">
                                                {(video.optimized_tags || "").split(',').slice(0, 4).map(tag => (
                                                    <span key={tag} className="text-[9px] bg-white/5 border border-white/10 px-1.5 py-0.5 rounded text-secondary">{tag.trim()}</span>
                                                ))}
                                                {!(video.optimized_tags) && <span className="text-[10px] italic opacity-40">None</span>}
                                            </div>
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
                                                <button
                                                    className="btn-clean-primary"
                                                    style={{ padding: '6px 12px', fontSize: '11px' }}
                                                    onClick={() => handleOptimizeClick(video)}
                                                >
                                                    <Wand2 size={12} /> Optimize
                                                </button>

                                                <button
                                                    className="icon-btn text-danger-low"
                                                    onClick={() => handleDelete(video.id)}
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

            {/* MODAL REVIEW BEFORE/AFTER */}
            <AnimatePresence>
                {reviewVideo && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="modal-overlay"
                    >
                        <motion.div
                            initial={{ scale: 0.9, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            className="review-modal glass"
                        >
                            <div className="modal-header border-b border-border p-6 flex justify-between items-center">
                                <div>
                                    <h2 className="text-xl font-bold flex items-center gap-2">
                                        <Eye size={20} className="text-primary" /> Review Optimization
                                    </h2>
                                    <p className="text-xs text-secondary">Compare metadata before and after AI processing</p>
                                </div>
                                <button onClick={() => setReviewVideo(null)} className="icon-btn">
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="p-8 grid-2 max-h-[75vh] overflow-y-auto">
                                {/* BEFORE */}
                                <div className="space-y-6">
                                    <div className="flex items-center gap-2 text-secondary uppercase font-bold text-[10px] tracking-widest pb-3 border-b border-border">
                                        Original Metadata
                                    </div>
                                    <div className="review-card space-y-4">
                                        <div>
                                            <label className="metadata-label label-original">CURRENT TITLE</label>
                                            <div className="preview-box">
                                                {reviewVideo.original_title || reviewVideo.title}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="metadata-label label-original">CURRENT DESCRIPTION</label>
                                            <div className="preview-box whitespace-pre-wrap min-h-[120px]">
                                                {reviewVideo.original_description || "No description available."}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="metadata-label label-original">CURRENT TAGS</label>
                                            <div className="flex flex-wrap gap-2">
                                                {(reviewVideo.original_tags || "none").split(',').map(tag => (
                                                    <span key={tag} className="px-2 py-1 bg-white/5 rounded border border-white/5 text-[10px] text-secondary">{tag.trim()}</span>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* AFTER */}
                                <div className="space-y-6">
                                    <div className="flex items-center gap-2 text-primary uppercase font-bold text-[10px] tracking-widest pb-3 border-b border-primary/20">
                                        Optimized by A.I
                                    </div>
                                    <div className="review-card space-y-4 border-primary/10 bg-primary/5">
                                        <div>
                                            <label className="metadata-label label-optimized">PROPOSED TITLE</label>
                                            <input
                                                className="clean-input w-full text-sm font-bold border-primary/20 focus:border-primary"
                                                value={reviewVideo.optimized_title}
                                                onChange={(e) => setReviewVideo({ ...reviewVideo, optimized_title: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="metadata-label label-optimized">PROPOSED DESCRIPTION</label>
                                            <textarea
                                                className="clean-input w-full text-xs leading-relaxed border-primary/20 focus:border-primary"
                                                rows="8"
                                                value={reviewVideo.optimized_description}
                                                onChange={(e) => setReviewVideo({ ...reviewVideo, optimized_description: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="metadata-label label-optimized">PROPOSED TAGS</label>
                                            <input
                                                className="clean-input w-full text-xs border-primary/20 focus:border-primary"
                                                value={reviewVideo.optimized_tags}
                                                onChange={(e) => setReviewVideo({ ...reviewVideo, optimized_tags: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="p-6 border-t border-border flex justify-between items-center bg-black/40">
                                <div className="flex items-center gap-3">
                                    <div className="status-pill awaiting_review" style={{ fontSize: '10px' }}>
                                        Ready for Review
                                    </div>
                                </div>
                                <div className="flex gap-4">
                                    <button onClick={() => setReviewVideo(null)} className="btn-clean-secondary px-6">Cancel</button>
                                    <button onClick={handleSaveAsDraft} className="btn-clean-primary px-8">
                                        <Check size={18} /> Confirm & Save as Draft
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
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
          width: fit-content;
        }
        
        .status-pill.pending { background: rgba(156, 163, 175, 0.1); color: #9ca3af; }
        .status-pill.generating { background: rgba(59, 130, 246, 0.1); color: #3b82f6; }
        .status-pill.awaiting_review { background: rgba(245, 158, 11, 0.1); color: #f59e0b; }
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

        .modal-overlay {
            position: fixed;
            inset: 0;
            background: rgba(0,0,0,0.8);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 1000;
            backdrop-filter: blur(8px);
        }

        .review-modal {
            width: 90vw;
            max-width: 1000px;
            background: #0a0a0a;
            border: 1px solid var(--border);
            border-radius: 24px;
            overflow: hidden;
        }

        .version-badge {
          background: var(--primary-low);
          color: var(--primary);
          padding: 2px 8px;
          border-radius: 6px;
          font-size: 10px;
          font-weight: 800;
          border: 1px solid rgba(139, 92, 246, 0.3);
          margin-left: 8px;
        }

        .truncate {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        .line-clamp-2 {
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
        }
      `}} />
        </motion.div>
    );
};

export default Dashboard;
