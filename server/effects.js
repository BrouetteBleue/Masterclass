// Effets audio (slowed + reverb, speed up…) appliqués par ffmpeg à un son
// envoyé par l'app. Même déroulé que les téléchargements :
//   POST /effects?speed=&reverb=&size=&bass=   corps : le fichier ; renvoie son id
//        (&keepPitch=&pitch=&tone=&muffle=&rotation=&start=&end=&fadeIn=&fadeOut=
//        en plus, facultatifs : voir SETTINGS)
//   GET  /effects/:id                          état : pending, ready ou error
//   GET  /effects/:id/file                     envoie le mp3, puis le supprime
//   GET  /effects/impulse?size=                la réverb utilisée (wav), pour
//                                              que l'aperçu de l'app sonne pareil
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { randomUUID } = require('crypto');

const MAX_UPLOAD = 150 * 1024 * 1024; // une vidéo entière quand l'app ne peut pas extraire le son
const MAX_DURATION = 20 * 60; // secondes, du passage traité
const MAX_SOURCE = 3 * 60 * 60; // secondes, du fichier envoyé
const MAX_RUNNING = 2; // traitements ffmpeg en même temps, les suivants attendent
const FFMPEG_TIMEOUT = 5 * 60 * 1000;
const LIFETIME = 60 * 60 * 1000; // 1 h pour venir chercher le résultat
const RATE_WINDOW = 60 * 60 * 1000;
const RATE_LIMIT = 30; // envois par adresse IP et par heure
const OUTPUT_RATE = 44100;

// Réglages acceptés, toujours des nombres ramenés dans ces bornes : rien de ce
// que l'app envoie n'arrive tel quel dans la commande ffmpeg. Ceux qui ont une
// valeur par défaut sont facultatifs (et ne changent alors rien au son).
const SETTINGS = {
  speed: { min: 0.5, max: 1.5, step: 0.01 }, // 0.85 : 85 % de la vitesse, et plus grave
  reverb: { min: 0, max: 1, step: 0.01 }, // part de la réverb dans le mélange
  size: { min: 1, max: 6, step: 0.1 }, // longueur de la réverb, en secondes
  bass: { min: 0, max: 10, step: 0.5 }, // basses renforcées, en dB
  keepPitch: { min: 0, max: 1, step: 1, default: 0 }, // 1 : la vitesse change le tempo, pas la hauteur
  pitch: { min: -6, max: 6, step: 0.5, default: 0 }, // demi-tons, en plus de la vitesse
  tone: { min: 0, max: 1, step: 0.1, default: 0 }, // brillance de la réverb, d'abord sombre
  muffle: { min: 0, max: 1, step: 0.01, default: 0 }, // étouffé : une autre pièce, puis sous l'eau
  rotation: { min: 0, max: 30, step: 1, default: 0 }, // 8D : tours par minute autour de la tête
  start: { min: 0, max: MAX_SOURCE, step: 0.1, default: 0 }, // découpe, en secondes de l'original
  end: { min: 0, max: MAX_SOURCE, step: 0.1, default: 0 }, // 0 : jusqu'à la fin
  fadeIn: { min: 0, max: 10, step: 0.5, default: 0 }, // fondus, en secondes de l'original
  fadeOut: { min: 0, max: 10, step: 0.5, default: 0 },
};

// erreur dont le message peut être montré tel quel dans l'app
class UserError extends Error {}

// null si un réglage obligatoire manque, ou si un réglage n'est pas un nombre
const parseSettings = (query) => {
  const settings = {};
  for (const [name, { min, max, step, default: fallback }] of Object.entries(SETTINGS)) {
    const isMissing = query[name] === undefined || query[name] === '';
    if (isMissing && fallback !== undefined) {
      settings[name] = fallback;
      continue;
    }
    const value = Number(query[name]);
    if (isMissing || !Number.isFinite(value)) {
      return null;
    }
    const clamped = Math.min(max, Math.max(min, value));
    settings[name] = Number((Math.round(clamped / step) * step).toFixed(2));
  }
  return settings;
};

// ffmpeg et ffprobe sans shell, avec une durée maximale
const run = (command, args) =>
  new Promise((resolve, reject) => {
    execFile(
      command,
      ['-hide_banner', ...args],
      { timeout: FFMPEG_TIMEOUT, maxBuffer: 16 * 1024 * 1024 },
      (error, stdout, stderr) => (error ? reject(new Error(stderr.trim().split('\n').pop() || error.message)) : resolve({ stdout, stderr })),
    );
  });

// le dernier bloc JSON écrit par loudnorm
const readLoudnorm = (stderr) => {
  const match = stderr.match(/\{[^{}]*"input_i"[^{}]*\}/g);
  if (!match) {
    throw new Error('Mesure du volume impossible');
  }
  return JSON.parse(match[match.length - 1]);
};

// les mesures utiles, dans des bornes sûres (un silence donne -inf)
const MEASURE_LIMITS = { input_i: [-99, 0] };
const clampMeasures = (measured) =>
  Object.fromEntries(
    Object.entries(MEASURE_LIMITS).map(([name, [min, max]]) => {
      const value = Number(measured[name]);
      return [name, Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min];
    }),
  );

// brillance de la réverb : un plateau sur ses aigus, jusqu'à +TONE_GAIN (la
// réverb est sombre par nature : couper ses aigus ne changeait presque rien)
const TONE_FREQUENCY = 1000; // Hz
const TONE_GAIN = 12; // dB
const MUFFLE_LOWEST = 300; // Hz, l'étouffé au maximum
const ROTATION_DEPTH = 0.8; // 8D : jusqu'où le son va de chaque côté (1 : une oreille muette)
const ROTATION_GAIN = '-3dB'; // le 8D additionne les deux côtés quand le son passe d'un côté

// la brillance, sur la réverb seule (pente 1 : le filtre de l'aperçu dans l'app)
const toneStep = (tone) =>
  tone > 0 ? `,highshelf=f=${TONE_FREQUENCY}:g=${(tone * TONE_GAIN).toFixed(1)}:t=s:w=1` : '';

// le passage choisi : { start, end } en secondes de l'original
const cutSteps = ({ start, end, duration }) =>
  start > 0 || end < duration ? [`atrim=start=${start}:end=${end}`, 'asetpts=PTS-STARTPTS'] : [];

// fondus au début et à la fin du passage, au plus la moitié chacun
const fadeSteps = ({ fadeIn, fadeOut }, { start, end }) => {
  const half = (end - start) / 2;
  const fadeInLength = Math.min(fadeIn, half);
  const fadeOutLength = Math.min(fadeOut, half);
  return [
    ...(fadeInLength > 0 ? [`afade=t=in:st=0:d=${fadeInLength}`] : []),
    ...(fadeOutLength > 0 ? [`afade=t=out:st=${(end - start - fadeOutLength).toFixed(3)}:d=${fadeOutLength}`] : []),
  ];
};

// atempo, entre 0,5 et 2 par filtre
const tempoSteps = (factor) => {
  if (Math.abs(factor - 1) < 0.0005) {
    return [];
  }
  if (factor < 0.5) {
    return ['atempo=0.5', ...tempoSteps(factor / 0.5)];
  }
  if (factor > 2) {
    return ['atempo=2', ...tempoSteps(factor / 2)];
  }
  return [`atempo=${factor.toFixed(4)}`];
};

// Vitesse et hauteur. Par défaut comme un disque ralenti : les deux ensemble,
// sans autre traitement. Sinon la hauteur se règle en changeant la fréquence,
// et atempo ramène le tempo voulu.
const speedSteps = ({ speed, keepPitch, pitch }, sampleRate) => {
  const ratio = (keepPitch ? 1 : speed) * 2 ** (pitch / 12);
  return [
    ...(Math.abs(ratio - 1) < 0.0005 ? [] : [`asetrate=${Math.round(sampleRate * ratio)}`]),
    `aresample=${OUTPUT_RATE}`,
    ...tempoSteps(speed / ratio),
  ];
};

// Après le réglage du volume : l'étouffé et le 8D, qui ne sont pas compensés
// (un son étouffé vient de plus loin). Le 8D est le panoramique de l'aperçu
// (StereoPanner du Web Audio), qui oscille d'un côté à l'autre.
const afterSteps = ({ muffle, rotation }) => {
  const steps = [];
  if (muffle > 0) {
    steps.push(`lowpass=f=${Math.round(20000 * (MUFFLE_LOWEST / 20000) ** muffle)}`);
  }
  if (rotation > 0) {
    const pan = `${ROTATION_DEPTH}*sin(2*PI*${(rotation / 60).toFixed(4)}*t)`;
    const left = `if(lte(${pan},0),val(0)+val(1)*cos((${pan}+1)*PI/2),val(0)*cos(${pan}*PI/2))`;
    const right = `if(lte(${pan},0),val(1)*sin((${pan}+1)*PI/2),val(1)+val(0)*sin(${pan}*PI/2))`;
    steps.push('aformat=channel_layouts=stereo', `aeval='${left}|${right}':c=same`, `volume=${ROTATION_GAIN}`);
  }
  return steps;
};

const createEffects = ({ directory }) => {
  const jobs = new Map();
  const queue = { running: 0, waiting: [] };
  const uploadsByIp = new Map();
  const impulseDirectory = path.join(directory, 'impulses');
  fs.mkdirSync(impulseDirectory, { recursive: true });

  const removeFiles = (id) => {
    for (const name of fs.readdirSync(directory)) {
      if (name.startsWith(id)) {
        fs.rmSync(path.join(directory, name), { force: true });
      }
    }
  };

  // ne laisse passer que MAX_RUNNING traitements à la fois
  const inTurn = async (task) => {
    if (queue.running >= MAX_RUNNING) {
      await new Promise((resolve) => queue.waiting.push(resolve));
    }
    queue.running += 1;
    try {
      return await task();
    } finally {
      queue.running -= 1;
      queue.waiting.shift()?.();
    }
  };

  const isOverLimit = (ip) => {
    const now = Date.now();
    const recent = (uploadsByIp.get(ip) ?? []).filter((time) => now - time < RATE_WINDOW);
    uploadsByIp.set(ip, recent);
    if (recent.length >= RATE_LIMIT) {
      return true;
    }
    recent.push(now);
    return false;
  };

  // Réponse de la salle : du bruit rose qui décroît, assombri quand la salle
  // grandit. Générée une fois par longueur, sans fichier extérieur.
  const getImpulse = async (size) => {
    const file = path.join(impulseDirectory, `ir-${size.toFixed(1)}.wav`);
    if (!fs.existsSync(file)) {
      const lowpass = Math.round(Math.min(8000, Math.max(3000, 7000 - 550 * size)));
      const noise = (seed) => ['-f', 'lavfi', '-i', `anoisesrc=d=${size}:c=pink:r=${OUTPUT_RATE}:a=0.6:seed=${seed}`];
      const partial = `${file}.${randomUUID()}.wav`;
      await run('ffmpeg', [
        '-y', ...noise(1), ...noise(2),
        '-filter_complex', `[0][1]amerge=inputs=2,afade=t=out:st=0:d=${size}:curve=exp,lowpass=f=${lowpass}`,
        partial,
      ]);
      fs.renameSync(partial, file);
    }
    return file;
  };

  // La chaîne d'effets, jusqu'à l'étiquette [fx]. Elle finit 30 dB plus bas
  // pour garder de la marge (la réverb sur un morceau déjà fort dépasse sinon
  // 0 LUFS) ; le volume final est réglé ensuite sur celui de l'original.
  const HEADROOM = 'volume=-30dB';
  const buildFilter = (settings, sampleRate, cut) => {
    const { reverb, bass, tone } = settings;
    const base = [
      ...cutSteps(cut),
      ...fadeSteps(settings, cut),
      ...speedSteps(settings, sampleRate),
      ...(bass > 0 ? [`bass=g=${bass}`] : []),
    ].join(',');
    if (reverb === 0) {
      return `${base},${HEADROOM}[fx]`;
    }
    const color = toneStep(tone);
    return [
      `${base}[s]`,
      '[s]asplit[dry][wet]',
      `[wet][1:a]afir=dry=10:wet=10${color}[room]`,
      `[dry][room]amix=inputs=2:weights='1 ${reverb}':normalize=0,${HEADROOM}[fx]`,
    ].join(';');
  };

  const render = async (id, source, settings) => {
    const { stdout } = await run('ffprobe', [
      '-v', 'error', '-select_streams', 'a:0',
      '-show_entries', 'stream=sample_rate:format=duration', '-of', 'json', source,
    ]);
    const probe = JSON.parse(stdout);
    const sampleRate = Number(probe.streams?.[0]?.sample_rate);
    const duration = Number(probe.format?.duration);
    if (!sampleRate) {
      throw new UserError('Ce fichier ne contient pas de son.');
    }
    if (!(duration > 0)) {
      throw new UserError('La durée de ce fichier est illisible.');
    }
    // le passage choisi, dans le morceau
    const end = settings.end > settings.start ? Math.min(settings.end, duration) : duration;
    const cut = { start: settings.start, end, duration };
    if (end - settings.start < 1) {
      throw new UserError('Le passage choisi est trop court.');
    }
    if (end - settings.start > MAX_DURATION) {
      throw new UserError(duration > MAX_DURATION && settings.start === 0 && settings.end === 0
        ? 'Ce morceau dépasse 20 minutes : choisis un passage.'
        : 'Le passage choisi dépasse 20 minutes.');
    }

    const inputs = ['-i', source];
    if (settings.reverb > 0) {
      inputs.push('-i', await getImpulse(settings.size));
    }
    const filter = buildFilter(settings, sampleRate, cut);
    const after = afterSteps(settings).map((step) => `${step},`).join('');

    // même volume perçu que l'original : on mesure l'original, puis le résultat
    const original = readLoudnorm(
      (await run('ffmpeg', ['-i', source, '-map', '0:a:0', '-af', [...cutSteps(cut), 'loudnorm=print_format=json'].join(','), '-f', 'null', '-'])).stderr,
    );
    const target = Math.min(-8, Math.max(-18, Number(original.input_i) || -14));
    const measured = clampMeasures(readLoudnorm(
      (await run('ffmpeg', [...inputs, '-filter_complex', `${filter};[fx]loudnorm=print_format=json[out]`, '-map', '[out]', '-f', 'null', '-'])).stderr,
    ));
    // le gain qui ramène au volume de l'original, puis un limiteur à -1 dB
    // pour les crêtes de la réverb (sans lui, le résultat sort plus faible)
    const gain = Math.min(60, target - measured.input_i).toFixed(2);
    const output = path.join(directory, `${id}.mp3`);
    await run('ffmpeg', [
      '-y', ...inputs,
      '-filter_complex', `${filter};[fx]volume=${gain}dB,${after}alimiter=limit=0.891:level=0,aresample=${OUTPUT_RATE}[out]`,
      '-map', '[out]', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '192k', output,
    ]);
    return output;
  };

  const start = async (id, source, settings) => {
    const job = { status: 'pending', filePath: null };
    jobs.set(id, job);
    try {
      job.filePath = await inTurn(() => render(id, source, settings));
      job.status = 'ready';
    } catch (error) {
      console.error(`Effet ${id} : ${error.message}`);
      job.status = 'error';
      job.error = error instanceof UserError ? error.message : null;
      removeFiles(id);
    } finally {
      fs.rmSync(source, { force: true });
    }
    setTimeout(() => {
      jobs.delete(id);
      removeFiles(id);
    }, LIFETIME).unref();
  };

  const register = (app) => {
    app.post('/effects', (req, res) => {
      const settings = parseSettings(req.query);
      if (!settings) {
        return res.status(400).send('Invalid settings');
      }
      const declared = Number(req.headers['content-length']);
      if (declared > MAX_UPLOAD) {
        return res.status(413).send('File too large');
      }
      if (isOverLimit(req.ip)) {
        return res.status(429).send('Too many requests');
      }
      console.log(`POST /effects ${JSON.stringify(settings)}`);

      const id = randomUUID();
      const source = path.join(directory, `${id}.upload`);
      const file = fs.createWriteStream(source);
      const received = { bytes: 0, failed: false };
      const fail = (status, message) => {
        if (received.failed) {
          return;
        }
        received.failed = true;
        file.destroy();
        fs.rmSync(source, { force: true });
        if (!res.headersSent) {
          res.status(status).send(message);
        }
      };

      req.on('data', (chunk) => {
        received.bytes += chunk.length;
        if (received.bytes > MAX_UPLOAD) {
          fail(413, 'File too large');
          req.destroy();
        }
      });
      req.on('aborted', () => fail(400, 'Upload interrupted'));
      file.on('error', () => fail(500, 'Server Error'));
      req.pipe(file);
      file.on('finish', () => {
        if (received.failed) {
          return;
        }
        if (received.bytes === 0) {
          return fail(400, 'Empty file');
        }
        start(id, source, settings);
        res.status(202).json({ id });
      });
    });

    // avant /effects/:id, qui la prendrait sinon pour un id
    app.get('/effects/impulse', async (req, res) => {
      const value = Number(req.query.size);
      if (req.query.size === undefined || !Number.isFinite(value)) {
        return res.status(400).send('Invalid size');
      }
      const { min, max, step } = SETTINGS.size;
      const size = Math.round(Math.min(max, Math.max(min, value)) / step) * step;
      try {
        res.set('Cache-Control', 'public, max-age=86400');
        res.sendFile(await getImpulse(size));
      } catch (error) {
        console.error(`Impulse ${size} : ${error.message}`);
        res.status(500).send('Server Error');
      }
    });

    app.get('/effects/:id', (req, res) => {
      const job = jobs.get(req.params.id);
      if (!job) {
        return res.status(404).send('Unknown effect');
      }
      res.json({ status: job.status, ...(job.error && { error: job.error }) });
    });

    app.get('/effects/:id/file', (req, res) => {
      const { id } = req.params;
      const job = jobs.get(id);
      if (job?.status !== 'ready') {
        return res.status(404).send('File not ready');
      }
      res.download(job.filePath, (error) => {
        if (error) {
          console.error(`Error sending file: ${error.message}`);
          return;
        }
        jobs.delete(id);
        removeFiles(id);
      });
    });
  };

  return { register };
};

module.exports = { createEffects, parseSettings };
