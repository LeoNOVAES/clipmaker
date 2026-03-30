const UploaderAdapter = require("./uploaderAdapter");
const path = require("path");
const fs = require('fs');
const { google } = require("googleapis");
const readline = require('readline');

const SCOPES = ['https://www.googleapis.com/auth/youtube.upload'];

class YoutubeUploader extends UploaderAdapter {
    constructor(channel) {
        super(channel);
    }

    async upload(videoPath, clip) {
        const channelAuthPath = path.join(__dirname, `../../../config/channels/${this._channel.id}/auth/youtube`);
        const TOKEN_PATH = path.join(channelAuthPath, 'token.json');
        const content = fs.readFileSync(path.join(channelAuthPath, 'auth_youtube.json'));
        const credentials = JSON.parse(content);
        const { client_secret, client_id, redirect_uris } = credentials.installed;
        const oAuth2Client = new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);

        // Check if we have a previously stored token
        if (fs.existsSync(TOKEN_PATH)) {
            oAuth2Client.setCredentials(JSON.parse(fs.readFileSync(TOKEN_PATH)));
        } else {
            // This part runs ONLY ONCE to get your permission
            await this.getNewToken(oAuth2Client, TOKEN_PATH);
        }

        const youtube = google.youtube({ version: 'v3', auth: oAuth2Client });

        console.log(`\n🚀 [API UPLOADER] Uploading: ${clip.headline}`);

        const res = await youtube.videos.insert({
            part: 'snippet,status',
            requestBody: {
                snippet: {
                    title: clip.headline.substring(0, 100),
                    description: `${clip.caption} ${clip.hashtags}` ,
                    tags: clip.hashtags,
                    categoryId: clip.category || '', // Gaming
                },
                status: {
                    privacyStatus: 'public', // Or 'private' for testing
                    selfDeclaredMadeForKids: false,
                },
            },
            media: {
                body: fs.createReadStream(videoPath),
            },
        });

        console.log(`✅ [SUCCESS] Video ID: ${res.data.id} is now online!`);
        return res.data;
    }

    async createToken() {
        const channelAuthPath = path.join(__dirname, `../../../config/channels/${this._channel.id}/auth/youtube`);
        const TOKEN_PATH = path.join(channelAuthPath, 'token.json');
        const content = fs.readFileSync(path.join(channelAuthPath, 'auth_youtube.json'));
        const credentials = JSON.parse(content);
        const { client_secret, client_id, redirect_uris } = credentials.installed;
        const oAuth2Client = new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);

        await this.getNewToken(oAuth2Client, TOKEN_PATH);
    }

    async getNewToken(oAuth2Client, TOKEN_PATH) {
        const authUrl = oAuth2Client.generateAuthUrl({ access_type: 'offline', scope: SCOPES });
        console.log('🔗 Authorize this app by visiting this url:', authUrl);
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
        return new Promise((resolve) => {
            rl.question('Enter the code from that page here: ', (code) => {
                rl.close();
                oAuth2Client.getToken(code, (err, token) => {
                    if (err) return console.error('Error retrieving access token', err);
                    oAuth2Client.setCredentials(token);
                    fs.writeFileSync(TOKEN_PATH, JSON.stringify(token));
                    resolve();
                });
            });
        });
    }
}
module.exports = YoutubeUploader;