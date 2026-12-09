// La cola (apiVersion 32, capacidad "queue"): upNext responde canciones parecidas sacadas de la radio de YouTube Music, y la pestaña
// «A continuación» edita la cola real de Kino. Sin red: YouTube se simula con respuestas `next` hechas aquí, y la cola es la del kit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkOutput, contract } from "../sdk/contract.mjs";
import { createKino } from "../sdk/kino-shim.mjs";
import { loadPlugin } from "../sdk/sandbox.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(root, "kino-plugin.json"), "utf8"));

// ---- Una respuesta `next` como la de YouTube Music ----

const badge = { musicInlineBadgeRenderer: { icon: { iconType: "MUSIC_EXPLICIT_BADGE" } } };
/** Una fila de la cola. `kind`: ATV (audio de estudio), OMV (video musical). */
function row(id, title, artist, { kind = "ATV", secs = "3:30", explicit = false } = {}) {
  return {
    videoId: id,
    title: { runs: [{ text: title }] },
    longBylineText: { runs: [{ text: artist }, { text: " • " }, { text: kind === "ATV" ? "Album" : "12M views" }, { text: " • " }, { text: "2020" }] },
    lengthText: { runs: [{ text: secs }] },
    navigationEndpoint: { watchEndpoint: { videoId: id, watchEndpointMusicSupportedConfigs: { watchEndpointMusicConfig: { musicVideoType: "MUSIC_VIDEO_TYPE_" + kind } } } },
    ...(explicit ? { badges: [badge] } : {}),
  };
}
const plain = (...args) => ({ playlistPanelVideoRenderer: row(...args) });
/** Una pareja: el video como fila principal y su versión de audio como contraparte (así la manda YouTube). */
const pair = (video, audio) => ({
  playlistPanelVideoWrapperRenderer: {
    primaryRenderer: { playlistPanelVideoRenderer: video },
    counterpart: [{ counterpartRenderer: { playlistPanelVideoRenderer: audio } }],
  },
});
const nextResponse = (contents, token) => ({
  contents: {
    singleColumnMusicWatchNextResultsRenderer: {
      tabbedRenderer: {
        watchNextTabbedResultsRenderer: {
          tabs: [{ tabRenderer: { content: { musicQueueRenderer: { content: { playlistPanelRenderer: { contents, ...(token ? { continuations: [{ nextRadioContinuationData: { continuation: token } }] } : {}) } } } } } }],
        },
      },
    },
  },
});

/** YouTube Music de mentira: responde cada llamada con lo que diga `answer(body, url)` y apunta lo pedido. */
function fakeYt(answer) {
  const asked = [];
  const fetchImpl = async (url, init) => {
    const body = init && init.body ? JSON.parse(init.body) : {};
    asked.push({ url: String(url), body });
    const out = answer(body, String(url));
    return new Response(out === null ? "{}" : JSON.stringify(out), { status: out === null ? 500 : 200, headers: { "content-type": "application/json" } });
  };
  return { fetchImpl, asked };
}

async function load({ fetchImpl, config = {} } = {}) {
  const shim = createKino(manifest, { env: {}, fetchImpl, config });
  const { plugin } = await loadPlugin(join(root, "plugin.js"), shim.kino);
  return { shim, plugin };
}

const ref = (id, title = "T") => `t:${id}|${encodeURIComponent(title)}`;
const entry = (id, title, artist) => ({ queueId: "q1", ref: ref(id, title), title, artist });
// El plugin corre en un sandbox `vm`: sus arrays y objetos son de otro realm, y deepStrictEqual los distingue. Se comparan como JSON.
const J = (v) => JSON.parse(JSON.stringify(v));
const ids = (r) => J(r.tracks.map((t) => t.ref.slice(2).split("|")[0]));

test("el manifiesto declara la cola en apiVersion 32 y el kit lo acepta", () => {
  assert.equal(manifest.apiVersion, 32);
  assert.ok(manifest.capabilities.includes("queue"));
  assert.ok(manifest.capabilities.includes("resolve"), "la cola solo va junto a resolve");
  assert.equal(contract.kinoQueue.apiVersion, 32);
  assert.ok(contract.apiVersion >= manifest.apiVersion, "el contrato del kit conoce esta apiVersion");
  assert.equal(typeof manifest.version, "string");
});

test("upNext pide la radio RDAMVM de la canción que suena, solo audio, y no devuelve la propia canción", async () => {
  const { fetchImpl, asked } = fakeYt(() => nextResponse([plain("seed", "Seed", "Ana"), plain("a1", "Uno", "Bea"), plain("a2", "Dos", "Cleo")]));
  const { plugin } = await load({ fetchImpl });
  const r = await plugin.upNext({ current: entry("seed", "Seed", "Ana"), queue: { current: entry("seed", "Seed", "Ana"), upcoming: [], history: [] } });
  assert.equal(asked.length, 1);
  assert.match(asked[0].url, /youtubei\/v1\/next/);
  assert.equal(asked[0].body.videoId, "seed");
  assert.equal(asked[0].body.playlistId, "RDAMVMseed");
  assert.equal(asked[0].body.isAudioOnly, true);
  assert.deepEqual(ids(r), ["a1", "a2"]);
  // La respuesta cumple las reglas de la app para upNext, sin nada descartado.
  const checked = checkOutput("upNext", r, manifest);
  assert.equal(checked.drops.length, 0);
  assert.equal(checked.value.tracks.length, 2);
  assert.equal(r.tracks[0].title, "Uno");
  assert.equal(r.tracks[0].artist, "Bea");
  assert.equal(r.tracks[0].runtimeMinutes, 4);
});

test("de una pareja canción/video queda la versión de estudio, nunca las dos", async () => {
  const video = row("vid1", "Hit (Official Video)", "Bea", { kind: "OMV" });
  const audio = row("aud1", "Hit", "Bea", { kind: "ATV" });
  const { fetchImpl } = fakeYt(() => nextResponse([pair(video, audio), plain("a2", "Otra", "Cleo")]));
  const { plugin } = await load({ fetchImpl });
  const r = await plugin.upNext({ current: entry("seed", "Seed", "Ana"), queue: { current: entry("seed", "Seed", "Ana"), upcoming: [], history: [] } });
  assert.deepEqual(ids(r), ["aud1", "a2"]);
});

test("una fila que es solo video solo entra si no hay canciones", async () => {
  const mixed = fakeYt(() => nextResponse([plain("v1", "Clip", "Bea", { kind: "OMV" }), plain("s1", "Canción", "Cleo")]));
  const onlyVideos = fakeYt(() => nextResponse([plain("v1", "Clip", "Bea", { kind: "OMV" }), plain("v2", "Clip 2", "Cleo", { kind: "OMV" })]));
  const arg = { current: entry("seed", "Seed", "Ana"), queue: { current: entry("seed", "Seed", "Ana"), upcoming: [], history: [] } };
  assert.deepEqual(ids(await (await load({ fetchImpl: mixed.fetchImpl })).plugin.upNext(arg)), ["s1"]);
  assert.deepEqual(ids(await (await load({ fetchImpl: onlyVideos.fetchImpl })).plugin.upNext(arg)), ["v1", "v2"]);
});

test("no repite lo que ya está en la cola o ya sonó, aunque tenga otro id", async () => {
  const { fetchImpl } = fakeYt(() =>
    nextResponse([
      plain("seed", "Seed", "Ana"),
      plain("dup1", "Kesariya (From \"Brahmastra\") | Official Video", "Arijit Singh & Pritam"), // = "Kesariya" de la cola
      plain("dup2", "Vieja", "Cleo"), // ya sonó, mismo id
      plain("dup3", "Cover Remix", "Dan"), // un remix es otra grabación: se queda
      plain("ok1", "Nueva", "Eva"),
    ]),
  );
  const { plugin } = await load({ fetchImpl });
  const current = entry("seed", "Seed", "Ana");
  const queue = {
    current,
    upcoming: [{ queueId: "q2", ref: ref("q-id", "Kesariya"), title: "Kesariya", artist: "Pritam, Arijit Singh" }],
    history: [{ queueId: "q0", ref: ref("dup2", "Vieja"), title: "Vieja", artist: "Cleo" }],
  };
  const r = await plugin.upNext({ current, queue });
  assert.deepEqual(ids(r), ["dup3", "ok1"]);
});

test("ningún artista llena el lote: 2 por artista, 4 para el de la canción que suena", async () => {
  const rows = [];
  for (let i = 1; i <= 6; i++) rows.push(plain("x" + i, "Tema X" + i, "Otro"));
  for (let i = 1; i <= 6; i++) rows.push(plain("s" + i, "Tema S" + i, "Ana"));
  const { fetchImpl } = fakeYt(() => nextResponse(rows));
  const { plugin } = await load({ fetchImpl });
  const current = entry("seed", "Seed", "Ana");
  const r = await plugin.upNext({ current, queue: { current, upcoming: [], history: [] } });
  assert.deepEqual(ids(r), ["x1", "x2", "s1", "s2", "s3", "s4"]);
});

test("hideExplicit también aplica a la cola", async () => {
  const { fetchImpl } = fakeYt(() => nextResponse([plain("e1", "Fuerte", "Bea", { explicit: true }), plain("c1", "Limpia", "Cleo")]));
  const current = entry("seed", "Seed", "Ana");
  const arg = { current, queue: { current, upcoming: [], history: [] } };
  assert.deepEqual(ids(await (await load({ fetchImpl })).plugin.upNext(arg)), ["e1", "c1"]);
  assert.deepEqual(ids(await (await load({ fetchImpl, config: { hideExplicit: true } })).plugin.upNext(arg)), ["c1"]);
});

test("si la primera página deja pocas, pide una más por su continuación", async () => {
  const { fetchImpl, asked } = fakeYt((body) =>
    body.continuation === "TOK2"
      ? nextResponse([plain("m1", "Más 1", "Fay"), plain("m2", "Más 2", "Gus")])
      : nextResponse([plain("a1", "Uno", "Bea")], "TOK2"),
  );
  const { plugin } = await load({ fetchImpl });
  const current = entry("seed", "Seed", "Ana");
  const r = await plugin.upNext({ current, queue: { current, upcoming: [], history: [] } });
  assert.equal(asked.length, 2);
  assert.equal(asked[1].body.continuation, "TOK2");
  assert.match(asked[1].url, /type=next/);
  assert.deepEqual(ids(r), ["a1", "m1", "m2"]);
});

test("si la radio de esta canción no trae nada nuevo, prueba con la que sonó antes", async () => {
  const { fetchImpl, asked } = fakeYt((body) =>
    body.videoId === "prev" ? nextResponse([plain("n1", "Nueva", "Hal")]) : nextResponse([plain("seed", "Seed", "Ana")]),
  );
  const { plugin } = await load({ fetchImpl });
  const current = entry("seed", "Seed", "Ana");
  const r = await plugin.upNext({ current, queue: { current, upcoming: [], history: [entry("prev", "Prev", "Ivo")] } });
  assert.deepEqual(asked.map((a) => a.body.videoId), ["seed", "prev"]);
  assert.deepEqual(ids(r), ["n1"]);
});

test("si YouTube falla o lo que suena no es una canción, responde vacío sin lanzar", async () => {
  const failing = fakeYt(() => null);
  const current = entry("seed", "Seed", "Ana");
  const arg = { current, queue: { current, upcoming: [], history: [] } };
  assert.deepEqual(J(await (await load({ fetchImpl: failing.fetchImpl })).plugin.upNext(arg)), { tracks: [] });
  const { fetchImpl, asked } = fakeYt(() => nextResponse([]));
  const album = { queueId: "q1", ref: "b:MPREb_x", title: "Álbum" };
  assert.deepEqual(J(await (await load({ fetchImpl })).plugin.upNext({ current: album, queue: { current: album, upcoming: [], history: [] } })), { tracks: [] });
  assert.equal(asked.length, 0, "no se pide nada para algo que no es una canción");
});

// ---- La pestaña «A continuación» y sus acciones ----

const screenCtx = (shim, extra = {}) => ({ kind: "episode", ref: ref("c", "Actual"), title: "Actual", tab: "upnext", features: ["screen"], ...extra });
const walk = (node, out = []) => {
  if (node && typeof node === "object") {
    out.push(node);
    for (const v of Object.values(node)) Array.isArray(v) ? v.forEach((x) => walk(x, out)) : walk(v, out);
  }
  return out;
};

test("«A continuación» muestra la cola de Kino y las similares, y cada fila trae su acción", async () => {
  const { fetchImpl } = fakeYt(() => nextResponse([plain("c", "Actual", "Ana"), plain("s1", "Sugerida", "Bea")]));
  const { shim, plugin } = await load({ fetchImpl });
  shim.queue.seed({ current: { ref: ref("c", "Actual"), title: "Actual", artist: "Ana" }, upcoming: [{ ref: ref("u1", "En cola"), title: "En cola", artist: "Cleo" }] });
  const p = await plugin.panel(screenCtx(shim));
  assert.equal(p.format, "screen");
  assert.equal(p.tab, "upnext");
  const nodes = walk(p.root);
  const tiles = nodes.filter((n) => n.type === "ListTile");
  assert.deepEqual(tiles.map((t) => t.title), ["Actual", "En cola", "Sugerida"]);
  const queued = tiles.find((t) => t.title === "En cola");
  assert.equal(queued.onTap.event, "q_play");
  assert.equal(queued.trailing.onPressed.event, "q_remove");
  const suggested = tiles.find((t) => t.title === "Sugerida");
  assert.equal(suggested.onTap.event, "q_add");
  assert.equal(suggested.onLongPress.event, "q_add_next");
  assert.ok(nodes.some((n) => n.onPressed && n.onPressed.event === "q_add_similar"));
  assert.ok(nodes.length <= contract.output.panel.screen?.maxNodes ?? 200);
});

test("tocar una similar la añade al final; mantener, a continuación; «Añadir similares» añade las nuevas", async () => {
  const { fetchImpl } = fakeYt(() => nextResponse([plain("c", "Actual", "Ana"), plain("s1", "Sugerida", "Bea"), plain("s2", "Otra", "Cleo")]));
  const { shim, plugin } = await load({ fetchImpl });
  shim.queue.seed({ current: { ref: ref("c", "Actual"), title: "Actual", artist: "Ana" }, upcoming: [] });
  const p = await plugin.panel(screenCtx(shim));
  const tile = walk(p.root).find((n) => n.type === "ListTile" && n.title === "Sugerida");
  const press = (name, arg) => shim.queue.press(() => plugin.panelAction({ name, arg, trigger: "press", values: {} }, screenCtx(shim)));

  const after = await press(tile.onTap.event, tile.onTap.arg);
  assert.equal(after.toast, "Añadida a la cola");
  let q = await shim.kino.player.queue.list();
  assert.deepEqual(q.upcoming.map((e) => e.title), ["Sugerida"]);
  assert.equal(q.upcoming[0].artist, "Bea");

  await press("q_add_next", tile.onLongPress.arg.replace("s1", "s9").replace("Sugerida", "Nueve"));
  q = await shim.kino.player.queue.list();
  assert.equal(q.upcoming[0].title, "Nueve", "a continuación = primero de lo que viene");
  assert.equal(q.upcoming[0].ref.startsWith("t:s9"), true);

  // Las similares nuevas: «Sugerida» (s1) ya está en la cola, así que solo entra «Otra».
  const similar = await press("q_add_similar");
  assert.match(similar.toast, /1 canción similar/);
  q = await shim.kino.player.queue.list();
  assert.ok(q.upcoming.some((e) => e.title === "Otra"));
  assert.equal(q.upcoming.filter((e) => e.title === "Sugerida").length, 1);
});

test("reproducir, quitar y vaciar desde la lista", async () => {
  const { fetchImpl } = fakeYt(() => nextResponse([plain("c", "Actual", "Ana")]));
  const { shim, plugin } = await load({ fetchImpl });
  shim.queue.seed({ current: { ref: ref("c", "Actual"), title: "Actual" }, upcoming: [{ ref: ref("u1", "Uno"), title: "Uno" }, { ref: ref("u2", "Dos"), title: "Dos" }, { ref: ref("u3", "Tres"), title: "Tres" }] });
  const act = (name, arg) => shim.queue.press(() => plugin.panelAction({ name, arg, trigger: "press", values: {} }, screenCtx(shim)));
  let q = await shim.kino.player.queue.list();
  await act("q_remove", q.upcoming[0].queueId);
  q = await shim.kino.player.queue.list();
  assert.deepEqual(q.upcoming.map((e) => e.title), ["Dos", "Tres"]);
  await act("q_play", q.upcoming[1].queueId);
  q = await shim.kino.player.queue.list();
  assert.equal(q.current.title, "Tres");
  await act("q_clear");
  q = await shim.kino.player.queue.list();
  assert.equal(q.upcoming.length, 0);
});

test("fuera de una pulsación Kino rechaza escribir, y el plugin lo dice en vez de romperse", async () => {
  const { fetchImpl } = fakeYt(() => nextResponse([plain("c", "Actual", "Ana")]));
  const { shim, plugin } = await load({ fetchImpl });
  shim.queue.seed({ current: { ref: ref("c", "Actual"), title: "Actual" }, upcoming: [{ ref: ref("u1", "Uno"), title: "Uno" }] });
  const r = await plugin.panelAction({ name: "q_clear", trigger: "press", values: {} }, screenCtx(shim));
  assert.match(r.toast, /No se pudo|Activa/);
  assert.equal((await shim.kino.player.queue.list()).upcoming.length, 1, "no se tocó la cola");
});

test("con el interruptor de la cola apagado, la pestaña lo explica y las sugeridas siguen como antes", async () => {
  const { fetchImpl } = fakeYt(() => nextResponse([plain("c", "Actual", "Ana"), plain("s1", "Sugerida", "Bea")]));
  const shim = createKino(manifest, { env: {}, fetchImpl, queueRevoked: true });
  const { plugin } = await loadPlugin(join(root, "plugin.js"), shim.kino);
  shim.queue.seed({ current: { ref: ref("c", "Actual"), title: "Actual" } });
  const p = await plugin.panel(screenCtx(shim));
  const nodes = walk(p.root);
  assert.ok(nodes.some((n) => n.type === "emptyState" && /Ajustes/.test(n.text)));
  const sugerida = nodes.find((n) => n.type === "ListTile" && n.title === "Sugerida");
  assert.ok(sugerida.onTap.go.play, "sin cola, tocar reproduce esa canción como siempre");
});

test("los eventos que no son de la cola no se tocan", async () => {
  const { plugin } = await load({ fetchImpl: fakeYt(() => ({})).fetchImpl });
  assert.equal(await plugin.panelAction({ name: "nada", trigger: "press", values: {} }, screenCtx(null)), null);
  const r = await plugin.panelAction({ name: "toggle_panel_8d", trigger: "press", values: {} }, screenCtx(null));
  assert.ok(r.config && "audio8d" in r.config);
});
