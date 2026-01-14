import React, { useState, useEffect } from 'react';
import { Sparkles, Rocket, ChevronRight, Copy, Check, BarChart3, ListChecks } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';

const ABTesting = () => {
    const [videos, setVideos] = useState([]);
    const [selectedVideo, setSelectedVideo] = useState(null);
    const [variations, setVariations] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [copiedIndex, setCopiedIndex] = useState(null);

    useEffect(() => {
        axios.get('/api/videos').then(res => setVideos(res.data.data || [])).catch(e => console.error(e));
    }, []);

    const handleGenerate = async () => {
        if (!selectedVideo) return;
        setIsLoading(true);
        setVariations([]);
        try {
            const res = await axios.post('/api/ai/ab-test-titles', { videoId: selectedVideo.id });
            if (res.data.success) {
                setVariations(res.data.variations);
            }
        } catch (err) {
            console.error(err);
            alert('Generation failed: ' + (err.response?.data?.error || err.message));
        } finally {
            setIsLoading(false);
        }
    };

    const handleCopy = (text, index) => {
        navigator.clipboard.writeText(text);
        setCopiedIndex(index);
        setTimeout(() => setCopiedIndex(null), 2000);
    };

    return (
        <div className="p-8 max-w-6xl mx-auto">
            {/* Header */}
            <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-12"
            >
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 rounded-xl bg-primary/10">
                        <BarChart3 size={28} className="text-primary" />
                    </div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-white">Title A/B Testing Lab</h1>
                </div>
                <p className="text-secondary ml-12">
                    Generate psychological-driven title variations for YouTube's native A/B testing feature.
                </p>
            </motion.div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Video Selection Pane */}
                <div className="lg:col-span-1 space-y-4">
                    <div className="glass p-6 rounded-2xl border border-border">
                        <label className="text-[10px] text-secondary font-black uppercase tracking-[0.2em] mb-4 block">Select Video to Test</label>
                        <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                            {Array.isArray(videos) && videos.map(video => (
                                <button
                                    key={video.id}
                                    onClick={() => setSelectedVideo(video)}
                                    className={`w-full text-left p-4 rounded-xl border transition-all ${selectedVideo?.id === video.id
                                        ? 'bg-primary/10 border-primary text-white'
                                        : 'bg-white/5 border-transparent text-secondary hover:bg-white/10'
                                        }`}
                                >
                                    <p className="text-sm font-bold truncate">{video.title}</p>
                                    <p className="text-[10px] opacity-60 mt-1 uppercase tracking-wider">{new Date(video.created_at).toLocaleDateString()}</p>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Generator Pane */}
                <div className="lg:col-span-2">
                    <AnimatePresence mode="wait">
                        {selectedVideo ? (
                            <motion.div
                                key="active"
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="space-y-6"
                            >
                                {/* Current Title Info */}
                                <div className="planner-card">
                                    <div className="flex items-start justify-between mb-6">
                                        <div>
                                            <span className="text-[10px] text-secondary font-black uppercase tracking-[0.2em] mb-2 block">Current Title</span>
                                            <h3 className="text-xl font-bold text-white">{selectedVideo.title}</h3>
                                        </div>
                                        <button
                                            onClick={handleGenerate}
                                            disabled={isLoading}
                                            className="btn-premium py-3 px-6 text-sm"
                                        >
                                            {isLoading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Sparkles size={16} />}
                                            {isLoading ? 'GENERATING...' : 'GENERATE OPTIONS'}
                                        </button>
                                    </div>

                                    {/* Results */}
                                    <div className="space-y-4">
                                        {variations.length > 0 ? (
                                            variations.map((title, idx) => (
                                                <motion.div
                                                    key={idx}
                                                    initial={{ opacity: 0, x: 20 }}
                                                    animate={{ opacity: 1, x: 0 }}
                                                    transition={{ delay: idx * 0.1 }}
                                                    className="group bg-black/40 border border-white/5 p-5 rounded-2xl flex items-center justify-between hover:border-primary/30 transition-all"
                                                >
                                                    <div className="flex items-center gap-4">
                                                        <span className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-black text-xs border border-primary/20">
                                                            {String.fromCharCode(65 + idx)}
                                                        </span>
                                                        <p className="font-bold text-white tracking-tight">{title}</p>
                                                    </div>
                                                    <button
                                                        onClick={() => handleCopy(title, idx)}
                                                        className="p-2 rounded-lg bg-white/5 text-secondary hover:text-white hover:bg-white/10 transition-all opacity-0 group-hover:opacity-100"
                                                    >
                                                        {copiedIndex === idx ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
                                                    </button>
                                                </motion.div>
                                            ))
                                        ) : !isLoading && (
                                            <div className="text-center py-12 bg-black/20 rounded-2xl border border-dashed border-white/5">
                                                <Rocket size={40} className="mx-auto mb-4 text-secondary opacity-20" />
                                                <p className="text-secondary text-sm">Select a video and click Generate to see options.</p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Tips Card */}
                                <div className="glass p-6 rounded-2xl border border-border bg-emerald-500/5">
                                    <div className="flex gap-4">
                                        <ListChecks className="text-emerald-400 shrink-0" size={24} />
                                        <div>
                                            <h4 className="text-sm font-bold text-white mb-1">A/B Testing Pro Tips</h4>
                                            <ul className="text-xs text-secondary space-y-2 list-disc ml-4 leading-relaxed">
                                                <li>YouTube's native A/B Testing allows up to 3 titles at once.</li>
                                                <li>Test completely different angles (e.g., Question vs. Statement).</li>
                                                <li>Run tests for at least 3-7 days for statistically significant data.</li>
                                                <li>The variation with the highest <strong>Watch Time per Impression</strong> is usually the winner.</li>
                                            </ul>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        ) : (
                            <motion.div
                                key="none"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="planner-card h-[400px] flex flex-col items-center justify-center text-center opacity-60"
                            >
                                <Rocket size={48} className="mb-4 text-secondary" />
                                <h3 className="text-xl font-bold text-white mb-2">Ready for High-CTR Lab?</h3>
                                <p className="text-secondary max-w-sm">Select a video from the sidebar to start generating viral title variations.</p>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            <style>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: var(--border);
                    border-radius: 10px;
                }
            `}</style>
        </div>
    );
};

export default ABTesting;
