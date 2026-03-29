const { cleanString } = require('../../utils/object.utils');
const Job = require('./model');

const saveJob = ({url, videoName, language, channelName}) => {
    return Job.create({
        videoUrl: url,
        videoName: cleanString(videoName),
        language,
        channelName,
        globalStatus: 'RUNNING',
        stages: {
            download: { status: 'WAITING' }
        }
    });
}

const findById = (id) => {
    return Job.findById(id);
}

const findAll = () => {
    return Job.find()
}
const findByIdAndUpdate = (id, update) => {
    return Job.findByIdAndUpdate(id, update);
}

module.exports = { saveJob, findById, findByIdAndUpdate, findAll }