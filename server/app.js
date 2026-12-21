const express = require('express');
const fs = require('fs');
const { execFile } = require('child_process');
const { randomUUID } = require('crypto');
// const https = require('https');
const http = require('http');
const cors = require('cors');
const path = require('path');
const { createEffects } = require('./effects');
const app = express();

app.use(cors());
// HTTPS désactivé : à réactiver avec les fichiers keys/server.key et keys/server.cert
// const privateKey = fs.readFileSync('keys/server.key', 'utf8');
// const certificate = fs.readFileSync('keys/server.cert', 'utf8');
// const credentials = { key: privateKey, cert: certificate };
// const httpsServer = https.createServer(credentials, app);
const httpServer = http.createServer(app);

const downloadDirectory = path.join(__dirname, 'downloads');

if (!fs.existsSync(downloadDirectory)) {
  fs.mkdirSync(downloadDirectory);  // Crée le dossier s'il n'existe pas
}

// Sites depuis lesquels on accepte de télécharger (sous-domaines compris)
const ALLOWED_SITES = [
  'youtube.com',
  'youtu.be',
  'soundcloud.com',
  'twitter.com',
  'x.com',
  'tiktok.com',
];

// Renvoie l'URL si elle vient d'un site autorisé, sinon null
const parseMediaUrl = (value) => {
  try {
    const url = new URL(value);
    const isAllowed = ALLOWED_SITES.some(
      (site) => url.hostname === site || url.hostname.endsWith(`.${site}`),
    );
    return ['http:', 'https:'].includes(url.protocol) && isAllowed ? url : null;
  } catch {
    return null;
  }
};

// Lance yt-dlp sans passer par un shell : l'URL ne peut jamais être interprétée
// comme une commande, et "--" empêche qu'elle soit lue comme une option
const runYtDlp = (args, url) =>
  new Promise((resolve, reject) => {
    execFile(
      'yt-dlp',
      // the Node running this server, whatever "node" is in the PATH of the
      // terminal that started it: YouTube needs a recent one (22+)
      ['--no-playlist', '--no-update', '--js-runtimes', `node:${process.execPath}`, ...args, '--', url.href],
      { env: { ...process.env, PYTHONIOENCODING: 'utf-8' } },
      (error, stdout, stderr) => {
        if (stderr) {
          console.warn(stderr.trim()); // souvent de simples avertissements
        }
        error ? reject(error) : resolve(stdout.trim());
      },
    );
  });

// H.264 + AAC en priorité : ce sont les formats lus par tous les téléphones
const VIDEO_FORMAT = [
  'bestvideo[vcodec^=avc1]+bestaudio[ext=m4a]',
  'best[vcodec^=avc1]',
  'bestvideo+bestaudio',
  'best',
].join('/');
// 720p au plus, mesuré sur le petit côté de l'image : 1280x720 pour une
// vidéo horizontale, 720x1280 pour une verticale (Shorts, TikTok)
const VIDEO_SORT = 'res:720';

// Un téléchargement peut durer plusieurs minutes, plus longtemps qu'une requête
// ne peut rester ouverte. Il se fait donc en trois temps :
//   POST /downloads?url=...    lance le téléchargement et renvoie son id
//   GET  /downloads/:id        renvoie son état : pending, ready ou error
//   GET  /downloads/:id/file   envoie le fichier, puis le supprime du serveur
const downloads = new Map();
const DOWNLOAD_LIFETIME = 60 * 60 * 1000; // 1 h pour venir chercher le fichier

// Supprime le fichier et les éventuels morceaux laissés par un échec
const removeFiles = (id) => {
  for (const name of fs.readdirSync(downloadDirectory)) {
    if (name.startsWith(id)) {
      fs.rmSync(path.join(downloadDirectory, name), { force: true });
    }
  }
};

const startDownload = async (id, url) => {
  const download = { status: 'pending', filePath: null };
  downloads.set(id, download);

  const output = ['-o', path.join(downloadDirectory, `${id}.%(ext)s`), '--print', 'after_move:filepath'];
  const isAudio = url.hostname.endsWith('soundcloud.com');

  try {
    download.filePath = await runYtDlp(
      isAudio
        ? ['-f', 'bestaudio', '--extract-audio', '--audio-format', 'mp3', ...output]
        : ['-f', VIDEO_FORMAT, '-S', VIDEO_SORT, '--merge-output-format', 'mp4', ...output],
      url,
    );
    download.status = 'ready';
  } catch (error) {
    console.error(`Error: ${error.message}`);
    download.status = 'error';
    removeFiles(id);
  }

  setTimeout(() => {
    downloads.delete(id);
    removeFiles(id);
  }, DOWNLOAD_LIFETIME).unref();
};

app.post('/downloads', (req, res) => {
  const url = parseMediaUrl(req.query.url);
  if (!url) {
    return res.status(400).send('Invalid URL');
  }
  console.log(`POST /downloads ${url.href}`);

  // Un id unique évite que deux téléchargements simultanés se mélangent
  const id = randomUUID();
  startDownload(id, url);
  res.status(202).json({ id });
});

app.get('/downloads/:id', (req, res) => {
  const download = downloads.get(req.params.id);
  if (!download) {
    return res.status(404).send('Unknown download');
  }
  res.json({ status: download.status });
});

app.get('/downloads/:id/file', (req, res) => {
  const { id } = req.params;
  const download = downloads.get(id);
  if (download?.status !== 'ready') {
    return res.status(404).send('File not ready');
  }

  res.download(download.filePath, (error) => {
    if (error) {
      // Le fichier est gardé jusqu'à son expiration : l'app peut réessayer
      console.error(`Error sending file: ${error.message}`);
      return;
    }
    downloads.delete(id);
    removeFiles(id);
  });
});

// effets audio sur un son envoyé par l'app (voir effects.js)
createEffects({ directory: downloadDirectory }).register(app);

app.get('/getMediaInfo', async (req, res) => {
  const url = parseMediaUrl(req.query.url);
  if (!url) {
    return res.status(400).send('Invalid URL');
  }
  console.log(`GET /getMediaInfo ${url.href}`);

  try {
    res.json({ title: await runYtDlp(['--print', 'title'], url) });
  } catch (error) {
    console.error(`Error: ${error.message}`);
    res.status(500).send('Server Error');
  }
});

app.get('/', (req, res) => {
    res.send('Hello World');
});

// httpsServer.listen(3000, () => {
//     console.log('Serveur HTTPS en écoute sur le port 3000');
// });

const PORT = Number(process.env.PORT) || 3000;
httpServer.listen(PORT, () => {
  console.log(`Serveur HTTP en écoute sur le port ${PORT}`);
});