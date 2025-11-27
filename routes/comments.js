// routes/comments.js
const express = require('express');
const Comment = require('../models/Comment');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// All comment routes require auth
router.use(authenticate);

/**
 * GET /api/comments/video/:testament/:day
 * Get all comments (top-level + replies) for a specific video day + testament
 */
router.get('/video/:testament/:day', async (req, res) => {
  try {
    const { testament, day } = req.params;
    const dayNumber = parseInt(day, 10);

    if (!['old', 'new'].includes(testament) || !dayNumber) {
      return res.status(400).json({
        success: false,
        message: 'Invalid testament or day',
      });
    }

    const comments = await Comment.find({
      testament,
      day: dayNumber,
    })
      .sort({ createdAt: 1 }) // oldest first
      .populate('userId', 'name email avatar') // so frontend can show user info
      .lean();

    const mapped = comments.map((c) => ({
      _id: c._id,
      text: c.text,
      testament: c.testament,
      day: c.day,
      parentId: c.parentId || null,
      createdAt: c.createdAt,
      user: c.userId
        ? {
            id: c.userId._id,
            name: c.userId.name,
            email: c.userId.email,
            avatar: c.userId.avatar || null,
          }
        : null,
      likesCount: Array.isArray(c.likedBy) ? c.likedBy.length : 0,
      likedByCurrentUser: Array.isArray(c.likedBy)
        ? c.likedBy.some((u) => String(u) === String(req.userId))
        : false,
    }));

    res.json({
      success: true,
      comments: mapped,
    });
  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching comments',
    });
  }
});

/**
 * POST /api/comments/video/:testament/:day
 * Body: { text, parentId? }
 * Create a new comment or reply
 */
router.post('/video/:testament/:day', async (req, res) => {
  try {
    const { testament, day } = req.params;
    const { text, parentId } = req.body;
    const dayNumber = parseInt(day, 10);

    if (!['old', 'new'].includes(testament) || !dayNumber) {
      return res.status(400).json({
        success: false,
        message: 'Invalid testament or day',
      });
    }

    if (!text || !text.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Comment text is required',
      });
    }

    const comment = new Comment({
      userId: req.userId,
      testament,
      day: dayNumber,
      text: text.trim(),
      parentId: parentId || null,
    });

    await comment.save();
    await comment.populate('userId', 'name email avatar');

    const mapped = {
      _id: comment._id,
      text: comment.text,
      testament: comment.testament,
      day: comment.day,
      parentId: comment.parentId || null,
      createdAt: comment.createdAt,
      user: comment.userId
        ? {
            id: comment.userId._id,
            name: comment.userId.name,
            email: comment.userId.email,
            avatar: comment.userId.avatar || null,
          }
        : null,
      likesCount: 0,
      likedByCurrentUser: false,
    };

    res.status(201).json({
      success: true,
      message: 'Comment added',
      comment: mapped,
    });
  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding comment',
    });
  }
});

/**
 * DELETE /api/comments/:id
 * Delete a comment (only owner)
 */
router.delete('/:id', async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found',
      });
    }

    if (String(comment.userId) !== String(req.userId)) {
      return res.status(403).json({
        success: false,
        message: 'Not allowed to delete this comment',
      });
    }

    // Delete the comment and its replies
    await Comment.deleteMany({
      $or: [{ _id: comment._id }, { parentId: comment._id }],
    });

    res.json({
      success: true,
      message: 'Comment deleted',
    });
  } catch (error) {
    console.error('Delete comment error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting comment',
    });
  }
});

/**
 * POST /api/comments/:id/like
 * Toggle like on a comment
 */
router.post('/:id/like', async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found',
      });
    }

    const userIdStr = String(req.userId);
    const index = comment.likedBy.findIndex(
      (u) => String(u) === userIdStr
    );

    let liked;
    if (index === -1) {
      comment.likedBy.push(req.userId);
      liked = true;
    } else {
      comment.likedBy.splice(index, 1);
      liked = false;
    }

    await comment.save();

    res.json({
      success: true,
      liked,
      likesCount: comment.likedBy.length,
    });
  } catch (error) {
    console.error('Like comment error:', error);
    res.status(500).json({
      success: false,
      message: 'Error toggling like',
    });
  }
});

module.exports = router;
