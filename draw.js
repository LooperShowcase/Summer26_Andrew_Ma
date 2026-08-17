// draw.js
const Hands = window.Hands;
const Camera = window.Camera;

const petals = Array.from({ length: 18 }, () => ({
  x: Math.random() * 640,
  y: Math.random() * 480,
  speedY: Math.random() * 0.8 + 0.4,
  speedX: Math.sin(Math.random() * Math.PI) * 0.5,
  size: Math.random() * 4 + 3,
  rot: Math.random() * Math.PI,
  rotSpeed: (Math.random() - 0.5) * 0.03,
}));

export function start_camera(video_el, canvas_w, canvas_h, onFingerUpdate) {
  const hands = new Hands({
    locateFile: (f) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`,
  });

  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.5,
  });

  hands.onResults((results) => {
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      const tip = results.multiHandLandmarks[0][8];
      const fx = (1 - tip.x) * canvas_w;
      const fy = tip.y * canvas_h;
      onFingerUpdate(fx, fy);
    } else {
      onFingerUpdate(null, null);
    }
  });

  new Camera(video_el, {
    onFrame: async () => {
      await hands.send({ image: video_el });
    },
    width: canvas_w,
    height: canvas_h,
  }).start();
}

function drawNinjaBackground(ctx, w, h) {
  ctx.save();
  ctx.globalAlpha = 1.0;
  ctx.globalCompositeOperation = "source-over";

  const bgGrad = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.75);
  bgGrad.addColorStop(0, "#231129");
  bgGrad.addColorStop(0.6, "#120817");
  bgGrad.addColorStop(1, "#060209");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.globalAlpha = 0.15;
  const sunGrad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 170);
  sunGrad.addColorStop(0, "#ff1a40");
  sunGrad.addColorStop(0.8, "#aa0022");
  sunGrad.addColorStop(1, "transparent");
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.035)";
  ctx.lineWidth = 2;
  for (let y = 60; y < h; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  for (const p of petals) {
    p.y += p.speedY;
    p.x += Math.sin(p.y * 0.02) * 0.5;
    p.rot += p.rotSpeed;
    if (p.y > h + 10) {
      p.y = -10;
      p.x = Math.random() * w;
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = "rgba(255, 183, 197, 0.4)";
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  ctx.restore();
}

function drawCameraBackground(ctx, video_el, w, h) {
  // Mirror webcam image horizontally to match user motion
  ctx.save();
  ctx.globalAlpha = 1.0;
  ctx.globalCompositeOperation = "source-over";
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video_el, 0, 0, w, h);
  ctx.restore();

  // Dark overlay tint so game elements stay readable
  ctx.save();
  ctx.globalAlpha = 1.0;
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "rgba(10, 5, 20, 0.35)";
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawTopBorder(ctx, w) {
  ctx.save();
  ctx.globalAlpha = 1.0;
  ctx.globalCompositeOperation = "source-over";
  ctx.shadowColor = "#ff0055";
  ctx.shadowBlur = 15;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, "#8a6d1c");
  grad.addColorStop(0.2, "#ffe066");
  grad.addColorStop(0.5, "#ffffff");
  grad.addColorStop(0.8, "#ffe066");
  grad.addColorStop(1, "#8a6d1c");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, 8);

  ctx.fillStyle = "rgba(0, 0, 0, 0.75)";
  ctx.fillRect(0, 8, w, 3);

  ctx.fillStyle = "#ff0055";
  ctx.fillRect(0, 11, w, 2);

  ctx.restore();
}

export function draw(now, state) {
  const {
    ctx, video_el, canvas_w, canvas_h, fruit_size, max_lives, show_camera_bg,
    fruits, halves, trail, popups, particles, sparks, score, lives, finger_x, finger_y, shake
  } = state;

  ctx.save();

  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }

  // 1. Render selected background
  if (show_camera_bg && video_el.readyState >= 2) {
    drawCameraBackground(ctx, video_el, canvas_w, canvas_h);
  } else {
    drawNinjaBackground(ctx, canvas_w, canvas_h);
  }

  // 2. Top Border
  drawTopBorder(ctx, canvas_w);

  // 3. Juice Splash Particles
  for (const p of particles) {
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Katana Blade Sparks
  for (const s of sparks) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = s.alpha;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5. Sliced Fruit Halves
  for (const h of halves) {
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = h.alpha;
    ctx.translate(h.x, h.y);
    ctx.rotate(h.rotation);

    ctx.font = `${fruit_size * 1.5}px Segoe UI Emoji, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.beginPath();
    if (h.side === "left") {
      ctx.rect(-fruit_size, -fruit_size, fruit_size, fruit_size * 2);
    } else {
      ctx.rect(0, -fruit_size, fruit_size, fruit_size * 2);
    }
    ctx.clip();
    ctx.fillText(h.emoji, 0, 0);
    ctx.restore();
  }

  // 6. Flying Fruits & Bombs
  for (const f of fruits) {
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1.0;
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rotation || 0);

    ctx.shadowColor = f.label === "bomb" ? "#ff2200" : "rgba(0, 0, 0, 0.7)";
    ctx.shadowBlur = f.label === "bomb" ? 18 : 12;
    ctx.shadowOffsetY = 6;

    ctx.font = `${fruit_size * 1.6}px Segoe UI Emoji, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(f.emoji, 0, 0);
    ctx.restore();
  }

  // 7. Katana Blade Trail
  if (trail.length > 1) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (let i = 1; i < trail.length; i++) {
      ctx.lineTo(trail[i].x, trail[i].y);
    }
    ctx.strokeStyle = "#00ffcc";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = "#00ffcc";
    ctx.shadowBlur = 24;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (let i = 1; i < trail.length; i++) {
      ctx.lineTo(trail[i].x, trail[i].y);
    }
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  // 8. Finger Glow
  if (finger_x !== null && finger_y !== null) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    const glow = ctx.createRadialGradient(finger_x, finger_y, 2, finger_x, finger_y, 24);
    glow.addColorStop(0, "rgba(255, 255, 255, 1)");
    glow.addColorStop(0.3, "rgba(0, 255, 200, 0.9)");
    glow.addColorStop(1, "rgba(0, 255, 200, 0)");

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(finger_x, finger_y, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(finger_x, finger_y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 9. Score & Combo Popups
  const updatedPopups = popups.filter((p) => {
    const t = (now - p.born) / 700;
    if (t >= 1) return false;

    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1 - t;
    ctx.font = p.isCombo ? "900 38px Segoe UI, sans-serif" : "900 30px Segoe UI, sans-serif";
    ctx.fillStyle = p.isBomb ? "#ff4444" : p.isCombo ? "#ffe600" : "#00ffcc";
    ctx.shadowColor = p.isCombo ? "#ffaa00" : "#00ffcc";
    ctx.shadowBlur = 14;
    ctx.fillText(p.text, p.x, p.y - t * 90);
    ctx.restore();

    return true;
  });

  ctx.restore();

  document.getElementById("score-label").textContent = `SCORE: ${score}`;
  document.getElementById("lives-label").textContent =
    "❤️".repeat(lives) + "🖤".repeat(max_lives - lives);

  return { updatedPopups };
}