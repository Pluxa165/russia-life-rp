const http = require("http");
const fs = require("fs");
const path = require("path");
const WebSocket = require("ws");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, `http://${req.headers.host}`).pathname);
  const requested = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.join(ROOT, requested.replace(/^\/+/, ""));
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403); return res.end("Forbidden");
  }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    const ext = path.extname(filePath);
    const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream" });
    res.end(data);
  });
});

const wss = new WebSocket.Server({ server });
const players = new Map();

wss.on("connection", (ws) => {
  const id = Math.random().toString(36).slice(2, 10);
  players.set(id, { id, x: 0, z: 0, name: "Игрок" });
  ws.send(JSON.stringify({ type: "welcome", id, players: [...players.values()] }));

  ws.on("message", (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    const p = players.get(id);
    if (!p) return;
    if (msg.type === "move") {
      p.x = Number(msg.x) || 0;
      p.z = Number(msg.z) || 0;
      p.name = String(msg.name || "Игрок").slice(0, 16);
      const packet = JSON.stringify({ type: "players", players: [...players.values()] });
      for (const client of wss.clients) if (client.readyState === WebSocket.OPEN) client.send(packet);
    }
  });

  ws.on("close", () => {
    players.delete(id);
    const packet = JSON.stringify({ type: "players", players: [...players.values()] });
    for (const client of wss.clients) if (client.readyState === WebSocket.OPEN) client.send(packet);
  });
});

server.listen(PORT, "0.0.0.0", () => console.log(`RUSSIA LIFE RP prototype listening on ${PORT}`));
