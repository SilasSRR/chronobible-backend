// routes/progress.js
const express = require('express');
const Progress = require('../models/Progress');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

/**
 * Helper: ensure Progress doc exists
 */
async function getOrCreateProgress(userId) {
  let progress = await Progress.findOne({ userId });
  if (!progress) {
    progress = new Progress({
      userId,
      completedDays: [],
      savedDays: [],
      lastViewedTestament: null,
      lastViewedDay: null,
      incompleteSession: null,
    });
    await progress.save();
  }
  return progress;
}

/**
 * GET /api/progress
 * Get user's progress (completed + saved + lastViewed + incompleteSession)
 */
router.get('/', async (req, res) => {
  try {
    const progress = await getOrCreateProgress(req.userId);

    res.json({
      success: true,
      progress: {
        completedDays: progress.completedDays,
        savedDays: progress.savedDays,
        lastViewed: {
          testament: progress.lastViewedTestament,
          day: progress.lastViewedDay,
        },
        incompleteSession: progress.incompleteSession,
        updatedAt: progress.updatedAt,
      },
    });
  } catch (error) {
    console.error('Get progress error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching progress',
    });
  }
});

/**
 * POST /api/progress/sync
 * Body: { completedDays: string[], savedDays: string[], lastViewed?, incompleteSession? }
 * Merge local device progress with server-side progress
 */
router.post('/sync', async (req, res) => {
  try {
    const {
      completedDays = [],
      savedDays = [],
      lastViewed,
      incompleteSession,
    } = req.body || {};

    if (!Array.isArray(completedDays) || !Array.isArray(savedDays)) {
      return res.status(400).json({
        success: false,
        message: 'completedDays and savedDays must be arrays',
      });
    }

    const progress = await getOrCreateProgress(req.userId);

    // Union for completedDays + savedDays
    const mergedCompleted = Array.from(
      new Set([...(progress.completedDays || []), ...completedDays])
    );
    const mergedSaved = Array.from(
      new Set([...(progress.savedDays || []), ...savedDays])
    );

    progress.completedDays = mergedCompleted;
    progress.savedDays = mergedSaved;

    // Last viewed: prefer client payload if valid, else keep existing
    if (lastViewed && lastViewed.testament && lastViewed.day) {
      progress.lastViewedTestament = lastViewed.testament;
      progress.lastViewedDay = lastViewed.day;
    }

    // Incomplete session: client can send either full object or null to clear
    if (incompleteSession === null) {
      progress.incompleteSession = null;
    } else if (
      incompleteSession &&
      incompleteSession.day &&
      incompleteSession.testament
    ) {
      progress.incompleteSession = {
        day: incompleteSession.day,
        testament: incompleteSession.testament,
        lastWatchedAt: incompleteSession.lastWatchedAt
          ? new Date(incompleteSession.lastWatchedAt)
          : new Date(),
      };
    }

    await progress.save();

    res.json({
      success: true,
      message: 'Progress synced successfully',
      progress: {
        completedDays: progress.completedDays,
        savedDays: progress.savedDays,
        lastViewed: {
          testament: progress.lastViewedTestament,
          day: progress.lastViewedDay,
        },
        incompleteSession: progress.incompleteSession,
        updatedAt: progress.updatedAt,
      },
    });
  } catch (error) {
    console.error('Sync progress error:', error);
    res.status(500).json({
      success: false,
      message: 'Error syncing progress',
    });
  }
});

/**
 * POST /api/progress/mark-complete
 * Body: { completionKey: "old_1" }
 */
router.post('/mark-complete', async (req, res) => {
  try {
    const { completionKey } = req.body;

    if (!completionKey || !completionKey.includes('_')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid completion key format',
      });
    }

    const [testament, dayStr] = completionKey.split('_');
    const day = parseInt(dayStr, 10);

    const progress = await getOrCreateProgress(req.userId);

    if (!progress.completedDays.includes(completionKey)) {
      progress.completedDays.push(completionKey);
    }

    // Optionally update lastViewed on completion
    if (!Number.isNaN(day)) {
      progress.lastViewedTestament = testament;
      progress.lastViewedDay = day;
    }

    await progress.save();

    res.json({
      success: true,
      message: 'Day marked as complete',
      completedDays: progress.completedDays,
    });
  } catch (error) {
    console.error('Mark complete error:', error);
    res.status(500).json({
      success: false,
      message: 'Error marking day as complete',
    });
  }
});

/**
 * POST /api/progress/mark-incomplete
 * Body: { completionKey }
 */
router.post('/mark-incomplete', async (req, res) => {
  try {
    const { completionKey } = req.body;

    if (!completionKey) {
      return res.status(400).json({
        success: false,
        message: 'Completion key required',
      });
    }

    const progress = await getOrCreateProgress(req.userId);

    progress.completedDays = progress.completedDays.filter(
      (key) => key !== completionKey
    );

    await progress.save();

    res.json({
      success: true,
      message: 'Day marked as incomplete',
      completedDays: progress.completedDays,
    });
  } catch (error) {
    console.error('Mark incomplete error:', error);
    res.status(500).json({
      success: false,
      message: 'Error marking day as incomplete',
    });
  }
});

/**
 * POST /api/progress/save
 * Body: { completionKey }   // e.g. "old_5"
 */
router.post('/save', async (req, res) => {
  try {
    const { completionKey } = req.body;

    if (!completionKey || !completionKey.includes('_')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid completion key format',
      });
    }

    const progress = await getOrCreateProgress(req.userId);

    if (!progress.savedDays.includes(completionKey)) {
      progress.savedDays.push(completionKey);
    }

    await progress.save();

    res.json({
      success: true,
      message: 'Day saved',
      savedDays: progress.savedDays,
    });
  } catch (error) {
    console.error('Save day error:', error);
    res.status(500).json({
      success: false,
      message: 'Error saving day',
    });
  }
});

/**
 * POST /api/progress/unsave
 * Body: { completionKey }
 */
router.post('/unsave', async (req, res) => {
  try {
    const { completionKey } = req.body;

    if (!completionKey) {
      return res.status(400).json({
        success: false,
        message: 'Completion key required',
      });
    }

    const progress = await getOrCreateProgress(req.userId);

    progress.savedDays = progress.savedDays.filter(
      (key) => key !== completionKey
    );

    await progress.save();

    res.json({
      success: true,
      message: 'Day unsaved',
      savedDays: progress.savedDays,
    });
  } catch (error) {
    console.error('Unsave day error:', error);
    res.status(500).json({
      success: false,
      message: 'Error unsaving day',
    });
  }
});

/**
 * POST /api/progress/last-viewed
 * Body: { testament, day }
 */
router.post('/last-viewed', async (req, res) => {
  try {
    const { testament, day } = req.body;

    if (!testament || !day) {
      return res.status(400).json({
        success: false,
        message: 'Testament and day required',
      });
    }

    const progress = await getOrCreateProgress(req.userId);

    progress.lastViewedTestament = testament;
    progress.lastViewedDay = day;

    await progress.save();

    res.json({
      success: true,
      message: 'Last viewed updated',
      lastViewed: {
        testament: progress.lastViewedTestament,
        day: progress.lastViewedDay,
      },
    });
  } catch (error) {
    console.error('Update last viewed error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating last viewed',
    });
  }
});

/**
 * POST /api/progress/incomplete-session
 * Body: { incompleteSession } or { incompleteSession: null } to clear
 * incompleteSession: { day, testament, lastWatchedAt? }
 */
router.post('/incomplete-session', async (req, res) => {
  try {
    const { incompleteSession } = req.body || {};

    const progress = await getOrCreateProgress(req.userId);

    if (incompleteSession === null) {
      progress.incompleteSession = null;
    } else if (
      incompleteSession &&
      incompleteSession.day &&
      incompleteSession.testament
    ) {
      progress.incompleteSession = {
        day: incompleteSession.day,
        testament: incompleteSession.testament,
        lastWatchedAt: incompleteSession.lastWatchedAt
          ? new Date(incompleteSession.lastWatchedAt)
          : new Date(),
      };
    }

    await progress.save();

    res.json({
      success: true,
      message: 'Incomplete session updated',
      incompleteSession: progress.incompleteSession,
    });
  } catch (error) {
    console.error('Update incomplete session error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating incomplete session',
    });
  }
});

/**
 * DELETE /api/progress/clear
 */
router.delete('/clear', async (req, res) => {
  try {
    let progress = await Progress.findOne({ userId: req.userId });

    if (!progress) {
      progress = new Progress({ userId: req.userId });
    }

    progress.completedDays = [];
    progress.savedDays = [];
    progress.lastViewedTestament = null;
    progress.lastViewedDay = null;
    progress.incompleteSession = null;

    await progress.save();

    res.json({
      success: true,
      message: 'Progress cleared successfully',
    });
  } catch (error) {
    console.error('Clear progress error:', error);
    res.status(500).json({
      success: false,
      message: 'Error clearing progress',
    });
  }
});


module.exports = router;
