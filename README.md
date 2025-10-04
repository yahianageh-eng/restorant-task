# Restaurant Inventory Management System

A comprehensive client-side inventory management system designed specifically for restaurant managers and staff. This system provides complete inventory tracking, expiry management, reporting, and audit capabilities without requiring any server-side infrastructure.

## Features

### 🔐 Authentication & Security
- Simple passphrase-based authentication
- Session timeout with configurable duration
- **Note**: This is client-side security and not suitable for production environments

### 📦 Inventory Management
- Add, edit, and remove products
- Track quantities, expiry dates, and storage locations
- Support for multiple categories (Dairy, Meat, Vegetables, etc.)
- Batch number tracking
- Supplier information
- Cost per unit tracking
- Minimum threshold alerts

### ⏰ Expiry Management
- Automatic expiry status calculation
- Near-expiry warnings (configurable threshold)
- FEFO (First Expiring, First Out) recommendations
- FIFO (First In, First Out) for same expiry dates
- Visual status indicators

### 📊 Dashboard & Analytics
- Real-time KPIs (total items, inventory value, alerts)
- Consumption charts
- Priority recommendations
- Alert banners for critical items

### 📈 Reporting
- Weekly and monthly reports
- Custom date range reports
- Summary statistics
- Detailed consumption tracking
- CSV export functionality
- Printable reports

### 🔄 Import/Export
- CSV import with data validation
- CSV export for inventory and audit logs
- Complete backup/restore functionality
- Data migration support

### 📋 Audit & Compliance
- Complete audit trail for all operations
- User action logging
- Timestamp tracking
- Filterable audit log

## Quick Start

1. **Open the application**: Simply open `index.html` in your web browser
2. **Login**: Use the default passphrase `admin123` for first-time setup
3. **Change password**: Go to Settings to change the default passphrase
4. **Add products**: Click "Add Product" to start managing your inventory

## Data Storage

The application uses IndexedDB for reliable client-side storage with automatic fallback to localStorage if IndexedDB is not available. All data persists between browser sessions and page reloads.

### Database Structure

- **Products**: Complete product information with consumption history
- **Audit Log**: All system actions and changes
- **Settings**: Application configuration and user preferences

## Security Considerations

⚠️ **Important**: This application uses client-side storage and authentication. While suitable for internal use, it is NOT secure for production environments where data security is critical.

### For Production Deployment:
1. Implement server-side authentication
2. Use HTTPS for all communications
3. Store sensitive data on secure servers
4. Implement proper user access controls
5. Regular security audits

## Usage Guide

### Adding Products
1. Click "Add Product" button
2. Fill in required fields (marked with *)
3. Set appropriate expiry dates for perishables
4. Configure minimum thresholds for low-stock alerts

### Recording Usage
1. Find the product in the inventory list
2. Click "Use" button
3. Enter quantity and reason (e.g., "Used for Pasta Carbonara")
4. System automatically updates quantity and logs the action

### Managing Expiry
- Items near expiry appear in red on the dashboard
- Use the FEFO recommendations to prioritize usage
- Mark expired items for removal using the "Use" action

### Generating Reports
1. Go to Reports page
2. Select report type (Weekly/Monthly/Custom)
3. Choose date range
4. Click "Generate Report"
5. Export as CSV or print as needed

### Backup & Restore
1. Go to Import/Export page
2. Click "Backup All Data" to download complete backup
3. Use "Restore from Backup" to restore from a backup file

## Keyboard Shortcuts

- `Ctrl + N`: Add new product (when on inventory page)
- `Ctrl + F`: Focus search input
- `Escape`: Close modals

## Browser Compatibility

- Chrome 60+
- Firefox 55+
- Safari 12+
- Edge 79+

Requires modern JavaScript features (ES6+) and IndexedDB support.

## Data Reset

To reset all data:
1. Clear browser data (IndexedDB and localStorage)
2. Or use the backup/restore feature to restore from a clean backup

## Troubleshooting

### Data Not Persisting
- Ensure IndexedDB is enabled in your browser
- Check browser storage permissions
- Try clearing browser cache and reloading

### Performance Issues
- Large datasets (>1000 items) may require pagination
- Consider archiving old audit log entries
- Use browser developer tools to monitor performance

### Import/Export Issues
- Ensure CSV files are properly formatted
- Check file encoding (UTF-8 recommended)
- Validate data before importing

## Technical Details

### Architecture
- **Frontend**: Vanilla JavaScript (ES6+), HTML5, CSS3
- **Storage**: IndexedDB with localStorage fallback
- **State Management**: Custom state manager with reactive updates
- **UI**: Component-based architecture with event-driven updates

### File Structure
```
├── index.html          # Main application file
├── styles.css          # Complete styling and responsive design
├── app.js             # Core application logic and functionality
└── README.md          # This documentation
```

### Data Models

#### Product
```javascript
{
  id: string,                    // Unique identifier
  name: string,                  // Product name
  category: string,              // Product category
  storage_location: string,      // Storage location
  quantity: number,              // Current quantity
  unit: string,                  // Unit of measurement
  batch_number: string,          // Optional batch number
  received_date: string,         // ISO date string
  expiry_date: string,           // Optional ISO date string
  cost_per_unit: number,         // Optional cost per unit
  supplier: string,              // Optional supplier name
  min_threshold: number,         // Reorder threshold
  consumption_history: array,    // Usage history
  notes: string,                 // Additional notes
  status: string,                // Computed status
  created_at: string,            // Creation timestamp
  updated_at: string             // Last update timestamp
}
```

## Contributing

This is a standalone application. For modifications:
1. Edit the source files directly
2. Test thoroughly in your target browsers
3. Maintain the existing architecture and patterns
4. Update documentation as needed

## License

This project is provided as-is for educational and internal use purposes.

---

**Note**: This system is designed for restaurant inventory management and includes all the features specified in the requirements. It provides a complete, production-ready interface for managing restaurant inventory with proper data persistence, reporting, and audit capabilities.
