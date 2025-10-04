const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const csv = require('csv-parser');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'restaurant_inventory_secret_key_2024';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Database setup
const db = new sqlite3.Database('./inventory.db');

// Initialize database tables
db.serialize(() => {
    // Users table
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT DEFAULT 'manager',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Products table
    db.run(`CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        storage_location TEXT NOT NULL,
        quantity REAL NOT NULL,
        unit TEXT NOT NULL,
        batch_number TEXT,
        received_date TEXT NOT NULL,
        expiry_date TEXT,
        cost_per_unit REAL,
        supplier TEXT,
        min_threshold REAL NOT NULL,
        consumption_history TEXT DEFAULT '[]',
        notes TEXT,
        status TEXT DEFAULT 'OK',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Audit log table
    db.run(`CREATE TABLE IF NOT EXISTS audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        action TEXT NOT NULL,
        product TEXT,
        details TEXT,
        user TEXT NOT NULL
    )`);

    // Settings table
    db.run(`CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    )`);

    // Locations table
    db.run(`CREATE TABLE IF NOT EXISTS locations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        type TEXT NOT NULL,
        capacity INTEGER,
        temperature TEXT
    )`);

    // Categories table
    db.run(`CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        color TEXT,
        icon TEXT
    )`);

    // Insert default admin user
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    db.run(`INSERT OR IGNORE INTO users (username, password, role) VALUES (?, ?, ?)`, 
        ['admin', hashedPassword, 'manager']);

    // Insert default settings
    const defaultSettings = [
        ['sessionTimeout', '30'],
        ['expiryWarningDays', '7'],
        ['lowStockThreshold', '5'],
        ['currency', 'USD'],
        ['language', 'en'],
        ['theme', 'light']
    ];
    
    defaultSettings.forEach(([key, value]) => {
        db.run(`INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)`, [key, value]);
    });

    // Insert default locations
    const defaultLocations = [
        ['Fridge A', 'refrigerator', 50, '2-4°C'],
        ['Fridge B', 'refrigerator', 50, '2-4°C'],
        ['Freezer', 'freezer', 30, '-18°C'],
        ['Dry Store', 'pantry', 100, '18-22°C'],
        ['Warehouse', 'storage', 200, '15-25°C']
    ];
    
    defaultLocations.forEach(([name, type, capacity, temperature]) => {
        db.run(`INSERT OR IGNORE INTO locations (name, type, capacity, temperature) VALUES (?, ?, ?, ?)`, 
            [name, type, capacity, temperature]);
    });

    // Insert default categories
    const defaultCategories = [
        ['Dairy', '#e0f2fe', '🥛'],
        ['Meat', '#fef2f2', '🥩'],
        ['Vegetables', '#f0fdf4', '🥬'],
        ['Dry Goods', '#fefce8', '🌾'],
        ['Beverages', '#f0f9ff', '🥤'],
        ['Spices', '#fdf4ff', '🌶️'],
        ['Frozen', '#f0f9ff', '❄️'],
        ['Bakery', '#fefce8', '🍞']
    ];
    
    defaultCategories.forEach(([name, color, icon]) => {
        db.run(`INSERT OR IGNORE INTO categories (name, color, icon) VALUES (?, ?, ?)`, 
            [name, color, icon]);
    });
});

// Authentication middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid token' });
        }
        req.user = user;
        next();
    });
};

// Routes

// Authentication
app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;

    db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }

        if (!user || !bcrypt.compareSync(password, user.password)) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = jwt.sign(
            { id: user.id, username: user.username, role: user.role },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({ token, user: { id: user.id, username: user.username, role: user.role } });
    });
});

// Products API
app.get('/api/products', authenticateToken, (req, res) => {
    db.all('SELECT * FROM products ORDER BY created_at DESC', (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(rows);
    });
});

app.post('/api/products', authenticateToken, (req, res) => {
    const {
        id, name, category, storage_location, quantity, unit, batch_number,
        received_date, expiry_date, cost_per_unit, supplier, min_threshold, notes
    } = req.body;

    const status = calculateStatus(expiry_date, quantity, min_threshold);

    db.run(`INSERT INTO products (
        id, name, category, storage_location, quantity, unit, batch_number,
        received_date, expiry_date, cost_per_unit, supplier, min_threshold, notes, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, name, category, storage_location, quantity, unit, batch_number,
         received_date, expiry_date, cost_per_unit, supplier, min_threshold, notes, status],
        function(err) {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }

            // Log audit
            db.run('INSERT INTO audit_log (action, product, details, user) VALUES (?, ?, ?, ?)',
                ['ADD', name, `Added product: ${name}`, req.user.username]);

            res.json({ id, message: 'Product added successfully' });
        }
    );
});

app.put('/api/products/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    const updates = req.body;
    
    // Calculate new status
    const status = calculateStatus(updates.expiry_date, updates.quantity, updates.min_threshold);
    updates.status = status;

    const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
    const values = Object.values(updates);
    values.push(id);

    db.run(`UPDATE products SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, values,
        function(err) {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }

            // Log audit
            db.run('INSERT INTO audit_log (action, product, details, user) VALUES (?, ?, ?, ?)',
                ['EDIT', updates.name || 'Unknown', `Updated product: ${updates.name || 'Unknown'}`, req.user.username]);

            res.json({ message: 'Product updated successfully' });
        }
    );
});

app.delete('/api/products/:id', authenticateToken, (req, res) => {
    const { id } = req.params;

    db.get('SELECT name FROM products WHERE id = ?', [id], (err, product) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }

        db.run('DELETE FROM products WHERE id = ?', [id], function(err) {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }

            // Log audit
            db.run('INSERT INTO audit_log (action, product, details, user) VALUES (?, ?, ?, ?)',
                ['REMOVE', product?.name || 'Unknown', `Deleted product: ${product?.name || 'Unknown'}`, req.user.username]);

            res.json({ message: 'Product deleted successfully' });
        });
    });
});

// Record consumption
app.post('/api/products/:id/consume', authenticateToken, (req, res) => {
    const { id } = req.params;
    const { quantity, reason, actionType = 'consume' } = req.body;

    db.get('SELECT * FROM products WHERE id = ?', [id], (err, product) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }

        if (!product) {
            return res.status(404).json({ error: 'Product not found' });
        }

        const newQuantity = Math.max(0, product.quantity - quantity);
        const consumptionRecord = {
            date: new Date().toISOString(),
            qty_removed: quantity,
            removed_from_location: product.storage_location,
            removed_by: req.user.username,
            reason: reason
        };

        const consumptionHistory = JSON.parse(product.consumption_history || '[]');
        consumptionHistory.push(consumptionRecord);

        const status = calculateStatus(product.expiry_date, newQuantity, product.min_threshold);

        db.run(`UPDATE products SET 
            quantity = ?, 
            consumption_history = ?, 
            status = ?,
            updated_at = CURRENT_TIMESTAMP 
            WHERE id = ?`,
            [newQuantity, JSON.stringify(consumptionHistory), status, id],
            function(err) {
                if (err) {
                    return res.status(500).json({ error: 'Database error' });
                }

                // Log audit
                db.run('INSERT INTO audit_log (action, product, details, user) VALUES (?, ?, ?, ?)',
                    ['CONSUME', product.name, `${actionType}: ${quantity} ${product.unit} - ${reason}`, req.user.username]);

                res.json({ message: 'Consumption recorded successfully' });
            }
        );
    });
});

// Audit log
app.get('/api/audit', authenticateToken, (req, res) => {
    const { action, startDate, endDate, limit = 100 } = req.query;
    
    let query = 'SELECT * FROM audit_log WHERE 1=1';
    const params = [];

    if (action) {
        query += ' AND action = ?';
        params.push(action);
    }

    if (startDate) {
        query += ' AND timestamp >= ?';
        params.push(startDate);
    }

    if (endDate) {
        query += ' AND timestamp <= ?';
        params.push(endDate);
    }

    query += ' ORDER BY timestamp DESC LIMIT ?';
    params.push(parseInt(limit));

    db.all(query, params, (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(rows);
    });
});

// Settings
app.get('/api/settings', authenticateToken, (req, res) => {
    db.all('SELECT * FROM settings', (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        const settings = {};
        rows.forEach(row => {
            settings[row.key] = row.value;
        });
        
        res.json(settings);
    });
});

app.put('/api/settings', authenticateToken, (req, res) => {
    const settings = req.body;
    
    const promises = Object.entries(settings).map(([key, value]) => {
        return new Promise((resolve, reject) => {
            db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value], (err) => {
                if (err) reject(err);
                else resolve();
            });
        });
    });

    Promise.all(promises)
        .then(() => {
            res.json({ message: 'Settings updated successfully' });
        })
        .catch(err => {
            res.status(500).json({ error: 'Database error' });
        });
});

// Locations
app.get('/api/locations', authenticateToken, (req, res) => {
    db.all('SELECT * FROM locations ORDER BY name', (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(rows);
    });
});

// Categories
app.get('/api/categories', authenticateToken, (req, res) => {
    db.all('SELECT * FROM categories ORDER BY name', (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(rows);
    });
});

// Reports
app.get('/api/reports/summary', authenticateToken, (req, res) => {
    const { startDate, endDate } = req.query;
    
    let query = `
        SELECT 
            COUNT(*) as totalItems,
            SUM(quantity * COALESCE(cost_per_unit, 0)) as totalValue,
            SUM(CASE WHEN status = 'EXPIRED' THEN 1 ELSE 0 END) as expiredItems,
            SUM(CASE WHEN status = 'NEAR_EXPIRY' THEN 1 ELSE 0 END) as nearExpiryItems,
            SUM(CASE WHEN quantity <= min_threshold THEN 1 ELSE 0 END) as lowStockItems
        FROM products
    `;
    
    const params = [];
    if (startDate && endDate) {
        query += ' WHERE created_at BETWEEN ? AND ?';
        params.push(startDate, endDate);
    }
    
    db.get(query, params, (err, row) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(row);
    });
});

// Export CSV
app.get('/api/export/products', authenticateToken, (req, res) => {
    db.all('SELECT * FROM products', (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        const csv = convertToCSV(rows);
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename=products.csv');
        res.send(csv);
    });
});

// Import CSV
const upload = multer({ dest: 'uploads/' });

app.post('/api/import/products', authenticateToken, upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    const results = [];
    fs.createReadStream(req.file.path)
        .pipe(csv())
        .on('data', (data) => results.push(data))
        .on('end', () => {
            // Process CSV data and insert into database
            processCSVData(results, req.user.username)
                .then(() => {
                    fs.unlinkSync(req.file.path); // Delete temp file
                    res.json({ message: 'Products imported successfully', count: results.length });
                })
                .catch(err => {
                    fs.unlinkSync(req.file.path);
                    res.status(500).json({ error: 'Import failed' });
                });
        });
});

// Helper functions
function calculateStatus(expiryDate, quantity, minThreshold) {
    if (quantity <= 0) return 'OUT_OF_STOCK';
    if (!expiryDate) return 'OK';
    
    const today = new Date();
    const expiry = new Date(expiryDate);
    const daysUntilExpiry = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
    
    if (daysUntilExpiry < 0) return 'EXPIRED';
    if (daysUntilExpiry <= 7) return 'NEAR_EXPIRY';
    return 'OK';
}

function convertToCSV(data) {
    if (data.length === 0) return '';
    
    const headers = Object.keys(data[0]);
    const csvContent = [
        headers.join(','),
        ...data.map(row => headers.map(header => `"${row[header] || ''}"`).join(','))
    ].join('\n');
    
    return csvContent;
}

function processCSVData(data, username) {
    return new Promise((resolve, reject) => {
        const stmt = db.prepare(`INSERT INTO products (
            id, name, category, storage_location, quantity, unit, batch_number,
            received_date, expiry_date, cost_per_unit, supplier, min_threshold, notes, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
        
        let processed = 0;
        data.forEach(row => {
            const id = `product_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            const status = calculateStatus(row.expiry_date, parseFloat(row.quantity) || 0, parseFloat(row.min_threshold) || 0);
            
            stmt.run([
                id,
                row.name || '',
                row.category || '',
                row.storage_location || '',
                parseFloat(row.quantity) || 0,
                row.unit || '',
                row.batch_number || '',
                row.received_date || new Date().toISOString(),
                row.expiry_date || null,
                parseFloat(row.cost_per_unit) || null,
                row.supplier || '',
                parseFloat(row.min_threshold) || 0,
                row.notes || '',
                status
            ], (err) => {
                if (err) {
                    console.error('Error inserting row:', err);
                }
                
                processed++;
                if (processed === data.length) {
                    stmt.finalize();
                    resolve();
                }
            });
        });
    });
}

// Serve static files
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Restaurant Inventory Backend running on http://localhost:${PORT}`);
    console.log(`📊 Database: SQLite (inventory.db)`);
    console.log(`🔐 Default login: admin / admin123`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down server...');
    db.close((err) => {
        if (err) {
            console.error('Error closing database:', err);
        } else {
            console.log('✅ Database connection closed');
        }
        process.exit(0);
    });
});
