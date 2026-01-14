const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const { google } = require('googleapis');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const OpenAI = require('openai');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Helper to get OAuth2 Client dynamically from DB
async function getOAuthClient() {
    return new Promise((resolve, reject) => {
        db.all('SELECT key, value FROM settings WHERE key IN (?, ?)', ['yt_client_id', 'yt_client_secret'], (err, rows) => {
            if (err) return reject(err);

            const creds = {};
            rows.forEach(r => creds[r.key] = r.value);

            if (!creds.yt_client_id || !creds.yt_client_secret) {
                return reject(new Error('YouTube credentials not configured in database'));
            }

            const client = new google.auth.OAuth2(
                creds.yt_client_id,
                creds.yt_client_secret,
                'http://localhost:5173/settings'
            );
            resolve(client);
        });
    });
}

// Multer storage configuration
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadPath = path.join(__dirname, 'uploads');
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

app.use(cors());
app.use(bodyParser.json());

// Request logger
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

// Database setup
const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

// Initialize database tables
function initializeDatabase() {
    return new Promise((resolve, reject) => {
        db.serialize(() => {
            // Settings Table
            db.run(`
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT
        )
      `, (err) => {
                if (err) {
                    console.error('Error creating settings table:', err);
                    reject(err);
                    return;
                }
            });

            // Videos Table (Queue)
            db.run(`
          CREATE TABLE IF NOT EXISTS videos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            youtube_id TEXT,
            title TEXT,
            filename TEXT,
            thumbnail TEXT,
            video_type TEXT DEFAULT 'VIDEO', -- 'VIDEO' or 'SHORT'
            source TEXT, -- 'NEW' or 'OLD'
            status TEXT, -- 'PENDING', 'GENERATING', 'AWAITING_REVIEW', 'SCHEDULED', 'DEPLOYED'
            original_title TEXT,
            original_description TEXT,
            original_tags TEXT,
            optimized_title TEXT,
            optimized_description TEXT,
            optimized_tags TEXT,
            scheduled_at DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `, (err) => {
                if (err) {
                    console.error('Error creating videos table:', err);
                    reject(err);
                    return;
                }

                // Migrations for V1.1
                const migrations = [
                    'ALTER TABLE videos ADD COLUMN thumbnail TEXT',
                    "ALTER TABLE videos ADD COLUMN video_type TEXT DEFAULT 'VIDEO'",
                    'ALTER TABLE videos ADD COLUMN original_title TEXT',
                    'ALTER TABLE videos ADD COLUMN original_description TEXT',
                    'ALTER TABLE videos ADD COLUMN original_tags TEXT',
                    'ALTER TABLE videos ADD COLUMN optimized_title TEXT',
                    'ALTER TABLE videos ADD COLUMN optimized_description TEXT',
                    'ALTER TABLE videos ADD COLUMN optimized_tags TEXT'
                ];

                migrations.forEach(sql => {
                    db.run(sql, (err) => {
                        // Ignore duplicate column errors
                        if (err && !err.message.includes('duplicate column name')) {
                            console.log(`Migration error (${sql}):`, err.message);
                        }
                    });
                });
            });

            // Default Settings
            const defaultSettings = [
                ['ai_persona', 'Global Label Standard'],
                ['persona_description', 'Focus on viral growth and professional metadata standards.'],
                ['ai_provider', 'gemini'],
                ['ai_gemini_key', ''],
                ['ai_gemini_model', 'gemini-2.0-flash'],
                ['ai_openai_key', ''],
                ['ai_openai_model', 'gpt-4o-mini'],
                ['schedule_rules', JSON.stringify({ fri: '19:00', daily: '12:00' })],
                ['languages', JSON.stringify(['English', 'Indonesian', 'Spanish', 'French', 'German', 'Japanese', 'Korean', 'Portuguese', 'Russian', 'Chinese'])]
            ];

            const stmt = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
            defaultSettings.forEach(s => stmt.run(s));
            stmt.finalize((err) => {
                if (err) {
                    console.error('Error inserting default settings:', err);
                    reject(err);
                } else {
                    console.log('✅ Database initialized successfully');
                    resolve();
                }
            });
        });
    });
}

// --- SETTINGS ENDPOINTS ---

app.get('/api/settings', (req, res) => {
    db.all('SELECT * FROM settings', [], (err, rows) => {
        if (err) {
            console.error('GET /api/settings error:', err);
            return res.status(500).json({ error: err.message });
        }
        const settings = {};
        rows.forEach(row => {
            try {
                settings[row.key] = JSON.parse(row.value);
            } catch (e) {
                settings[row.key] = row.value;
            }
        });
        res.json(settings);
    });
});

app.post('/api/settings', (req, res) => {
    const { key, value } = req.body;
    if (!key) {
        return res.status(400).json({ error: 'Key is required' });
    }
    const stringValue = typeof value === 'string' ? value : JSON.stringify(value);
    db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, stringValue], function (err) {
        if (err) {
            console.error('POST /api/settings error:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true });
    });
});

// --- VIDEOS/QUEUE ENDPOINTS ---
app.delete('/api/videos/:id', (req, res) => {
    const { id } = req.params;
    db.run('DELETE FROM videos WHERE id = ?', [id], function (err) {
        if (err) {
            console.error('DELETE /api/videos error:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true, changes: this.changes });
    });
});

app.get('/api/videos', (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const source = req.query.source; // Optional source filter
    const type = req.query.type; // 'VIDEO' or 'SHORT'

    let query = 'SELECT * FROM videos';
    let countQuery = 'SELECT COUNT(*) as total FROM videos';
    let params = [];
    let conditions = [];

    if (source) {
        conditions.push('source = ?');
        params.push(source);
    }
    if (type) {
        conditions.push('video_type = ?');
        params.push(type);
    }

    if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
        countQuery += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    const countParams = [...params];
    params.push(limit, offset);

    db.get(countQuery, countParams, (err, countRow) => {
        if (err) {
            console.error('GET /api/videos count error:', err);
            return res.status(500).json({ error: err.message });
        }

        db.all(query, params, (err, rows) => {
            if (err) {
                console.error('GET /api/videos error:', err);
                return res.status(500).json({ error: err.message });
            }
            res.json({
                data: rows.map(row => ({
                    ...row,
                    ai_metadata: row.ai_metadata ? JSON.parse(row.ai_metadata) : null
                })),
                total: countRow.total,
                page,
                limit,
                pages: Math.ceil(countRow.total / limit)
            });
        });
    });
});

app.post('/api/videos/bulk', (req, res) => {
    const { action, ids, source, type } = req.body;

    if (action === 'delete') {
        if (ids === 'ALL') {
            let query = 'DELETE FROM videos';
            let params = [];
            let conditions = [];
            if (source) { conditions.push('source = ?'); params.push(source); }
            if (type) { conditions.push('video_type = ?'); params.push(type); }
            if (conditions.length > 0) query += ' WHERE ' + conditions.join(' AND ');

            db.run(query, params, function (err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true, changes: this.changes });
            });
        } else if (Array.isArray(ids)) {
            const placeholders = ids.map(() => '?').join(',');
            db.run(`DELETE FROM videos WHERE id IN (${placeholders})`, ids, function (err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true, changes: this.changes });
            });
        } else {
            res.status(400).json({ error: 'Invalid ids provided' });
        }
    } else if (action === 'publish' || action === 'schedule') {
        const newStatus = action === 'publish' ? 'DEPLOYED' : 'SCHEDULED';
        if (ids === 'ALL') {
            let query = `UPDATE videos SET status = ?`;
            let params = [newStatus];
            let conditions = [];
            if (source) { conditions.push('source = ?'); params.push(source); }
            if (type) { conditions.push('video_type = ?'); params.push(type); }
            if (conditions.length > 0) query += ' WHERE ' + conditions.join(' AND ');

            db.run(query, params, function (err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true, changes: this.changes });
            });
        } else if (Array.isArray(ids)) {
            const placeholders = ids.map(() => '?').join(',');
            db.run(`UPDATE videos SET status = ? WHERE id IN (${placeholders})`, [newStatus, ...ids], function (err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true, changes: this.changes });
            });
        } else {
            res.status(400).json({ error: 'Invalid ids provided' });
        }
    } else {
        res.status(400).json({ error: 'Invalid action' });
    }
});

app.post('/api/videos', (req, res) => {
    const { title, filename, source, status, youtube_id, video_type } = req.body;
    if (!source) {
        return res.status(400).json({ error: 'Source is required' });
    }
    db.run(
        'INSERT INTO videos (title, filename, source, status, youtube_id, video_type) VALUES (?, ?, ?, ?, ?, ?)',
        [title || null, filename || null, source, status || 'PENDING', youtube_id || null, video_type || 'VIDEO'],
        function (err) {
            if (err) {
                console.error('POST /api/videos error:', err);
                return res.status(500).json({ error: err.message });
            }
            res.json({ id: this.lastID, success: true });
        }
    );
});

app.patch('/api/videos/:id', async (req, res) => {
    const { id } = req.params;
    const updates = req.body;

    // AUTOMATIC SCHEDULING LOGIC
    if (updates.status === 'SCHEDULED' && !updates.scheduled_at) {
        try {
            // Fetch schedule rules
            const row = await new Promise((resolve, reject) => {
                db.get("SELECT value FROM settings WHERE key = 'schedule_rules'", (err, row) => {
                    if (err) reject(err); else resolve(row);
                });
            });

            if (row && row.value) {
                const rules = JSON.parse(row.value);
                const now = new Date();
                const day = now.getDay(); // 5 = Friday
                let targetTime = rules.daily || '12:00';

                // If Friday and rule exists
                if (day === 5 && rules.fri) {
                    targetTime = rules.fri;
                }

                const [hours, minutes] = targetTime.split(':').map(Number);
                let scheduleDate = new Date(now);
                scheduleDate.setHours(hours, minutes, 0, 0);

                // If scheduled time has passed, move to next day (or next Friday? For now just next day daily)
                if (scheduleDate <= now) {
                    scheduleDate.setDate(scheduleDate.getDate() + 1);
                    // Reset to daily time for tomorrow if we missed the specific Friday slot
                    if (rules.daily) {
                        const [dHours, dMinutes] = rules.daily.split(':').map(Number);
                        scheduleDate.setHours(dHours, dMinutes, 0, 0);
                    }
                }

                updates.scheduled_at = scheduleDate.toISOString();
            }
        } catch (error) {
            console.error('Error calculating schedule:', error);
            // Continue without crashing, just generic update
        }
    }

    const keys = Object.keys(updates);
    if (keys.length === 0) {
        return res.status(400).json({ error: 'No updates provided' });
    }

    const values = keys.map(k => typeof updates[k] === 'object' ? JSON.stringify(updates[k]) : updates[k]);
    const setClause = keys.map(k => `${k} = ?`).join(', ');

    db.run(`UPDATE videos SET ${setClause} WHERE id = ?`, [...values, id], function (err) {
        if (err) {
            console.error('PATCH /api/videos error:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json({
            success: true,
            changes: this.changes,
            scheduled_at: updates.scheduled_at // Return this so frontend can update immediate if needed
        });
    });
});

// --- FILE UPLOAD ENDPOINT ---

app.post('/api/upload', upload.array('files'), (req, res) => {
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'No files uploaded' });
    }

    const type = req.query.type || 'VIDEO';
    const stmt = db.prepare('INSERT INTO videos (title, filename, source, status, video_type) VALUES (?, ?, ?, ?, ?)');

    const results = [];
    req.files.forEach(file => {
        stmt.run([file.originalname, file.filename, 'NEW', 'PENDING', type], function (err) {
            if (err) console.error('Error saving uploaded file record:', err);
        });
        results.push({
            originalName: file.originalname,
            serverName: file.filename,
            id: this.lastID
        });
    });

    stmt.finalize();
    res.json({ success: true, files: results });
});

// --- YOUTUBE AUTH ENDPOINTS ---
app.get('/api/auth/youtube/config-status', (req, res) => {
    db.all('SELECT key FROM settings WHERE key IN (?, ?)', ['yt_client_id', 'yt_client_secret'], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ configured: rows.length === 2 });
    });
});

app.get('/api/auth/youtube/test', async (req, res) => {
    try {
        const rowId = await new Promise((resolve, reject) => {
            db.get('SELECT value FROM settings WHERE key = ?', ['yt_client_id'], (err, row) => {
                if (err) reject(err); else resolve(row);
            });
        });
        const rowSecret = await new Promise((resolve, reject) => {
            db.get('SELECT value FROM settings WHERE key = ?', ['yt_client_secret'], (err, row) => {
                if (err) reject(err); else resolve(row);
            });
        });

        if (!rowId || !rowSecret) {
            return res.status(400).json({ success: false, error: 'Credentials missing' });
        }

        // Try to initialize client
        await getOAuthClient();
        res.json({ success: true, message: 'Configuration valid' });
    } catch (error) {
        res.status(400).json({ success: false, error: error.message });
    }
});

app.get('/api/auth/youtube/url', async (req, res) => {
    try {
        const client = await getOAuthClient();
        const url = client.generateAuthUrl({
            access_type: 'offline',
            scope: ['https://www.googleapis.com/auth/youtube.force-ssl'],
            prompt: 'consent'
        });
        res.json({ url });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.post('/api/auth/youtube/callback', async (req, res) => {
    const { code } = req.body;
    console.log('--- YouTube Callback Received ---');
    try {
        const client = await getOAuthClient();
        const { tokens } = await client.getToken(code);
        console.log('Tokens acquired successfully');

        // Save tokens to settings for persistence
        await new Promise((resolve, reject) => {
            db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
                ['yt_tokens', JSON.stringify(tokens)],
                (err) => {
                    if (err) reject(err);
                    else resolve();
                }
            );
        });

        console.log('Tokens saved to database');
        res.json({ success: true, profile: tokens });
    } catch (error) {
        console.error('❌ YouTube Auth Error:', error.message);
        res.status(500).json({ error: 'Authentication failed: ' + error.message });
    }
});

app.get('/api/auth/youtube/status', (req, res) => {
    db.get('SELECT value FROM settings WHERE key = ?', ['yt_tokens'], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ connected: !!row });
    });
});

app.delete('/api/auth/youtube', (req, res) => {
    db.run('DELETE FROM settings WHERE key = ?', ['yt_tokens'], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        console.log('--- YouTube Account Disconnected ---');
        res.json({ success: true });
    });
});

// --- YOUTUBE DATA API ACTIONS ---

app.post('/api/youtube/drafts', async (req, res) => {
    try {
        const { type } = req.body; // 'VIDEO' or 'SHORT'
        const client = await getOAuthClient();

        const tokenRow = await new Promise((resolve, reject) => {
            db.get('SELECT value FROM settings WHERE key = ?', ['yt_tokens'], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });

        if (!tokenRow) throw new Error('Not authenticated with YouTube');
        client.setCredentials(JSON.parse(tokenRow.value));

        const youtube = google.youtube({ version: 'v3', auth: client });

        // 1. Get channel uploads playlist
        const channelRes = await youtube.channels.list({ mine: true, part: 'contentDetails' });
        const uploadsPlaylistId = channelRes.data.items[0].contentDetails.relatedPlaylists.uploads;

        // 2. Fetch recent videos from uploads playlist
        const playlistRes = await youtube.playlistItems.list({
            playlistId: uploadsPlaylistId,
            part: 'snippet,contentDetails,status',
            maxResults: 50
        });

        const items = playlistRes.data.items;

        // 3. Filter for non-public (draft/private/unlisted)
        // Note: playlistItems status doesn't always show the video privacy, 
        // sometimes we need videos.list for more detail, but for now we'll fetch and sync
        const stmt = db.prepare(`
            INSERT INTO videos (title, youtube_id, thumbnail, source, status, video_type, original_title, original_description) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);

        let syncCount = 0;
        for (const item of items) {
            // Basic heuristic: check if it's already in our DB to avoid duplicates
            const exists = await new Promise(r => db.get('SELECT id FROM videos WHERE youtube_id = ?', [item.contentDetails.videoId], (err, row) => r(row)));

            if (!exists) {
                const thumb = item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default?.url;
                stmt.run([
                    item.snippet.title,
                    item.contentDetails.videoId,
                    thumb,
                    'NEW',
                    'PENDING',
                    type || 'VIDEO',
                    item.snippet.title,
                    item.snippet.description
                ]);
                syncCount++;
            }
        }

        stmt.finalize();
        res.json({ success: true, count: syncCount });
    } catch (error) {
        console.error('YouTube Draft Sync Error:', error.message);
        res.status(500).json({ error: 'Failed to sync drafts: ' + error.message });
    }
});

app.post('/api/youtube/scan', async (req, res) => {
    try {
        const client = await getOAuthClient();

        // 1. Get tokens from DB
        const tokenRow = await new Promise((resolve, reject) => {
            db.get('SELECT value FROM settings WHERE key = ?', ['yt_tokens'], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });

        if (!tokenRow) throw new Error('Not authenticated with YouTube');
        client.setCredentials(JSON.parse(tokenRow.value));

        const youtube = google.youtube({ version: 'v3', auth: client });

        // 2. Get the "uploads" playlist ID for the channel
        const channelRes = await youtube.channels.list({
            mine: true,
            part: 'contentDetails'
        });

        const uploadsPlaylistId = channelRes.data.items[0].contentDetails.relatedPlaylists.uploads;

        // 3. Get videos from that playlist (limiting to 20 for now)
        const playlistRes = await youtube.playlistItems.list({
            playlistId: uploadsPlaylistId,
            part: 'snippet,contentDetails',
            maxResults: 20
        });

        const items = playlistRes.data.items;

        // 4. Batch insert into database
        const stmt = db.prepare('INSERT INTO videos (title, youtube_id, thumbnail, source, status) VALUES (?, ?, ?, ?, ?)');

        items.forEach(item => {
            const thumb = item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default?.url;
            stmt.run([
                item.snippet.title,
                item.contentDetails.videoId,
                thumb,
                'OLD',
                'PENDING'
            ]);
        });

        stmt.finalize();

        res.json({ success: true, count: items.length });
    } catch (error) {
        console.error('YouTube Scan Error:', error.message);
        res.status(500).json({ error: 'Failed to scan channel: ' + error.message });
    }
});

// --- AI CORE LOGIC ---

async function getAIService() {
    return new Promise((resolve, reject) => {
        const keys = ['ai_provider', 'ai_gemini_key', 'ai_gemini_model', 'ai_openai_key', 'ai_openai_model'];
        db.all('SELECT key, value FROM settings WHERE key IN (?, ?, ?, ?, ?)', keys, (err, rows) => {
            if (err) return reject(err);
            const s = {};
            rows.forEach(r => s[r.key] = r.value);

            if (s.ai_provider === 'gemini') {
                if (!s.ai_gemini_key) return reject(new Error('Gemini API Key is missing'));
                const modelName = s.ai_gemini_model || 'gemini-pro';
                // Return custom wrapper for Gemini using v1 endpoint
                resolve({
                    provider: 'gemini',
                    apiKey: s.ai_gemini_key,
                    model: {
                        generateContent: async (prompt) => {
                            const axios = require('axios');
                            const response = await axios.post(
                                `https://generativelanguage.googleapis.com/v1/models/${modelName}:generateContent?key=${s.ai_gemini_key}`,
                                {
                                    contents: [{
                                        parts: [{ text: prompt }]
                                    }]
                                }
                            );
                            return {
                                response: {
                                    text: () => response.data.candidates[0].content.parts[0].text
                                }
                            };
                        }
                    }
                });
            } else if (s.ai_provider === 'openai') {
                if (!s.ai_openai_key) return reject(new Error('OpenAI API Key is missing'));
                const openai = new OpenAI({ apiKey: s.ai_openai_key });
                const modelName = s.ai_openai_model || 'gpt-3.5-turbo';
                resolve({ provider: 'openai', model: openai, modelName });
            } else {
                reject(new Error('Invalid or unconfigured AI provider'));
            }
        });
    });
}

app.post('/api/ai/test', async (req, res) => {
    try {
        const { provider, key } = req.body;
        if (provider === 'gemini') {
            // Use direct REST API call to v1 endpoint for better compatibility
            const axios = require('axios');
            const response = await axios.post(
                `https://generativelanguage.googleapis.com/v1/models/gemini-pro:generateContent?key=${key}`,
                {
                    contents: [{
                        parts: [{ text: "Respond with 'OK' if you can hear me." }]
                    }]
                }
            );
            const text = response.data.candidates[0].content.parts[0].text;
            res.json({ success: true, message: text });
        } else if (provider === 'openai') {
            const openai = new OpenAI({ apiKey: key });
            const completion = await openai.chat.completions.create({
                model: "gpt-3.5-turbo",
                messages: [{ role: "user", content: "Respond with 'OK' if you can hear me." }],
            });
            res.json({ success: true, message: completion.choices[0].message.content });
        } else {
            res.status(400).json({ error: 'Invalid provider' });
        }
    } catch (error) {
        console.error('AI Test Error:', error.response?.data || error.message);
        res.status(500).json({ error: error.response?.data?.error?.message || error.message });
    }
});

// List available models from API
app.post('/api/ai/list-models', async (req, res) => {
    try {
        const { provider, key } = req.body;
        const axios = require('axios');

        if (provider === 'gemini') {
            const response = await axios.get(
                `https://generativelanguage.googleapis.com/v1/models?key=${key}`
            );

            // Filter only models that support generateContent
            const models = response.data.models
                .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
                .map(m => ({
                    name: m.name.replace('models/', ''),
                    displayName: m.displayName,
                    description: m.description,
                    inputTokenLimit: m.inputTokenLimit,
                    outputTokenLimit: m.outputTokenLimit
                }));

            res.json({ success: true, models });
        } else if (provider === 'openai') {
            const openai = new OpenAI({ apiKey: key });
            const modelsList = await openai.models.list();

            // Filter only chat/completion models
            const models = modelsList.data
                .filter(m => m.id.includes('gpt'))
                .map(m => ({
                    name: m.id,
                    displayName: m.id,
                    description: `OpenAI ${m.id}`,
                    created: m.created
                }))
                .sort((a, b) => b.created - a.created);

            res.json({ success: true, models });
        } else {
            res.status(400).json({ error: 'Invalid provider' });
        }
    } catch (error) {
        console.error('List Models Error:', error.response?.data || error.message);
        res.status(500).json({ error: error.response?.data?.error?.message || error.message });
    }
});

// General AI generation with custom prompt
app.post('/api/ai/generate', async (req, res) => {
    try {
        const { prompt } = req.body;
        if (!prompt) {
            return res.status(400).json({ error: 'Prompt is required' });
        }

        const ai = await getAIService();
        let resultText = "";

        if (ai.provider === 'gemini') {
            const result = await ai.model.generateContent(prompt);
            resultText = result.response.text();
        } else {
            const completion = await ai.model.chat.completions.create({
                model: ai.modelName,
                messages: [{ role: "user", content: prompt }],
            });
            resultText = completion.choices[0].message.content;
        }

        res.json({ success: true, result: resultText });
    } catch (error) {
        console.error('AI Generate Error:', error.response?.data || error.message);

        // Check if it's a model not found error
        if (error.message && error.message.includes('not found for API version')) {
            return res.status(500).json({
                error: 'Model not available. Please go to Settings > AI Core Configuration, click "Load Models", and select an available model from the dropdown.'
            });
        }

        res.status(500).json({ error: error.response?.data?.error?.message || error.message });
    }
});

// Real Content Planner logic
app.post('/api/ai/planner', async (req, res) => {
    try {
        const ai = await getAIService();

        // Fetch last 10 videos as context
        const videos = await new Promise((resolve, reject) => {
            db.all('SELECT title, original_description FROM videos ORDER BY created_at DESC LIMIT 10', (err, rows) => {
                if (err) reject(err); else resolve(rows);
            });
        });

        const context = videos.map(v => `- ${v.title}: ${v.original_description?.substring(0, 100)}...`).join('\n');
        const prompt = `Based on these recent YouTube videos:\n${context}\n\nRecommend 3 viral video ideas for the next uploads. For each idea provide: Title, Reasoning, Estimated Views Range, Difficulty, Target Audience, and 3 Keywords. Format as JSON array.`;

        let resultText = "";
        if (ai.provider === 'gemini') {
            const result = await ai.model.generateContent(prompt);
            resultText = result.response.text();
        } else {
            const completion = await ai.model.chat.completions.create({
                model: ai.modelName,
                messages: [{ role: "user", content: prompt + " Respond ONLY with valid JSON array." }],
            });
            resultText = completion.choices[0].message.content;
        }

        // Clean JSON if needed
        const cleanJson = resultText.replace(/```json/g, '').replace(/```/g, '').trim();
        res.json({ success: true, ideas: JSON.parse(cleanJson) });
    } catch (error) {
        console.error('Planner Error:', error.response?.data || error.message);

        // Provide helpful error messages
        if (error.message && error.message.includes('not found for API version')) {
            return res.status(500).json({
                error: 'Model not available. Please go to Settings > AI Core Configuration, click "Load Models", and select an available model.'
            });
        }
        if (error.message && error.message.includes('API Key')) {
            return res.status(500).json({
                error: 'AI not configured. Please set up your API key in Settings > AI Core Configuration.'
            });
        }

        res.status(500).json({ error: error.message });
    }
});

// A/B Testing Title Generation
app.post('/api/ai/ab-test-titles', async (req, res) => {
    try {
        const { videoId } = req.body;
        if (!videoId) return res.status(400).json({ error: 'Video ID is required' });

        const ai = await getAIService();
        const video = await new Promise(r => db.get('SELECT title, original_description FROM videos WHERE id = ?', [videoId], (err, row) => r(row)));

        if (!video) return res.status(404).json({ error: 'Video not found' });

        const prompt = `Original Title: ${video.title}\nVideo Context: ${video.original_description?.substring(0, 200)}\n\nGenerate 5 high-CTR variations of this title for YouTube A/B testing. Each variation should target a different psychological trigger (curiosity, FOMO, benefit, etc.). Respond ONLY with a valid JSON array of strings.`;

        let resultText = "";
        if (ai.provider === 'gemini') {
            const result = await ai.model.generateContent(prompt);
            resultText = result.response.text();
        } else {
            const completion = await ai.model.chat.completions.create({
                model: ai.modelName,
                messages: [{ role: "user", content: prompt }],
            });
            resultText = completion.choices[0].message.content;
        }

        const cleanJson = resultText.replace(/```json/g, '').replace(/```/g, '').trim();
        res.json({ success: true, variations: JSON.parse(cleanJson) });
    } catch (error) {
        console.error('AB Test Error:', error.response?.data || error.message);
        res.status(500).json({ error: error.message });
    }
});

// Real Optimization logic (Triggered from Review Modal)
app.post('/api/ai/optimize-preview', async (req, res) => {
    try {
        const { title, description } = req.body;
        const ai = await getAIService();

        const personaRow = await new Promise(r => db.get('SELECT value FROM settings WHERE key = ?', ['persona_description'], (err, row) => r(row)));
        const persona = personaRow?.value || "Focus on growth and SEO.";

        const prompt = `Persona: ${persona}\nOriginal Title: ${title}\nOriginal Description: ${description}\n\nOptimize this for maximum SEO and CTR. Provide: Optimized Title, Optimized Description, and 10 Tags (comma separated). Format as JSON object with keys: title, description, tags.`;

        let resultText = "";
        if (ai.provider === 'gemini') {
            const result = await ai.model.generateContent(prompt);
            resultText = result.response.text();
        } else {
            const completion = await ai.model.chat.completions.create({
                model: ai.modelName,
                messages: [{ role: "user", content: prompt + " Respond ONLY with valid JSON object." }],
            });
            resultText = completion.choices[0].message.content;
        }

        const cleanJson = resultText.replace(/```json/g, '').replace(/```/g, '').trim();
        res.json({ success: true, optimized: JSON.parse(cleanJson) });
    } catch (error) {
        console.error('Optimization Error:', error.response?.data || error.message);

        // Provide helpful error messages
        if (error.message && error.message.includes('not found for API version')) {
            return res.status(500).json({
                error: 'Model not available. Please go to Settings > AI Core Configuration, click "Load Models", and select an available model.'
            });
        }
        if (error.message && error.message.includes('API Key')) {
            return res.status(500).json({
                error: 'AI not configured. Please set up your API key in Settings > AI Core Configuration.'
            });
        }

        res.status(500).json({ error: error.message });
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start server after database is initialized
initializeDatabase()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`🚀 Server running on http://localhost:${PORT}`);
            console.log(`📊 Database: ${dbPath}`);
        });
    })
    .catch(err => {
        console.error('❌ Failed to initialize database:', err);
        process.exit(1);
    });

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n⏹️  Shutting down gracefully...');
    db.close((err) => {
        if (err) {
            console.error('Error closing database:', err);
        } else {
            console.log('Database connection closed');
        }
        process.exit(0);
    });
});
