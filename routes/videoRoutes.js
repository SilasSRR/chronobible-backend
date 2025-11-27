const express = require('express');
const router = express.Router();

const {
  createVideo,
  getVideos,
  getVideosByDay,
  getVideoById,
  updateVideo,
  deleteVideo
} = require('../controllers/videoController');

// Assuming these exist:
const { protect, admin } = require('../middleware/auth');

// Public routes
router.get('/', getVideos);
router.get('/by-day', getVideosByDay);
router.get('/:id', getVideoById);

// Admin routes
router.post('/', protect, admin, createVideo);
router.put('/:id', protect, admin, updateVideo);
router.delete('/:id', protect, admin, deleteVideo);

module.exports = router;
