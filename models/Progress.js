// models/Progress.js
const mongoose = require('mongoose');

const IncompleteSessionSchema = new mongoose.Schema(
  {
    day: { type: Number },
    testament: { type: String, enum: ['old', 'new'] },
    lastWatchedAt: { type: Date },
  },
  { _id: false }
);

const ProgressSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      unique: true,
      index: true,
    },

    // e.g. ["old_1", "old_2", "new_5"]
    completedDays: {
      type: [String],
      default: [],
    },

    // e.g. ["old_3", "new_10"]
    savedDays: {
      type: [String],
      default: [],
    },

    // your main "continue" info
    lastViewedTestament: {
      type: String,
      enum: ['old', 'new', null],
      default: null,
    },
    lastViewedDay: {
      type: Number,
      default: null,
    },

    // "Continue where you left off" card (incomplete session)
    incompleteSession: {
      type: IncompleteSessionSchema,
      default: null,
    },
  },
  {
    timestamps: true, // adds createdAt, updatedAt
  }
);

module.exports = mongoose.model('Progress', ProgressSchema);
