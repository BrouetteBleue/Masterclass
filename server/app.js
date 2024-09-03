const express = require('express');
const fs = require('fs');
const { exec } = require('child_process');
// const https = require('https');
const http = require('http');
const cors = require('cors');
const path = require('path');
const app = express();

app.use(cors());
const privateKey = fs.readFileSync('keys/server.key', 'utf8');
const certificate = fs.readFileSync('keys/server.cert', 'utf8');
const credentials = { key: privateKey, cert: certificate };
// const httpsServer = https.createServer(credentials, app);
const httpServer = http.createServer(app);

const downloadDirectory = path.join(__dirname, 'downloads');

if (!fs.existsSync(downloadDirectory)) {
  fs.mkdirSync(downloadDirectory);  // Crée le dossier s'il n'existe pas
}

app.get('/getVideoUrl', (req, res) => {
  const videoURL = req.query.url;

  console.log(`URL: ${videoURL}`);

  if (!videoURL) {
    return res.status(400).send('No URL provided');
  }

  // Fonction pour tronquer le nom à 25 caractères
  const truncateTitle = `%(title).25s`;

  // Construire le chemin complet pour stocker le fichier téléchargé
  const outputFileTemplate = path.join(downloadDirectory, `${truncateTitle}.%(ext)s`);

  // Construire la commande en fonction du type de média
  const command = videoURL.includes('soundcloud.com/')
    ? `yt-dlp -f bestaudio --extract-audio --audio-format mp3 --restrict-filenames -o "${outputFileTemplate}" --print after_move:filepath ${videoURL}`
    : `yt-dlp -f "bestvideo[height<=720]+bestaudio[ext=m4a]/mp4" --restrict-filenames -o "${outputFileTemplate}" --print after_move:filepath ${videoURL}`;

  exec(command, (error, stdout, stderr) => {
    if (error) {
      console.error(`Error: ${error.message}`);
      return res.status(500).send('Error getting video URL');
    }
    if (stderr) {
      console.error(`stderr: ${stderr}`);
    }

    // La sortie contient maintenant uniquement le chemin du fichier
    const filePath = stdout.trim();

    console.log(`Fichier téléchargé : ${filePath}`);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(500).send('Error finding downloaded file');
    }

    // Envoyer le fichier téléchargé au client
    res.download(path.resolve(filePath), path.basename(filePath), (err) => {
      if (err) {
        console.error(`Error sending file: ${err.message}`);
        return res.status(500).send('Error sending file');
      }
      console.log(`Fichier envoyé : ${filePath}`);

      // Supprimer le fichier après l'envoi
      fs.unlink(filePath, (err) => {
        if (err) {
          console.error(`Error deleting file: ${err.message}`);
        } else {
          console.log(`Fichier supprimé : ${filePath}`);
        }
      });
    });
  });
});


app.get('/getMediaInfo', (req, res) => {
    console.log('GET /getMediaInfo');
    const url = req.query.url;
    exec(`yt-dlp --dump-json ${url}`, (error, stdout, stderr) => {
      if (error) {
        console.error(`Error: ${error.message}`);
        return res.status(500).send('Server Error');
      }
      if (stderr) {
        console.error(`Stderr: ${stderr}`);
        return res.status(500).send('Server Error');
      }
      const mediaInfo = JSON.parse(stdout);
      res.json({
        title: mediaInfo.title,
        // tu peux ajouter d'autres métadonnées ici si nécessaire
      });
    });
  });

app.get('/', (req, res) => {
    res.send('Hello World');
});

// httpsServer.listen(3000, () => {
//     console.log('Serveur HTTPS en écoute sur le port 3000');
// });

httpServer.listen(3000, () => {
  console.log('Serveur HTTP en écoute sur le port 3000');
});