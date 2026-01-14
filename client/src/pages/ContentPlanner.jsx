import React, { useState, useEffect } from 'react';
import { Sparkles, TrendingUp, Target, Users, Tag, Zap, ChevronRight, BarChart3, Lightbulb } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';

const ContentPlanner = () => {
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [recommendations, setRecommendations] = useState([]);
    const [totalVideos, setTotalVideos] = useState(0);

    useEffect(() => {
        axios.get('/api/videos?limit=1')
            .then(res => setTotalVideos(res.data.total))
            .catch(e => console.error(e));
    }, []);

    const handleAnalyze = async () => {
        setIsAnalyzing(true);
        try {
            const res = await axios.post('/api/ai/planner');
            if (res.data.success) {
                setRecommendations(res.data.ideas);
            }
        } catch (err) {
            console.error(err);
            alert('AI Analysis failed: ' + (err.response?.data?.error || err.message));
        } finally {
            setIsAnalyzing(false);
        }
    };

    return (
        <div className="p-8 max-w-6xl mx-auto">
            {/* Header Section */}
            <div className="flex items-center justify-between mb-12">
                <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex flex-col gap-2"
                >
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-xl bg-primary/10">
                            <Sparkles size={28} className="text-primary" />
                        </div>
                        <h1 className="text-3xl font-extrabold tracking-tight text-white">AI Content Strategy</h1>
                    </div>
                    <p className="text-secondary text-base ml-12">
                        Leveraging AI Core to analyze your <span className="text-primary font-bold">{totalVideos} videos</span> and architect your next viral hits.
                    </p>
                </motion.div>

                <motion.button
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="btn-premium"
                    onClick={handleAnalyze}
                    disabled={isAnalyzing}
                >
                    {isAnalyzing ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Zap size={18} />}
                    {isAnalyzing ? 'ENGINEERING STRATEGY...' : 'GENERATE STRATEGY'}
                </motion.button>
            </div>

            <AnimatePresence mode="wait">
                {isAnalyzing ? (
                    <motion.div
                        key="analyzing"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="planner-card flex flex-col items-center justify-center p-20 animate-glow"
                    >
                        <div className="relative mb-8">
                            <div className="w-24 h-24 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
                            <div className="absolute inset-0 flex items-center justify-center">
                                <BarChart3 size={32} className="text-primary animate-pulse" />
                            </div>
                        </div>
                        <h3 className="text-2xl font-bold text-white mb-2">Analyzing Performance Data</h3>
                        <p className="text-secondary text-center max-w-md">
                            Our AI is correlating viewer retention patterns with competitive market signals and semantic search trends...
                        </p>
                        <div className="mt-8 flex gap-2">
                            {[0, 1, 2].map(i => (
                                <motion.div
                                    key={i}
                                    animate={{ opacity: [0.3, 1, 0.3] }}
                                    transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.2 }}
                                    className="w-2 h-2 rounded-full bg-primary"
                                />
                            ))}
                        </div>
                    </motion.div>
                ) : recommendations.length === 0 ? (
                    <motion.div
                        key="empty"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="planner-card text-center p-20 group"
                    >
                        <div className="w-20 h-20 bg-white/5 rounded-3xl flex items-center justify-center mx-auto mb-8 transition-transform group-hover:scale-110 group-hover:rotate-3 duration-500">
                            <Target size={40} className="text-secondary opacity-40" />
                        </div>
                        <h2 className="text-3xl font-bold text-white mb-4">No Active Content Strategy</h2>
                        <p className="text-secondary max-w-xl mx-auto mb-10 text-lg leading-relaxed">
                            Connect your content history to our AI Core to automatically generate a data-driven roadmap for your upcoming uploads.
                        </p>
                        <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            className="btn-premium px-10"
                            onClick={handleAnalyze}
                        >
                            <Lightbulb size={20} />
                            BEGIN DEEP ANALYSIS
                        </motion.button>
                    </motion.div>
                ) : (
                    <motion.div
                        key="results"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="space-y-8"
                    >
                        {/* Metrics Summary */}
                        <div className="grid grid-cols-3 gap-8">
                            {[
                                { icon: <TrendingUp size={24} />, label: 'POTENTIAL REACH', value: '245.5k', color: 'text-primary' },
                                { icon: <Target size={24} />, label: 'STRATEGY SCORE', value: '94/100', color: 'text-emerald-400' },
                                { icon: <Users size={24} />, label: 'VIDEOS ANALYZED', value: totalVideos, color: 'text-blue-400' }
                            ].map((stat, i) => (
                                <motion.div
                                    key={i}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: i * 0.1 }}
                                    className="stat-item-premium"
                                >
                                    <div className={`p-3 rounded-xl bg-white/5 ${stat.color} mb-3`}>
                                        {stat.icon}
                                    </div>
                                    <p className="text-[10px] text-secondary font-black uppercase tracking-[0.2em]">{stat.label}</p>
                                    <p className="text-3xl font-black text-white">{stat.value}</p>
                                </motion.div>
                            ))}
                        </div>

                        {/* Recommendation Cards */}
                        <div className="grid gap-6">
                            {recommendations.map((rec, idx) => (
                                <motion.div
                                    key={idx}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.3 + (idx * 0.15) }}
                                    className="planner-card group hover:border-primary/50"
                                >
                                    <div className="flex items-start gap-8">
                                        <div className="hidden md:flex flex-col items-center">
                                            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20">
                                                <span className="text-xl font-black text-primary">{idx + 1}</span>
                                            </div>
                                            <div className="w-[2px] flex-1 bg-gradient-to-b from-primary/20 to-transparent mt-4"></div>
                                        </div>

                                        <div className="flex-1">
                                            <div className="flex items-center justify-between mb-4">
                                                <div className="flex items-center gap-3">
                                                    <h3 className="text-2xl font-bold text-white group-hover:text-primary transition-colors duration-300 tracking-tight">
                                                        {rec.title}
                                                    </h3>
                                                    <div className="flex gap-2">
                                                        <span className="px-2 py-1 rounded-md bg-white/5 text-[10px] font-bold text-secondary border border-border">IDEA #{idx + 1}</span>
                                                        <span className={`px-2 py-1 rounded-md text-[10px] font-bold border ${rec.difficulty === 'Easy' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                                                                rec.difficulty === 'Medium' ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20' :
                                                                    'bg-rose-500/10 text-rose-400 border-rose-500/20'
                                                            }`}>
                                                            {rec.difficulty.toUpperCase()}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="bg-black/40 px-5 py-3 rounded-2xl border border-white/5 text-center min-w-[140px]">
                                                    <p className="text-[10px] text-secondary font-bold uppercase tracking-widest mb-1">EST. VIEWS</p>
                                                    <p className="text-xl font-black text-primary">{rec.estimated_views}</p>
                                                </div>
                                            </div>

                                            <p className="text-secondary text-lg leading-relaxed mb-6 max-w-3xl italic font-medium">
                                                "{rec.reason}"
                                            </p>

                                            <div className="grid grid-cols-2 gap-8 items-end">
                                                <div>
                                                    <p className="text-[10px] text-secondary font-black uppercase tracking-[0.2em] mb-3 flex items-center gap-2">
                                                        <Users size={12} className="text-primary" /> Target Audience
                                                    </p>
                                                    <p className="text-white font-bold bg-white/5 px-4 py-2 rounded-xl border border-border inline-block">
                                                        {rec.target_audience}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-[10px] text-secondary font-black uppercase tracking-[0.2em] mb-3 flex items-center gap-2">
                                                        <Tag size={12} className="text-primary" /> Strategy Keywords
                                                    </p>
                                                    <div className="flex gap-2 flex-wrap">
                                                        {rec.keywords?.map((kw, i) => (
                                                            <span
                                                                key={i}
                                                                className="px-3 py-1.5 bg-primary/10 text-primary font-bold text-xs rounded-lg border border-primary/20"
                                                            >
                                                                {kw}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <ChevronRight className="text-primary transition-transform group-hover:translate-x-1" size={24} />
                                    </div>
                                </motion.div>
                            ))}
                        </div>

                        {/* Bottom Action */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: 1 }}
                            className="text-center pt-8"
                        >
                            <button
                                className="btn-clean-secondary px-10 py-4 text-base font-bold bg-white/5 hover:bg-white/10"
                                onClick={handleAnalyze}
                            >
                                <Sparkles size={20} className="text-primary" />
                                RE-ENGINEER CHANNEL STRATEGY
                            </button>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default ContentPlanner;
