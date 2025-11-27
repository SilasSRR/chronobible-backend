const Video = require('../models/videoModel');
const { extractYoutubeId } = require('../utils/youtube');

// Admin: Create video
const createVideo = async (req, res) => {
  try {
    const {
      title,
      description = '',
      youtubeUrl,
      testament,
      day,
      order = 1,
      durationSeconds = 0
    } = req.body;

    if (!title || !youtubeUrl || !testament || !day) {
      return res.status(400).json({ message: 'Missing required fields.' });
    }

    const youtubeId = extractYoutubeId(youtubeUrl);
    if (!youtubeId) {
      return res.status(400).json({ message: 'Invalid YouTube link or ID.' });
    }

    const thumbnailUrl = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;

    const video = await Video.create({
      title,
      description,
      youtubeId,
      youtubeUrl,
      testament,
      day,
      order,
      durationSeconds,
      thumbnailUrl
    });

    res.status(201).json(video);
  } catch (error) {
    console.error('createVideo error:', error);

    if (error.code === 11000) {
      return res.status(400).json({
        message: 'Duplicate combination of (testament, day, order).'
      });
    }

    res.status(500).json({ message: 'Server error: createVideo' });
  }
};

// Public: get videos (with filters + pagination)
const getVideos = async (req, res) => {
  try {
    const { testament, day, page = 1, limit = 50 } = req.query;

    const filter = {};
    if (testament) filter.testament = testament;
    if (day) filter.day = Number(day);

    const p = Number(page) || 1;
    const l = Number(limit) || 50;

    const [videos, total] = await Promise.all([
      Video.find(filter)
        .sort({ day: 1, order: 1 })
        .skip((p - 1) * l)
        .limit(l),
      Video.countDocuments(filter)
    ]);

    res.json({ total, page: p, pageSize: l, videos });
  } catch (error) {
    console.error('getVideos error:', error);
    res.status(500).json({ message: 'Server error: getVideos' });
  }
};

// Public: get by day
const getVideosByDay = async (req, res) => {
  try {
    const { testament, day } = req.query;

    if (!testament || !day) {
      return res.status(400).json({ message: 'testament and day are required.' });
    }

    const videos = await Video.find({
      testament,
      day: Number(day),
      isActive: true
    }).sort({ order: 1 });

    res.json(videos);
  } catch (error) {
    console.error('getVideosByDay error:', error);
    res.status(500).json({ message: 'Server error: getVideosByDay' });
  }
};

// Get one video by ID
const getVideoById = async (req, res) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) return res.status(404).json({ message: 'Video not found.' });
    res.json(video);
  } catch (error) {
    console.error('getVideoById error:', error);
    res.status(500).json({ message: 'Server error: getVideoById' });
  }
};

// Admin: Update
const updateVideo = async (req, res) => {
  try {
    const {
      title,
      description,
      youtubeUrl,
      testament,
      day,
      order,
      durationSeconds,
      isActive
    } = req.body;

    const video = await Video.findById(req.params.id);
    if (!video) return res.status(404).json({ message: 'Video not found.' });

    if (title !== undefined) video.title = title;
    if (description !== undefined) video.description = description;
    if (testament !== undefined) video.testament = testament;
    if (day !== undefined) video.day = day;
    if (order !== undefined) video.order = order;
    if (durationSeconds !== undefined) video.durationSeconds = durationSeconds;
    if (isActive !== undefined) video.isActive = isActive;

    if (youtubeUrl !== undefined) {
      const youtubeId = extractYoutubeId(youtubeUrl);
      if (!youtubeId) {
        return res.status(400).json({ message: 'Invalid YouTube URL.' });
      }
      video.youtubeUrl = youtubeUrl;
      video.youtubeId = youtubeId;
      video.thumbnailUrl = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
    }

    const updated = await video.save();
    res.json(updated);
  } catch (error) {
    console.error('updateVideo error:', error);

    if (error.code === 11000) {
      return res.status(400).json({
        message: 'Duplicate combination of (testament, day, order).'
      });
    }

    res.status(500).json({ message: 'Server error: updateVideo' });
  }
};

// Admin: Delete
const deleteVideo = async (req, res) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) return res.status(404).json({ message: 'Video not found.' });

    await video.deleteOne();
    res.json({ message: 'Video deleted.' });
  } catch (error) {
    console.error('deleteVideo error:', error);
    res.status(500).json({ message: 'Server error: deleteVideo' });
  }
};

module.exports = {
  createVideo,
  getVideos,
  getVideosByDay,
  getVideoById,
  updateVideo,
  deleteVideo
};
