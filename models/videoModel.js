const mongoose = require('mongoose');

const videoSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    youtubeId: { type: String, required: true, trim: true },
    youtubeUrl: { type: String, required: true, trim: true },
    testament: { type: String, enum: ['OT', 'NT'], required: true },
    day: { type: Number, required: true, min: 1 },
    order: { type: Number, default: 1 }, // for sorting inside the same day
    durationSeconds: { type: Number, default: 0 },
    thumbnailUrl: { type: String, default: '' },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

// Unique constraint: one video per (testament, day, order)
videoSchema.index({ testament: 1, day: 1, order: 1 }, { unique: true });

module.exports = mongoose.model('Video', videoSchema);
