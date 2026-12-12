import { useEffect, useRef, useState } from "react";
import "./style.css";

const SIZE = 20;   // cells per row
const CELL = 20;   // pixels per cell
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const KEYS = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  w: "up", s: "down", a: "left", d: "right",
};

function createGame(canvas, onUpdate) {
  const ctx = canvas.getContext("2d");
  let snake, dir, queue, food, eaten, score, status, sparks = [], timer = 0, last = 0, frame, start;
  let best = 0;
  try { best = Number(localStorage.getItem("snake-best")) || 0; } catch {}

  const report = () => onUpdate({ score, best, status });
  const same = (a, b) => a.x === b.x && a.y === b.y;

  function newFood() {
    const free = [];
    for (let x = 0; x < SIZE; x++)
      for (let y = 0; y < SIZE; y++)
        if (!snake.some((p) => same(p, { x, y }))) free.push({ x, y });
    if (!free.length) return null;
    const spot = free[Math.floor(Math.random() * free.length)];
    return { ...spot, gold: eaten % 5 === 4 }; // every 5th is golden
  }

  function reset() {
    snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
    dir = DIRS.right;
    queue = [];
    eaten = score = timer = 0;
    status = "ready";
    food = newFood();
    report();
  }

  function end() {
    status = "over";
    best = Math.max(best, score);
    try { localStorage.setItem("snake-best", best); } catch {}
    report();
  }

  function step() {
    if (queue.length) dir = queue.shift();
    const head = { x: snake[0].x + dir[0], y: snake[0].y + dir[1] };
    const eating = food && same(head, food);
    const body = eating ? snake : snake.slice(0, -1);
    if (head.x < 0 || head.y < 0 || head.x >= SIZE || head.y >= SIZE || body.some((p) => same(p, head)))
      return end();
    snake = [head, ...body];
    if (!eating) return;
    score += food.gold ? 5 : 1;
    eaten++;
    for (let i = 0; i < 30; i++)
      sparks.push({
        x: (head.x + 0.5) * CELL, y: (head.y + 0.5) * CELL,
        vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6,
        life: 1, color: food.gold ? "#ffe44d" : "#ff2bd6",
      });
    food = newFood();
    if (!food) return end();
    report();
  }

  function circle(x, y, r, color, glow = 0) {
    ctx.fillStyle = ctx.shadowColor = color;
    ctx.shadowBlur = glow;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function draw(time) {
    ctx.clearRect(0, 0, 400, 400);
    ctx.fillStyle = "#ffffff0a";
    for (let x = 0; x < SIZE; x++)
      for (let y = (x % 2); y < SIZE; y += 2) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);

    if (food)
      circle((food.x + 0.5) * CELL, (food.y + 0.5) * CELL, 7 + Math.sin(time / 150) * 2,
        food.gold ? "#ffe44d" : "#ff2bd6", 20);

    [...snake].reverse().forEach((p, i) => {
      const n = snake.length - 1 - i; // 0 = head
      circle((p.x + 0.5) * CELL, (p.y + 0.5) * CELL, n ? 9 : 11,
        `hsl(${(170 + n * 7 + time / 20) % 360},100%,55%)`, 12);
    });
    const hx = (snake[0].x + 0.5) * CELL, hy = (snake[0].y + 0.5) * CELL;
    for (const side of [-4, 4])
      circle(hx + dir[0] * 4 + dir[1] * side, hy + dir[1] * 4 + dir[0] * side, 2.5, "#000");

    sparks = sparks.filter((s) => s.life > 0);
    for (const s of sparks) {
      s.x += s.vx; s.y += s.vy; s.life -= 0.03;
      ctx.globalAlpha = Math.max(s.life, 0);
      circle(s.x, s.y, 3, s.color);
      ctx.globalAlpha = 1;
    }
  }

  function loop(time) {
    if (status === "playing") {
      timer += Math.min(time - last, 100);
      const delay = Math.max(70, 150 - eaten * 4); // faster as you eat
      if (timer >= delay) { timer = 0; step(); }
    }
    last = time;
    draw(time);
    frame = requestAnimationFrame(loop);
  }

  function toggle() {
    if (status === "over") reset();
    status = status === "playing" ? "paused" : "playing";
    report();
  }

  function turn(name) {
    if (status === "over") return;
    const next = DIRS[name];
    const prev = queue[queue.length - 1] || dir;
    const reverse = next[0] === -prev[0] && next[1] === -prev[1];
    if (!reverse && next !== prev && queue.length < 2) queue.push(next);
    if (status !== "playing") toggle();
  }

  const onKey = (e) => {
    const name = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (name) { e.preventDefault(); turn(name); }
    else if (e.key === " ") { e.preventDefault(); if (!e.repeat) toggle(); }
  };
  const onDown = (e) => { start = { x: e.clientX, y: e.clientY }; };
  const onUp = (e) => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) toggle();
    else if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? "right" : "left");
    else turn(dy > 0 ? "down" : "up");
  };
  window.addEventListener("keydown", onKey);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);

  reset();
  frame = requestAnimationFrame(loop);

  return {
    turn,
    toggle,
    destroy() {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
    },
  };
}

const MESSAGES = { ready: "Press Start", playing: "", paused: "Paused", over: "Game Over\nPlay again?" };
const LABELS = { ready: "Start", playing: "Pause", paused: "Resume", over: "Restart" };

const ARROWS = { up: "▲", left: "◀", right: "▶", down: "▼" };

export default function App() {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const [info, setInfo] = useState({ score: 0, best: 0, status: "ready" });

  useEffect(() => {
    gameRef.current = createGame(canvasRef.current, setInfo);
    return () => gameRef.current.destroy();
  }, []);

  return (
    <main className="cabinet">
      <h1>NEON SNAKE</h1>
      <div className="scores">
        <span>Score <b>{info.score}</b></span>
        <span>Best <b>{info.best}</b></span>
      </div>
      <div className={info.status === "over" ? "screen shake" : "screen"}>
        <canvas ref={canvasRef} width="400" height="400" />
        <div className="message">{MESSAGES[info.status]}</div>
      </div>
      <div className="pad">
        {Object.entries(ARROWS).map(([dir, icon]) => (
          <button key={dir} className={dir} onClick={() => gameRef.current.turn(dir)}>{icon}</button>
        ))}
        <button className="main" onClick={() => gameRef.current.toggle()}>{LABELS[info.status]}</button>
      </div>
    </main>
  );
}