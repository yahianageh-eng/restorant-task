# Restaurant Inventory Management System - Backend

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Start the Backend Server
```bash
npm start
```

### 3. Open the Frontend
Open `index.html` in your browser

## 🔐 Default Login
- **Username:** `admin`
- **Password:** `admin123`

## 📊 Features

### Backend API (Node.js + SQLite)
- ✅ **RESTful API** - Complete CRUD operations
- ✅ **JWT Authentication** - Secure token-based auth
- ✅ **SQLite Database** - Persistent data storage
- ✅ **CSV Import/Export** - Data management
- ✅ **Audit Logging** - Complete action tracking
- ✅ **Report Generation** - Summary statistics

### Frontend (Vanilla JS)
- ✅ **Modern UI** - Beautiful, responsive design
- ✅ **Real-time Updates** - Live data synchronization
- ✅ **Product Management** - Add, edit, delete products
- ✅ **Expiry Tracking** - FEFO/FIFO recommendations
- ✅ **Dashboard** - KPIs and charts
- ✅ **Reports** - Weekly/monthly reports
- ✅ **Import/Export** - CSV data management

## 🗄️ Database Schema

### Tables
- **users** - User authentication
- **products** - Inventory items
- **audit_log** - Action history
- **settings** - App configuration
- **locations** - Storage locations
- **categories** - Product categories

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/login` - User login

### Products
- `GET /api/products` - Get all products
- `POST /api/products` - Add new product
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product
- `POST /api/products/:id/consume` - Record consumption

### Reports
- `GET /api/reports/summary` - Get summary statistics
- `GET /api/export/products` - Export products CSV
- `POST /api/import/products` - Import products CSV

### Settings
- `GET /api/settings` - Get settings
- `PUT /api/settings` - Update settings

## 🚀 Production Deployment

### 1. Environment Variables
```bash
PORT=3000
JWT_SECRET=your-secret-key
DB_PATH=./inventory.db
```

### 2. Database Migration
The database is automatically created and initialized on first run.

### 3. Security Considerations
- Change default JWT secret
- Use HTTPS in production
- Implement proper user management
- Add rate limiting
- Use environment variables for secrets

## 📁 Project Structure
```
├── server.js              # Main backend server
├── package.json           # Dependencies
├── inventory.db           # SQLite database (auto-created)
├── index.html             # Frontend
├── styles.css             # Styling
├── app.js                 # Frontend logic
└── README-BACKEND.md      # This file
```

## 🔄 Data Persistence

All data is stored in SQLite database (`inventory.db`):
- **Products** - Complete inventory with consumption history
- **Audit Log** - All actions with timestamps
- **Settings** - App configuration
- **Users** - Authentication data

Data persists between:
- Browser refreshes
- Server restarts
- System reboots

## 🛠️ Development

### Start Development Server
```bash
npm run dev
```

### Database Reset
Delete `inventory.db` file and restart server.

### Add Sample Data
The system automatically creates sample data on first run.

## 📱 Browser Compatibility
- Chrome 60+
- Firefox 55+
- Safari 12+
- Edge 79+

## 🎯 Key Benefits

1. **Persistent Storage** - Data survives refreshes and restarts
2. **Real-time Sync** - Frontend updates immediately
3. **Secure Authentication** - JWT token-based security
4. **Complete Audit Trail** - Track all operations
5. **Easy Deployment** - Single server setup
6. **Scalable Architecture** - Easy to extend

## 🚨 Troubleshooting

### Backend Won't Start
- Check if port 3000 is available
- Run `npm install` to install dependencies
- Check Node.js version (requires 14+)

### Frontend Can't Connect
- Ensure backend is running on port 3000
- Check browser console for errors
- Verify CORS settings

### Database Issues
- Delete `inventory.db` to reset
- Check file permissions
- Ensure disk space available

## 📞 Support

For issues or questions:
1. Check browser console for errors
2. Verify backend server is running
3. Check database file permissions
4. Review API endpoint responses

---

**Ready to use!** 🎉
The system is now fully functional with persistent backend storage.
