const express   = require('express');
const mongoose  = require('mongoose');
const cors      = require('cors');
const helmet    = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
require('dotenv').config();

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(compression()); // gzip all responses — cuts payload size 60-80%
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: true }));

// General API limiter — generous enough for an admin-heavy SPA that fires many
// dashboard/report requests on every page load (previously 300/15min caused
// constant 429 "Too Many Requests" errors across attendance, leave, payroll,
// employees, reports, recruitment, organization, etc.)
const limiter     = rateLimit({ windowMs: 15 * 60 * 1000, max: 3000, standardHeaders: true, legacyHeaders: false });
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 50,   standardHeaders: true, legacyHeaders: false });
app.use('/api/', limiter);
app.use('/api/auth/login',    authLimiter);
app.use('/api/auth/register', authLimiter);

app.use('/api/auth',          require('./routes/auth'));
app.use('/api/employees',     require('./routes/employees'));
app.use('/api/attendance',    require('./routes/attendance'));
app.use('/api/leave',         require('./routes/leave'));
app.use('/api/payroll',       require('./routes/payroll'));
app.use('/api/announcements', require('./routes/announcements'));
app.use('/api/timings',       require('./routes/timings'));
app.use('/api/reports',        require('./routes/reports'));
app.use('/api/organization',   require('./routes/organization'));
app.use('/api/recruitment',    require('./routes/recruitment'));
app.use('/api/projects',       require('./routes/projects'));
app.use('/api/separations',    require('./routes/separations'));
app.use('/api/documents',      require('./routes/documents'));
app.use('/api/chat', require('./routes/chat'));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found' }));
app.use((err, req, res, next) => res.status(500).json({ success: false, message: err.message }));

mongoose.connect(process.env.MONGO_URI, {
  maxPoolSize: 20,          // allow up to 20 concurrent connections
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
})
  .then(async () => {
    console.log('✅ MongoDB Connected');
    const Admin = require('./models/Admin');
    const exists = await Admin.findOne({ role: 'super_admin' });
    if (!exists) {
      await Admin.create({ name: 'Super Admin', email: 'superadmin@hrms.com', password: 'SuperAdmin@123', role: 'super_admin' });
      console.log('✅ Super Admin → superadmin@hrms.com / SuperAdmin@123');
    }
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => console.log(`🚀 http://localhost:${PORT}`));
  })
  .catch(err => { console.error('❌ DB:', err.message); process.exit(1); });
