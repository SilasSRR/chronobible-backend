const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');

// Load environment variables
dotenv.config();

const app = express();

connectDB();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

console.log(
  'MONGODB_URI from env (first 80 chars):',
  process.env.MONGODB_URI ? process.env.MONGODB_URI.slice(0, 80) : 'NOT DEFINED'
);

// ------- Require routes -------
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');
const progressRoutes = require('./routes/progress');
const commentRoutes = require('./routes/comments'); // only if file exists
const avatarRoutes = require('./routes/avatar');
const adminRoutes = require('./routes/adminRoutes');
const videoRoutes = require('./routes/videoRoutes');

// Debug: log their types
console.log('authRoutes typeof:', typeof authRoutes);
console.log('userRoutes typeof:', typeof userRoutes);
console.log('progressRoutes typeof:', typeof progressRoutes);
console.log('commentRoutes typeof:', typeof commentRoutes);
console.log('avatarRoutes typeof:', typeof avatarRoutes);

// ------- Mount routes safely -------
if (typeof authRoutes === 'function') {
  app.use('/api/auth', authRoutes);
} else {
  console.error('❌ authRoutes is not a function:', authRoutes);
}

if (typeof userRoutes === 'function') {
  app.use('/api/user', userRoutes);
} else {
  console.error('❌ userRoutes is not a function:', userRoutes);
}

if (typeof progressRoutes === 'function') {
  app.use('/api/progress', progressRoutes);
} else {
  console.error('❌ progressRoutes is not a function:', progressRoutes);
}

// Only enable after comments router is ready
if (typeof commentRoutes === 'function') {
  app.use('/api/comments', commentRoutes);
} else {
  console.error('❌ commentRoutes is not a function:', commentRoutes);
}

if (typeof avatarRoutes === 'function') {
  // if avatarRoutes is a router like `router.post('/upload-avatar', ...)`
  app.use('/api/user', avatarRoutes);
} else {
  console.error('❌ avatarRoutes is not a function:', avatarRoutes);
}

app.use('/api/admin', adminRoutes);
app.use('/api/videos', videoRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server running on http://0.0.0.0:${PORT}`);
});
