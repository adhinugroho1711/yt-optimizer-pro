import React, { useState, useEffect } from 'react';
import {
    Save, Globe, Shield, Calendar as CalendarIcon, Youtube,
    CheckCircle2, AlertCircle, ChevronRight, Key, Database,
    RefreshCw, Trash2, Settings as SettingsIcon, Activity
} from 'lucide-react';
import axios from 'axios';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

const Settings = () => {
    const [searchParams] = useSearchParams();
    const [activeSection, setActiveSection] = useState('youtube');

    // Combined State
    const [settings, setSettings] = useState({
        ai_persona: '',
        persona_description: '',
        schedule_rules: { fri: '', daily: '' },
        languages: []
    });

    const [creds, setCreds] = useState({
        yt_client_id: '',
        yt_client_secret: ''
    });

    const [ytStatus, setYtStatus] = useState(false);
    const [ytConfigured, setYtConfigured] = useState(false);
    const [dbStats, setDbStats] = useState({ videos: 0, settings: 0 });

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [total, setTotal] = useState(0);

    useEffect(() => {
        const init = async () => {
            await fetchData();

            const code = searchParams.get('code');
            if (code) await handleYtCallback(code);
        };
        init();
    }, [searchParams]);

    const fetchData = async () => {
        try {
            const settingsRes = await axios.get('/api/settings');
            const videosRes = await axios.get('/api/videos');

            const data = settingsRes.data;
            setSettings({
                ai_persona: data.ai_persona || '',
                persona_description: data.persona_description || '',
                schedule_rules: data.schedule_rules ?
                    (typeof data.schedule_rules === 'string' ? JSON.parse(data.schedule_rules) : data.schedule_rules)
                    : { fri: '', daily: '' },
                languages: data.languages ?
                    (typeof data.languages === 'string' ? JSON.parse(data.languages) : data.languages)
                    : []
            });

            setCreds({
                yt_client_id: data.yt_client_id || '',
                yt_client_secret: data.yt_client_secret || ''
            });

            // Fix: API returns { data: [...], total: number }
            const videoCount = videosRes.data.total !== undefined
                ? videosRes.data.total
                : (Array.isArray(videosRes.data) ? videosRes.data.length : 0);

            setTotal(videoCount); // For Content Strategy tracker
            setDbStats({
                videos: videoCount,
                settings: Object.keys(data).length
            });

            // Status checks
            const configRes = await axios.get('/api/auth/youtube/config-status');
            const statusRes = await axios.get('/api/auth/youtube/status');
            setYtConfigured(configRes.data.configured);
            setYtStatus(statusRes.data.connected);

        } catch (err) {
            console.error('Fetch error:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleSaveGeneral = async () => {
        setSaving(true);
        try {
            await axios.post('/api/settings', { key: 'ai_persona', value: settings.ai_persona });
            await axios.post('/api/settings', { key: 'persona_description', value: settings.persona_description });
            await axios.post('/api/settings', { key: 'schedule_rules', value: settings.schedule_rules });
            alert('Core settings updated!');
        } catch (err) {
            alert('Save failed');
        } finally {
            setSaving(false);
        }
    };

    const handleSaveCreds = async () => {
        setSaving(true);
        try {
            await axios.post('/api/settings', { key: 'yt_client_id', value: creds.yt_client_id });
            await axios.post('/api/settings', { key: 'yt_client_secret', value: creds.yt_client_secret });
            alert('API Credentials committed to SQLite!');
            await fetchData();
        } catch (err) {
            alert('Credential save failed');
        } finally {
            setSaving(false);
        }
    };

    const handleYtDisconnect = async () => {
        if (!window.confirm('Are you sure you want to disconnect your YouTube account? This will stop the optimization engine from accessing your channel.')) return;
        try {
            await axios.delete('/api/auth/youtube');
            setYtStatus(false);
            alert('YouTube Account Disconnected');
        } catch (err) {
            alert('Disconnect failed');
        }
    };

    const handleTestConfig = async () => {
        try {
            const res = await axios.get('/api/auth/youtube/test');
            if (res.data.success) {
                alert('✅ Configuration Valid! Your Client ID and Secret are working. You can now proceed to Step 3.');
            }
        } catch (err) {
            alert('❌ Configuration Invalid: ' + (err.response?.data?.error || err.message));
        }
    };

    const handleYtConnect = async () => {
        if (!ytConfigured) {
            alert('Please configure API Credentials first.');
            return;
        }
        try {
            const res = await axios.get('/api/auth/youtube/url');
            window.location.href = res.data.url;
        } catch (err) {
            alert('Failed to generate Auth URL');
        }
    };

    const handleYtCallback = async (code) => {
        try {
            await axios.post('/api/auth/youtube/callback', { code });
            setYtStatus(true);
            window.history.replaceState({}, document.title, "/settings");
            alert('YouTube Account Linked!');
        } catch (err) {
            alert('YouTube Linking Failed');
        }
    };

    if (loading) return <div className="p-12 text-secondary">Synchronizing system configuration...</div>;

    const navItems = [
        { id: 'youtube', label: 'YouTube Integration', icon: Youtube },
        { id: 'ai', label: 'AI Persona Core', icon: Shield },
        { id: 'automation', label: 'Content Strategy', icon: Activity },
        { id: 'system', label: 'System & Database', icon: Database },
    ];

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="settings-page"
        >
            <div className="page-header">
                <h1>Configuration Center</h1>
                <p className="text-secondary mt-1">Unified management for API, AI, and System parameters</p>
            </div>

            <div className="settings-layout mt-8">
                {/* Sidebar Nav */}
                <div className="settings-nav glass">
                    {navItems.map(item => (
                        <button
                            key={item.id}
                            className={`nav-link ${activeSection === item.id ? 'active' : ''}`}
                            onClick={() => setActiveSection(item.id)}
                        >
                            <item.icon size={18} />
                            {item.label}
                        </button>
                    ))}
                </div>

                {/* Content Area */}
                <div className="settings-content">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={activeSection}
                            initial={{ opacity: 0, x: 10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -10 }}
                            transition={{ duration: 0.2 }}
                        >
                            {activeSection === 'youtube' && (
                                <div className="settings-card-clean">
                                    <div className="settings-header">
                                        <div>
                                            <h2 className="step-title" style={{ fontSize: '18px' }}>YouTube Connectivity</h2>
                                            <p className="step-desc" style={{ marginBottom: 0 }}>Manage your channel connection and API access.</p>
                                        </div>
                                        <div className={`status-badge-clean ${ytStatus ? 'active' : ''}`}>
                                            <div className="dot-clean" />
                                            {ytStatus ? 'CONNECTED' : 'NOT CONNECTED'}
                                        </div>
                                    </div>

                                    {/* STEP 1 */}
                                    <div className="step-item">
                                        <div className="step-indicator">
                                            <div className="step-circle active">1</div>
                                            <div className="step-line" />
                                        </div>
                                        <div className="step-content">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <h3 className="step-title">API Activation</h3>
                                                    <p className="step-desc">Enable "YouTube Data API v3" in Google Cloud Console.</p>
                                                </div>
                                                <button
                                                    className="btn-clean-secondary"
                                                    onClick={() => {
                                                        const el = document.getElementById('simple-guide');
                                                        el.style.display = el.style.display === 'none' ? 'block' : 'none';
                                                    }}
                                                >
                                                    View Guide
                                                </button>
                                            </div>

                                            <div id="simple-guide" className="tutorial-box" style={{ display: 'none' }}>
                                                <iframe
                                                    className="w-full aspect-video rounded-lg mb-4 border border-border"
                                                    src="https://www.youtube.com/embed/iCOKS0XTizw"
                                                    title="Guide"
                                                />
                                                <div className="grid grid-cols-2 gap-8 text-sm text-secondary">
                                                    <ul className="list-disc pl-4 space-y-2">
                                                        <li>Create Project in Google Cloud</li>
                                                        <li>Enable <strong>YouTube Data API v3</strong></li>
                                                        <li>Create <strong>OAuth Client ID</strong></li>
                                                    </ul>
                                                    <div>
                                                        <p className="font-bold text-primary mb-2 text-xs uppercase">Redirect URI</p>
                                                        <code className="bg-black p-2 rounded border border-border block text-xs">
                                                            http://localhost:5173/settings
                                                        </code>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* STEP 2 */}
                                    <div className="step-item">
                                        <div className="step-indicator">
                                            <div className={`step-circle ${creds.yt_client_id ? 'active' : ''}`}>2</div>
                                            <div className="step-line" />
                                        </div>
                                        <div className="step-content">
                                            <h3 className="step-title">Credentials</h3>
                                            <p className="step-desc">Enter your Client ID and Client Secret.</p>

                                            <div className="grid grid-cols-2 gap-6 mb-6">
                                                <div className="clean-input-group">
                                                    <label>Client ID</label>
                                                    <input
                                                        className="clean-input"
                                                        value={creds.yt_client_id}
                                                        onChange={(e) => setCreds({ ...creds, yt_client_id: e.target.value })}
                                                        placeholder="Enter Client ID..."
                                                    />
                                                </div>
                                                <div className="clean-input-group">
                                                    <label>Client Secret</label>
                                                    <input
                                                        type="password"
                                                        className="clean-input"
                                                        value={creds.yt_client_secret}
                                                        onChange={(e) => setCreds({ ...creds, yt_client_secret: e.target.value })}
                                                        placeholder="Enter Client Secret..."
                                                    />
                                                </div>
                                            </div>

                                            <div className="flex gap-4">
                                                <button className="btn-clean-primary" onClick={handleSaveCreds} disabled={saving}>
                                                    Save Changes
                                                </button>
                                                <button className="btn-clean-secondary" onClick={handleTestConfig}>
                                                    Test Connection
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    {/* STEP 3 */}
                                    <div className="step-item">
                                        <div className="step-indicator">
                                            <div className={`step-circle ${ytStatus ? 'active' : ''}`}>3</div>
                                        </div>
                                        <div className="step-content">
                                            <h3 className="step-title">Authorization</h3>
                                            <p className="step-desc">Link your specific YouTube channel to allow the engine to post updates.</p>

                                            {!ytStatus ? (
                                                <button onClick={handleYtConnect} className={`btn-clean-primary ${!ytConfigured ? 'opacity-50' : ''}`}>
                                                    <Youtube size={16} /> Connect Account
                                                </button>
                                            ) : (
                                                <div className="flex items-center justify-between bg-surface-hover p-4 rounded-lg border border-border">
                                                    <div className="flex items-center gap-3">
                                                        <CheckCircle2 size={18} className="text-secondary" />
                                                        <span className="font-semibold text-sm">Channel Linked Successfully</span>
                                                    </div>
                                                    <button onClick={handleYtDisconnect} className="text-danger text-xs font-bold hover:underline">
                                                        DISCONNECT
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeSection === 'ai' && (
                                <div className="settings-card-clean">
                                    <div className="settings-header">
                                        <div>
                                            <h2 className="step-title" style={{ fontSize: '18px' }}>AI Persona Logic</h2>
                                            <p className="step-desc" style={{ marginBottom: 0 }}>Define how the AI interprets your brand voice.</p>
                                        </div>
                                    </div>

                                    <div className="step-item">
                                        <div className="step-content">
                                            <div className="clean-input-group mb-6">
                                                <label>CORE PERSONA NAME</label>
                                                <input
                                                    className="clean-input font-bold"
                                                    value={settings.ai_persona}
                                                    onChange={(e) => setSettings({ ...settings, ai_persona: e.target.value })}
                                                />
                                            </div>
                                            <div className="clean-input-group mb-6">
                                                <label>CONTEXT & RULES</label>
                                                <textarea
                                                    className="clean-input"
                                                    rows="6"
                                                    value={settings.persona_description}
                                                    onChange={(e) => setSettings({ ...settings, persona_description: e.target.value })}
                                                    placeholder="e.g. Speak like a professional cinematographer. Focus on technical specs and emotional storytelling. Use up to 3 emojis per description."
                                                />
                                            </div>
                                            <button className="btn-clean-primary" onClick={handleSaveGeneral} disabled={saving}>
                                                Update Persona
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeSection === 'automation' && (
                                <div className="settings-card-clean">
                                    <div className="settings-header">
                                        <div>
                                            <h2 className="step-title" style={{ fontSize: '18px' }}>Content Strategy</h2>
                                            <p className="step-desc" style={{ marginBottom: 0 }}>Define your posting patterns and content preferences.</p>
                                        </div>
                                    </div>

                                    {/* Posting Frequency Tracker */}
                                    <div className="step-item">
                                        <div className="step-content">
                                            <h3 className="step-title mb-4 flex items-center gap-2">
                                                <Activity size={16} className="text-secondary" /> Posting Performance
                                            </h3>
                                            <div className="grid grid-cols-2 gap-6">
                                                <div className="p-4 rounded-xl border border-border bg-surface-hover text-center">
                                                    <span className="text-[10px] uppercase font-bold text-secondary tracking-widest">This Week</span>
                                                    <p className="text-3xl font-bold mt-1">{total || 0}</p>
                                                    <span className="text-xs text-secondary">videos scheduled</span>
                                                </div>
                                                <div className="p-4 rounded-xl border border-border bg-surface-hover text-center">
                                                    <span className="text-[10px] uppercase font-bold text-secondary tracking-widest">Weekly Target</span>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        max="30"
                                                        className="clean-input text-center text-3xl font-bold mt-1 bg-transparent border-0 p-0"
                                                        value={settings.weekly_target || 5}
                                                        onChange={(e) => setSettings({ ...settings, weekly_target: parseInt(e.target.value) || 5 })}
                                                        style={{ width: '80px', margin: '0 auto' }}
                                                    />
                                                    <span className="text-xs text-secondary">videos/week</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Preferred Posting Times */}
                                    <div className="step-item">
                                        <div className="step-content">
                                            <h3 className="step-title mb-2 flex items-center gap-2">
                                                <CalendarIcon size={16} className="text-secondary" /> Preferred Posting Times
                                            </h3>
                                            <p className="text-xs text-secondary mb-4 opacity-75">
                                                ⚡ When you use "Auto Schedule" in Dashboard, these times will be used as defaults.
                                            </p>
                                            <div className="grid grid-cols-2 gap-6">
                                                <div className="clean-input-group">
                                                    <label>Friday Prime Time</label>
                                                    <input type="time" className="clean-input"
                                                        value={settings.schedule_rules.fri}
                                                        onChange={(e) => setSettings({
                                                            ...settings,
                                                            schedule_rules: { ...settings.schedule_rules, fri: e.target.value }
                                                        })}
                                                    />
                                                    <span className="text-[10px] text-secondary mt-1 block">Best for weekend content</span>
                                                </div>
                                                <div className="clean-input-group">
                                                    <label>Daily Default</label>
                                                    <input type="time" className="clean-input"
                                                        value={settings.schedule_rules.daily}
                                                        onChange={(e) => setSettings({
                                                            ...settings,
                                                            schedule_rules: { ...settings.schedule_rules, daily: e.target.value }
                                                        })}
                                                    />
                                                    <span className="text-[10px] text-secondary mt-1 block">Regular posting time</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Target Languages */}
                                    <div className="step-item">
                                        <div className="step-content">
                                            <h3 className="step-title mb-2 flex items-center gap-2">
                                                <Globe size={16} className="text-secondary" /> Target Languages
                                            </h3>
                                            <p className="text-xs text-secondary mb-3">Select languages for auto-generated descriptions and tags.</p>
                                            <div className="flex gap-2 flex-wrap">
                                                {['English', 'Indonesian', 'Javanese', 'Sundanese', 'Malay', 'Chinese', 'Japanese', 'Korean'].map(lang => {
                                                    const isActive = settings.languages.includes(lang);
                                                    return (
                                                        <button
                                                            key={lang}
                                                            onClick={() => {
                                                                const newLangs = isActive
                                                                    ? settings.languages.filter(l => l !== lang)
                                                                    : [...settings.languages, lang];
                                                                setSettings({ ...settings, languages: newLangs });
                                                            }}
                                                            className={`status-badge-clean cursor-pointer transition-all ${isActive ? 'active border-primary bg-primary-low' : 'opacity-60 hover:opacity-100'}`}
                                                            style={{ border: isActive ? '1px solid rgba(139, 92, 246, 0.3)' : '1px solid transparent' }}
                                                        >
                                                            {isActive && <CheckCircle2 size={12} />}
                                                            {lang}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            <div className="mt-8">
                                                <button className="btn-clean-primary" onClick={handleSaveGeneral} disabled={saving}>
                                                    Save Strategy Settings
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeSection === 'system' && (
                                <div className="settings-card-clean">
                                    <div className="settings-header">
                                        <div>
                                            <h2 className="step-title" style={{ fontSize: '18px' }}>Engine Maintenance</h2>
                                            <p className="step-desc" style={{ marginBottom: 0 }}>Monitor database health and storage state.</p>
                                        </div>
                                    </div>

                                    <div className="step-item">
                                        <div className="step-content">
                                            <div className="grid grid-cols-3 border border-border rounded-xl overflow-hidden bg-[rgba(255,255,255,0.02)]">
                                                <div className="flex flex-col items-center justify-center p-6 border-r border-border gap-2 text-center">
                                                    <span className="text-[10px] uppercase font-bold text-secondary tracking-widest whitespace-nowrap">Total Videos</span>
                                                    <span className="text-3xl font-bold text-white">{dbStats.videos}</span>
                                                </div>
                                                <div className="flex flex-col items-center justify-center p-6 border-r border-border gap-2 text-center">
                                                    <span className="text-[10px] uppercase font-bold text-secondary tracking-widest whitespace-nowrap">Configurations</span>
                                                    <span className="text-3xl font-bold text-white">{dbStats.settings}</span>
                                                </div>
                                                <div className="flex flex-col items-center justify-center p-6 gap-2 text-center">
                                                    <span className="text-[10px] uppercase font-bold text-secondary tracking-widest whitespace-nowrap">Database Engine</span>
                                                    <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-surface border border-border">
                                                        <Database size={12} className="text-secondary" />
                                                        <span className="text-sm font-bold text-secondary">SQLite3</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="step-item">
                                        <div className="step-content">
                                            <h3 className="step-title text-danger mb-2 flex items-center gap-2">
                                                <AlertCircle size={16} /> Danger Zone
                                            </h3>
                                            <p className="text-xs text-secondary mb-6">These actions are permanent and cannot be undone.</p>

                                            <div className="flex gap-4">
                                                <button className="btn-clean-secondary text-danger border-danger hover:bg-red-500/10" onClick={() => alert('Disabled')}>
                                                    <Trash2 size={14} /> Purge Queue
                                                </button>
                                                <button className="btn-clean-secondary" onClick={fetchData}>
                                                    <RefreshCw size={14} /> Force Sync
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </motion.div>
                    </AnimatePresence>
                </div>
            </div>
        </motion.div>
    );
};

export default Settings;
