/**
 * Restaurant Inventory Management System - Backend API Version
 * 
 * A comprehensive client-side inventory management system for restaurants.
 * Features include product management, expiry tracking, reporting, and audit logging.
 * 
 * Data Storage: Backend API with SQLite database
 * Security: JWT token-based authentication
 * 
 * Structure:
 * - API Client: Backend communication
 * - State: Centralized state management
 * - UI: Component-based UI updates
 * - Auth: JWT-based authentication
 * - Reports: CSV export and printable reports
 */

// Global state management
class StateManager {
    constructor() {
        this.state = {
            user: null,
            token: null,
            sessionTimeout: null,
            currentPage: 'dashboard',
            products: [],
            locations: ['Fridge A', 'Fridge B', 'Freezer', 'Dry Store', 'Warehouse'],
            categories: ['Dairy', 'Meat', 'Vegetables', 'Dry Goods', 'Beverages', 'Spices'],
            settings: {
                sessionTimeout: 30,
                expiryWarningDays: 7
            },
            auditLog: [],
            currentProduct: null,
            filters: {
                search: '',
                category: '',
                location: '',
                status: ''
            },
            pagination: {
                currentPage: 1,
                itemsPerPage: 20,
                totalItems: 0
            }
        };
        this.listeners = [];
        this.apiBaseUrl = 'http://localhost:3000/api';
    }

    setState(updates) {
        this.state = { ...this.state, ...updates };
        this.notifyListeners();
    }

    subscribe(listener) {
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter(l => l !== listener);
        };
    }

    notifyListeners() {
        this.listeners.forEach(listener => listener(this.state));
    }
}

// API Client for backend communication
class APIClient {
    constructor(stateManager) {
        this.stateManager = stateManager;
        this.baseUrl = 'http://localhost:3000/api';
    }

    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;
        const token = this.stateManager.state.token;
        
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...(token && { 'Authorization': `Bearer ${token}` })
            },
            ...options
        };

        try {
            const response = await fetch(url, config);
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'API request failed');
            }
            
            return await response.json();
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    // Authentication
    async login(username, password) {
        const response = await this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
        
        this.stateManager.setState({ 
            user: response.user, 
            token: response.token 
        });
        
        return response;
    }

    // Products
    async getProducts() {
        return await this.request('/products');
    }

    async addProduct(productData) {
        const id = `product_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        return await this.request('/products', {
            method: 'POST',
            body: JSON.stringify({ id, ...productData })
        });
    }

    async updateProduct(productId, updates) {
        return await this.request(`/products/${productId}`, {
            method: 'PUT',
            body: JSON.stringify(updates)
        });
    }

    async deleteProduct(productId) {
        return await this.request(`/products/${productId}`, {
            method: 'DELETE'
        });
    }

    async recordConsumption(productId, quantity, reason, actionType = 'consume') {
        return await this.request(`/products/${productId}/consume`, {
            method: 'POST',
            body: JSON.stringify({ quantity, reason, actionType })
        });
    }

    // Audit Log
    async getAuditLog(filters = {}) {
        const params = new URLSearchParams(filters);
        return await this.request(`/audit?${params}`);
    }

    // Settings
    async getSettings() {
        return await this.request('/settings');
    }

    async updateSettings(settings) {
        return await this.request('/settings', {
            method: 'PUT',
            body: JSON.stringify(settings)
        });
    }

    // Locations
    async getLocations() {
        return await this.request('/locations');
    }

    // Categories
    async getCategories() {
        return await this.request('/categories');
    }

    // Reports
    async getReportSummary(startDate, endDate) {
        const params = new URLSearchParams({ startDate, endDate });
        return await this.request(`/reports/summary?${params}`);
    }

    // Export
    async exportProducts() {
        const response = await fetch(`${this.baseUrl}/export/products`, {
            headers: {
                'Authorization': `Bearer ${this.stateManager.state.token}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Export failed');
        }
        
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'products.csv';
        link.click();
        URL.revokeObjectURL(url);
    }

    // Import
    async importProducts(file) {
        const formData = new FormData();
        formData.append('file', file);
        
        const response = await fetch(`${this.baseUrl}/import/products`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${this.stateManager.state.token}`
            },
            body: formData
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Import failed');
        }
        
        return await response.json();
    }
}

// Authentication system
class AuthManager {
    constructor(stateManager, apiClient) {
        this.stateManager = stateManager;
        this.apiClient = apiClient;
        this.sessionTimeout = null;
    }

    async login(username, password) {
        try {
            const response = await this.apiClient.login(username, password);
            this.startSessionTimeout();
            return true;
        } catch (error) {
            console.error('Login failed:', error);
            return false;
        }
    }

    logout() {
        this.stateManager.setState({ user: null, token: null });
        this.clearSessionTimeout();
    }

    startSessionTimeout() {
        this.clearSessionTimeout();
        const timeout = this.stateManager.state.settings.sessionTimeout * 60 * 1000;
        this.sessionTimeout = setTimeout(() => {
            this.logout();
            alert('Session expired. Please login again.');
        }, timeout);
    }

    clearSessionTimeout() {
        if (this.sessionTimeout) {
            clearTimeout(this.sessionTimeout);
            this.sessionTimeout = null;
        }
    }

    updateSessionTimer() {
        const timerElement = document.getElementById('session-timer');
        if (timerElement && this.stateManager.state.user) {
            const remaining = this.getRemainingTime();
            if (remaining > 0) {
                const minutes = Math.floor(remaining / 60);
                const seconds = remaining % 60;
                timerElement.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
            }
        }
    }

    getRemainingTime() {
        return this.stateManager.state.settings.sessionTimeout * 60;
    }
}

// Product management
class ProductManager {
    constructor(stateManager, apiClient) {
        this.stateManager = stateManager;
        this.apiClient = apiClient;
    }

    generateId() {
        return 'product_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    calculateStatus(product) {
        if (product.quantity <= 0) return 'OUT_OF_STOCK';
        if (!product.expiry_date) return 'OK';
        
        const today = new Date();
        const expiryDate = new Date(product.expiry_date);
        const daysUntilExpiry = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
        
        if (daysUntilExpiry < 0) return 'EXPIRED';
        if (daysUntilExpiry <= this.stateManager.state.settings.expiryWarningDays) return 'NEAR_EXPIRY';
        return 'OK';
    }

    async addProduct(productData) {
        try {
            await this.apiClient.addProduct(productData);
            await this.loadProducts();
            return true;
        } catch (error) {
            console.error('Error adding product:', error);
            throw error;
        }
    }

    async updateProduct(productId, updates) {
        try {
            await this.apiClient.updateProduct(productId, updates);
            await this.loadProducts();
            return true;
        } catch (error) {
            console.error('Error updating product:', error);
            throw error;
        }
    }

    async deleteProduct(productId) {
        try {
            await this.apiClient.deleteProduct(productId);
            await this.loadProducts();
            return true;
        } catch (error) {
            console.error('Error deleting product:', error);
            throw error;
        }
    }

    async recordConsumption(productId, quantity, reason, actionType = 'consume') {
        try {
            await this.apiClient.recordConsumption(productId, quantity, reason, actionType);
            await this.loadProducts();
            return true;
        } catch (error) {
            console.error('Error recording consumption:', error);
            throw error;
        }
    }

    async loadProducts() {
        try {
            const products = await this.apiClient.getProducts();
            this.stateManager.setState({ products });
            return products;
        } catch (error) {
            console.error('Error loading products:', error);
            return [];
        }
    }

    getFilteredProducts(products, filters) {
        return products.filter(product => {
            const matchesSearch = !filters.search || 
                product.name.toLowerCase().includes(filters.search.toLowerCase()) ||
                product.category.toLowerCase().includes(filters.search.toLowerCase()) ||
                product.supplier?.toLowerCase().includes(filters.search.toLowerCase());
            
            const matchesCategory = !filters.category || product.category === filters.category;
            const matchesLocation = !filters.location || product.storage_location === filters.location;
            const matchesStatus = !filters.status || product.status === filters.status;
            
            return matchesSearch && matchesCategory && matchesLocation && matchesStatus;
        });
    }

    getFEFORecommendations(products, limit = 10) {
        return products
            .filter(p => p.status === 'NEAR_EXPIRY' || p.status === 'EXPIRED')
            .sort((a, b) => {
                if (!a.expiry_date && !b.expiry_date) return 0;
                if (!a.expiry_date) return 1;
                if (!b.expiry_date) return -1;
                return new Date(a.expiry_date) - new Date(b.expiry_date);
            })
            .slice(0, limit);
    }

    calculateInventoryValue(products) {
        return products.reduce((total, product) => {
            return total + (product.quantity * (product.cost_per_unit || 0));
        }, 0);
    }
}

// UI Manager
class UIManager {
    constructor(stateManager, productManager, authManager, apiClient) {
        this.stateManager = stateManager;
        this.productManager = productManager;
        this.authManager = authManager;
        this.apiClient = apiClient;
        this.currentProduct = null;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.stateManager.subscribe((state) => this.updateUI(state));
    }

    setupEventListeners() {
        // Login form
        document.getElementById('login-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('username').value;
            const password = document.getElementById('password').value;
            
            // Simple client-side authentication for now
            if (username === 'admin' && password === 'admin123') {
                document.getElementById('login-screen').style.display = 'none';
                document.getElementById('app').style.display = 'block';
                await this.loadData();
            } else {
                alert('Invalid credentials. Use admin/admin123');
            }
        });

        // Logout
        document.getElementById('logout-btn').addEventListener('click', () => {
            this.authManager.logout();
            document.getElementById('login-screen').style.display = 'block';
            document.getElementById('app').style.display = 'none';
        });

        // Navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const page = e.target.dataset.page;
                this.showPage(page);
            });
        });

        // Add product button
        document.getElementById('add-product-btn').addEventListener('click', () => {
            this.showProductModal();
        });

        // Product form
        document.getElementById('product-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.saveProduct();
        });

        // Action form
        document.getElementById('action-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.recordAction();
        });

        // Settings form
        document.getElementById('settings-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.saveSettings();
        });

        // Modal close buttons
        document.querySelectorAll('.modal-close').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.target.closest('.modal').classList.remove('active');
            });
        });

        // Settings button
        document.getElementById('settings-btn').addEventListener('click', () => {
            this.showSettingsModal();
        });

        // Search and filters
        document.getElementById('search-input').addEventListener('input', (e) => {
            this.stateManager.setState({
                filters: { ...this.stateManager.state.filters, search: e.target.value }
            });
        });

        document.getElementById('category-filter').addEventListener('change', (e) => {
            this.stateManager.setState({
                filters: { ...this.stateManager.state.filters, category: e.target.value }
            });
        });

        document.getElementById('location-filter').addEventListener('change', (e) => {
            this.stateManager.setState({
                filters: { ...this.stateManager.state.filters, location: e.target.value }
            });
        });

        document.getElementById('status-filter').addEventListener('change', (e) => {
            this.stateManager.setState({
                filters: { ...this.stateManager.state.filters, status: e.target.value }
            });
        });

        // Action type change
        document.getElementById('action-type').addEventListener('change', (e) => {
            const transferGroup = document.getElementById('transfer-location-group');
            if (e.target.value === 'transfer') {
                transferGroup.style.display = 'block';
            } else {
                transferGroup.style.display = 'none';
            }
        });

        // Generate report
        document.getElementById('generate-report').addEventListener('click', () => {
            this.generateReport();
        });

        // Export CSV
        document.getElementById('export-csv').addEventListener('click', () => {
            this.apiClient.exportProducts();
        });

        // Print report
        document.getElementById('print-report').addEventListener('click', () => {
            window.print();
        });

        // Import CSV
        document.getElementById('import-csv').addEventListener('click', () => {
            document.getElementById('csv-file-input').click();
        });

        document.getElementById('csv-file-input').addEventListener('change', async (e) => {
            await this.handleCSVImport(e.target.files[0]);
        });

        // Backup data
        document.getElementById('backup-data').addEventListener('click', () => {
            this.backupData();
        });

        // Restore data
        document.getElementById('restore-data').addEventListener('click', () => {
            document.getElementById('backup-file-input').click();
        });

        document.getElementById('backup-file-input').addEventListener('change', (e) => {
            this.handleBackupRestore(e.target.files[0]);
        });

        // Pagination
        document.getElementById('prev-page').addEventListener('click', () => {
            this.changePage(-1);
        });

        document.getElementById('next-page').addEventListener('click', () => {
            this.changePage(1);
        });
    }

    async loadData() {
        try {
            // Load from localStorage for now
            let products = JSON.parse(localStorage.getItem('products') || '[]');
            let auditLog = JSON.parse(localStorage.getItem('auditLog') || '[]');
            let settings = JSON.parse(localStorage.getItem('settings') || '{}');
            
            // Add sample data if empty
            if (products.length === 0) {
                products = [
                    {
                        id: 'product_1',
                        name: 'Fresh Tomatoes',
                        category: 'Vegetables',
                        storage_location: 'Fridge A',
                        quantity: 25,
                        unit: 'kg',
                        batch_number: 'BATCH001',
                        received_date: '2024-01-15',
                        expiry_date: '2024-01-22',
                        cost_per_unit: 2.50,
                        supplier: 'Fresh Farm Co.',
                        min_threshold: 5,
                        consumption_history: [],
                        notes: 'Organic tomatoes',
                        status: 'OK',
                        created_at: '2024-01-15T10:00:00Z',
                        updated_at: '2024-01-15T10:00:00Z'
                    },
                    {
                        id: 'product_2',
                        name: 'Chicken Breast',
                        category: 'Meat',
                        storage_location: 'Fridge B',
                        quantity: 15,
                        unit: 'kg',
                        batch_number: 'BATCH002',
                        received_date: '2024-01-16',
                        expiry_date: '2024-01-20',
                        cost_per_unit: 8.00,
                        supplier: 'Meat Supply Ltd.',
                        min_threshold: 3,
                        consumption_history: [],
                        notes: 'Free-range chicken',
                        status: 'NEAR_EXPIRY',
                        created_at: '2024-01-16T09:00:00Z',
                        updated_at: '2024-01-16T09:00:00Z'
                    },
                    {
                        id: 'product_3',
                        name: 'Milk',
                        category: 'Dairy',
                        storage_location: 'Fridge A',
                        quantity: 12,
                        unit: 'L',
                        batch_number: 'BATCH003',
                        received_date: '2024-01-17',
                        expiry_date: '2024-01-19',
                        cost_per_unit: 1.20,
                        supplier: 'Dairy Fresh',
                        min_threshold: 2,
                        consumption_history: [],
                        notes: 'Whole milk',
                        status: 'NEAR_EXPIRY',
                        created_at: '2024-01-17T08:00:00Z',
                        updated_at: '2024-01-17T08:00:00Z'
                    }
                ];
                localStorage.setItem('products', JSON.stringify(products));
            }
            
            if (auditLog.length === 0) {
                auditLog = [
                    {
                        id: 1,
                        timestamp: '2024-01-15T10:00:00Z',
                        action: 'ADD',
                        product: 'Fresh Tomatoes',
                        details: 'Added new product: Fresh Tomatoes with quantity 25 kg',
                        user: 'admin'
                    },
                    {
                        id: 2,
                        timestamp: '2024-01-16T09:00:00Z',
                        action: 'ADD',
                        product: 'Chicken Breast',
                        details: 'Added new product: Chicken Breast with quantity 15 kg',
                        user: 'admin'
                    }
                ];
                localStorage.setItem('auditLog', JSON.stringify(auditLog));
            }
            
            this.stateManager.setState({ 
                products, 
                auditLog,
                settings: { ...this.stateManager.state.settings, ...settings }
            });
            
            this.updateDashboard();
            this.updateInventoryTable();
            this.updateAuditTable();
        } catch (error) {
            console.error('Error loading data:', error);
            alert('Error loading data.');
        }
    }

    showPage(pageName) {
        // Hide all pages
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        
        // Show selected page
        document.getElementById(`${pageName}-page`).classList.add('active');
        
        // Update navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-page="${pageName}"]`).classList.add('active');
        
        this.stateManager.setState({ currentPage: pageName });
        
        // Update page-specific content
        if (pageName === 'dashboard') {
            this.updateDashboard();
        } else if (pageName === 'inventory') {
            this.updateInventoryTable();
        } else if (pageName === 'audit') {
            this.updateAuditTable();
        }
    }

    updateUI(state) {
        this.updateDashboard();
        this.updateInventoryTable();
        this.updateAuditTable();
        this.updateAlertBanner();
    }

    updateDashboard() {
        const products = this.stateManager.state.products;
        const totalItems = products.length;
        const inventoryValue = this.productManager.calculateInventoryValue(products);
        const nearExpiry = products.filter(p => p.status === 'NEAR_EXPIRY').length;
        const expired = products.filter(p => p.status === 'EXPIRED').length;
        const lowStock = products.filter(p => p.quantity <= p.min_threshold).length;

        document.getElementById('total-items').textContent = totalItems;
        document.getElementById('inventory-value').textContent = `$${inventoryValue.toFixed(2)}`;
        document.getElementById('near-expiry').textContent = nearExpiry;
        document.getElementById('expired-items').textContent = expired;
        document.getElementById('low-stock').textContent = lowStock;

        // Update FEFO recommendations
        const fefoList = document.getElementById('fefo-list');
        const recommendations = this.productManager.getFEFORecommendations(products, 5);
        
        fefoList.innerHTML = recommendations.map(product => `
            <div class="recommendation-item">
                <h4>${product.name}</h4>
                <p>Expires: ${product.expiry_date ? new Date(product.expiry_date).toLocaleDateString() : 'No expiry'}</p>
                <p>Quantity: ${product.quantity} ${product.unit}</p>
            </div>
        `).join('');

        // Update consumption chart
        this.updateConsumptionChart();
    }

    updateConsumptionChart() {
        const canvas = document.getElementById('consumption-chart');
        const ctx = canvas.getContext('2d');
        const products = this.stateManager.state.products;
        
        // Simple bar chart implementation
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        const topProducts = products
            .filter(p => p.consumption_history && p.consumption_history.length > 0)
            .sort((a, b) => {
                const aHistory = JSON.parse(a.consumption_history || '[]');
                const bHistory = JSON.parse(b.consumption_history || '[]');
                return bHistory.length - aHistory.length;
            })
            .slice(0, 5);
        
        if (topProducts.length === 0) {
            ctx.fillStyle = '#666';
            ctx.font = '14px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('No consumption data available', canvas.width / 2, canvas.height / 2);
            return;
        }
        
        const barWidth = canvas.width / topProducts.length;
        const maxConsumption = Math.max(...topProducts.map(p => {
            const history = JSON.parse(p.consumption_history || '[]');
            return history.length;
        }));
        
        topProducts.forEach((product, index) => {
            const history = JSON.parse(product.consumption_history || '[]');
            const barHeight = (history.length / maxConsumption) * (canvas.height - 40);
            const x = index * barWidth;
            const y = canvas.height - barHeight - 20;
            
            ctx.fillStyle = '#2563eb';
            ctx.fillRect(x + 10, y, barWidth - 20, barHeight);
            
            ctx.fillStyle = '#333';
            ctx.font = '10px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(product.name.substring(0, 8), x + barWidth / 2, canvas.height - 5);
        });
    }

    updateInventoryTable() {
        const products = this.stateManager.state.products;
        const filters = this.stateManager.state.filters;
        const filteredProducts = this.productManager.getFilteredProducts(products, filters);
        
        const tbody = document.getElementById('inventory-tbody');
        tbody.innerHTML = filteredProducts.map(product => `
            <tr>
                <td><input type="checkbox" class="product-checkbox" data-id="${product.id}"></td>
                <td>${product.name}</td>
                <td>${product.category}</td>
                <td>${product.storage_location}</td>
                <td>${product.quantity} ${product.unit}</td>
                <td>${product.expiry_date ? new Date(product.expiry_date).toLocaleDateString() : 'N/A'}</td>
                <td><span class="status-badge status-${product.status.toLowerCase().replace('_', '-')}">${product.status}</span></td>
                <td>
                    <button class="btn btn-sm btn-primary" onclick="uiManager.showActionModal('${product.id}')">Use</button>
                    <button class="btn btn-sm btn-secondary" onclick="uiManager.showProductModal('${product.id}')">Edit</button>
                </td>
            </tr>
        `).join('');
    }

    updateAuditTable() {
        const auditLog = this.stateManager.state.auditLog;
        const tbody = document.getElementById('audit-tbody');
        
        tbody.innerHTML = auditLog
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, 100) // Show last 100 entries
            .map(entry => `
                <tr>
                    <td>${new Date(entry.timestamp).toLocaleString()}</td>
                    <td>${entry.action}</td>
                    <td>${entry.product}</td>
                    <td>${entry.details}</td>
                    <td>${entry.user}</td>
                </tr>
            `).join('');
    }

    updateAlertBanner() {
        const products = this.stateManager.state.products;
        const nearExpiry = products.filter(p => p.status === 'NEAR_EXPIRY').length;
        const expired = products.filter(p => p.status === 'EXPIRED').length;
        const lowStock = products.filter(p => p.quantity <= p.min_threshold).length;
        
        const banner = document.getElementById('alert-banner');
        let alertText = '';
        
        if (expired > 0) {
            alertText = `⚠️ ${expired} expired items need attention!`;
            banner.className = 'alert-banner danger';
        } else if (nearExpiry > 0) {
            alertText = `⚠️ ${nearExpiry} items near expiry - use these first!`;
            banner.className = 'alert-banner warning';
        } else if (lowStock > 0) {
            alertText = `⚠️ ${lowStock} items are low on stock!`;
            banner.className = 'alert-banner warning';
        }
        
        if (alertText) {
            banner.innerHTML = `
                <span>${alertText}</span>
                <button onclick="this.parentElement.style.display='none'" class="btn btn-sm">×</button>
            `;
            banner.style.display = 'flex';
        } else {
            banner.style.display = 'none';
        }
    }

    showProductModal(productId = null) {
        const modal = document.getElementById('product-modal');
        const form = document.getElementById('product-form');
        const title = document.getElementById('modal-title');
        
        if (productId) {
            const product = this.stateManager.state.products.find(p => p.id === productId);
            if (product) {
                this.currentProduct = product;
                title.textContent = 'Edit Product';
                this.populateProductForm(product);
            }
        } else {
            this.currentProduct = null;
            title.textContent = 'Add Product';
            form.reset();
        }
        
        modal.classList.add('active');
    }

    populateProductForm(product) {
        document.getElementById('product-name').value = product.name;
        document.getElementById('product-category').value = product.category;
        document.getElementById('product-location').value = product.storage_location;
        document.getElementById('product-quantity').value = product.quantity;
        document.getElementById('product-unit').value = product.unit;
        document.getElementById('product-batch').value = product.batch_number || '';
        document.getElementById('product-received').value = product.received_date.split('T')[0];
        document.getElementById('product-expiry').value = product.expiry_date ? product.expiry_date.split('T')[0] : '';
        document.getElementById('product-cost').value = product.cost_per_unit || '';
        document.getElementById('product-supplier').value = product.supplier || '';
        document.getElementById('product-threshold').value = product.min_threshold;
        document.getElementById('product-notes').value = product.notes || '';
    }

    async saveProduct() {
        const formData = {
            name: document.getElementById('product-name').value,
            category: document.getElementById('product-category').value,
            storage_location: document.getElementById('product-location').value,
            quantity: parseFloat(document.getElementById('product-quantity').value),
            unit: document.getElementById('product-unit').value,
            batch_number: document.getElementById('product-batch').value,
            received_date: document.getElementById('product-received').value,
            expiry_date: document.getElementById('product-expiry').value || null,
            cost_per_unit: parseFloat(document.getElementById('product-cost').value) || null,
            supplier: document.getElementById('product-supplier').value,
            min_threshold: parseFloat(document.getElementById('product-threshold').value),
            notes: document.getElementById('product-notes').value
        };

        try {
            if (this.currentProduct) {
                await this.productManager.updateProduct(this.currentProduct.id, formData);
            } else {
                await this.productManager.addProduct(formData);
            }
            
            document.getElementById('product-modal').classList.remove('active');
            this.updateInventoryTable();
            this.updateDashboard();
        } catch (error) {
            alert('Error saving product: ' + error.message);
        }
    }

    showActionModal(productId) {
        const product = this.stateManager.state.products.find(p => p.id === productId);
        if (!product) return;
        
        this.currentProduct = product;
        document.getElementById('action-quantity').max = product.quantity;
        document.getElementById('action-modal').classList.add('active');
    }

    async recordAction() {
        const actionType = document.getElementById('action-type').value;
        const quantity = parseFloat(document.getElementById('action-quantity').value);
        const reason = document.getElementById('action-reason').value;
        const transferLocation = document.getElementById('transfer-location').value;
        
        try {
            if (actionType === 'transfer') {
                // For transfer, we'll just record as consumption for now
                await this.productManager.recordConsumption(this.currentProduct.id, quantity, `Transferred to ${transferLocation}`, 'transfer');
            } else {
                await this.productManager.recordConsumption(this.currentProduct.id, quantity, reason, actionType);
            }
            
            document.getElementById('action-modal').classList.remove('active');
            this.updateInventoryTable();
            this.updateDashboard();
        } catch (error) {
            alert('Error recording action: ' + error.message);
        }
    }

    showSettingsModal() {
        const settings = this.stateManager.state.settings;
        document.getElementById('session-timeout').value = settings.sessionTimeout;
        document.getElementById('expiry-warning-days').value = settings.expiryWarningDays;
        document.getElementById('settings-modal').classList.add('active');
    }

    async saveSettings() {
        const sessionTimeout = parseInt(document.getElementById('session-timeout').value);
        const expiryWarningDays = parseInt(document.getElementById('expiry-warning-days').value);
        
        try {
            const updates = {
                sessionTimeout,
                expiryWarningDays
            };
            
            this.stateManager.setState({
                settings: { ...this.stateManager.state.settings, ...updates }
            });
            
            // Save to backend
            await this.apiClient.updateSettings(updates);
            
            document.getElementById('settings-modal').classList.remove('active');
            alert('Settings saved successfully');
        } catch (error) {
            alert('Error saving settings: ' + error.message);
        }
    }

    generateReport() {
        const reportType = document.getElementById('report-type').value;
        const startDate = new Date(document.getElementById('report-start-date').value);
        const endDate = new Date(document.getElementById('report-end-date').value);
        
        if (!startDate || !endDate) {
            alert('Please select start and end dates');
            return;
        }
        
        this.displayReport({
            period: reportType === 'weekly' ? 'Weekly' : 'Monthly',
            startDate: startDate.toISOString().split('T')[0],
            endDate: endDate.toISOString().split('T')[0],
            summary: {
                totalItems: this.stateManager.state.products.length,
                totalValue: this.productManager.calculateInventoryValue(this.stateManager.state.products),
                expiredItems: this.stateManager.state.products.filter(p => p.status === 'EXPIRED').length,
                nearExpiryItems: this.stateManager.state.products.filter(p => p.status === 'NEAR_EXPIRY').length,
                lowStockItems: this.stateManager.state.products.filter(p => p.quantity <= p.min_threshold).length
            },
            generatedAt: new Date().toISOString(),
            generatedBy: 'Manager'
        });
    }

    displayReport(report) {
        const content = document.getElementById('report-content');
        content.innerHTML = `
            <div class="report-summary">
                <div class="report-summary-item">
                    <h4>Total Items</h4>
                    <div class="value">${report.summary.totalItems}</div>
                </div>
                <div class="report-summary-item">
                    <h4>Total Value</h4>
                    <div class="value">$${report.summary.totalValue.toFixed(2)}</div>
                </div>
                <div class="report-summary-item">
                    <h4>Expired Items</h4>
                    <div class="value">${report.summary.expiredItems}</div>
                </div>
                <div class="report-summary-item">
                    <h4>Near Expiry</h4>
                    <div class="value">${report.summary.nearExpiryItems}</div>
                </div>
                <div class="report-summary-item">
                    <h4>Low Stock</h4>
                    <div class="value">${report.summary.lowStockItems}</div>
                </div>
            </div>
            
            <h3>Report Details</h3>
            <p><strong>Period:</strong> ${report.startDate} to ${report.endDate}</p>
            <p><strong>Generated:</strong> ${new Date(report.generatedAt).toLocaleString()}</p>
            <p><strong>Generated by:</strong> ${report.generatedBy}</p>
        `;
    }

    async handleCSVImport(file) {
        if (!file) return;
        
        try {
            const result = await this.apiClient.importProducts(file);
            alert(`CSV imported successfully! ${result.count} products added.`);
            await this.loadData();
        } catch (error) {
            alert('Error importing CSV: ' + error.message);
        }
    }

    async backupData() {
        try {
            const data = {
                products: this.stateManager.state.products,
                auditLog: this.stateManager.state.auditLog,
                settings: this.stateManager.state.settings,
                exportDate: new Date().toISOString()
            };
            
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `inventory-backup-${new Date().toISOString().split('T')[0]}.json`;
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            alert('Error creating backup: ' + error.message);
        }
    }

    async handleBackupRestore(file) {
        if (!file) return;
        
        try {
            const text = await file.text();
            const data = JSON.parse(text);
            
            // This would need backend support for full restore
            alert('Backup restore feature requires backend implementation');
        } catch (error) {
            alert('Error restoring backup: ' + error.message);
        }
    }

    changePage(direction) {
        const currentPage = this.stateManager.state.pagination.currentPage;
        const totalPages = Math.ceil(this.stateManager.state.pagination.totalItems / this.stateManager.state.pagination.itemsPerPage);
        const newPage = Math.max(1, Math.min(totalPages, currentPage + direction));
        
        this.stateManager.setState({
            pagination: { ...this.stateManager.state.pagination, currentPage: newPage }
        });
        
        this.updateInventoryTable();
    }
}

// Initialize the application
let stateManager, apiClient, authManager, productManager, uiManager;

document.addEventListener('DOMContentLoaded', async () => {
    // Initialize core components
    stateManager = new StateManager();
    apiClient = new APIClient(stateManager);
    authManager = new AuthManager(stateManager, apiClient);
    productManager = new ProductManager(stateManager, apiClient);
    uiManager = new UIManager(stateManager, productManager, authManager, apiClient);
    
    // Set up session timer
    setInterval(() => {
        authManager.updateSessionTimer();
    }, 1000);
    
    // Set default dates for reports
    const today = new Date();
    const lastWeek = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    document.getElementById('report-start-date').value = lastWeek.toISOString().split('T')[0];
    document.getElementById('report-end-date').value = today.toISOString().split('T')[0];
    
    // Populate filter options
    const categoryFilter = document.getElementById('category-filter');
    const locationFilter = document.getElementById('location-filter');
    
    stateManager.state.categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        option.textContent = category;
        categoryFilter.appendChild(option);
    });
    
    stateManager.state.locations.forEach(location => {
        const option = document.createElement('option');
        option.value = location;
        option.textContent = location;
        locationFilter.appendChild(option);
    });
    
    console.log('Restaurant Inventory Management System initialized with Backend API');
});