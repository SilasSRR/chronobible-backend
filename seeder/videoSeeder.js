// BACKEND/seeder/videoSeeder.js
const dotenv = require('dotenv');
const path = require('path');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const connectDB = require('../config/db');
const Video = require('../models/videoModel');
const { extractYoutubeId } = require('../utils/youtube');

// Load your JSON files
const otData = require('../data/old-testament.json');
const ntData = require('../data/new-testament.json');

// Transform JSON → Video documents
function normalizeDescription(value) {
    if (Array.isArray(value)) {
        // e.g. [ "To: The descendants of Adam to Noah." ]
        return value.join(' ');
    }
    if (typeof value === 'string') return value;
    if (value == null) return '';
    return String(value);
}

function transformToVideoDocs(sourceArray, testament) {
    const docs = [];

    sourceArray.forEach((item, dayIndex) => {
        const dayNumber = item.day || dayIndex + 1;

        // Case 1: item.videos exists (grouped by day)
        if (Array.isArray(item.videos)) {
            item.videos.forEach((v, index) => {
                const youtubeUrl =
                    v.youtubeUrl || v.url || v.link || v.videoUrl || v.video;
                const youtubeId = v.youtubeId || extractYoutubeId(youtubeUrl);

                // If there's no video link/ID → skip (probably a heading / text-only row)
                if (!youtubeUrl || !youtubeId) {
                    return;
                }

                const rawDesc =
                    v.description || v.reference || v.subTitle || v.note || v.text;

                docs.push({
                    title: v.title || `Day ${dayNumber} Video ${index + 1}`,
                    description: normalizeDescription(rawDesc),
                    youtubeId,
                    youtubeUrl,
                    testament,
                    day: dayNumber,
                    order: index + 1,
                    durationSeconds: v.durationSeconds || v.duration || 0,
                    thumbnailUrl: `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`,
                    isActive: true
                });
            });
        } else {
            // Case 2: flat list (each item is a video)
            const youtubeUrl =
                item.youtubeUrl || item.url || item.link || item.videoUrl || item.video;
            const youtubeId =
                item.youtubeId || extractYoutubeId(youtubeUrl);

            // Skip if no video info
            if (!youtubeUrl || !youtubeId) {
                return;
            }

            const rawDesc =
                item.description ||
                item.reference ||
                item.subTitle ||
                item.note ||
                item.text;

            docs.push({
                title: item.title || `Day ${dayNumber} Video 1`,
                description: normalizeDescription(rawDesc),
                youtubeId,
                youtubeUrl,
                testament,
                day: dayNumber,
                order: item.order || 1,
                durationSeconds: item.durationSeconds || item.duration || 0,
                thumbnailUrl: `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`,
                isActive: true
            });
        }
    });

    return docs;
}


const importData = async () => {
    try {
        await connectDB();

        console.log('🧹 Clearing existing videos...');
        await Video.deleteMany({});

        console.log('📦 Transforming OT JSON...');
        const otVideos = transformToVideoDocs(otData, 'OT');

        console.log('📦 Transforming NT JSON...');
        const ntVideos = transformToVideoDocs(ntData, 'NT');

        const allVideos = [...otVideos, ...ntVideos];

        console.log(`📥 Inserting ${allVideos.length} videos into MongoDB...`);
        await Video.insertMany(allVideos);

        console.log('✅ Video seeding completed successfully!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Video seeding failed:', error);
        process.exit(1);
    }
};

const destroyData = async () => {
    try {
        await connectDB();
        await Video.deleteMany({});
        console.log('🗑️ All videos removed.');
        process.exit(0);
    } catch (error) {
        console.error('❌ Failed to remove videos:', error);
        process.exit(1);
    }
};

// Usage: node seeder/videoSeeder.js import | destroy
if (process.argv[2] === 'destroy') {
    destroyData();
} else {
    importData();
}
