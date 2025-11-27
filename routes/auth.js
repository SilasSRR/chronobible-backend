// routes/auth.js
const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Progress = require('../models/Progress');
const { authenticate } = require('../middleware/auth');

// NEW:
const { OAuth2Client } = require('google-auth-library');
const crypto = require('crypto');

const router = express.Router();

// NEW: Google OAuth client
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Helper to generate JWT
const generateToken = (user) => {
  return jwt.sign(
    {
      userId: user._id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: '30d' }
  );
};

// @route   POST /api/auth/register
// @desc    Register new user
// @access  Public
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Validation
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email, and password',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters',
      });
    }

    // Check if user exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email',
      });
    }

    // Create user (password will be hashed by pre-save hook)
    const user = new User({
      name,
      email,
      password,
      // role: 'user', // default from schema
    });

    await user.save();

    // Create empty progress for user
    const progress = new Progress({
      userId: user._id,
      completedDays: [],
    });

    await progress.save();

    // Generate JWT token
    const token = generateToken(user);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during registration',
    });
  }
});

// @route   POST /api/auth/login
// @desc    Login user
// @access  Public
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password',
      });
    }

    // Check if user exists
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Generate JWT token
    const token = generateToken(user);

    // Update last sync
    user.lastSync = Date.now();
    await user.save();

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during login',
    });
  }
});


// @route   POST /api/auth/google
// @desc    Login / Register via Google ID token
// @access  Public
router.post('/google', async (req, res) => {
  try {
    console.log(">>> /api/auth/google req.body:", req.body);
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: 'idToken is required',
      });
    }

    // 1) Verify idToken with Google
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const { sub: googleId, email, name, picture } = payload;

    if (!googleId) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Google token (no sub)',
      });
    }

    // 2) Find existing user by googleId or email
    let user = await User.findOne({ googleId });

    if (!user && email) {
      user = await User.findOne({ email });
    }

    let isNewUser = false;

    // 3) Create user if not exists
    if (!user) {
      isNewUser = true;

      // Generate a random password (user won't use it, but it's required by schema)
      const randomPassword = crypto.randomBytes(16).toString('hex');

      user = new User({
        name: name || 'Google User',
        email: email || `${googleId}@no-email.google`,
        password: randomPassword,
        authProvider: 'google',
        googleId,
        avatar: picture || null,
        // role: 'user' // default
      });

      await user.save();

      // Create empty progress for new user (same as normal register)
      const progress = new Progress({
        userId: user._id,
        completedDays: [],
      });
      await progress.save();
    } else {
      // 4) Update provider data if needed
      let shouldSave = false;

      if (!user.googleId) {
        user.googleId = googleId;
        shouldSave = true;
      }

      if (user.authProvider !== 'google') {
        user.authProvider = 'google';
        shouldSave = true;
      }

      if (picture && user.avatar !== picture) {
        user.avatar = picture;
        shouldSave = true;
      }

      if (shouldSave) {
        await user.save();
      }
    }

    // 5) Update lastSync for login
    user.lastSync = Date.now();
    await user.save();

    // 6) Generate JWT (same as normal login)
    const token = generateToken(user);

    // 7) Respond with same shape as /login
    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        role: user.role,
      },
      isNewUser,
    });
  } catch (error) {
    console.error('Google login error:', error);
    return res.status(401).json({
      success: false,
      message: 'Google login failed',
    });
  }
});


// @route   GET /api/auth/verify
// @desc    Verify token and get user
// @access  Private
router.get('/verify', authenticate, async (req, res) => {
  try {
    const user = req.user; // from authenticate middleware

    res.json({
      success: true,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Verify error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during verify',
    });
  }
});

module.exports = router;
