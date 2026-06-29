import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const host = process.env.HOST || "0.0.0.0";
const preferredPort = Number(process.env.PORT || 3050);
const maxPortAttempts = Number(process.env.PORT_ATTEMPTS || 25);
const lobbyTtlMs = Number(process.env.LOBBY_TTL_MS || 6 * 60 * 60 * 1000);

const lobbies = new Map();
const streamClients = new Set();

const TRACK_LENGTH = 30;
const FINISH_INDEX = TRACK_LENGTH - 1;
const FIRST_CROSSING_INDEX = 6;
const MAX_PLAYERS = 8;
const MOVE_OPTIONS = [1, 2, 3];
const DIFFICULTY_POINTS = [1, 2, 3, 4, 5];
const PLACEMENT_BONUS = [15, 8, 4, 0];
const HAZARD_KEYS = ["spinner", "skipper", "sinker", "steps"];
const SAFE_SPOTS = new Set([6, 12, 18, 24]);

const PLAYER_STYLES = [
  { name: "Red Car",    color: "#cd4f49" },
  { name: "Blue Car",   color: "#3b6fc7" },
  { name: "Green Car",  color: "#4f9b55" },
  { name: "Orange Car", color: "#db8a35" },
];

const MODE_NAMES = {
  1: "Easy Add/Subtract",
  2: "Medium Add/Subtract",
  3: "Hard Add/Subtract",
  4: "Easy Multiply/Divide",
  5: "Medium Multiply/Divide",
  6: "Hard Multiply/Divide",
  7: "Easy Mixed",
  8: "Medium Mixed",
  9: "Hard Mixed",
};

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js":   "text/javascript; charset=utf-8",
  ".css":  "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg":  "image/svg+xml",
  ".png":  "image/png",
  ".jpg":  "image/jpeg",
  ".ico":  "image/x-icon",
};

// ─── Math question generation ────────────────────────────────────────────────

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function difficultyForMove(player, spaces, repair, mode) {
  const baseDifficulty = (mode - 1) % 3;
  if (repair) return 0;
  return clamp(baseDifficulty + (player.score > 18 ? 1 : 0) + (spaces - 1), 0, 4);
}

function generateMathQuestion(mode, player, move, repair = false) {
  const difficulty = difficultyForMove(player, move, repair, mode);
  const group = Math.floor((mode - 1) / 3);
  const operations = group === 0 ? ["+", "-"] : group === 1 ? ["x", "÷"] : ["+", "-", "x", "÷"];
  const operation = operations[randInt(0, operations.length - 1)];
  let prompt, answer;

  if (operation === "+" || operation === "-") {
    const cap = [10, 20, 50, 99, 150][difficulty];
    const a = randInt(0, cap);
    const b = randInt(0, cap);
    if (operation === "-") {
      const hi = Math.max(a, b);
      const lo = Math.min(a, b);
      prompt = `${hi} - ${lo} = ?`;
      answer = hi - lo;
    } else {
      prompt = `${a} + ${b} = ?`;
      answer = a + b;
    }
  } else {
    const caps = [[3, 5], [5, 8], [7, 10], [10, 12], [12, 15]][difficulty];
    const a = randInt(0, caps[0]);
    const b = randInt(1, caps[1]);
    if (operation === "x") {
      prompt = `${a} × ${b} = ?`;
      answer = a * b;
    } else {
      prompt = `${a * b} ÷ ${b} = ?`;
      answer = a;
    }
  }

  return {
    id: `q-${Date.now()}-${randInt(0, 999)}`,
    prompt,
    answer,
    difficulty,
    mode: MODE_NAMES[mode] || MODE_NAMES[7],
  };
}

// ─── Lobby helpers ───────────────────────────────────────────────────────────

function pruneLobbies() {
  const now = Date.now();
  for (const [code, lobby] of lobbies.entries()) {
    if (!lobby.updatedAt || now - lobby.updatedAt > lobbyTtlMs) {
      lobbies.delete(code);
    }
  }
}

function registryObject() {
  pruneLobbies();
  return Object.fromEntries(
    [...lobbies.entries()].sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0))
  );
}

function broadcastLobbies() {
  const payload = `data: ${JSON.stringify({ lobbies: registryObject() })}\n\n`;
  for (const client of streamClients) {
    try {
      client.write(payload);
    } catch {
      streamClients.delete(client);
    }
  }
}

function cloneHazards(hazards) {
  return Array.isArray(hazards) ? hazards.map((h) => ({ ...h })) : [];
}

function makeGameState(lobby) {
  const game = lobby.game && typeof lobby.game === "object" ? { ...lobby.game } : {};
  game.phase = typeof game.phase === "string" ? game.phase : "setup";
  game.activeIndex = Number.isInteger(game.activeIndex) ? game.activeIndex : 0;
  game.currentQuestion = game.currentQuestion && typeof game.currentQuestion === "object" ? { ...game.currentQuestion } : null;
  game.review = game.review && typeof game.review === "object" ? { ...game.review } : null;
  game.players = Array.isArray(game.players) ? game.players.map((p) => ({ ...p })) : [];
  game.forceThree = Boolean(game.forceThree);
  game.placements = Array.isArray(game.placements) ? game.placements.map((p) => ({ ...p })) : [];
  game.lastRace = Array.isArray(game.lastRace) ? game.lastRace.map((r) => ({ ...r })) : [];
  game.feedback = typeof game.feedback === "string" ? game.feedback : "Set up the race and start.";
  game.trackTemplateKey = typeof game.trackTemplateKey === "string" ? game.trackTemplateKey : (lobby.trackKey || "");
  return game;
}

function appendActivity(lobby, kind, text) {
  const entries = Array.isArray(lobby.activityLog) ? lobby.activityLog.slice(-39) : [];
  entries.push({ at: Date.now(), kind: String(kind || "info").slice(0, 24), text: String(text || "").slice(0, 280) });
  lobby.activityLog = entries;
}

function currentPlayer(game) {
  return game.players[game.activeIndex];
}

function hazardAt(lobby, index) {
  return cloneHazards(lobby.hazards).find((h) => h.space === index)?.type || null;
}

function awardPoints(player, difficulty, move) {
  const score = DIFFICULTY_POINTS[difficulty] + Math.max(0, move - 1);
  player.score += score;
  player.correctAnswers += 1;
  return score;
}

function chooseAiMove(lobby, game, player) {
  if (game.forceThree) return 3;
  if (player.brokenDown) return 1;
  let bestMove = 1;
  let bestScore = -Infinity;
  for (const move of MOVE_OPTIONS) {
    const target = Math.min(FINISH_INDEX, player.position + move);
    const hazard = hazardAt(lobby, target);
    let score = move * 4 + (move === 1 ? 2 : 0);
    if (hazard === "spinner") score += 10;
    if (hazard === "skipper") score += 12;
    if (hazard === "sinker") score += 8;
    if (hazard === "steps") score += 5;
    if (target >= FIRST_CROSSING_INDEX && !SAFE_SPOTS.has(target)) {
      score += game.players.filter((o) => o !== player && o.position === target && !o.brokenDown).length * 9;
    }
    if (score > bestScore) { bestScore = score; bestMove = move; }
  }
  return bestMove;
}

function finishRace(lobby, game, winner) {
  game.phase = "gameOver";
  game.placements = [...game.players].sort((a, b) => {
    if (b.position !== a.position) return b.position - a.position;
    return b.score - a.score;
  });
  game.placements.forEach((p, i) => { p.score += PLACEMENT_BONUS[i] || 0; });
  game.feedback = `${winner.name} wins the race.`;
  game.lastRace = game.placements.map((p, i) => ({
    initials: p.initials,
    score: p.score,
    place: i + 1,
    name: p.name,
    mode: Number(lobby.config?.mode) || 7,
    track: game.trackTemplateKey || lobby.trackKey || "",
  }));
  appendActivity(lobby, "finish", `${winner.name} won the race.`);
}

function applyMove(lobby, game, player, move, points) {
  player.position = Math.min(FINISH_INDEX, player.position + move);
  const target = player.position;
  const opponents = game.players.filter((o) => o !== player && o.position === target);

  if (target >= FIRST_CROSSING_INDEX && !SAFE_SPOTS.has(target)) {
    opponents.forEach((o) => {
      if (o.brokenDown) return;
      if (o.shielded) { o.shielded = false; } else { o.brokenDown = true; }
    });
  }

  const hazard = hazardAt(lobby, target);
  if (hazard === "spinner") {
    const jump = randInt(1, 4);
    player.position = Math.min(FINISH_INDEX, player.position + jump);
    game.feedback = `${player.name} hit Spinner and jumped ${jump} more spaces. +${points} points.`;
  } else if (hazard === "skipper") {
    player.skipNextSelection = true;
    game.feedback = `${player.name} hit Skipper and earns an extra turn. +${points} points.`;
  } else if (hazard === "sinker") {
    player.shielded = true;
    game.feedback = `${player.name} hit Sinker and gained one bump shield. +${points} points.`;
  } else if (hazard === "steps") {
    game.forceThree = true;
    game.feedback = `${player.name} reached Steps. Only 3-space moves remain. +${points} points.`;
  } else {
    game.feedback = `${player.name} advanced ${move} space${move === 1 ? "" : "s"}. +${points} points.`;
  }

  if (player.position >= FINISH_INDEX) {
    finishRace(lobby, game, player);
  }
}

function nextTurn(game) {
  const player = currentPlayer(game);
  if (player.skipNextSelection) {
    player.skipNextSelection = false;
    game.phase = "chooseMove";
  } else {
    let next = (game.activeIndex + 1) % game.players.length;
    while (game.players[next]?.missNextTurn) {
      game.players[next].missNextTurn = false;
      next = (next + 1) % game.players.length;
    }
    game.activeIndex = next;
    game.phase = "chooseMove";
  }
}

function askQuestionServer(lobby, game, move) {
  const player = currentPlayer(game);
  const repair = player.brokenDown;
  const mode = Number(lobby.config?.mode) || 7;
  game.currentQuestion = {
    ...generateMathQuestion(mode, player, move, repair),
    move,
    repair,
  };
  game.phase = "answering";
  game.review = null;
  game.feedback = repair
    ? `${player.name} needs a repair answer.`
    : `${player.name} is solving for ${move} space${move === 1 ? "" : "s"}.`;
  appendActivity(lobby, "question", `${player.name}: ${game.currentQuestion.prompt}`);
}

function submitAnswerServer(lobby, game, rawValue) {
  const player = currentPlayer(game);
  const question = game.currentQuestion;
  if (!question) throw new Error("No active question.");
  const numeric = Number(rawValue);
  const correct = !Number.isNaN(numeric) && numeric === question.answer;
  const correctText = String(question.answer);

  let summary = "";
  if (correct) {
    const points = awardPoints(player, question.difficulty, question.move);
    if (question.repair) {
      player.brokenDown = false;
      game.feedback = `${player.name} repaired the car. +${points} points.`;
    } else {
      applyMove(lobby, game, player, question.move, points);
    }
    summary = `${player.name} answered correctly.`;
  } else {
    game.feedback = `Incorrect. Correct answer: ${correctText}.`;
    summary = `Correct answer: ${correctText}`;
  }

  game.currentQuestion = null;
  game.review = {
    correct,
    playerName: player.name,
    prompt: question.prompt,
    selectedText: rawValue,
    correctText,
    summary,
    explanation: "",
  };
  appendActivity(lobby, "answer", `${player.name} answered: ${rawValue}`);
  appendActivity(lobby, correct ? "correct" : "wrong", `${player.name} was ${correct ? "correct" : "wrong"}. Answer: ${correctText}`);
}

function maybeResolveAiTurn(lobby, game) {
  while (game.phase !== "gameOver" && currentPlayer(game)?.isAi) {
    if (game.phase === "chooseMove") {
      askQuestionServer(lobby, game, chooseAiMove(lobby, game, currentPlayer(game)));
    }
    if (game.phase === "answering" && game.currentQuestion) {
      const difficulty = game.currentQuestion.difficulty;
      const accuracy = clamp(0.9 - difficulty * 0.12, 0.24, 0.97);
      const q = game.currentQuestion;
      const answer = Math.random() < accuracy
        ? String(q.answer)
        : String(Math.max(0, q.answer + [-3, -2, -1, 1, 2, 3][randInt(0, 5)]));
      submitAnswerServer(lobby, game, answer);
      return;
    }
    return;
  }
}

// ─── Lobby sanitization ──────────────────────────────────────────────────────

function sanitizeConfig(config) {
  return {
    players: clamp(Number(config?.players || 2), 2, MAX_PLAYERS),
    humans:  clamp(Number(config?.humans  || 1), 1, MAX_PLAYERS),
    mode:    clamp(Number(config?.mode    || 7), 1, 9),
    theme:   String(config?.theme   || "sand").slice(0, 24),
    track:   String(config?.track   || "classic").slice(0, 24),
  };
}

function sanitizeLobby(code, lobby) {
  const cleanCode = String(code || lobby.code || "")
    .toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  if (!cleanCode) throw new Error("Lobby code is required.");
  return {
    active: true,
    code: cleanCode,
    revision: Number(lobby.revision || 0),
    configVersion: Number(lobby.configVersion || 1),
    players: Array.isArray(lobby.players)
      ? lobby.players.slice(0, MAX_PLAYERS).map((p) => ({
          id:           String(p.id   || "").slice(0, 80),
          name:         String(p.name || "Driver").slice(0, 18),
          readyVersion: Number(p.readyVersion || 0),
          host:         Boolean(p.host),
        }))
      : [],
    updatedAt: Date.now(),
    config:     lobby.config && typeof lobby.config === "object" ? lobby.config : undefined,
    trackKey:   typeof lobby.trackKey === "string" ? lobby.trackKey : undefined,
    hazards:    Array.isArray(lobby.hazards) ? lobby.hazards : undefined,
    game:       lobby.game && typeof lobby.game === "object" ? lobby.game : undefined,
    activityLog: Array.isArray(lobby.activityLog)
      ? lobby.activityLog.slice(-40).map((e) => ({
          at:   Number(e.at || Date.now()),
          kind: String(e.kind || "info").slice(0, 24),
          text: String(e.text || "").slice(0, 280),
        }))
      : undefined,
  };
}

function requireHost(lobby, clientId) {
  const actor = lobby.players.find((p) => p.id === clientId);
  if (!actor || !actor.host) throw new Error("Only the host can perform that action.");
}

function ensureActorTurn(lobby, game, clientId) {
  const actorIndex = lobby.players.findIndex((p) => p.id === clientId);
  if (actorIndex < 0 || actorIndex !== game.activeIndex) {
    throw new Error("It is not this player's turn.");
  }
}

function styleForIndex(index) {
  if (PLAYER_STYLES[index]) return PLAYER_STYLES[index];
  const hue = (index * 47) % 360;
  return { name: `Car ${index + 1}`, color: `hsl(${hue} 62% 52%)` };
}

function randomizeHazards(candidates) {
  const pool = shuffle([...new Set(candidates)].filter((i) => i > 0 && i < FINISH_INDEX));
  const count = randInt(Math.min(4, pool.length), Math.min(9, pool.length));
  return pool.slice(0, count).map((space) => ({
    space,
    type: HAZARD_KEYS[randInt(0, HAZARD_KEYS.length - 1)],
  })).sort((a, b) => a.space - b.space);
}

// ─── Action handler ──────────────────────────────────────────────────────────

function handleLobbyAction(code, payload) {
  const action     = String(payload?.type || "");
  const clientId   = String(payload?.clientId || "").slice(0, 80);
  const playerName = String(payload?.playerName || "Driver").slice(0, 18);
  const existing   = lobbies.get(code);

  if (action === "create") {
    if (existing) throw new Error(`Race ${code} already exists.`);
    const config = sanitizeConfig(payload.config);
    const trackKey = typeof payload.trackKey === "string" ? payload.trackKey : "classic";
    const hazards = Array.isArray(payload.hazards) ? cloneHazards(payload.hazards) : randomizeHazards([5,7,9,11,13,15,17,19,21,23,25,27]);
    const lobby = sanitizeLobby(code, {
      code,
      revision: 0,
      configVersion: 1,
      players: [{ id: clientId, name: playerName, readyVersion: 1, host: true }],
      config,
      trackKey,
      hazards,
      game: {
        phase: "setup",
        activeIndex: 0,
        currentQuestion: null,
        review: null,
        players: [],
        forceThree: false,
        placements: [],
        lastRace: [],
        feedback: `${playerName} created race ${code}.`,
        trackTemplateKey: trackKey,
      },
      activityLog: [{ at: Date.now(), kind: "race", text: `${playerName} created race ${code}.` }],
    });
    lobby.revision = 1;
    return lobby;
  }

  if (!existing) throw new Error(`Race ${code} was not found.`);

  const lobby = sanitizeLobby(code, existing);
  lobby.revision = Number(existing.revision || 0);
  lobby.config = sanitizeConfig(existing.config);
  lobby.trackKey = typeof existing.trackKey === "string" ? existing.trackKey : "classic";
  lobby.hazards = cloneHazards(existing.hazards);
  lobby.game = makeGameState(existing);
  lobby.activityLog = Array.isArray(existing.activityLog) ? existing.activityLog.slice(-40) : [];

  if (Number(payload?.revision || 0) !== Number(existing.revision || 0)) {
    throw new Error("This race changed on another device. Refresh and try again.");
  }

  if (action === "join") {
    const actor = lobby.players.find((p) => p.id === clientId);
    if (!actor && lobby.players.length >= MAX_PLAYERS) {
      throw new Error(`Race ${code} already has the maximum ${MAX_PLAYERS} racers.`);
    }
    if (actor) {
      actor.name = playerName;
    } else {
      lobby.players.push({ id: clientId, name: playerName, readyVersion: lobby.configVersion, host: false });
      appendActivity(lobby, "race", `${playerName} joined race ${code}.`);
    }
    lobby.config.players = Math.max(Number(lobby.config?.players || 2), lobby.players.length, 2);
    lobby.config.humans  = clamp(Math.max(Number(lobby.config?.humans  || 1), lobby.players.length), 1, lobby.config.players);
    if (lobby.game.phase === "lobby") lobby.game.phase = "setup";

  } else if (action === "configure") {
    requireHost(lobby, clientId);
    lobby.config = sanitizeConfig(payload.config);
    lobby.config.players = Math.max(lobby.players.length, lobby.config.players, 2);
    lobby.config.humans  = clamp(Math.max(lobby.config.humans, lobby.players.length), 1, lobby.config.players);
    lobby.trackKey = typeof payload.trackKey === "string" ? payload.trackKey : lobby.trackKey;
    if (Array.isArray(payload.hazards)) lobby.hazards = cloneHazards(payload.hazards);
    lobby.game.trackTemplateKey = lobby.trackKey;
    lobby.game.feedback = "Race setup updated.";

  } else if (action === "randomizeHazards") {
    requireHost(lobby, clientId);
    const candidates = Array.isArray(payload.candidates)
      ? payload.candidates
      : [5,7,9,11,13,15,17,19,21,23,25,27];
    lobby.hazards = randomizeHazards(candidates);
    lobby.game.feedback = "Hazards randomized.";
    appendActivity(lobby, "race", "Hazards randomized.");

  } else if (action === "startRace") {
    requireHost(lobby, clientId);
    const drivers = Array.isArray(payload.drivers) ? payload.drivers.slice(0, MAX_PLAYERS) : [];
    const game = makeGameState(lobby);
    game.players = drivers.map((driver, index) => {
      const style = styleForIndex(index);
      const lobbyPlayer = lobby.players[index];
      const isAi = !lobbyPlayer || driver.controller === "ai";
      const initialsRaw = String(driver.initials || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
      return {
        ...style,
        name:              lobbyPlayer && !isAi ? lobbyPlayer.name : style.name,
        initials:          isAi ? "CPU" : (initialsRaw || style.name.slice(0, 3).toUpperCase()),
        isAi,
        timed:             Boolean(driver.timed),
        position:          0,
        score:             0,
        correctAnswers:    0,
        shielded:          false,
        brokenDown:        false,
        skipNextSelection: false,
        missNextTurn:      false,
      };
    });
    game.activeIndex = 0;
    game.phase = "chooseMove";
    game.currentQuestion = null;
    game.review = null;
    game.forceThree = false;
    game.placements = [];
    game.feedback = "Race started. Choose a distance, then solve the math question.";
    game.trackTemplateKey = lobby.trackKey;
    lobby.game = game;
    appendActivity(lobby, "race", `Race started on ${lobby.trackKey || lobby.config.track}.`);
    maybeResolveAiTurn(lobby, lobby.game);

  } else if (action === "chooseMove") {
    const game = makeGameState(lobby);
    ensureActorTurn(lobby, game, clientId);
    if (game.phase !== "chooseMove") throw new Error("The race is not waiting for a move.");
    const move = clamp(Number(payload.move || 1), 1, 3);
    if (game.forceThree && move !== 3 && currentPlayer(game).position + move < FINISH_INDEX) {
      throw new Error("Only 3-space moves are allowed right now.");
    }
    askQuestionServer(lobby, game, move);
    lobby.game = game;

  } else if (action === "submitAnswer") {
    const game = makeGameState(lobby);
    ensureActorTurn(lobby, game, clientId);
    if (game.phase !== "answering") throw new Error("There is no active question to answer.");
    submitAnswerServer(lobby, game, String(payload.answerId || ""));
    lobby.game = game;

  } else if (action === "continue") {
    const game = makeGameState(lobby);
    if (!game.review) throw new Error("There is no review state to continue from.");
    game.review = null;
    if (game.phase !== "gameOver") {
      nextTurn(game);
      maybeResolveAiTurn(lobby, game);
    }
    lobby.game = game;

  } else if (action === "reset") {
    requireHost(lobby, clientId);
    lobby.game = {
      phase: "setup",
      activeIndex: 0,
      currentQuestion: null,
      review: null,
      players: [],
      forceThree: false,
      placements: [],
      lastRace: [],
      feedback: "Set up the next race.",
      trackTemplateKey: lobby.trackKey,
    };
    appendActivity(lobby, "race", "Race reset to setup.");

  } else if (action === "close") {
    requireHost(lobby, clientId);
    lobbies.delete(code);
    return null;

  } else {
    throw new Error("Unknown action.");
  }

  lobby.updatedAt = Date.now();
  lobby.revision += 1;
  return sanitizeLobby(code, {
    ...lobby,
    revision: lobby.revision,
    updatedAt: lobby.updatedAt,
    config: lobby.config,
    trackKey: lobby.trackKey,
    hazards: lobby.hazards,
    game: lobby.game,
    activityLog: lobby.activityLog,
  });
}

// ─── HTTP ────────────────────────────────────────────────────────────────────

function sendJson(response, status, payload) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,PUT,POST,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  response.end(JSON.stringify(payload));
}

async function readRequestJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const body = Buffer.concat(chunks).toString("utf-8");
  return body ? JSON.parse(body) : {};
}

function respondWithLobby(response, lobby) {
  lobbies.set(lobby.code, lobby);
  broadcastLobbies();
  sendJson(response, 200, { lobby, lobbies: registryObject() });
}

async function handleApi(request, response, url) {
  if (request.method === "OPTIONS") { sendJson(response, 204, {}); return true; }

  if (url.pathname === "/api/lobbies" && request.method === "GET") {
    sendJson(response, 200, { lobbies: registryObject() });
    return true;
  }

  if (url.pathname === "/api/stream" && request.method === "GET") {
    response.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store",
      "Connection": "keep-alive",
      "Access-Control-Allow-Origin": "*",
    });
    response.write(`data: ${JSON.stringify({ lobbies: registryObject() })}\n\n`);
    streamClients.add(response);
    request.on("close", () => streamClients.delete(response));
    return true;
  }

  const actionMatch = url.pathname.match(/^\/api\/lobbies\/([A-Za-z0-9]{1,8})\/action$/);
  if (actionMatch && request.method === "POST") {
    try {
      const code = actionMatch[1].toUpperCase();
      const lobby = handleLobbyAction(code, await readRequestJson(request));
      if (!lobby) {
        broadcastLobbies();
        sendJson(response, 200, { lobby: null, lobbies: registryObject() });
        return true;
      }
      respondWithLobby(response, lobby);
    } catch (error) {
      sendJson(response, error.status || 400, {
        error: error.message || "Invalid action payload.",
        lobbies: registryObject(),
      });
    }
    return true;
  }

  const match = url.pathname.match(/^\/api\/lobbies\/([A-Za-z0-9]{1,8})$/);
  if (match) {
    const code = match[1].toUpperCase();
    if (request.method === "GET") {
      pruneLobbies();
      sendJson(response, 200, { lobby: lobbies.get(code) || null, lobbies: registryObject() });
      return true;
    }
    if (request.method === "DELETE") {
      lobbies.delete(code);
      broadcastLobbies();
      sendJson(response, 200, { lobbies: registryObject() });
      return true;
    }
    sendJson(response, 405, { error: "Method not allowed." });
    return true;
  }

  return false;
}

async function serveStatic(response, pathname) {
  const requestPath = pathname === "/" ? "/index.html" : pathname;
  const filePath = resolve(root, `.${normalize(decodeURIComponent(requestPath))}`);
  if (!filePath.startsWith(resolve(root))) {
    response.writeHead(403); response.end("Forbidden"); return;
  }
  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": extname(filePath) === ".html" ? "no-cache" : "public, max-age=60",
    });
    response.end(content);
  } catch {
    const fallback = await readFile(join(root, "index.html"));
    response.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    response.end(fallback);
  }
}

function createAppServer() {
  return createServer(async (request, response) => {
    const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
    if (await handleApi(request, response, url)) return;
    await serveStatic(response, url.pathname);
  });
}

function listenOnAvailablePort(startPort) {
  let attempts = 0;
  function tryPort(port) {
    const server = createAppServer();
    server.once("error", (error) => {
      if (error.code === "EADDRINUSE" && attempts < maxPortAttempts - 1) {
        attempts++;
        console.warn(`Port ${port} in use, trying ${port + 1}...`);
        tryPort(port + 1);
        return;
      }
      console.error(error);
      process.exit(1);
    });
    server.listen(port, host, () => {
      const addr = server.address();
      const actualPort = typeof addr === "object" && addr ? addr.port : port;
      const displayHost = host === "0.0.0.0" ? "127.0.0.1" : host;
      console.log(`Math Gran Prix server listening on http://${displayHost}:${actualPort}`);
      if (host === "0.0.0.0") {
        console.log(`LAN devices: http://THIS_MACHINE_IP:${actualPort}`);
      }
    });
  }
  tryPort(startPort);
}

listenOnAvailablePort(preferredPort);
