const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const healthEl = document.getElementById("health");
const ammoEl = document.getElementById("ammo");
const waveEl = document.getElementById("wave");
const scoreEl = document.getElementById("score");
const cratesEl = document.getElementById("crates");
const crateTimerEl = document.getElementById("crateTimer");
const healthCratesEl = document.getElementById("healthCrates");
const healthCrateTimerEl = document.getElementById("healthCrateTimer");
const musicTrack = document.getElementById("musicTrack");
const overlay = document.getElementById("overlay");
const startButton = document.getElementById("start");
const sitePlayButton = document.getElementById("sitePlay");
const siteOptionsButton = document.getElementById("siteOptions");
const optionsButton = document.getElementById("options");
const creditsButton = document.getElementById("credits");
const mainMenuContent = document.getElementById("mainMenuContent");
const optionsPanel = document.getElementById("optionsPanel");
const creditsPanel = document.getElementById("creditsPanel");
const sensitivitySlider = document.getElementById("sensitivitySlider");
const sensitivityValue = document.getElementById("sensitivityValue");
const fpsCapSlider = document.getElementById("fpsCapSlider");
const fpsCapValue = document.getElementById("fpsCapValue");
const musicToggle = document.getElementById("musicToggle");
const musicValue = document.getElementById("musicValue");
const backToMenuButton = document.getElementById("backToMenu");
const backFromCreditsButton = document.getElementById("backFromCredits");
const reloadButton = document.getElementById("reload");
const menuButton = document.getElementById("menu");
const moveNub = document.getElementById("moveNub");
const aimNub = document.getElementById("aimNub");

const world = { width: 2600, height: 1400 };
const view = {
  width: innerWidth,
  height: innerHeight,
  left: 0,
  top: 0,
};
const keys = new Set();
const input = {
  move: { x: 0, y: 0, id: null },
  aim: { x: 0, y: 0, id: null },
};
const mouse = {
  x: view.width / 2,
  y: view.height / 2,
  down: false,
  active: false,
};

const waveSettings = {
  initialZombies: 4,
  initialKills: 8,
  killsAddedPerWave: 4,
  startingCap: 7,
  capAddedPerWave: 2,
  firstSpawnDelay: 2.35,
  spawnDelayDropPerWave: 0.05,
  minimumSpawnDelay: 0.8,
};
const crateSettings = {
  maxPerWave: 50,
  spawnDelay: 15,
  refillAmount: 50,
  healAmount: 35,
};
const playerArt = {
  muzzleDistance: 31,
};
const settings = {
  sensitivity: 1,
  fpsCap: 60,
  music: true,
};

let state;
let lastTime = 0;
let lastFrameTime = 0;
let nextFrameTime = 0;
let fireTimer = 0;
let spawnTimer = 0;
let crateTimer = crateSettings.spawnDelay;
let healthCrateTimer = crateSettings.spawnDelay;
let hudTimer = 0;
let shake = 0;
let forestCanvas;
let fpsFrames = 0;
let fpsLastTime = 0;
const hudCache = {
  health: "",
  ammo: "",
  wave: "",
  score: "",
  crates: "",
  crateTimer: "",
  healthCrates: "",
  healthCrateTimer: "",
};
let audioContext;
let lastSoundAt = 0;
let musicTimer;
let musicStep = 0;
let musicRunning = false;

function getAudioContext() {
  if (!audioContext) {
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) return null;
    audioContext = new AudioEngine();
  }
  if (audioContext.state === "suspended") audioContext.resume();
  return audioContext;
}

function playTone(frequency, duration, type = "sine", volume = 0.08, slideTo = frequency) {
  const audio = getAudioContext();
  if (!audio) return;
  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

function playMusicTone(frequency, duration, type = "sine", volume = 0.035, slideTo = frequency) {
  const audio = getAudioContext();
  if (!audio) return;
  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.04);
}

function playNoise(duration, volume = 0.08) {
  const audio = getAudioContext();
  if (!audio) return;
  const now = audio.currentTime;
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = audio.createBufferSource();
  const gain = audio.createGain();
  source.buffer = buffer;
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(gain);
  gain.connect(audio.destination);
  source.start(now);
}

function playMusicBeat(volume = 0.045) {
  const audio = getAudioContext();
  if (!audio) return;
  const now = audio.currentTime;
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.16), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(140, now);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  source.buffer = buffer;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(audio.destination);
  source.start(now);
}

function scheduleMusicLoop() {
  if (!musicRunning) return;
  const bassNotes = [55, 55, 65.41, 61.74, 55, 82.41, 73.42, 61.74];
  const leadNotes = [220, 246.94, 261.63, 329.63, 293.66, 261.63, 246.94, 196];
  const step = musicStep % 16;

  if (step % 2 === 0) playMusicBeat(step % 8 === 0 ? 0.07 : 0.04);
  if (step % 4 === 0) playMusicTone(bassNotes[(step / 2) % bassNotes.length], 0.58, "sawtooth", 0.032, 42);
  if (step === 3 || step === 11) playMusicTone(leadNotes[(musicStep / 2) % leadNotes.length], 0.34, "triangle", 0.025, 140);
  if (step === 7 || step === 15) playMusicTone(110, 0.5, "square", 0.018, 92);

  musicStep += 1;
  musicTimer = window.setTimeout(scheduleMusicLoop, 250);
}

function startMusic() {
  if (!settings.music) return;
  getAudioContext();
  if (musicRunning) return;
  musicRunning = true;
  musicTrack.volume = 0.42;
  musicTrack.currentTime = 0;
  const playRequest = musicTrack.play();
  if (playRequest) playRequest.catch(() => {
    musicRunning = false;
  });
}

function stopMusic() {
  musicRunning = false;
  if (musicTimer) window.clearTimeout(musicTimer);
  musicTimer = undefined;
  musicTrack.pause();
}

function playSound(name) {
  const now = performance.now();
  if (name !== "shoot" && now - lastSoundAt < 24) return;
  lastSoundAt = now;
  if (name === "shoot") {
    playNoise(0.045, 0.06);
    playTone(170, 0.055, "square", 0.045, 70);
  } else if (name === "reload") {
    playTone(220, 0.07, "triangle", 0.05, 300);
    window.setTimeout(() => playTone(360, 0.06, "triangle", 0.045, 260), 90);
  } else if (name === "hit") {
    playTone(130, 0.08, "sawtooth", 0.04, 80);
  } else if (name === "kill") {
    playTone(90, 0.14, "sawtooth", 0.05, 45);
    playNoise(0.08, 0.035);
  } else if (name === "ammo") {
    playTone(560, 0.08, "triangle", 0.055, 760);
  } else if (name === "heal") {
    playTone(440, 0.08, "sine", 0.05, 660);
    window.setTimeout(() => playTone(660, 0.09, "sine", 0.04, 880), 70);
  } else if (name === "hurt") {
    playTone(180, 0.18, "square", 0.06, 75);
  } else if (name === "wave") {
    playTone(260, 0.09, "triangle", 0.05, 390);
    window.setTimeout(() => playTone(390, 0.12, "triangle", 0.045, 520), 85);
    window.setTimeout(() => playMusicTone(82.41, 0.7, "sawtooth", 0.045, 55), 130);
  } else if (name === "over") {
    playTone(160, 0.35, "sawtooth", 0.055, 45);
  } else if (name === "button") {
    playTone(420, 0.055, "triangle", 0.035, 520);
  }
}

function resetGame() {
  mouse.x = view.width / 2;
  mouse.y = view.height / 2;
  mouse.active = false;
  state = {
    running: true,
    gameOver: false,
    player: {
      x: world.width / 2,
      y: world.height / 2,
      r: 17,
      angle: 0,
      speed: 255,
      health: 100,
      ammo: 50,
      maxAmmo: 50,
      reload: 0,
      invuln: 0,
    },
    zombies: [],
    bullets: [],
    particles: [],
    crates: [],
    healthCrates: [],
    trees: makeForest(),
    score: 0,
    wave: 1,
    waveKills: 0,
    neededKills: waveSettings.initialKills,
    cratesSpawnedThisWave: 0,
    healthCratesSpawnedThisWave: 0,
  };
  renderForestBackground();
  spawnTimer = waveSettings.firstSpawnDelay;
  crateTimer = 7;
  healthCrateTimer = 7;
  hudTimer = 0;
  for (let i = 0; i < waveSettings.initialZombies; i += 1) spawnZombie();
  updateHud(true);
}

function resize() {
  const dpr = Math.max(1, Math.min(1.25, window.devicePixelRatio || 1));
  const wideWidth = Math.min(innerWidth, innerHeight * (16 / 9));
  const wideHeight = wideWidth * (9 / 16);
  view.width = Math.floor(wideWidth);
  view.height = Math.floor(wideHeight);
  view.left = Math.floor((innerWidth - view.width) / 2);
  view.top = Math.floor((innerHeight - view.height) / 2);
  canvas.width = Math.floor(view.width * dpr);
  canvas.height = Math.floor(view.height * dpr);
  canvas.style.width = `${view.width}px`;
  canvas.style.height = `${view.height}px`;
  canvas.style.left = `${view.left}px`;
  canvas.style.top = `${view.top}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function clamp(value, min, max) {
  if (max < min) return min;
  return Math.max(min, Math.min(max, value));
}

function length(x, y) {
  return Math.hypot(x, y) || 1;
}

function makeForest() {
  const trees = [];
  for (let i = 0; i < 92; i += 1) {
    const x = 70 + Math.random() * (world.width - 140);
    const y = 70 + Math.random() * (world.height - 140);
    if (Math.hypot(x - world.width / 2, y - world.height / 2) < 160) continue;
    trees.push({
      x,
      y,
      r: 24 + Math.random() * 24,
      trunk: 7 + Math.random() * 5,
      shade: Math.random(),
    });
  }
  return trees;
}

function renderForestBackground() {
  forestCanvas = document.createElement("canvas");
  forestCanvas.width = world.width;
  forestCanvas.height = world.height;
  const bg = forestCanvas.getContext("2d");

  bg.fillStyle = "#1b1c15";
  bg.fillRect(0, 0, world.width, world.height);
  for (let x = 0; x < world.width; x += 120) {
    for (let y = 0; y < world.height; y += 120) {
      bg.fillStyle = (x + y) % 240 === 0 ? "rgba(72, 72, 47, 0.18)" : "rgba(42, 45, 32, 0.18)";
      bg.fillRect(x, y, 118, 118);
    }
  }
  drawGrassTexture(bg);

  for (const tree of state.trees) {
    bg.fillStyle = "rgba(5, 5, 4, 0.28)";
    bg.beginPath();
    bg.ellipse(tree.x + 8, tree.y + 10, tree.r * 0.78, tree.r * 0.42, 0.4, 0, Math.PI * 2);
    bg.fill();
    bg.fillStyle = "#3d3229";
    bg.beginPath();
    bg.arc(tree.x, tree.y, tree.trunk, 0, Math.PI * 2);
    bg.fill();
    bg.fillStyle = tree.shade > 0.55 ? "#5d6043" : "#444935";
    bg.beginPath();
    bg.arc(tree.x, tree.y - 7, tree.r, 0, Math.PI * 2);
    bg.fill();
    bg.fillStyle = "rgba(139, 134, 96, 0.26)";
    bg.beginPath();
    bg.arc(tree.x - tree.r * 0.24, tree.y - tree.r * 0.42, tree.r * 0.42, 0, Math.PI * 2);
    bg.fill();
  }

  bg.strokeStyle = "rgba(207, 197, 169, 0.1)";
  bg.lineWidth = 4;
  bg.strokeRect(8, 8, world.width - 16, world.height - 16);
}

function drawGrassTexture(bg) {
  bg.save();
  bg.lineCap = "round";

  for (let i = 0; i < 520; i += 1) {
    const x = Math.random() * world.width;
    const y = Math.random() * world.height;
    const w = 24 + Math.random() * 70;
    const h = 10 + Math.random() * 34;
    bg.fillStyle = Math.random() > 0.55 ? "rgba(88, 96, 59, 0.16)" : "rgba(25, 28, 18, 0.2)";
    bg.beginPath();
    bg.ellipse(x, y, w, h, Math.random() * Math.PI, 0, Math.PI * 2);
    bg.fill();
  }

  for (let i = 0; i < 2600; i += 1) {
    const x = Math.random() * world.width;
    const y = Math.random() * world.height;
    const blade = 4 + Math.random() * 10;
    const lean = (Math.random() - 0.5) * 8;
    bg.strokeStyle = Math.random() > 0.72 ? "rgba(118, 124, 73, 0.28)" : "rgba(55, 67, 42, 0.26)";
    bg.lineWidth = Math.random() > 0.82 ? 2 : 1;
    bg.beginPath();
    bg.moveTo(x, y);
    bg.lineTo(x + lean, y - blade);
    bg.stroke();
  }

  for (let i = 0; i < 170; i += 1) {
    const x = Math.random() * world.width;
    const y = Math.random() * world.height;
    bg.strokeStyle = "rgba(131, 142, 78, 0.34)";
    bg.lineWidth = 2;
    for (let blade = 0; blade < 5; blade += 1) {
      const angle = -Math.PI / 2 + (blade - 2) * 0.22;
      const len = 9 + Math.random() * 11;
      bg.beginPath();
      bg.moveTo(x, y);
      bg.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      bg.stroke();
    }
  }

  bg.restore();
}

function getCamera() {
  const player = state.player;
  return {
    x: clamp(player.x - view.width / 2, 0, world.width - view.width),
    y: clamp(player.y - view.height / 2, 0, world.height - view.height),
  };
}

function screenToGame(clientX, clientY) {
  return {
    x: clamp(clientX - view.left, 0, view.width),
    y: clamp(clientY - view.top, 0, view.height),
  };
}

function aimAtScreenPoint(x, y) {
  if (!state?.running) return;
  const camera = getCamera();
  const player = state.player;
  player.angle = Math.atan2(y + camera.y - player.y, x + camera.x - player.x);
}

function spawnZombie() {
  const edge = Math.floor(Math.random() * 4);
  const margin = 80;
  let x = Math.random() * world.width;
  let y = Math.random() * world.height;
  if (edge === 0) y = -margin;
  if (edge === 1) x = world.width + margin;
  if (edge === 2) y = world.height + margin;
  if (edge === 3) x = -margin;

  const tough = Math.random() < Math.min(0.35, state.wave * 0.035);
  state.zombies.push({
    x,
    y,
    r: tough ? 19 : 15,
    hp: tough ? 3 : 2,
    speed: (tough ? 58 : 78) + state.wave * 4 + Math.random() * 16,
    bite: 13 + state.wave * 0.8,
    wobble: Math.random() * Math.PI * 2,
  });
}

function spawnAmmoCrate() {
  if (state.cratesSpawnedThisWave >= crateSettings.maxPerWave) return;
  const point = getCrateSpawnPoint();
  state.crates.push({ x: point.x, y: point.y, r: 15, pulse: Math.random() * Math.PI * 2 });
  state.cratesSpawnedThisWave += 1;
  updateHud();
}

function spawnHealthCrate() {
  if (state.healthCratesSpawnedThisWave >= crateSettings.maxPerWave) return;
  const point = getCrateSpawnPoint();
  state.healthCrates.push({ x: point.x, y: point.y, r: 15, pulse: Math.random() * Math.PI * 2 });
  state.healthCratesSpawnedThisWave += 1;
  updateHud();
}

function getCrateSpawnPoint() {
  let x = world.width / 2;
  let y = world.height / 2;
  for (let tries = 0; tries < 40; tries += 1) {
    x = 80 + Math.random() * (world.width - 160);
    y = 80 + Math.random() * (world.height - 160);
    if (Math.hypot(x - state.player.x, y - state.player.y) > 170) break;
  }
  return { x, y };
}

function shoot() {
  const player = state.player;
  if (player.reload > 0 || player.ammo <= 0) {
    if (player.ammo <= 0) reload();
    return;
  }
  player.ammo -= 1;
  fireTimer = 0.18;
  shake = 5;
  playSound("shoot");

  const spread = (Math.random() - 0.5) * 0.08;
  const angle = player.angle + spread;
  const sx = Math.cos(angle);
  const sy = Math.sin(angle);
  state.bullets.push({
    x: player.x + sx * playerArt.muzzleDistance,
    y: player.y + sy * playerArt.muzzleDistance,
    vx: sx * 760,
    vy: sy * 760,
    life: 0.72,
  });
  updateHud();
}

function reload() {
  const player = state.player;
  if (player.reload <= 0 && player.ammo < player.maxAmmo) {
    player.reload = 0.95;
    playSound("reload");
  }
}

function makeParticles(x, y, color, count) {
  const particleCount = Math.min(count, 8);
  for (let i = 0; i < particleCount; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = 45 + Math.random() * 150;
    state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.45, color });
  }
}

function update(dt) {
  if (!state?.running) return;
  const p = state.player;
  fireTimer = Math.max(0, fireTimer - dt);
  spawnTimer -= dt;
  crateTimer -= dt;
  healthCrateTimer -= dt;
  shake = Math.max(0, shake - dt * 20);
  p.invuln = Math.max(0, p.invuln - dt);

  let mx = input.move.x;
  let my = input.move.y;
  if (keys.has("KeyW") || keys.has("ArrowUp")) my -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) my += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;
  const mag = Math.min(1, length(mx, my));
  if (mx || my) {
    const d = length(mx, my);
    p.x = clamp(p.x + (mx / d) * p.speed * mag * dt, 28, world.width - 28);
    p.y = clamp(p.y + (my / d) * p.speed * mag * dt, 28, world.height - 28);
  }

  if (input.aim.x || input.aim.y) {
    p.angle = Math.atan2(input.aim.y, input.aim.x);
    if (fireTimer <= 0) shoot();
  } else if (mouse.active) {
    aimAtScreenPoint(mouse.x, mouse.y);
  }
  if ((keys.has("Space") || mouse.down) && fireTimer <= 0) shoot();

  if (p.reload > 0) {
    p.reload -= dt;
    if (p.reload <= 0) {
      p.ammo = p.maxAmmo;
      updateHud();
    }
  }

  if (spawnTimer <= 0) {
    spawnTimer = Math.max(
      waveSettings.minimumSpawnDelay,
      waveSettings.firstSpawnDelay - state.wave * waveSettings.spawnDelayDropPerWave,
    );
    const zombieCap = waveSettings.startingCap + state.wave * waveSettings.capAddedPerWave;
    if (state.zombies.length < zombieCap) spawnZombie();
  }

  if (crateTimer <= 0) {
    if (state.cratesSpawnedThisWave < crateSettings.maxPerWave) spawnAmmoCrate();
    crateTimer = crateSettings.spawnDelay;
  }

  if (healthCrateTimer <= 0) {
    if (state.healthCratesSpawnedThisWave < crateSettings.maxPerWave) spawnHealthCrate();
    healthCrateTimer = crateSettings.spawnDelay;
  }

  for (const bullet of state.bullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
  }
  state.bullets = state.bullets.filter((b) => b.life > 0);

  for (const z of state.zombies) {
    const dx = p.x - z.x;
    const dy = p.y - z.y;
    const d = length(dx, dy);
    z.wobble += dt * 5;
    z.x += (dx / d) * z.speed * dt + Math.cos(z.wobble) * 5 * dt;
    z.y += (dy / d) * z.speed * dt + Math.sin(z.wobble) * 5 * dt;
    if (d < p.r + z.r && p.invuln <= 0) {
      p.health = Math.max(0, p.health - z.bite);
      p.invuln = 0.45;
      shake = 10;
      playSound("hurt");
      makeParticles(p.x, p.y, "#d34f3f", 9);
      updateHud();
      if (p.health <= 0) endGame();
    }
  }

  for (const bullet of state.bullets) {
    for (const z of state.zombies) {
      if (z.hp <= 0) continue;
      const dx = bullet.x - z.x;
      const dy = bullet.y - z.y;
      const hitRange = z.r + 5;
      if (dx * dx + dy * dy < hitRange * hitRange) {
        bullet.life = 0;
        z.hp -= 1;
        playSound(z.hp <= 0 ? "kill" : "hit");
        makeParticles(z.x, z.y, "#7fa968", 7);
        if (z.hp <= 0) {
          state.score += 10;
          state.waveKills += 1;
          if (state.waveKills >= state.neededKills) nextWave();
          updateHud();
        }
        break;
      }
    }
  }
  state.zombies = state.zombies.filter((z) => z.hp > 0);

  for (const crate of state.crates) {
    crate.pulse += dt * 4;
    const dx = crate.x - p.x;
    const dy = crate.y - p.y;
    const collectRange = crate.r + p.r;
    if (dx * dx + dy * dy < collectRange * collectRange) {
      p.ammo = Math.min(p.maxAmmo, p.ammo + crateSettings.refillAmount);
      p.reload = 0;
      crate.picked = true;
      playSound("ammo");
      makeParticles(crate.x, crate.y, "#f5d478", 12);
      updateHud();
    }
  }
  state.crates = state.crates.filter((crate) => !crate.picked);

  for (const crate of state.healthCrates) {
    crate.pulse += dt * 4;
    const dx = crate.x - p.x;
    const dy = crate.y - p.y;
    const collectRange = crate.r + p.r;
    if (dx * dx + dy * dy < collectRange * collectRange) {
      p.health = Math.min(100, p.health + crateSettings.healAmount);
      crate.picked = true;
      playSound("heal");
      makeParticles(crate.x, crate.y, "#7ff09a", 14);
      updateHud();
    }
  }
  state.healthCrates = state.healthCrates.filter((crate) => !crate.picked);

  for (const bit of state.particles) {
    bit.x += bit.vx * dt;
    bit.y += bit.vy * dt;
    bit.life -= dt;
  }
  state.particles = state.particles.filter((p2) => p2.life > 0);
  hudTimer += dt;
  if (hudTimer >= 0.25) {
    hudTimer = 0;
    updateHud();
  }
}

function nextWave() {
  playSound("wave");
  state.wave += 1;
  state.waveKills = 0;
  state.neededKills += waveSettings.killsAddedPerWave;
  state.player.health = Math.min(100, state.player.health + 18);
  state.player.ammo = state.player.maxAmmo;
  state.crates = [];
  state.healthCrates = [];
  state.cratesSpawnedThisWave = 0;
  state.healthCratesSpawnedThisWave = 0;
  crateTimer = crateSettings.spawnDelay;
  healthCrateTimer = crateSettings.spawnDelay;
  const reinforcementCount = Math.min(3 + Math.floor(state.wave / 2), 7);
  for (let i = 0; i < reinforcementCount; i += 1) spawnZombie();
  updateHud();
}

function endGame() {
  state.running = false;
  state.gameOver = true;
  stopMusic();
  playSound("over");
  mouse.down = false;
  shake = 0;
  document.body.classList.remove("playing");
  overlay.hidden = false;
  overlay.classList.remove("home-menu");
  showMainMenuContent(false);
  overlay.querySelector("h1").textContent = "Overrun";
  overlay.querySelector(".kicker").textContent = "Run Ended";
  overlay.querySelector(".menu-copy").textContent = `Score ${state.score}. The circle got too tight.`;
  overlay.querySelector(".menu-stats").innerHTML = `
    <div><span>Wave</span><strong>${state.wave}</strong></div>
    <div><span>Score</span><strong>${state.score}</strong></div>
    <div><span>Health</span><strong>${Math.ceil(state.player.health)}</strong></div>
  `;
  startButton.textContent = "Try Again";
}

function showHomeMenu() {
  playSound("button");
  stopMusic();
  if (state) state.running = false;
  mouse.down = false;
  shake = 0;
  document.body.classList.remove("playing");
  overlay.hidden = false;
  overlay.classList.add("home-menu");
  showMainMenuContent(false);
  overlay.querySelector("h1").innerHTML = "<span>Last</span><span>Light</span>";
  overlay.querySelector(".kicker").textContent = "Forest Holdout";
  overlay.querySelector(".menu-copy").textContent = "Survive the dead woods, grab ammo and health crates, and hold the forest.";
  overlay.querySelector(".menu-stats").innerHTML = `
    <div><span>Mag</span><strong>50</strong></div>
    <div><span>Crates</span><strong>15s</strong></div>
    <div><span>Medkits</span><strong>15s</strong></div>
  `;
  startButton.textContent = "Play";
}

function showMainMenuContent(play = true) {
  if (play) playSound("button");
  mainMenuContent.hidden = false;
  optionsPanel.hidden = true;
  creditsPanel.hidden = true;
}

function showOptionsPanel(play = true) {
  if (play) playSound("button");
  mainMenuContent.hidden = true;
  optionsPanel.hidden = false;
  creditsPanel.hidden = true;
}

function showCreditsPanel(play = true) {
  if (play) playSound("button");
  mainMenuContent.hidden = true;
  optionsPanel.hidden = true;
  creditsPanel.hidden = false;
}

function startGame() {
  playSound("button");
  startMusic();
  overlay.hidden = true;
  overlay.classList.add("home-menu");
  document.body.classList.add("playing");
  resetGame();
}

function openOptionsFromSite() {
  playSound("button");
  stopMusic();
  if (state) state.running = false;
  mouse.down = false;
  shake = 0;
  document.body.classList.remove("playing");
  overlay.hidden = false;
  overlay.classList.add("home-menu");
  showOptionsPanel(false);
}

function syncSettingsUi() {
  settings.sensitivity = Number(sensitivitySlider.value) / 100;
  settings.fpsCap = Number(fpsCapSlider.value);
  settings.music = musicToggle.checked;
  sensitivityValue.textContent = `${sensitivitySlider.value}%`;
  fpsCapValue.textContent = fpsCapSlider.value;
  musicValue.textContent = settings.music ? "On" : "Off";
  if (!settings.music) stopMusic();
  if (settings.music && document.body.classList.contains("playing")) startMusic();
  lastTime = 0;
  lastFrameTime = 0;
  nextFrameTime = 0;
  fpsFrames = 0;
  fpsLastTime = 0;
}

function updateHud() {
  if (!state) return;
  const p = state.player;
  const next = {
    health: String(Math.ceil(p.health)),
    ammo: p.reload > 0 ? "Reloading" : `${p.ammo} / ${p.maxAmmo}`,
    wave: String(state.wave),
    score: String(state.score),
    crates: `${state.cratesSpawnedThisWave} / ${crateSettings.maxPerWave}`,
    crateTimer: state.cratesSpawnedThisWave >= crateSettings.maxPerWave ? "Max" : `Next ${Math.ceil(crateTimer)}s`,
    healthCrates: `${state.healthCratesSpawnedThisWave} / ${crateSettings.maxPerWave}`,
    healthCrateTimer:
      state.healthCratesSpawnedThisWave >= crateSettings.maxPerWave ? "Max" : `Next ${Math.ceil(healthCrateTimer)}s`,
  };

  if (next.health !== hudCache.health) healthEl.textContent = next.health;
  if (next.ammo !== hudCache.ammo) ammoEl.textContent = next.ammo;
  if (next.wave !== hudCache.wave) waveEl.textContent = next.wave;
  if (next.score !== hudCache.score) scoreEl.textContent = next.score;
  if (next.crates !== hudCache.crates) cratesEl.textContent = next.crates;
  if (next.crateTimer !== hudCache.crateTimer) crateTimerEl.textContent = next.crateTimer;
  if (next.healthCrates !== hudCache.healthCrates) healthCratesEl.textContent = next.healthCrates;
  if (next.healthCrateTimer !== hudCache.healthCrateTimer) healthCrateTimerEl.textContent = next.healthCrateTimer;
  Object.assign(hudCache, next);
}

function drawGround(camera) {
  ctx.fillStyle = "#171812";
  ctx.fillRect(0, 0, view.width, view.height);
  const sourceWidth = Math.min(view.width, world.width - camera.x);
  const sourceHeight = Math.min(view.height, world.height - camera.y);
  ctx.drawImage(forestCanvas, camera.x, camera.y, sourceWidth, sourceHeight, 0, 0, sourceWidth, sourceHeight);
}

function isVisible(entity, camera, pad = 36) {
  return (
    entity.x > camera.x - pad &&
    entity.x < camera.x + view.width + pad &&
    entity.y > camera.y - pad &&
    entity.y < camera.y + view.height + pad
  );
}

function draw() {
  if (!state) return;
  const p = state.player;
  const camera = getCamera();
  if (shake) {
    camera.x += (Math.random() - 0.5) * shake;
    camera.y += (Math.random() - 0.5) * shake;
  }

  drawGround(camera);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  for (const bit of state.particles) {
    if (!isVisible(bit, camera, 12)) continue;
    ctx.globalAlpha = Math.max(0, bit.life * 2);
    ctx.fillStyle = bit.color;
    ctx.beginPath();
    ctx.arc(bit.x, bit.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const bullet of state.bullets) {
    if (!isVisible(bullet, camera, 28)) continue;
    ctx.strokeStyle = "#f5d478";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(bullet.x, bullet.y);
    ctx.lineTo(bullet.x - bullet.vx * 0.025, bullet.y - bullet.vy * 0.025);
    ctx.stroke();
  }

  for (const crate of state.crates) {
    if (!isVisible(crate, camera, 48)) continue;
    drawCrate(crate, "#f5d478", "#73552c", "ammo");
  }

  for (const crate of state.healthCrates) {
    if (!isVisible(crate, camera, 48)) continue;
    drawCrate(crate, "#7ff09a", "#2f6d40", "health");
  }

  for (const z of state.zombies) {
    if (!isVisible(z, camera, 48)) continue;
    ctx.fillStyle = z.hp > 2 ? "#536a44" : "#668653";
    ctx.beginPath();
    ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#222819";
    ctx.beginPath();
    ctx.arc(z.x + Math.cos(z.wobble) * 5, z.y - 5, 3, 0, Math.PI * 2);
    ctx.arc(z.x + Math.sin(z.wobble) * 5, z.y - 5, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  if (p.invuln > 0) ctx.globalAlpha = 0.72;
  drawPlayer();
  ctx.globalAlpha = 1;
  ctx.restore();

  ctx.restore();
}

function drawCrate(crate, glowColor, bodyColor, type) {
  const glow = 0.5 + Math.sin(crate.pulse) * 0.18;
  ctx.fillStyle = hexToRgba(glowColor, glow);
  ctx.beginPath();
  ctx.arc(crate.x, crate.y, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = bodyColor;
  ctx.fillRect(crate.x - 15, crate.y - 12, 30, 24);
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(crate.x - 15, crate.y - 12, 30, 24);
  ctx.fillStyle = glowColor;
  if (type === "health") {
    ctx.fillRect(crate.x - 3, crate.y - 10, 6, 20);
    ctx.fillRect(crate.x - 12, crate.y - 3, 24, 6);
  } else {
    ctx.fillRect(crate.x - 3, crate.y - 10, 6, 20);
    ctx.fillRect(crate.x - 12, crate.y - 2, 24, 5);
  }
}

function hexToRgba(hex, alpha) {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawPlayer() {
  ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
  ctx.beginPath();
  ctx.ellipse(-3, 4, 18, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#e13d35";
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.quadraticCurveTo(7, -17, -12, -14);
  ctx.quadraticCurveTo(-22, -3, -14, 13);
  ctx.quadraticCurveTo(2, 21, 15, 0);
  ctx.fill();

  ctx.strokeStyle = "#ff7669";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-8, -11);
  ctx.quadraticCurveTo(3, -15, 12, -4);
  ctx.stroke();

  ctx.fillStyle = "#f6d7b2";
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#151515";
  ctx.beginPath();
  ctx.arc(4, -3, 2.2, 0, Math.PI * 2);
  ctx.arc(4, 5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1f2329";
  ctx.fillRect(8, -4, 25, 8);
  ctx.fillStyle = "#050607";
  ctx.fillRect(26, -3, 9, 6);
  ctx.fillStyle = "#353b45";
  ctx.fillRect(13, 4, 8, 10);
}

function loop(time) {
  const frameInterval = 1000 / settings.fpsCap;
  if (nextFrameTime && time + 0.5 < nextFrameTime) {
    requestAnimationFrame(loop);
    return;
  }
  if (!nextFrameTime || time - nextFrameTime > frameInterval * 2) {
    nextFrameTime = time + frameInterval;
  } else {
    nextFrameTime += frameInterval;
  }
  lastFrameTime = time;
  const dt = Math.min(0.05, (time - lastTime) / 1000 || 0);
  lastTime = time;
  fpsFrames += 1;
  if (!fpsLastTime) fpsLastTime = time;
  if (time - fpsLastTime >= 1000) {
    canvas.dataset.fps = String(Math.round((fpsFrames * 1000) / (time - fpsLastTime)));
    fpsFrames = 0;
    fpsLastTime = time;
  }
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function setStick(kind, point, element) {
  const rect = element.parentElement.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = point.clientX - cx;
  const dy = point.clientY - cy;
  const d = length(dx, dy);
  const max = 39;
  const nx = (dx / d) * Math.min(max, d);
  const ny = (dy / d) * Math.min(max, d);
  input[kind].x = nx / max;
  input[kind].y = ny / max;
  element.style.transform = `translate(${nx}px, ${ny}px)`;
}

function resetStick(kind, element) {
  input[kind].x = 0;
  input[kind].y = 0;
  input[kind].id = null;
  element.style.transform = "translate(0, 0)";
}

function bindStick(stick, nub, kind) {
  stick.addEventListener("pointerdown", (event) => {
    input[kind].id = event.pointerId;
    stick.setPointerCapture(event.pointerId);
    setStick(kind, event, nub);
  });
  stick.addEventListener("pointermove", (event) => {
    if (input[kind].id === event.pointerId) setStick(kind, event, nub);
  });
  stick.addEventListener("pointerup", (event) => {
    if (input[kind].id === event.pointerId) resetStick(kind, nub);
  });
  stick.addEventListener("pointercancel", (event) => {
    if (input[kind].id === event.pointerId) resetStick(kind, nub);
  });
}

bindStick(document.getElementById("moveStick"), moveNub, "move");
bindStick(document.getElementById("aimStick"), aimNub, "aim");

startButton.addEventListener("click", startGame);
sitePlayButton.addEventListener("click", startGame);
siteOptionsButton.addEventListener("click", openOptionsFromSite);
optionsButton.addEventListener("click", showOptionsPanel);
creditsButton.addEventListener("click", showCreditsPanel);
backToMenuButton.addEventListener("click", showMainMenuContent);
backFromCreditsButton.addEventListener("click", showMainMenuContent);
sensitivitySlider.addEventListener("input", syncSettingsUi);
fpsCapSlider.addEventListener("input", syncSettingsUi);
musicToggle.addEventListener("change", syncSettingsUi);
reloadButton.addEventListener("click", reload);
menuButton.addEventListener("click", showHomeMenu);
canvas.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch") return;
  if (document.body.classList.contains("playing") && mouse.active) {
    mouse.x = clamp(mouse.x + event.movementX * settings.sensitivity, 0, view.width);
    mouse.y = clamp(mouse.y + event.movementY * settings.sensitivity, 0, view.height);
  } else {
    const point = screenToGame(event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
  }
  mouse.active = true;
});
canvas.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "touch" || event.button !== 0) return;
  const point = screenToGame(event.clientX, event.clientY);
  mouse.x = point.x;
  mouse.y = point.y;
  mouse.down = true;
  mouse.active = true;
  aimAtScreenPoint(mouse.x, mouse.y);
  shoot();
});
window.addEventListener("pointerup", (event) => {
  if (event.pointerType !== "touch") mouse.down = false;
});
window.addEventListener("contextmenu", (event) => event.preventDefault());
window.addEventListener("resize", resize);
window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (event.code === "KeyR") reload();
});
window.addEventListener("keyup", (event) => keys.delete(event.code));

resize();
syncSettingsUi();
resetGame();
state.running = false;
requestAnimationFrame(loop);
