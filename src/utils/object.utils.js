function cleanString(str) {
    if (!str) return "clip_" + Date.now();
    return str
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^\w\s-]/gi, "")
        .trim()
        .replace(/\s+/g, "_")
        .toLowerCase();
}

function formatSrtTime(seconds) {
    const date = new Date(0);
    date.setSeconds(seconds);
    const hhmmss = date.toISOString().substr(11, 8);
    const ms = Math.floor((seconds % 1) * 1000).toString().padStart(3, '0');
    return `${hhmmss},${ms}`;
}

module.exports = { cleanString, formatSrtTime }