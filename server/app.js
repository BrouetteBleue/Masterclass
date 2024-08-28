const express = require('express');
const fs = require('fs');
const { exec } = require('child_process');
const https = require('https');
const cors = require('cors');
const app = express();

// FAIT PAS LA REQUETTE DANS LE WEBVIEW
app.use(cors());
const privateKey = fs.readFileSync('keys/server.key', 'utf8');
const certificate = fs.readFileSync('keys/server.cert', 'utf8');
const credentials = { key: privateKey, cert: certificate };
const httpsServer = https.createServer(credentials, app);

app.get('/getVideoUrl', (req, res) => {
    const videoURL = req.query.url;
    const quality = req.query.quality || '360';

    console.log(`URL: ${videoURL}`);

    if (!videoURL) {
        return res.status(400).send('No URL provided');
    }

    // let command = `youtube-dl --get-url -f 'bestvideo[height<=${quality}]+bestaudio/best' ${videoURL}`;
    let command;

    if (videoURL.includes('youtube.com/shorts/')) {

      command = `youtube-dl --get-url -f mp4 ${videoURL}`;

    } else if (videoURL.includes('youtube.com/watch?v=')) {

        command = `youtube-dl --get-url -f "best[height<=480]/worst" ${videoURL}`;

    } else if (videoURL.includes('soundcloud.com/')) {

        command = `youtube-dl --get-url ${videoURL}`;

    } else {

        command = `youtube-dl --get-url ${videoURL}`;

    }

    exec(command, (error, stdout, stderr) => {
        if (error) {
            console.error(`Error: ${error.message}`);
            return res.status(500).send('Error getting video URL');
        }
        if (stderr) {
            console.error(`stderr: ${stderr}`);
            return res.status(500).send('Error getting video URL');
        }
        console.log(`GG`);
        res.json({"url":stdout}); // stdout contains the URL
    });
});


httpsServer.listen(3000, () => {
    console.log('Serveur HTTPS en écoute sur le port 3000');
});