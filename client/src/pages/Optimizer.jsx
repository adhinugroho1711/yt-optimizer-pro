import React, { useState, useRef } from 'react';
import { Upload, Search, Rocket, History, Check, ArrowLeft, CloudUpload, Play } from 'lucide-react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';

const Optimizer = () => {
    const [mode, setMode] = useState(null); // 'NEW' or 'OLD'
    const [videoType, setVideoType] = useState('VIDEO'); // 'VIDEO' or 'SHORT'
    const [isProcessing, setIsProcessing] = useState(false);
    const [success, setSuccess] = useState(false);
    const fileInputRef = useRef(null);

    const handleFileChange = async (e) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;

        setIsProcessing(true);
        const formData = new FormData();
        for (let i = 0; i < files.length; i++) {
            formData.append('files', files[i]);
        }

        try {
            await axios.post(`/api/upload?type=${videoType}`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            setSuccess(true);
        } catch (err) {
            console.error('Upload failed:', err);
            alert('Upload failed. Please check server connection.');
        } finally {
            setIsProcessing(false);
        }
    }

    const handleStartOptimization = async (path) => {
        setIsProcessing(true);
        try {
            if (path === 'NEW') {
                await axios.post('/api/youtube/drafts', { type: videoType });
            } else {
                await axios.post('/api/youtube/scan', { type: videoType });
            }
            setSuccess(true);
        } catch (err) {
            console.error(err);
            alert('Optimization path failed: ' + (err.response?.data?.error || err.message));
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="optimizer-page"
        >
            <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                multiple
                accept="video/*"
                onChange={handleFileChange}
            />

            <div className="flex justify-between items-center">
                <div className="page-header">
                    <h1>Start Optimization</h1>
                    <p className="text-secondary mt-1">Choose your path to optimize YouTube content</p>
                </div>
                {!success && !isProcessing && (
                    <div className="flex glass p-1 gap-sm self-start mt-2">
                        <button
                            className={`tab-btn ${videoType === 'VIDEO' ? 'active' : ''}`}
                            onClick={() => setVideoType('VIDEO')}
                            style={{ padding: '8px 16px', fontSize: '12px' }}
                        >
                            Regular Videos
                        </button>
                        <button
                            className={`tab-btn ${videoType === 'SHORT' ? 'active' : ''}`}
                            onClick={() => setVideoType('SHORT')}
                            style={{ padding: '8px 16px', fontSize: '12px' }}
                        >
                            YT Shorts
                        </button>
                    </div>
                )}
            </div>

            <AnimatePresence mode="wait">
                {!mode ? (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="grid mt-8"
                        style={{ gridTemplateColumns: '1fr 1fr', gap: '32px' }}
                    >
                        <div className="path-card glass group" onClick={() => setMode('NEW')}>
                            <div className="path-icon new">
                                <Rocket size={32} />
                            </div>
                            <div className="p-8">
                                <h3>Path A: Content Pipeline</h3>
                                <p className="text-secondary mt-4 leading-relaxed">
                                    Fetch your latest <b>DRAFT</b> videos from YouTube. AI will optimize metadata, handle multilingual SEO, and prepare for scheduled publishing.
                                </p>
                                <button className="btn-primary w-full mt-8 group-hover:scale-105">
                                    Sync Drafts (Path A)
                                </button>
                            </div>
                        </div>

                        <div className="path-card glass group" onClick={() => setMode('OLD')}>
                            <div className="path-icon old">
                                <History size={32} />
                            </div>
                            <div className="p-8">
                                <h3>Path B: Old Library</h3>
                                <p className="text-secondary mt-4 leading-relaxed">
                                    Retroactively scan your entire channel. AI will analyze existing videos and upgrade all metadata to meet your new global standards.
                                </p>
                                <button className="btn-outline w-full mt-8 group-hover:scale-105">
                                    Select Path B
                                </button>
                            </div>
                        </div>
                    </motion.div>
                ) : (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 1.05 }}
                        className="process-view glass mt-8"
                    >
                        <div className="flex p-4 border-b">
                            <button className="back-btn" onClick={() => { setMode(null); setSuccess(false); }}>
                                <ArrowLeft size={18} />
                                Change Path
                            </button>
                        </div>

                        <div className="flex-col items-center gap-lg p-12">
                            <div className={`status-orb ${mode.toLowerCase()} ${isProcessing ? 'anim-pulse' : ''}`}>
                                {success ? <Check size={48} /> : mode === 'NEW' ? <Upload size={48} /> : <Search size={48} />}
                            </div>

                            <div className="text-center max-w-md">
                                <h2 className="text-2xl">{success ? 'Processing Initiated' : isProcessing ? 'AI Engine Working...' : `Ready to Optimize ${mode === 'NEW' ? 'New Drafts' : 'Existing Channel'}`}</h2>
                                <p className="text-secondary mt-4">
                                    {success
                                        ? 'Your request has been added to the AI queue. You can monitor progress on the dashboard.'
                                        : isProcessing
                                            ? 'The AI Core is currently analyzing context and generating multilingual translations.'
                                            : mode === 'NEW'
                                                ? 'Fetching your latest DRAFT videos from YouTube. AI will use the current draft details for context.'
                                                : 'Securely fetch all public videos from your channel to begin the retroactive upgrade.'}
                                </p>
                            </div>

                            {!success && !isProcessing && (
                                <button className="btn-primary px-12 py-4" onClick={() => handleStartOptimization(mode)}>
                                    <Play size={20} fill="currentColor" />
                                    {mode === 'NEW' ? 'Fetch Drafts & Begin' : 'Start Channel Scan'}
                                </button>
                            )}

                            {success && (
                                <button className="btn-outline px-12" onClick={() => window.location.href = '/'}>
                                    View Dashboard Progress
                                </button>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <style dangerouslySetInnerHTML={{
                __html: `
                .mt-1 { margin-top: 4px; }
                .mt-8 { margin-top: 32px; }
                .p-8 { padding: 32px; }
                .p-12 { padding: 48px; }
                .text-2xl { font-size: 1.75rem; }
                .leading-relaxed { line-height: 1.6; }
                .border-b { border-bottom: 1px solid var(--border); }
                
                .path-card {
                    cursor: pointer;
                    transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
                    position: relative;
                    overflow: hidden;
                }
                .path-card:hover {
                    background: rgba(255, 255, 255, 0.03);
                    transform: translateY(-8px);
                    border-color: var(--primary);
                }

                .path-icon {
                    position: absolute;
                    top: -10px;
                    right: -10px;
                    width: 100px;
                    height: 100px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    opacity: 0.1;
                    transition: all 0.4s ease;
                }
                .path-card:hover .path-icon { opacity: 1; transform: scale(1.1) translate(-10px, 10px); }
                .path-icon.new { color: var(--primary); }
                .path-icon.old { color: var(--secondary); }

                .back-btn {
                    background: transparent;
                    color: var(--text-secondary);
                    font-size: 14px;
                    padding: 8px 16px;
                }
                .back-btn:hover { color: var(--text-primary); }

                .status-orb {
                    width: 120px;
                    height: 120px;
                    border-radius: 40px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: var(--surface);
                    border: 1px solid var(--border);
                    color: var(--primary);
                    box-shadow: 0 0 40px rgba(139, 92, 246, 0.1);
                }

                .status-orb.old { color: var(--secondary); box-shadow: 0 0 40px rgba(16, 185, 129, 0.1); }

                .anim-pulse {
                    animation: orb-pulse 2s infinite ease-in-out;
                }

                @keyframes orb-pulse {
                    0% { transform: scale(1); opacity: 1; }
                    50% { transform: scale(1.05); opacity: 0.8; }
                    100% { transform: scale(1); opacity: 1; }
                }

                .grid { display: grid; }
            `}} />
        </motion.div>
    );
};

export default Optimizer;
