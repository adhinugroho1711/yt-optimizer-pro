const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const { google } = require('googleapis');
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
            source TEXT, -- 'NEW' or 'OLD'
            status TEXT, -- 'PENDING', 'GENERATING', 'AWAITING_APPROVAL', 'SCHEDULED', 'DEPLOYED'
            scheduled_at DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `, (err) => {
                if (err) {
                    console.error('Error creating videos table:', err);
                    reject(err);
                    return;
                }

                // Migration: Add thumbnail column if it doesn't exist
                db.run('ALTER TABLE videos ADD COLUMN thumbnail TEXT', (err) => {
                    // Ignore error if column already exists
                    if (err && !err.message.includes('duplicate column name')) {
                        console.log('Thumbnail column already exists or other error:', err.message);
                    }
                });
            });

            // Default Settings
            const defaultSettings = [
                ['ai_persona', 'Global Label Standard'],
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

    let query = 'SELECT * FROM videos';
    let countQuery = 'SELECT COUNT(*) as total FROM videos';
    let params = [];
    let countParams = [];

    if (source) {
        query += ' WHERE source = ?';
        countQuery += ' WHERE source = ?';
        params.push(source);
        countParams.push(source);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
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
    const { action, ids, source } = req.body;

    if (action === 'delete') {
        if (ids === 'ALL') {
            const query = source ? 'DELETE FROM videos WHERE source = ?' : 'DELETE FROM videos';
            const params = source ? [source] : [];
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
    } else {
        res.status(400).json({ error: 'Invalid action' });
    }
});

app.post('/api/videos', (req, res) => {
    const { title, filename, source, status, youtube_id } = req.body;
    if (!source) {
        return res.status(400).json({ error: 'Source is required' });
    }
    db.run(
        'INSERT INTO videos (title, filename, source, status, youtube_id) VALUES (?, ?, ?, ?, ?)',
        [title || null, filename || null, source, status || 'PENDING', youtube_id || null],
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

    const stmt = db.prepare('INSERT INTO videos (title, filename, source, status) VALUES (?, ?, ?, ?)');

    const results = [];
    req.files.forEach(file => {
        stmt.run([file.originalname, file.filename, 'NEW', 'PENDING'], function (err) {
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
