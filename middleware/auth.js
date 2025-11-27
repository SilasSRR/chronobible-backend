// middleware/auth.js
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Core auth middleware: verifies JWT, loads user, sets req.user & req.userId
const authenticate = async (req, res, next) => {
  try {
    let token;

    // Expecting: Authorization: Bearer <token>
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer ')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized, token missing',
      });
    }

    // Decode token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // decoded contains: { userId, role, iat, exp }
    const user = await User.findById(decoded.userId).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found',
      });
    }

    // Attach to request
    req.user = user;
    req.userId = user._id;

    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    return res.status(401).json({
      success: false,
      message: 'Not authorized, token invalid or expired',
    });
  }
};

// Admin guard: requires authenticated user with role === 'admin'
const authorizeAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Admin access only',
    });
  }
  next();
};

// Aliases so existing code keeps working
const protect = authenticate;
const admin = authorizeAdmin;

module.exports = {
  authenticate,
  authorizeAdmin,
  protect,
  admin,
};
