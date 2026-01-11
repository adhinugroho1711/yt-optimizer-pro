const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to database:', err.message);
  } else {
    console.log('Connected to SQLite database.');
    initializeTables();
  }
});

function initializeTables() {
  db.serialize(() => {
    // Settings Table
    db.run(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
      )
    `);

    // Videos Table (Queue)
    db.run(`
      CREATE TABLE IF NOT EXISTS videos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        youtube_id TEXT,
        title TEXT,
        filename TEXT,
        source TEXT, -- 'NEW' or 'OLD'
        status TEXT, -- 'PENDING', 'GENERATING', 'AWAITING_APPROVAL', 'SCHEDULED', 'DEPLOYED'
        ai_metadata TEXT, -- JSON string of 10 languages
        scheduled_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Default Settings
    const defaultSettings = [
      ['ai_persona', 'Global Label Standard'],
      ['schedule_rules', JSON.stringify({ fri: '19:00', daily: '12:00' })],
      ['languages', JSON.stringify(['English', 'Indonesian', 'Spanish', 'French', 'German', 'Japanese', 'Korean', 'Portuguese', 'Russian', 'Chinese'])]
    ];

    const stmt = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
    defaultSettings.forEach(s => stmt.run(s));
    stmt.finalize();
  });
}

module.exports = db;
