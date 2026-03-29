const path = require("path");
const fs = require('fs');

const findByName = (name) => {
    const CONFIG_PATH = path.join(__dirname, '../../../config/channels', name);
    return JSON.parse(fs.readFileSync(path.join(CONFIG_PATH, 'info.json'), 'utf8'));
}

module.exports = { findByName }