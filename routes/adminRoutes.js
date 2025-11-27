// routes/adminRoutes.js
const express = require('express');
const router = express.Router();
const { authenticate, authorizeAdmin } = require('../middleware/auth');
const User = require('../models/User');
const Comment = require('../models/Comment'); // <-- add this
const Video = require('../models/videoModel'); 
 // NEW: adjust path if needed

// later: Comment, Video, etc.

// Get all users (admin)
router.get('/users', authenticate, authorizeAdmin, async (req, res) => {
  try {
    const users = await User.find().select('-password');
    res.json({
      success: true,
      users,
    });
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Delete a user (admin)
router.delete('/users/:id', authenticate, authorizeAdmin, async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'User deleted' });
  } catch (err) {
    console.error('Delete user error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Later: manage comments, videos, etc.
// router.delete('/comments/:id', authenticate, authorizeAdmin, ...)

// Get all comments (admin)
router.get('/comments', authenticate, authorizeAdmin, async (req, res) => {
  try {
    const comments = await Comment.find()
      .sort({ createdAt: -1 })
      .populate('userId', 'name email')
    // .populate('videoId', 'title day'); // adjust fields if your Video model is different

    res.json({
      success: true,
      comments,
    });
  } catch (err) {
    console.error('Get comments error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Delete a comment (admin)
router.delete('/comments/:id', authenticate, authorizeAdmin, async (req, res) => {
  try {
    await Comment.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Comment deleted' });
  } catch (err) {
    console.error('Delete comment error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get basic admin stats
router.get('/stats', authenticate, authorizeAdmin, async (req, res) => {
  try {
    const [totalUsers, totalAdmins, totalComments, totalVideos] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ role: 'admin' }),
      Comment.countDocuments({}),
      Video.countDocuments({}),
    ]);

    res.json({
      success: true,
      stats: {
        totalUsers,
        totalAdmins,
        totalComments,
        totalVideos,
      },
    });
  } catch (err) {
    console.error('Get stats error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});


// =======================
// VIDEO ADMIN ENDPOINTS
// =======================

// Get all videos (admin)
router.get('/videos', authenticate, authorizeAdmin, async (req, res) => {
  try {
    const videos = await Video.find().sort({ testament: 1, day: 1, order: 1 });

    res.json({
      success: true,
      videos,
    });
  } catch (err) {
    console.error('Get videos error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});


// Create a new video (admin)
router.post('/videos', authenticate, authorizeAdmin, async (req, res) => {
  try {
    const {
      title,
      description,
      youtubeUrl,
      youtubeId,
      testament,
      day,
      order,
      durationSeconds,
      thumbnailUrl,
      isActive,
    } = req.body;

    if (!title || !youtubeUrl || !youtubeId || !testament || !day) {
      return res.status(400).json({
        success: false,
        message: 'Required fields: title, youtubeUrl, youtubeId, testament, day',
      });
    }

    const newVideo = new Video({
      title,
      description: description || '',
      youtubeUrl,
      youtubeId,
      testament,
      day,
      order: order || 1,
      durationSeconds: durationSeconds || 0,
      thumbnailUrl: thumbnailUrl || '',
      isActive: isActive ?? true,
    });

    const saved = await newVideo.save();

    res.status(201).json({
      success: true,
      message: 'Video created',
      video: saved,
    });
  } catch (err) {
    console.error('Create video error:', err);
    if (err.code === 11000) {
      // unique index conflict
      return res.status(400).json({
        success: false,
        message: 'Duplicate (testament, day, order) combination',
      });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
});
// Delete a video (admin)
router.delete('/videos/:id', authenticate, authorizeAdmin, async (req, res) => {
  try {
    await Video.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Video deleted' });
  } catch (err) {
    console.error('Delete video error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});





module.exports = router;
