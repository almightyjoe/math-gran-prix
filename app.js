(function () {
  "use strict";

  const TRACK_LENGTH = 30;
  const FINISH_INDEX = TRACK_LENGTH - 1;
  const FIRST_CROSSING_INDEX = 6;
  const MOVE_OPTIONS = [1, 2, 3];
  const HAZARD_KEYS = ["spinner", "skipper", "sinker", "steps"];
  const CLIENT_ID_KEY = "math-gran-prix-client-id-v1";

  const LOBBY_API_BASE = "./api/lobbies";
  const LOBBY_STREAM_URL = "./api/stream";

  const HAZARD_INFO = {
    spinner: { label: "Spinner", short: "S", color: "#ffd96b", effect: "Jump 1-4 extra spaces.", icon: "star" },
    skipper: { label: "Skipper", short: "K", color: "#7fd3ff", effect: "Take another turn.", icon: "flag" },
    sinker:  { label: "Sinker",  short: "N", color: "#bb9ae6", effect: "Gain one bump shield.", icon: "shield" },
    steps:   { label: "Steps",   short: "T", color: "#ffb057", effect: "Only 3-space moves until the finish.", icon: "stairs" },
  };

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

  const TRACK_LAYOUTS = {
    classic:    { name: "Harbor Dash",      family: "classic",    world: "harbor" },
    overpass:   { name: "Skyline Overpass", family: "overpass",   world: "city" },
    switchback: { name: "Pine Switchback",  family: "switchback", world: "forest" },
    lagoon:     { name: "Lagoon Loop",      family: "lagoon",     world: "harbor" },
    canyon:     { name: "Canyon Spiral",    family: "canyon",     world: "canyon" },
    speedway:   { name: "Speedway Oval",    family: "speedway",   world: "city" },
    summit:     { name: "Summit Climb",     family: "summit",     world: "forest" },
    nebula:     { name: "Nebula Eight",     family: "nebula",     world: "space" },
  };

  const TRACK_LIBRARY = {
    classic: [
      createTemplate("classic-a",
        [[92,474],[164,474],[236,474],[308,474],[380,474],[452,474],[524,474],[596,474],[668,474],[740,474],[812,474],[884,474],[956,474],[956,382],[956,290],[956,198],[884,198],[812,198],[740,198],[668,198],[596,198],[524,198],[452,198],[380,198],[308,198],[236,198],[164,198],[92,198],[92,122],[92,68]],
        [6,12,18,24],[{from:0,to:12,lanes:2},{from:12,to:15,lanes:1},{from:15,to:27,lanes:2},{from:27,to:29,lanes:1}],
        [8,9,10,13,14,19,20,21,25,26]),
      createTemplate("classic-b",
        [[100,470],[176,470],[252,470],[328,470],[404,470],[480,470],[556,470],[632,470],[708,470],[784,470],[860,470],[936,470],[992,424],[992,340],[992,256],[948,182],[872,160],[796,160],[720,160],[644,160],[568,160],[492,160],[416,160],[340,160],[264,160],[188,160],[112,160],[84,232],[84,320],[84,408]],
        [6,12,18,24],[{from:0,to:11,lanes:2},{from:11,to:15,lanes:1},{from:15,to:26,lanes:2},{from:26,to:29,lanes:1}],
        [7,8,10,13,16,17,20,21,25,27]),
    ],
    overpass: [
      createTemplate("overpass-a",
        [[92,456],[132,392],[190,354],[256,338],[322,330],[394,314],[466,276],[534,238],[604,226],[678,244],[750,286],[818,338],[874,378],[930,352],[968,288],[948,216],[892,168],[820,134],[740,120],[656,126],[574,150],[500,178],[428,176],[354,154],[278,142],[204,154],[142,192],[104,256],[92,332],[92,404]],
        [6,12,18,24],[{from:0,to:6,lanes:1},{from:6,to:12,lanes:2},{from:12,to:16,lanes:1},{from:16,to:24,lanes:2},{from:24,to:29,lanes:1}],
        [7,8,10,13,14,19,20,23,25,27]),
      createTemplate("overpass-b",
        [[106,452],[164,420],[236,398],[318,384],[398,380],[474,364],[546,330],[620,294],[700,286],[780,308],[854,348],[918,394],[970,392],[988,322],[970,252],[928,192],[864,152],[788,130],[706,124],[620,134],[538,156],[460,184],[386,196],[314,178],[242,146],[176,134],[126,178],[100,244],[94,322],[98,394]],
        [6,12,18,24],[{from:0,to:5,lanes:1},{from:5,to:12,lanes:2},{from:12,to:16,lanes:1},{from:16,to:23,lanes:2},{from:23,to:29,lanes:1}],
        [7,9,10,13,15,18,20,22,25,27]),
    ],
    switchback: [
      createTemplate("switchback-a",
        [[100,452],[170,426],[244,398],[316,360],[386,320],[456,314],[528,340],[596,382],[664,420],[738,408],[808,370],[876,326],[944,284],[964,212],[930,150],[864,120],[786,120],[706,136],[632,168],[564,202],[492,204],[418,172],[344,136],[266,118],[192,132],[132,182],[106,252],[96,324],[94,388],[96,444]],
        [6,12,18,24],[{from:0,to:4,lanes:1},{from:4,to:12,lanes:2},{from:12,to:16,lanes:1},{from:16,to:22,lanes:2},{from:22,to:29,lanes:1}],
        [7,8,11,13,15,19,20,21,25,27]),
      createTemplate("switchback-b",
        [[92,458],[156,430],[224,396],[288,352],[352,306],[422,286],[500,302],[578,340],[650,384],[722,426],[796,424],[872,390],[950,352],[988,290],[972,216],[922,156],[850,124],[770,122],[690,138],[612,170],[534,198],[456,190],[382,156],[306,126],[228,122],[158,150],[112,208],[96,280],[94,352],[94,420]],
        [6,12,18,24],[{from:0,to:5,lanes:1},{from:5,to:12,lanes:2},{from:12,to:16,lanes:1},{from:16,to:23,lanes:2},{from:23,to:29,lanes:1}],
        [7,10,11,13,15,18,20,22,26,27]),
    ],
    lagoon: [
      createGeneratedTemplate("lagoon-loop-a","lagoon",[[106,408],[150,330],[244,282],[354,288],[452,344],[534,424],[636,468],[768,444],[894,374],[960,276],[914,176],[792,118],[650,130],[548,196],[468,254],[356,230],[244,158],[132,176],[82,264],[106,408]]),
      createGeneratedTemplate("lagoon-loop-b","lagoon",[[96,438],[132,340],[228,286],[344,306],[448,382],[560,450],[704,462],[842,406],[948,300],[966,194],[884,118],[752,110],[614,156],[514,226],[402,204],[284,132],[164,150],[90,238],[72,344],[96,438]]),
    ],
    canyon: [
      createGeneratedTemplate("canyon-spiral-a","canyon",[[96,466],[198,456],[308,438],[416,406],[514,350],[592,284],[646,218],[650,162],[594,126],[500,130],[402,174],[330,238],[310,310],[366,366],[468,382],[594,350],[720,300],[846,242],[960,214],[990,286],[924,374],[812,430],[676,466],[532,486],[392,488],[252,482],[148,474],[96,466]]),
      createGeneratedTemplate("canyon-spiral-b","canyon",[[92,454],[190,424],[286,380],[374,320],[456,252],[544,196],[638,168],[714,178],[746,226],[712,282],[626,324],[514,348],[404,374],[346,430],[404,486],[548,494],[704,462],[848,400],[962,318],[980,222],[902,146],[754,106],[588,112],[424,148],[280,210],[168,302],[104,390],[92,454]]),
    ],
    speedway: [
      createGeneratedTemplate("speedway-oval-a","speedway",[[116,420],[184,484],[320,504],[500,506],[680,504],[842,482],[944,420],[982,318],[954,214],[850,144],[680,116],[500,112],[320,116],[180,146],[98,218],[74,316],[116,420]]),
      createGeneratedTemplate("speedway-oval-b","speedway",[[128,438],[238,498],[404,514],[604,510],[784,486],[924,416],[980,304],[940,188],[806,126],[612,106],[416,110],[242,136],[116,204],[66,310],[88,386],[128,438]]),
    ],
    summit: [
      createGeneratedTemplate("summit-climb-a","summit",[[88,488],[148,438],[226,456],[294,396],[226,340],[156,292],[220,234],[338,246],[434,212],[378,152],[486,96],[618,116],[712,170],[810,144],[934,198],[968,292],[904,372],[790,404],[670,386],[560,430],[430,480],[278,498],[150,496],[88,488]]),
      createGeneratedTemplate("summit-climb-b","summit",[[92,472],[158,404],[252,424],[338,354],[272,286],[164,246],[236,176],[368,188],[478,136],[590,82],[710,112],[766,184],[880,168],[970,246],[950,340],[846,404],[712,432],[570,408],[444,462],[302,500],[164,502],[92,472]]),
    ],
    nebula: [
      createGeneratedTemplate("nebula-eight-a","nebula",[[98,288],[160,204],[268,162],[388,186],[488,260],[552,330],[636,394],[760,424],[884,386],[954,300],[926,210],[816,158],[688,178],[584,254],[494,330],[390,396],[264,418],[154,374],[98,288]]),
      createGeneratedTemplate("nebula-eight-b","nebula",[[88,306],[142,220],[256,174],[390,192],[508,284],[604,370],[730,420],[858,396],[956,320],[966,222],[874,150],[736,138],[608,192],[500,286],[396,378],[270,426],[144,394],[88,306]]),
    ],
  };

  // ─── State ─────────────────────────────────────────────────────────────────

  const state = {
    config: { players: 2, humans: 1, mode: 7, theme: "sand", track: "classic" },
    clientId: getClientId(),
    lobby: { active: false, code: "", revision: 0, configVersion: 0, players: [] },
    players: [],
    activeIndex: 0,
    phase: "lobby",
    currentQuestion: null,
    review: null,
    feedback: "Set up the race and start.",
    forceThree: false,
    placements: [],
    lastRace: [],
    activityLog: [],
    track: buildTrackInstance("classic"),
    busy: false,
  };

  const lobbySync = {
    remote: false,
    checked: false,
    registry: {},
    lastError: "",
    stream: null,
  };

  // ─── DOM elements ──────────────────────────────────────────────────────────

  const els = {
    playerName:        document.querySelector("#player-name"),
    joinCode:          document.querySelector("#join-code"),
    createRaceBtn:     document.querySelector("#create-race-btn"),
    joinRaceBtn:       document.querySelector("#join-race-btn"),
    lobbyCode:         document.querySelector("#lobby-code"),
    lobbyStatus:       document.querySelector("#lobby-status"),
    lobbyPlayers:      document.querySelector("#lobby-players"),
    availableLobbies:  document.querySelector("#available-lobbies"),
    playerCount:       document.querySelector("#player-count"),
    humanCount:        document.querySelector("#human-count"),
    modeSelect:        document.querySelector("#mode-select"),
    trackSelect:       document.querySelector("#track-select"),
    themeSelect:       document.querySelector("#theme-select"),
    driverConfig:      document.querySelector("#driver-config"),
    startRaceBtn:      document.querySelector("#start-race-btn"),
    newRaceBtn:        document.querySelector("#new-race-btn"),
    randomizeTrackBtn: document.querySelector("#randomize-track-btn"),
    closeRaceBtn:      document.querySelector("#close-race-btn"),
    adminToggleBtn:    document.querySelector("#admin-toggle-btn"),
    adminPanel:        document.querySelector("#admin-panel"),
    boardStage:        document.querySelector("#board-stage"),
    statusSummary:     document.querySelector("#status-summary"),
    driverRoster:      document.querySelector("#driver-roster"),
    promptTitle:       document.querySelector("#prompt-title"),
    promptBody:        document.querySelector("#prompt-body"),
    moveControls:      document.querySelector("#move-controls"),
    answerControls:    document.querySelector("#answer-controls"),
    hazardLegend:      document.querySelector("#hazard-legend"),
    resultsBody:       document.querySelector("#results-body"),
    activityFeed:      document.querySelector("#activity-feed"),
    driverTemplate:    document.querySelector("#driver-config-template"),
  };

  // ─── Track geometry ────────────────────────────────────────────────────────

  function createTemplate(key, points, safeSpots, laneSegments, hazardCandidates) {
    return { key, points, safeSpots, laneSegments, hazardCandidates };
  }

  function createGeneratedTemplate(key, family, controlPoints) {
    const points = resamplePath(controlPoints, TRACK_LENGTH);
    return createTemplate(key, points, [6,12,18,24], laneSegmentsForFamily(family), [5,7,9,11,13,15,17,19,21,23,25,27]);
  }

  function laneSegmentsForFamily(family) {
    if (family === "speedway") return [{ from:0, to:29, lanes:2 }];
    if (family === "canyon" || family === "summit") return [{ from:0,to:8,lanes:1 },{ from:8,to:18,lanes:2 },{ from:18,to:29,lanes:1 }];
    return [{ from:0,to:7,lanes:1 },{ from:7,to:20,lanes:2 },{ from:20,to:29,lanes:1 }];
  }

  function resamplePath(controlPoints, targetCount) {
    const lengths = [0];
    let total = 0;
    for (let i = 1; i < controlPoints.length; i++) {
      total += distance(controlPoints[i-1], controlPoints[i]);
      lengths.push(total);
    }
    return Array.from({ length: targetCount }, (_, pi) => {
      const target = (total * pi) / (targetCount - 1);
      let seg = 1;
      while (seg < lengths.length - 1 && lengths[seg] < target) seg++;
      const s = controlPoints[seg-1], e = controlPoints[seg];
      const ratio = (target - lengths[seg-1]) / (lengths[seg] - lengths[seg-1] || 1);
      return [Math.round(s[0]+(e[0]-s[0])*ratio), Math.round(s[1]+(e[1]-s[1])*ratio)];
    });
  }

  function distance(a, b) { return Math.hypot(b[0]-a[0], b[1]-a[1]); }

  function buildTrackInstance(layoutKey) {
    const family = TRACK_LAYOUTS[layoutKey]?.family || "classic";
    const templates = TRACK_LIBRARY[family];
    const template = templates[randInt(0, templates.length - 1)];
    return {
      layoutKey,
      templateKey: template.key,
      world: TRACK_LAYOUTS[layoutKey]?.world || "harbor",
      points: template.points.map((p) => [...p]),
      safeSpots: new Set(template.safeSpots),
      laneSegments: template.laneSegments.map((s) => ({ ...s })),
      hazardCandidates: [...template.hazardCandidates],
      hazards: [],
    };
  }

  function buildTrackFromServer(trackKey, hazards) {
    const key = trackKey && TRACK_LAYOUTS[trackKey] ? trackKey : state.config.track;
    const instance = buildTrackInstance(key);
    instance.hazards = cloneHazards(hazards);
    return instance;
  }

  function cloneHazards(hazards) {
    if (Array.isArray(hazards)) return hazards.map((h) => ({ ...h }));
    return Object.entries(hazards || {}).map(([type, space]) => ({ type, space }));
  }

  function hazardAt(index) {
    return state.track.hazards?.find?.((h) => h.space === index)?.type || null;
  }

  function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // ─── Client identity ───────────────────────────────────────────────────────

  function getClientId() {
    try {
      let id = localStorage.getItem(CLIENT_ID_KEY);
      if (!id) {
        id = `player-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem(CLIENT_ID_KEY, id);
      }
      return id;
    } catch {
      return `player-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    }
  }

  // ─── Server sync ───────────────────────────────────────────────────────────

  async function refreshRemoteLobbies() {
    try {
      const res = await fetch(LOBBY_API_BASE, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      lobbySync.remote = true;
      lobbySync.checked = true;
      lobbySync.registry = data.lobbies || {};
      lobbySync.lastError = "";
    } catch (err) {
      lobbySync.remote = false;
      lobbySync.checked = true;
      lobbySync.lastError = err.message || "Server unavailable";
    }
  }

  function ensureRemoteSync() {
    if (!("EventSource" in window) || lobbySync.stream) return;
    const stream = new EventSource(LOBBY_STREAM_URL);
    lobbySync.stream = stream;
    stream.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.lobbies) {
          lobbySync.registry = data.lobbies;
          lobbySync.remote = true;
          if (state.lobby.active && state.lobby.code) {
            const fresh = lobbySync.registry[state.lobby.code];
            if (fresh && fresh.revision !== state.lobby.revision) {
              loadLobbyResponse(fresh);
            }
          }
          render();
        }
      } catch { /* ignore */ }
    };
    stream.onerror = () => {
      lobbySync.stream = null;
      stream.close();
      setTimeout(() => {
        if (!lobbySync.stream) {
          refreshRemoteLobbies().then(() => {
            if (state.lobby.active && state.lobby.code) {
              const fresh = lobbySync.registry[state.lobby.code];
              if (fresh) loadLobbyResponse(fresh);
            }
            render();
            ensureRemoteSync();
          });
        }
      }, 5000);
    };
  }

  async function postLobbyAction(code, payload) {
    const res = await fetch(`${LOBBY_API_BASE}/${code}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, clientId: state.clientId }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Server error ${res.status}`);
    if (data.lobbies) lobbySync.registry = data.lobbies;
    return data;
  }

  // ─── Load game state from server ──────────────────────────────────────────

  function loadLobbyResponse(lobby) {
    if (!lobby) return;
    state.lobby = {
      active: true,
      code: lobby.code,
      revision: Number(lobby.revision || 0),
      configVersion: Number(lobby.configVersion || 1),
      players: Array.isArray(lobby.players) ? lobby.players : [],
    };
    if (lobby.config) {
      state.config = { ...state.config, ...lobby.config };
      els.playerCount.value = String(state.config.players);
      els.humanCount.value  = String(state.config.humans);
      els.modeSelect.value  = String(state.config.mode);
      els.trackSelect.value = state.config.track;
      els.themeSelect.value = state.config.theme;
    }
    const trackKey = lobby.trackKey || lobby.config?.track || state.config.track;
    state.track = buildTrackFromServer(trackKey, lobby.hazards);

    if (lobby.game) {
      const g = lobby.game;
      state.players         = Array.isArray(g.players) ? g.players : [];
      state.activeIndex     = Number(g.activeIndex) || 0;
      state.phase           = g.phase || "setup";
      state.currentQuestion = g.currentQuestion || null;
      state.review          = g.review || null;
      state.feedback        = g.feedback || "";
      state.forceThree      = Boolean(g.forceThree);
      state.placements      = Array.isArray(g.placements) ? g.placements : [];
      state.lastRace        = Array.isArray(g.lastRace) ? g.lastRace : [];
    }
    if (Array.isArray(lobby.activityLog)) {
      state.activityLog = lobby.activityLog;
    }
  }

  // ─── Lobby actions ─────────────────────────────────────────────────────────

  async function createLobby() {
    if (state.busy) return;
    await refreshRemoteLobbies();
    if (!lobbySync.remote) {
      state.feedback = "Cannot reach the Math Gran Prix server. Make sure it is running with: node server.mjs";
      render();
      return;
    }
    const name = normalizedPlayerName();
    const code = normalizedLobbyCode() || randomLobbyCode();
    state.busy = true;
    try {
      const data = await postLobbyAction(code, {
        type: "create",
        playerName: name,
        config: { ...state.config },
        trackKey: state.track.templateKey,
        hazards: cloneHazards(state.track.hazards),
      });
      loadLobbyResponse(data.lobby);
      state.feedback = `${name} created race ${code}.`;
      rebuildDriverConfig();
      ensureRemoteSync();
      render();
    } catch (err) {
      state.feedback = err.message;
      render();
    } finally {
      state.busy = false;
    }
  }

  async function joinLobby() {
    if (state.busy) return;
    const code = normalizedLobbyCode();
    if (!code) { state.feedback = "Enter a race code or double-click an available race."; render(); return; }
    await refreshRemoteLobbies();
    if (!lobbySync.remote) { state.feedback = "Cannot reach the Math Gran Prix server."; render(); return; }
    const name = normalizedPlayerName();
    state.busy = true;
    try {
      const data = await postLobbyAction(code, { type: "join", playerName: name, revision: 0 });
      loadLobbyResponse(data.lobby);
      state.feedback = `${name} joined race ${code}.`;
      rebuildDriverConfig();
      ensureRemoteSync();
      render();
    } catch (err) {
      state.feedback = err.message;
      render();
    } finally {
      state.busy = false;
    }
  }

  async function configureLobby() {
    if (!state.lobby.active || state.busy) return;
    state.busy = true;
    try {
      const data = await postLobbyAction(state.lobby.code, {
        type: "configure",
        revision: state.lobby.revision,
        config: { ...state.config },
        trackKey: state.track.templateKey,
        hazards: cloneHazards(state.track.hazards),
      });
      loadLobbyResponse(data.lobby);
      rebuildDriverConfig();
      render();
    } catch (err) {
      state.feedback = err.message;
      render();
    } finally {
      state.busy = false;
    }
  }

  async function randomizeAndSync() {
    state.track.hazards = randomizeHazards([...state.track.hazardCandidates]);
    state.feedback = `Hazards randomized on ${TRACK_LAYOUTS[state.config.track]?.name || state.config.track}.`;
    if (state.lobby.active) {
      state.busy = true;
      try {
        const data = await postLobbyAction(state.lobby.code, {
          type: "randomizeHazards",
          revision: state.lobby.revision,
          candidates: [...state.track.hazardCandidates],
        });
        loadLobbyResponse(data.lobby);
      } catch (err) {
        state.feedback = err.message;
      } finally {
        state.busy = false;
      }
    }
    render();
  }

  async function startRace() {
    if (state.busy) return;
    const cards = [...els.driverConfig.querySelectorAll(".driver-card")];
    const drivers = cards.map((card) => ({
      initials:   card.querySelector(".driver-initials").value.toUpperCase().replace(/[^A-Z]/g,"").slice(0,3),
      timed:      card.querySelector(".driver-timed").checked,
      controller: card.querySelector(".driver-controller").value,
    }));
    state.busy = true;
    try {
      const data = await postLobbyAction(state.lobby.code, {
        type: "startRace",
        revision: state.lobby.revision,
        drivers,
      });
      loadLobbyResponse(data.lobby);
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      state.feedback = err.message;
      render();
    } finally {
      state.busy = false;
    }
  }

  async function chooseMove(move) {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await postLobbyAction(state.lobby.code, {
        type: "chooseMove",
        revision: state.lobby.revision,
        move,
      });
      loadLobbyResponse(data.lobby);
      render();
    } catch (err) {
      state.feedback = err.message;
      render();
    } finally {
      state.busy = false;
    }
  }

  async function submitAnswer(rawValue) {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await postLobbyAction(state.lobby.code, {
        type: "submitAnswer",
        revision: state.lobby.revision,
        answerId: rawValue,
      });
      loadLobbyResponse(data.lobby);
      render();
    } catch (err) {
      state.feedback = err.message;
      render();
    } finally {
      state.busy = false;
    }
  }

  async function continueAfterReview() {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await postLobbyAction(state.lobby.code, {
        type: "continue",
        revision: state.lobby.revision,
      });
      loadLobbyResponse(data.lobby);
      render();
    } catch (err) {
      state.feedback = err.message;
      render();
    } finally {
      state.busy = false;
    }
  }

  async function resetToSetup() {
    if (state.busy) return;
    if (!state.lobby.active) {
      state.phase = "lobby";
      state.players = [];
      state.placements = [];
      state.currentQuestion = null;
      state.review = null;
      state.track = buildTrackInstance(state.config.track);
      render();
      return;
    }
    state.busy = true;
    try {
      const data = await postLobbyAction(state.lobby.code, { type: "reset", revision: state.lobby.revision });
      loadLobbyResponse(data.lobby);
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      state.feedback = err.message;
      render();
    } finally {
      state.busy = false;
    }
  }

  async function closeRace() {
    if (!state.lobby.active || state.busy) return;
    if (!confirm(`Close race ${state.lobby.code}? All players will be removed.`)) return;
    state.busy = true;
    try {
      await postLobbyAction(state.lobby.code, { type: "close", revision: state.lobby.revision });
      state.lobby = { active: false, code: "", revision: 0, configVersion: 0, players: [] };
      state.phase = "lobby";
      state.players = [];
      state.placements = [];
      state.currentQuestion = null;
      state.review = null;
      state.feedback = "Race closed.";
      render();
    } catch (err) {
      state.feedback = err.message;
      render();
    } finally {
      state.busy = false;
    }
  }

  // ─── Utility ───────────────────────────────────────────────────────────────

  function normalizedLobbyCode() {
    return (els.joinCode.value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  }

  function normalizedPlayerName() {
    return (els.playerName.value || "Player 1").trim().slice(0, 18) || "Player 1";
  }

  function randomLobbyCode() {
    return Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randInt(0, 31)]).join("");
  }

  function isMyTurn() {
    if (!state.lobby.active || !state.players.length) return false;
    const lobbyPlayer = state.lobby.players[state.activeIndex];
    return Boolean(lobbyPlayer && lobbyPlayer.id === state.clientId);
  }

  function randomizeHazards(candidates) {
    const pool = shuffle([...new Set(candidates)].filter((i) => i > 0 && i < FINISH_INDEX));
    const count = randInt(Math.min(4, pool.length), Math.min(9, pool.length));
    return pool.slice(0, count).map((space) => ({
      space,
      type: HAZARD_KEYS[randInt(0, HAZARD_KEYS.length - 1)],
    })).sort((a, b) => a.space - b.space);
  }

  function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = randInt(0, i);
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  // ─── Controls ──────────────────────────────────────────────────────────────

  function initControls() {
    initLobbyFieldsFromUrl();

    for (let v = 2; v <= 8; v++) els.playerCount.append(new Option(String(v), String(v)));
    for (let v = 1; v <= 8; v++) els.humanCount.append(new Option(String(v), String(v)));
    for (let v = 1; v <= 9; v++) els.modeSelect.append(new Option(`${v}: ${MODE_NAMES[v]}`, String(v)));
    Object.entries(TRACK_LAYOUTS).forEach(([key, layout]) => {
      els.trackSelect.append(new Option(layout.name, key));
    });

    els.playerCount.value = String(state.config.players);
    els.humanCount.value  = String(state.config.humans);
    els.modeSelect.value  = String(state.config.mode);
    els.trackSelect.value = state.config.track;
    els.themeSelect.value = state.config.theme;

    els.playerCount.addEventListener("change", () => {
      state.config.players = Number(els.playerCount.value);
      state.config.humans  = clamp(state.config.humans, 1, state.config.players);
      els.humanCount.value = String(state.config.humans);
      rebuildDriverConfig();
      configureLobby();
      render();
    });
    els.humanCount.addEventListener("change", () => {
      state.config.humans = clamp(Number(els.humanCount.value), 1, state.config.players);
      rebuildDriverConfig();
      configureLobby();
      render();
    });
    els.modeSelect.addEventListener("change", () => {
      state.config.mode = Number(els.modeSelect.value);
      configureLobby();
      render();
    });
    els.trackSelect.addEventListener("change", () => {
      state.config.track = els.trackSelect.value;
      state.track = buildTrackInstance(state.config.track);
      configureLobby();
      render();
    });
    els.themeSelect.addEventListener("change", () => {
      state.config.theme = els.themeSelect.value;
      applyTheme();
      render();
    });

    document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.config.theme = btn.dataset.themeChoice;
        els.themeSelect.value = state.config.theme;
        applyTheme();
      });
    });

    els.createRaceBtn.addEventListener("click", createLobby);
    els.joinRaceBtn.addEventListener("click", joinLobby);
    els.startRaceBtn.addEventListener("click", startRace);
    els.newRaceBtn.addEventListener("click", resetToSetup);
    els.randomizeTrackBtn.addEventListener("click", randomizeAndSync);

    els.adminToggleBtn?.addEventListener("click", () => {
      if (els.adminPanel) els.adminPanel.hidden = !els.adminPanel.hidden;
    });
    els.closeRaceBtn?.addEventListener("click", closeRace);
  }

  function initLobbyFieldsFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const race = (params.get("race") || params.get("code") || "").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,8);
    const name = (params.get("name") || "").trim().slice(0, 18);
    if (race) els.joinCode.value = race;
    if (name) els.playerName.value = name;
  }

  // ─── Driver config ─────────────────────────────────────────────────────────

  function rebuildDriverConfig() {
    els.driverConfig.innerHTML = "";
    for (let i = 0; i < state.config.players; i++) {
      const style = PLAYER_STYLES[i] || { name: `Car ${i+1}`, color: `hsl(${(i*47)%360} 62% 52%)` };
      const lobbyPlayer = state.lobby.players[i];
      const fragment = els.driverTemplate.content.cloneNode(true);
      const card       = fragment.querySelector(".driver-card");
      const swatch     = fragment.querySelector(".swatch");
      const name       = fragment.querySelector(".driver-name");
      const initials   = fragment.querySelector(".driver-initials");
      const controller = fragment.querySelector(".driver-controller");
      swatch.style.background = style.color;
      name.textContent  = lobbyPlayer ? lobbyPlayer.name : style.name;
      initials.value    = (lobbyPlayer ? lobbyPlayer.name : style.name).split(" ").map((p) => p[0]).join("").slice(0,3).toUpperCase();
      controller.value  = i < state.config.humans ? "human" : "ai";
      controller.addEventListener("change", syncHumanCountFromControllers);
      card.dataset.index = String(i);
      els.driverConfig.append(card);
    }
  }

  function syncHumanCountFromControllers() {
    const cards = [...els.driverConfig.querySelectorAll(".driver-card")];
    const humans = cards.filter((c) => c.querySelector(".driver-controller").value === "human").length;
    state.config.humans = clamp(humans, 1, state.config.players);
    els.humanCount.value = String(state.config.humans);
  }

  // ─── Theme ─────────────────────────────────────────────────────────────────

  function applyTheme() {
    const root = document.documentElement;
    const themes = {
      midnight: {"--bg":"#16202a","--bg-accent":"#202f3b","--panel":"rgba(31,40,53,0.9)","--panel-border":"#8090a4","--text":"#edf1f4","--muted":"#b8c0ca","--road":"#5d6773","--road-edge":"#f1f3f6","--highlight":"#ef6a61","--track-bg":"linear-gradient(180deg,#35414d 0%,#2a3440 100%)"},
      forest:   {"--bg":"#dde7d6","--bg-accent":"#edf4e6","--panel":"rgba(250,252,246,0.9)","--panel-border":"#52624f","--text":"#2c362c","--muted":"#667364","--road":"#677071","--road-edge":"#f4f5ef","--highlight":"#bb5a42","--track-bg":"linear-gradient(180deg,#c7d0be 0%,#b8c4af 100%)"},
      sunset:   {"--bg":"#f5e6d3","--bg-accent":"#fdf0e0","--panel":"rgba(255,248,238,0.95)","--panel-border":"#c27a40","--text":"#3a2410","--muted":"#8a5530","--road":"#7a6050","--road-edge":"#fffaf4","--highlight":"#c94040","--track-bg":"linear-gradient(180deg,#e8c8a0 0%,#d4a870 100%)"},
    };
    const vars = themes[state.config.theme];
    if (vars) {
      Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
    } else {
      ["--bg","--bg-accent","--panel","--panel-border","--text","--muted","--road","--road-edge","--highlight","--track-bg"]
        .forEach((k) => root.style.removeProperty(k));
    }
  }

  // ─── Rendering ─────────────────────────────────────────────────────────────

  function renderLobby() {
    els.lobbyCode.textContent = state.lobby.code || "No Race";
    els.lobbyStatus.textContent = state.lobby.active
      ? `${state.lobby.players.length} player${state.lobby.players.length !== 1 ? "s" : ""} in lobby`
      : (lobbySync.checked && !lobbySync.remote ? "Server offline — run: node server.mjs" : "Create or join a race lobby.");

    const races = Object.values(lobbySync.registry).filter((l) => l?.code).sort((a, b) => (b.updatedAt||0)-(a.updatedAt||0));
    els.availableLobbies.innerHTML = races.length
      ? races.map((l) => `
          <button class="available-lobby${l.code === state.lobby.code ? " active" : ""}" type="button" data-code="${escapeHtml(l.code)}">
            <strong>${escapeHtml(l.code)}</strong>
            <span>${l.players.length} player${l.players.length !== 1 ? "s" : ""} | ${l.game?.phase || "setup"}</span>
          </button>`).join("")
      : `<div class="info-card muted">No active races on the server.</div>`;

    els.availableLobbies.querySelectorAll(".available-lobby").forEach((btn) => {
      btn.addEventListener("click", () => { els.joinCode.value = btn.dataset.code; });
      btn.addEventListener("dblclick", () => { els.joinCode.value = btn.dataset.code; joinLobby(); });
    });

    els.lobbyPlayers.innerHTML = state.lobby.players.length
      ? state.lobby.players.map((p) => `
          <div class="lobby-player${p.id === state.clientId ? " self" : ""}">
            <strong>${escapeHtml(p.name)}</strong>
            <span>${p.host ? "Host" : "Player"}${p.id === state.clientId ? " (you)" : ""}</span>
          </div>`).join("")
      : `<div class="info-card muted">No players in lobby.</div>`;
  }

  function renderActivityFeed() {
    if (!els.activityFeed) return;
    const entries = [...state.activityLog].reverse().slice(0, 20);
    els.activityFeed.innerHTML = entries.length
      ? entries.map((e) => `<div class="feed-entry feed-${escapeHtml(e.kind)}">${escapeHtml(e.text)}</div>`).join("")
      : `<div class="info-card muted">No race events yet.</div>`;
  }

  function renderBoard() {
    const pts = state.track.points;
    const path = pts.map((p) => p.join(",")).join(" ");
    const laneMarkup    = state.track.laneSegments.map((seg) => laneSegmentSvg(pts, seg)).join("");
    const sceneryMarkup = scenerySvg(state.track.world);
    const hazardMarkup  = cloneHazards(state.track.hazards).map(({ type, space }) => hazardSvg(pts[space], type, space)).join("");
    const playerMarkup  = state.players.map((player, index) => {
      const point = pts[player.position] || pts[0];
      const offsets = [[-20,-20],[20,-20],[-20,20],[20,20]];
      const [ox, oy] = offsets[index] || [0, 0];
      return carSvg(point[0]+ox, point[1]+oy, player.color, carAngle(pts, player.position));
    }).join("");

    els.boardStage.innerHTML = `
      <svg viewBox="0 0 1040 560" aria-label="Math Gran Prix track">
        <defs>
          <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="rgba(0,0,0,0.18)"></feDropShadow>
          </filter>
        </defs>
        ${sceneryMarkup}
        <g filter="url(#softShadow)">
          <polyline points="${path}" fill="none" stroke="rgba(35,38,38,0.2)" stroke-width="104" stroke-linecap="round" stroke-linejoin="round"></polyline>
          <polyline points="${path}" fill="none" stroke="var(--road)" stroke-width="82" stroke-linecap="round" stroke-linejoin="round"></polyline>
          <polyline points="${path}" fill="none" stroke="var(--road-edge)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"></polyline>
          ${laneMarkup}
        </g>
        <g>
          <rect x="806" y="34" width="198" height="58" rx="16" fill="rgba(255,251,241,0.9)" stroke="var(--panel-border)" stroke-width="2"></rect>
          <text x="905" y="58" text-anchor="middle" fill="var(--text)" font-size="18" font-weight="800">${escapeHtml(TRACK_LAYOUTS[state.config.track]?.name || "")}</text>
          <text x="905" y="78" text-anchor="middle" fill="var(--muted)" font-size="12">${escapeHtml(state.track.templateKey)}</text>
        </g>
        <g>
          <rect x="36" y="34" width="132" height="84" rx="18" fill="rgba(255,251,241,0.92)" stroke="var(--panel-border)" stroke-width="2"></rect>
          <text x="54" y="66" fill="var(--text)" font-size="20" font-weight="700">FINISH</text>
          <g transform="translate(52 88)">${[0,1,2,3].map((i)=>`<rect x="${i*18}" y="0" width="10" height="32" fill="${i%2===0?"#222":"#f2f2f2"}"></rect>`).join("")}</g>
        </g>
        ${pts.map((point, index) => nodeSvg(point, index)).join("")}
        ${hazardMarkup}
        ${playerMarkup}
      </svg>`;
  }

  function renderStatus() {
    const player = state.players[state.activeIndex];
    const rows = [
      `Turn: ${player ? player.name : "No race running"}`,
      `Lobby: ${state.lobby.code || "None"}`,
      `Mode: ${MODE_NAMES[state.config.mode]}`,
      `Track: ${TRACK_LAYOUTS[state.config.track]?.name || state.config.track}`,
      `Template: ${state.track.templateKey}`,
      `Hazards: ${hazardSummary()}`,
      state.forceThree ? "Steps active — only 3-space moves." : "Choose 1, 2, or 3 spaces before solving.",
      state.feedback,
    ];
    const newRaceBtn = (state.phase === "setup" || state.phase === "lobby")
      ? ""
      : `<button class="ghost-btn status-new-race" type="button">New Race</button>`;
    els.statusSummary.innerHTML = rows.map((line, i) =>
      `<div class="info-card">${i === 0 ? `<strong>${escapeHtml(line)}</strong>` : escapeHtml(line)}</div>`
    ).join("") + newRaceBtn;
    els.statusSummary.querySelector(".status-new-race")?.addEventListener("click", resetToSetup);
  }

  function renderRoster() {
    const roster = state.players.length
      ? state.players
      : state.lobby.players.map((p, i) => ({
          ...(PLAYER_STYLES[i] || { name: `Car ${i+1}`, color: "#999" }),
          name: p.name,
          initials: p.name.split(" ").map((w) => w[0]).join("").slice(0,3).toUpperCase(),
          isAi: false, position: 0, score: 0, correctAnswers: 0, brokenDown: false, shielded: false, timed: false,
        }));
    els.driverRoster.innerHTML = roster.map((p, i) => `
      <div class="driver-row${i === state.activeIndex && state.phase !== "setup" ? " active" : ""}">
        <div class="driver-row-title">
          <span style="color:${p.color}">${p.name} [${p.initials}]</span>
          <span class="badge">${p.isAi ? "AI" : "Human"}</span>
        </div>
        <div class="driver-meta">Position ${p.position} | Score ${p.score} | Correct ${p.correctAnswers}</div>
        <div class="driver-meta">${p.brokenDown ? "Broken down" : p.shielded ? "Shielded" : "Rolling"} | ${p.timed ? "Timed" : "Untimed"}</div>
      </div>`).join("");
  }

  function renderPrompt() {
    els.moveControls.innerHTML = "";
    els.answerControls.innerHTML = "";
    els.promptBody.innerHTML = "";

    if (state.phase === "lobby") {
      els.promptTitle.textContent = "Lobby";
      els.promptBody.innerHTML = `<div class="info-card">Create a race or join with a race code. The server must be running.</div>`;
      return;
    }

    if (state.phase === "setup") {
      els.promptTitle.textContent = "Ready";
      els.promptBody.innerHTML = `
        <div class="info-card">Configure the race and click <strong>Start Race</strong>.</div>
        <div class="info-card">Use <strong>Randomize Hazards</strong> to re-roll the track hazards.</div>`;
      return;
    }

    // Review shown after every answer — all players see it, active player clicks Continue
    if (state.review) {
      els.promptTitle.textContent = state.review.correct ? "Correct!" : "Incorrect";
      els.promptBody.innerHTML = `
        <div class="review-card ${state.review.correct ? "review-correct" : "review-wrong"}">
          <strong>${escapeHtml(state.review.prompt)}</strong>
          <div>Answer: <strong>${escapeHtml(state.review.correctText)}</strong></div>
          <div class="muted">${escapeHtml(state.review.summary)}</div>
        </div>`;
      if (isMyTurn() || !state.lobby.active) {
        const btn = document.createElement("button");
        btn.className = "primary-btn";
        btn.textContent = "Continue";
        btn.disabled = state.busy;
        btn.addEventListener("click", continueAfterReview);
        els.answerControls.append(btn);
      } else {
        els.answerControls.innerHTML = `<div class="info-card muted">Waiting for ${escapeHtml(state.players[state.activeIndex]?.name || "")} to continue...</div>`;
      }
      return;
    }

    if (state.phase === "chooseMove") {
      els.promptTitle.textContent = "Choose Distance";
      const player = state.players[state.activeIndex];
      els.promptBody.innerHTML = `<div class="info-card"><strong>${escapeHtml(player?.name || "")}</strong>: choose how far to move.</div>`;
      if (isMyTurn() && !state.busy) {
        MOVE_OPTIONS.forEach((move) => {
          const btn = document.createElement("button");
          btn.className = "primary-btn move-btn";
          btn.textContent = String(move);
          const reachesFinish = (player?.position || 0) + move >= FINISH_INDEX;
          btn.disabled = state.forceThree && move !== 3 && !reachesFinish;
          btn.addEventListener("click", () => chooseMove(move));
          els.moveControls.append(btn);
        });
      } else if (state.players.length) {
        els.promptBody.innerHTML += `<div class="info-card muted">Waiting for ${escapeHtml(player?.name || "")} to choose...</div>`;
      }
      return;
    }

    if (state.phase === "answering" && state.currentQuestion) {
      els.promptTitle.textContent = "Solve";
      els.promptBody.innerHTML = `
        <div class="question-card">
          <strong>${escapeHtml(state.currentQuestion.prompt)}</strong>
          <div class="muted">Difficulty ${(state.currentQuestion.difficulty||0)+1} | Move ${state.currentQuestion.move}</div>
        </div>`;
      if (isMyTurn() && !state.busy) {
        const input = document.createElement("input");
        input.type = "text";
        input.placeholder = "Enter answer";
        input.inputMode = "numeric";
        const btn = document.createElement("button");
        btn.className = "primary-btn";
        btn.textContent = "Submit";
        const submit = () => submitAnswer(input.value.trim());
        btn.addEventListener("click", submit);
        input.addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); });
        els.answerControls.append(input, btn);
        input.focus();
      } else {
        els.promptBody.innerHTML += `<div class="info-card muted">Waiting for ${escapeHtml(state.players[state.activeIndex]?.name || "")} to answer...</div>`;
      }
      return;
    }

    if (state.phase === "gameOver") {
      els.promptTitle.textContent = "Results";
      const results = state.placements.map((p, i) => `<li>${i+1}. ${p.initials} ${p.name} — ${p.score} pts</li>`).join("");
      els.promptBody.innerHTML = `
        <div class="info-card"><strong>${escapeHtml(state.feedback)}</strong></div>
        <div class="score-list"><h3>Final Standings</h3><ol>${results}</ol></div>`;
    }
  }

  function renderResults() {
    const standings = state.lastRace.length
      ? `<ol>${state.lastRace.map((r) => `<li>${r.initials} ${escapeHtml(r.name)} — ${r.score} pts (${escapeHtml(r.track)})</li>`).join("")}</ol>`
      : `<p class="muted">No completed race yet.</p>`;
    els.resultsBody.innerHTML = `
      <div class="score-list"><h3>Latest Finish</h3>${standings}</div>
      <div class="info-card muted">Results persist for the server session.</div>`;
  }

  function renderHazardLegend() {
    const grouped = HAZARD_KEYS.map((key) => ({
      key,
      spaces: cloneHazards(state.track.hazards).filter((h)=>h.type===key).map((h)=>h.space).sort((a,b)=>a-b),
    }));
    els.hazardLegend.innerHTML = grouped.map(({ key, spaces }) => {
      const h = HAZARD_INFO[key];
      return `<div class="hazard-row">
        <span class="hazard-token" style="background:${h.color}">${h.short}</span>
        <div><strong>${h.label}${spaces.length ? ` ${spaces.join(", ")}` : ""}</strong><div class="muted">${h.effect}</div></div>
      </div>`;
    }).join("");
  }

  function render() {
    applyTheme();
    document.body.dataset.phase = state.phase === "lobby" ? "lobby" : state.phase === "setup" ? "setup" : "race";
    renderLobby();
    renderBoard();
    renderStatus();
    renderRoster();
    renderPrompt();
    renderHazardLegend();
    renderResults();
    renderActivityFeed();
  }

  // ─── SVG helpers ───────────────────────────────────────────────────────────

  function scenerySvg(world) {
    if (world === "space") return `
      <rect x="0" y="0" width="1040" height="560" fill="#171c32"></rect>
      ${[[96,84,2],[184,134,3],[294,72,2],[436,120,2],[742,86,3],[918,142,2],[836,430,2],[168,448,2],[518,472,3]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#f7f0c8"></circle>`).join("")}
      <circle cx="846" cy="106" r="42" fill="#7158a8" opacity="0.82"></circle>
      <circle cx="872" cy="92" r="14" fill="#9f82d4" opacity="0.85"></circle>
      <path d="M0,496 C168,458 316,504 470,470 C646,430 800,492 1040,440 L1040,560 L0,560 Z" fill="rgba(91,122,156,0.22)"></path>`;
    if (world === "canyon") return `
      <rect x="0" y="0" width="1040" height="560" fill="#d7bd8e"></rect>
      <path d="M0,154 L112,80 L214,132 L324,64 L442,150 L552,78 L668,126 L778,68 L900,136 L1040,92 L1040,0 L0,0 Z" fill="rgba(138,78,58,0.42)"></path>
      <path d="M0,506 C150,470 300,520 464,474 C650,420 824,494 1040,438 L1040,560 L0,560 Z" fill="rgba(145,84,62,0.24)"></path>
      ${[[96,406],[196,98],[884,388],[944,326]].map(([x,y])=>`<g transform="translate(${x} ${y})"><rect x="-6" y="-36" width="12" height="62" rx="5" fill="#5f7141"></rect><path d="M0,-10 h28 M0,4 h-24" stroke="#5f7141" stroke-width="8" stroke-linecap="round"></path></g>`).join("")}`;
    if (world === "city") return `
      <rect x="0" y="0" width="1040" height="560" fill="#c9d8df"></rect>
      <g opacity="0.78">${[48,112,178,792,852,916,980].map((x,i)=>{const h=[120,86,150,106,142,92,130][i];return`<rect x="${x}" y="${120-h*0.3}" width="46" height="${h}" rx="4" fill="${i%2?"#7f9096":"#637982"}"></rect>`;}).join("")}${[70,134,200,814,874,938].map((x)=>`<path d="M${x},176 h26 M${x},198 h26 M${x},220 h26" stroke="rgba(255,255,255,0.45)" stroke-width="4"></path>`).join("")}</g>
      <path d="M0,512 C180,480 274,532 424,500 C604,462 724,514 1040,482 L1040,560 L0,560 Z" fill="rgba(79,113,123,0.28)"></path>
      <circle cx="642" cy="86" r="34" fill="rgba(255,244,180,0.68)"></circle>`;
    if (world === "forest") return `
      <rect x="0" y="0" width="1040" height="560" fill="#c8d6bd"></rect>
      <path d="M0,130 C170,72 302,142 454,92 C614,40 742,96 1040,52 L1040,0 L0,0 Z" fill="rgba(87,119,80,0.42)"></path>
      <path d="M0,520 C164,482 278,536 440,500 C612,462 778,520 1040,474 L1040,560 L0,560 Z" fill="rgba(76,112,74,0.24)"></path>
      ${treeRows([[54,412],[134,102],[214,86],[812,112],[904,430],[966,384],[726,74],[486,92]])}`;
    return `
      <rect x="0" y="0" width="1040" height="560" fill="#d8d1c0"></rect>
      <path d="M0,420 C130,386 230,420 354,390 C500,354 620,398 760,366 C884,338 946,352 1040,326 L1040,560 L0,560 Z" fill="rgba(90,149,166,0.42)"></path>
      <path d="M0,442 C176,412 282,456 430,424 C574,394 730,438 1040,400" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="8"></path>
      <g opacity="0.82">
        <rect x="690" y="98" width="116" height="54" rx="8" fill="#b46452"></rect>
        <rect x="712" y="68" width="68" height="34" rx="6" fill="#d39b51"></rect>
        <rect x="720" y="116" width="28" height="36" fill="#604837"></rect>
        <path d="M836,142 l34,-58 l34,58 Z" fill="#d39b51"></path>
        <rect x="864" y="142" width="14" height="56" fill="#6d5140"></rect>
      </g>`;
  }

  function treeRows(trees) {
    return trees.map(([x,y])=>`
      <g transform="translate(${x} ${y})">
        <rect x="-5" y="14" width="10" height="26" rx="3" fill="#6d4f34"></rect>
        <path d="M0,-34 L28,18 L-28,18 Z" fill="#496f45"></path>
        <path d="M0,-14 L24,30 L-24,30 Z" fill="#5b8455"></path>
      </g>`).join("");
  }

  function carAngle(points, index) {
    const curr = points[index] || points[0];
    const next = points[Math.min(points.length-1, index+1)] || curr;
    const prev = points[Math.max(0, index-1)] || curr;
    const target = index >= points.length-1 ? prev : next;
    return Math.atan2(target[1]-curr[1], target[0]-curr[0]) * 180 / Math.PI;
  }

  function laneSegmentSvg(points, seg) {
    const subset = points.slice(seg.from, seg.to+1).map((p)=>p.join(",")).join(" ");
    return `<g>
      <polyline points="${subset}" fill="none" stroke="var(--road)" stroke-width="${seg.lanes===2?92:64}" stroke-linecap="round" stroke-linejoin="round"></polyline>
      ${seg.lanes===2?`<polyline points="${subset}" fill="none" stroke="rgba(255,255,255,0.28)" stroke-dasharray="14 14" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></polyline>`:""}
    </g>`;
  }

  function nodeSvg(point, index) {
    const hazard = hazardAt(index);
    const fills = { spinner:"#ffe07f", skipper:"#87d8ff", sinker:"#bea0e9", steps:"#ffb56e" };
    const fill = fills[hazard] || (state.track.safeSpots.has(index) ? "#d9e6c5" : "#fbfbfb");
    return `<g>
      <circle cx="${point[0]}" cy="${point[1]}" r="28" fill="rgba(0,0,0,0.12)"></circle>
      <circle cx="${point[0]}" cy="${point[1]}" r="24" fill="${fill}" stroke="rgba(255,255,255,0.84)" stroke-width="4"></circle>
      <text x="${point[0]}" y="${point[1]+6}" text-anchor="middle" fill="#2d2d2d" font-size="17" font-weight="800">${index}</text>
    </g>`;
  }

  function hazardSvg(point, key, space) {
    const spec = HAZARD_INFO[key];
    if (!point || !spec) return "";
    const iconMarkup = spec.icon === "star"
      ? `<path d="M0,-16 L5,-5 L17,-5 L7,2 L10,15 L0,8 L-10,15 L-7,2 L-17,-5 L-5,-5 Z" fill="${spec.color}" stroke="#3a3a33" stroke-width="2"></path>`
      : spec.icon === "flag"
      ? `<path d="M-3,-18 L-3,16 M-3,-16 L17,-11 L-3,-3" fill="none" stroke="${spec.color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"></path>`
      : spec.icon === "shield"
      ? `<path d="M0,-17 L15,-11 L12,8 L0,18 L-12,8 L-15,-11 Z" fill="${spec.color}" stroke="#3a3a33" stroke-width="2"></path>`
      : `<path d="M-14,14 L-14,5 L-6,5 L-6,-4 L3,-4 L3,-13 L14,-13" fill="none" stroke="${spec.color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"></path>`;
    return `<g transform="translate(${point[0]} ${point[1]-42})">
      <rect x="-44" y="-46" width="88" height="22" rx="7" fill="rgba(255,255,255,0.92)" stroke="${spec.color}" stroke-width="2"></rect>
      <text x="-33" y="-30" fill="#263139" font-size="13" font-weight="900">${spec.short}</text>
      <text x="-16" y="-30" fill="#263139" font-size="12" font-weight="800">${spec.label.toUpperCase()}</text>
      <text x="34" y="-30" text-anchor="end" fill="#263139" font-size="12" font-weight="900">${space}</text>
      ${iconMarkup}
    </g>`;
  }

  function carSvg(x, y, color, angle) {
    return `<g transform="translate(${x} ${y}) rotate(${angle})">
      <ellipse cx="0" cy="18" rx="22" ry="6" fill="rgba(0,0,0,0.24)"></ellipse>
      <path d="M-22,-10 C-10,-20 12,-20 24,-8 L28,8 C14,18 -12,18 -28,8 Z" fill="#22272c"></path>
      <path d="M-18,-8 C-8,-15 10,-15 20,-6 L22,7 C10,14 -10,14 -22,7 Z" fill="${color}"></path>
      <path d="M-5,-14 L9,-12 L14,-4 L-10,-4 Z" fill="#dff4ff" opacity="0.9"></path>
      <circle cx="-16" cy="11" r="6" fill="#151719"></circle>
      <circle cx="16" cy="11" r="6" fill="#151719"></circle>
      <circle cx="-16" cy="11" r="2" fill="#ffffff"></circle>
      <circle cx="16" cy="11" r="2" fill="#ffffff"></circle>
      <path d="M24,-5 L34,0 L24,5 Z" fill="#ffe681"></path>
    </g>`;
  }

  function hazardSummary() {
    return HAZARD_KEYS.map((key) => {
      const spaces = cloneHazards(state.track.hazards).filter((h)=>h.type===key).map((h)=>h.space).sort((a,b)=>a-b);
      return `${HAZARD_INFO[key].short} ${spaces.length ? spaces.join("/") : "-"}`;
    }).join(", ");
  }

  function escapeHtml(v) {
    return String(v).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  }

  // ─── Error handling ────────────────────────────────────────────────────────

  window.addEventListener("error", (e) => showError(e.message));
  window.addEventListener("unhandledrejection", (e) => showError(String(e.reason || "Unhandled rejection")));

  function showError(message) {
    els.promptTitle.textContent = "Error";
    els.promptBody.innerHTML = `<div class="error-banner">${escapeHtml(message)}</div>`;
  }

  // ─── Boot ──────────────────────────────────────────────────────────────────

  initControls();
  rebuildDriverConfig();
  applyTheme();
  render();
  refreshRemoteLobbies().then(() => { render(); ensureRemoteSync(); });

}());
