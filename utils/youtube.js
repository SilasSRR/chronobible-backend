function extractYoutubeId(url) {
  if (!url) return null;

  const regex =
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;

  const match = url.match(regex);
  if (match && match[1]) return match[1];

  // If user directly enters the 11-digit YouTube ID
  if (/^[A-Za-z0-9_-]{11}$/.test(url)) return url;

  return null;
}

module.exports = { extractYoutubeId };
