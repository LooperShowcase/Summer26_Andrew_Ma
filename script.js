// script.js
import { draw, start_camera } from "./draw.js";

const canvas_w = 640;
const canvas_h = 480;
const fruit_size = 38;
const spawn_wait = 3000;
const max_lives = 3;
const trail_len = 16;

// Audio Context & Web Audio Sound Synthesis
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx;
let fuseAudioNode = null;
let fuseGainNode = null;

function initAudio() {
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === "suspended") audioCtx.resume();
}

function playSliceSound() {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(900, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(220, audioCtx.currentTime + 0.08);

  gain.gain.setValueAtTime(0.35, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.08);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.08);
}

function playWhooshSound() {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = "triangle";
  osc.frequency.setValueAtTime(350, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.12);

  gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.12);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.12);
}

function playComboSound(count) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(400 + count * 150, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(800 + count * 200, audioCtx.currentTime + 0.2);

  gain.gain.setValueAtTime(0.4, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.2);
}

function playBombSound() {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;

  const subOsc = audioCtx.createOscillator();
  const subGain = audioCtx.createGain();
  subOsc.type = "sine";
  subOsc.frequency.setValueAtTime(220, now);
  subOsc.frequency.exponentialRampToValueAtTime(25, now + 0.55);

  subGain.gain.setValueAtTime(0.32, now);
  subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

  subOsc.connect(subGain);
  subGain.connect(audioCtx.destination);
  subOsc.start(now);
  subOsc.stop(now + 0.55);

  const bufferSize = audioCtx.sampleRate * 0.35;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const noiseNode = audioCtx.createBufferSource();
  noiseNode.buffer = buffer;

  const filter = audioCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(900, now);
  filter.frequency.exponentialRampToValueAtTime(60, now + 0.35);

  const noiseGain = audioCtx.createGain();
  noiseGain.gain.setValueAtTime(0.22, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

  noiseNode.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(audioCtx.destination);
  noiseNode.start(now);
}

function playMissSound() {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = "triangle";
  osc.frequency.setValueAtTime(300, audioCtx.currentTime);
  osc.frequency.linearRampToValueAtTime(120, audioCtx.currentTime + 0.15);

  gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.15);
}

function updateFuseSound(isBombOnScreen) {
  if (!audioCtx) return;

  if (isBombOnScreen) {
    if (!fuseAudioNode) {
      const bufferSize = audioCtx.sampleRate * 2;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      fuseAudioNode = audioCtx.createBufferSource();
      fuseAudioNode.buffer = buffer;
      fuseAudioNode.loop = true;

      fuseGainNode = audioCtx.createGain();
      fuseGainNode.gain.setValueAtTime(0.12, audioCtx.currentTime);

      fuseAudioNode.connect(fuseGainNode);
      fuseGainNode.connect(audioCtx.destination);
      fuseAudioNode.start();
    }
  } else {
    if (fuseAudioNode) {
      fuseAudioNode.stop();
      fuseAudioNode.disconnect();
      fuseAudioNode = null;
      fuseGainNode = null;
    }
  }
}

const fruit_list = [
  { emoji: "🍉", label: "watermelon", color: "#ff3b30" },
  { emoji: "🍇", label: "grape", color: "#af52de" },
  { emoji: "🍈", label: "melon", color: "#34c759" },
  { emoji: "🍋", label: "lemon", color: "#ffcc00" },
  { emoji: "🍎", label: "apple", color: "#ff2d55" },
  { emoji: "🍌", label: "banana", color: "#ffe600" },
  { emoji: "🍓", label: "strawberry", color: "#ff3b30" },
  { emoji: "🥑", label: "avocado", color: "#5856d6" },
  { emoji: "🍒", label: "cherry", color: "#ff2d55" },
  { emoji: "🍑", label: "peach", color: "#ff9500" },
  { emoji: "🍍", label: "pineapple", color: "#ffcc00" },
  { emoji: "🫐", label: "blueberry", color: "#007aff" },
  { emoji: "🥝", label: "kiwi", color: "#8e8e93" },
  { emoji: "🥭", label: "mango", color: "#ff9500" },
];

const canvas = document.getElementById("output-canvas");
const ctx = canvas ? canvas.getContext("2d") : null;
const video_el = document.getElementById("input-video");

let fruits, halves, trail, popups, particles, sparks, score, lives, is_game_over, last_drop, shake;
let next_bomb_time = 0;
let last_whoosh_time = 0;
let camera_started = false;
let show_camera_bg = false;
let finger_x = null;
let finger_y = null;
let animationFrameId = null;
let highScore = parseInt(localStorage.getItem("fruit_ninja_highscore") || "0", 10);

function get_random_bomb_interval() {
  return Math.random() * 4000 + 3000;
}

function new_game() {
  fruits = [];
  halves = [];
  trail = [];
  popups = [];
  particles = [];
  sparks = [];
  score = 0;
  lives = max_lives;
  is_game_over = false;
  shake = 0;
  last_drop = performance.now();
  next_bomb_time = performance.now() + get_random_bomb_interval();
  updateFuseSound(false);

  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
}

function trigger_game_over() {
  is_game_over = true;
  shake = 30;
  updateFuseSound(false);
  playBombSound();

  if (score > highScore) {
    highScore = score;
    localStorage.setItem("fruit_ninja_highscore", highScore.toString());
  }

  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }

  const finalScoreEl = document.getElementById("final-score") || document.getElementById("final-score-text");
  if (finalScoreEl) finalScoreEl.textContent = score;

  const highScoreEl = document.getElementById("high-score");
  if (highScoreEl) highScoreEl.textContent = highScore;

  const startOverlay = document.getElementById("start-overlay");
  const gameOverOverlay = document.getElementById("game-over-overlay") || document.getElementById("gameover-overlay");

  if (startOverlay) startOverlay.style.display = "none";
  if (gameOverOverlay) {
    gameOverOverlay.style.display = "flex";
    gameOverOverlay.classList.remove("hidden");
  }
}

function spawn_particles(x, y, color) {
  for (let i = 0; i < 20; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 9 + 3;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: Math.random() * 6 + 3,
      color: color || "#00ffcc",
      alpha: 1,
    });
  }
}

function spawn_sparks(x, y) {
  for (let i = 0; i < 3; i++) {
    sparks.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 10,
      size: Math.random() * 4 + 2,
      color: Math.random() > 0.5 ? "#00ffcc" : "#ffffff",
      alpha: 1,
    });
  }
}

function spawn_fruit_halves(fruit) {
  halves.push({
    x: fruit.x - 8,
    y: fruit.y,
    vx: fruit.speedX - (Math.random() * 3 + 2),
    vy: fruit.speedY - 1,
    rotation: fruit.rotation,
    rotSpeed: -0.15,
    emoji: fruit.emoji,
    side: "left",
    alpha: 1
  });
  halves.push({
    x: fruit.x + 8,
    y: fruit.y,
    vx: fruit.speedX + (Math.random() * 3 + 2),
    vy: fruit.speedY - 1,
    rotation: fruit.rotation,
    rotSpeed: 0.15,
    emoji: fruit.emoji,
    side: "right",
    alpha: 1
  });
}

function toss_fruit() {
  const pick = fruit_list[Math.floor(Math.random() * fruit_list.length)];
  fruits.push({
    x: Math.random() * (canvas_w - 140) + 70,
    y: canvas_h + fruit_size,
    speedX: (Math.random() - 0.5) * 8,
    speedY: -(Math.random() * 5 + 19.5),
    gravity: 0.52,
    rotation: Math.random() * Math.PI,
    rotSpeed: (Math.random() - 0.5) * 0.3,
    emoji: pick.emoji,
    label: pick.label,
    color: pick.color,
  });
}

function toss_bomb() {
  fruits.push({
    x: Math.random() * (canvas_w - 140) + 70,
    y: canvas_h + fruit_size,
    speedX: (Math.random() - 0.5) * 8,
    speedY: -(Math.random() * 5 + 19.5),
    gravity: 0.52,
    rotation: Math.random() * Math.PI,
    rotSpeed: (Math.random() - 0.5) * 0.3,
    emoji: "💣",
    label: "bomb",
    color: "#ff3b30",
  });
}

function check_slice() {
  if (finger_x === null || finger_y === null) return;

  let slicedInThisSwipe = 0;
  let sliceX = finger_x;
  let sliceY = finger_y;

  fruits = fruits.filter((f) => {
    const distance = Math.hypot(finger_x - f.x, finger_y - f.y);
    if (distance < fruit_size * 1.3) {
      if (f.label === "bomb") {
        spawn_particles(f.x, f.y, "#ff1100");
        trigger_game_over();
      } else {
        slicedInThisSwipe++;
        sliceX = f.x;
        sliceY = f.y;
        score++;
        shake = 7;
        spawn_particles(f.x, f.y, f.color);
        spawn_fruit_halves(f);
      }
      return false;
    }
    return true;
  });

  if (slicedInThisSwipe > 0) {
    if (slicedInThisSwipe >= 2) {
      const bonus = slicedInThisSwipe;
      score += bonus;
      playComboSound(slicedInThisSwipe);
      popups.push({
        x: sliceX,
        y: sliceY,
        text: `COMBO x${slicedInThisSwipe} (+${slicedInThisSwipe + bonus})`,
        born: performance.now(),
        isCombo: true
      });
    } else {
      playSliceSound();
      popups.push({ x: sliceX, y: sliceY, text: "+1", born: performance.now() });
    }
  }
}

// =========================================================================
// UPDATED GAME LOOP FUNCTION
// =========================================================================
function game_loop() {
  const now = performance.now();

  if (is_game_over) return;

  if (shake > 0) shake *= 0.85;

  // Drop fruit timer
  if (now - last_drop > spawn_wait) {
    toss_fruit();
    if (Math.random() > 0.4) toss_fruit();
    last_drop = now;
  }

  // Bomb timer
  if (now >= next_bomb_time) {
    toss_bomb();
    next_bomb_time = now + get_random_bomb_interval();
  }

  // Update trail
  if (finger_x !== null && finger_y !== null) {
    if (trail.length > 0) {
      const prev = trail[trail.length - 1];
      const dist = Math.hypot(finger_x - prev.x, finger_y - prev.y);
      if (dist > 15) {
        spawn_sparks(finger_x, finger_y);
        if (now - last_whoosh_time > 280) {
          playWhooshSound();
          last_whoosh_time = now;
        }
      }
    }
    trail.push({ x: finger_x, y: finger_y });
    if (trail.length > trail_len) trail.shift();
  } else {
    trail = [];
  }

  // Move particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.22;
    p.alpha -= 0.03;
    if (p.alpha <= 0) particles.splice(i, 1);
  }

  // Move sparks
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.alpha -= 0.08;
    s.size *= 0.92;
    if (s.alpha <= 0) sparks.splice(i, 1);
  }

  // Move fruit halves
  for (let i = halves.length - 1; i >= 0; i--) {
    const h = halves[i];
    h.x += h.vx;
    h.y += h.vy;
    h.vy += 0.45;
    h.rotation += h.rotSpeed;
    h.alpha -= 0.015;
    if (h.alpha <= 0 || h.y > canvas_h + 50) halves.splice(i, 1);
  }

  // Move fruits & check offscreen miss
  let hasActiveBomb = false;
  for (let i = fruits.length - 1; i >= 0; i--) {
    const f = fruits[i];
    f.x += f.speedX;
    f.y += f.speedY;
    f.speedY += f.gravity;
    f.rotation += f.rotSpeed;

    if (f.x <= fruit_size) {
      f.x = fruit_size;
      f.speedX *= -0.85;
    } else if (f.x >= canvas_w - fruit_size) {
      f.x = canvas_w - fruit_size;
      f.speedX *= -0.85;
    }

    if (f.label === "bomb") hasActiveBomb = true;

    if (f.y > canvas_h + fruit_size + 40 && f.speedY > 0) {
      if (f.label !== "bomb") {
        lives--;
        shake = 12;
        playMissSound();
        if (lives <= 0) {
          trigger_game_over();
          return;
        }
      }
      fruits.splice(i, 1);
    }
  }

  updateFuseSound(hasActiveBomb);
  check_slice();

  // Draw scene and update popups
  if (ctx) {
    const result = draw(now, {
      ctx, video_el, canvas_w, canvas_h, fruit_size, max_lives, show_camera_bg,
      fruits, halves, trail, popups, particles, sparks, score, lives, finger_x, finger_y, shake
    });

    if (result && result.updatedPopups) popups = result.updatedPopups;
  }

  if (lives <= 0 || is_game_over) {
    trigger_game_over();
    return;
  }

  animationFrameId = requestAnimationFrame(game_loop);
}

function start_game() {
  initAudio();

  const startOverlay = document.getElementById("start-overlay");
  const gameOverOverlay = document.getElementById("game-over-overlay") || document.getElementById("gameover-overlay");

  if (startOverlay) startOverlay.style.display = "none";
  if (gameOverOverlay) {
    gameOverOverlay.style.display = "none";
    gameOverOverlay.classList.add("hidden");
  }

  new_game();

  if (!camera_started) {
    camera_started = true;
    start_camera(video_el, canvas_w, canvas_h, (x, y) => {
      finger_x = x;
      finger_y = y;
    });
  }

  animationFrameId = requestAnimationFrame(game_loop);
}

function restart_game() {
  start_game();
}

function updateBgToggleUI() {
  const toggleButtons = document.querySelectorAll(".bg-toggle-btn, #bg-toggle-btn");

  toggleButtons.forEach((btn) => {
    const labelSpan = btn.querySelector("#bg-mode-label");
    if (labelSpan) {
      labelSpan.textContent = show_camera_bg ? "LIVE CAMERA" : "NINJA DOJO";
    } else {
      btn.textContent = show_camera_bg ? "BACKGROUND: LIVE CAMERA" : "BACKGROUND: NINJA DOJO";
    }
    btn.classList.toggle("active", show_camera_bg);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const startBtn = document.getElementById("start-btn");
  const restartBtn = document.getElementById("restart-btn");

  if (startBtn) startBtn.addEventListener("click", start_game);
  if (restartBtn) restartBtn.addEventListener("click", restart_game);

  const bgToggleBtns = document.querySelectorAll(".bg-toggle-btn, #bg-toggle-btn");
  bgToggleBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      show_camera_bg = !show_camera_bg;
      updateBgToggleUI();
    });
  });

  updateBgToggleUI();

  const startOverlay = document.getElementById("start-overlay");
  const gameOverOverlay = document.getElementById("game-over-overlay") || document.getElementById("gameover-overlay");

  if (startOverlay) startOverlay.style.display = "flex";
  if (gameOverOverlay) {
    gameOverOverlay.style.display = "none";
    gameOverOverlay.classList.add("hidden");
  }
});

window.start_game = start_game;
window.restart_game = restart_game;