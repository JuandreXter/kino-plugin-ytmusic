/// <reference path="./kino.d.ts" />
// YouTube Music para Kino · apiVersion 32 (Kino 0.9.93 o superior) · Creado por JuandreXter
//
// - Catálogo (buscar, Inicio, álbumes, listas): API interna de music.youtube.com (cliente WEB_REMIX),
//   con la sesión de la persona si pegó sus cookies en Ajustes.
// - Reproducción: la API /player con un cliente que entrega URLs directas de audio, sin descifrar firmas.
//   Es la parte frágil: YouTube cambia estas reglas cada tanto. Todo lo que puede caducar está en CLIENTS.

const API = "https://music.youtube.com/youtubei/v1/";
const ORIGIN = "https://music.youtube.com";
const PLAYER_URL = "https://www.youtube.com/youtubei/v1/player?prettyPrint=false";
const WEB_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0";
const VERSION = "9.13.7";
// Cada ajuste "password" admite 500 caracteres como máximo (límite de Kino): por eso 4 partes = 2000.
const COOKIE_KEYS = ["cookieA", "cookieB", "cookieC", "cookieD"];

// Primera línea del Registro al cargar el plugin: versión y autor.
try {
  kino.log("ytmusic v" + VERSION + " · Creado por JuandreXter");
} catch (e) {
  // Sin kino en la carga: el resto del plugin funciona igual.
}

// Novedades: la pantalla las muestra al abrir tras cada actualización y las oculta «Entendido», que guarda la versión
// vista en kino.storage; al volver a cambiar de versión (la clave ya no coincide) vuelven a salir.
const WHATS_NEW_KEY = "whatsNewSeen";
const CHANGELOG = [
  {
    es: "Nuevo botón «Ver video» en el reproductor (música del celular y TV): pasa la canción que suena al reproductor de video en el mismo punto. Pide sesión iniciada: sin ella, avisa que hace falta vincular la cuenta.",
    en: "New \"Watch video\" button in the player (phone music player and TV): switches the song that plays to the video player at the same point. It needs a linked session: without one, it says the account must be linked.",
  },
  {
    es: "La carátula al sonar una lista ya es la de la canción: cuando su fila no traía miniatura, el plugin usaba la portada de la lista (la de la cabecera) y esa salía en el reproductor.",
    en: "The cover while a playlist plays is now the song's: when its row had no thumbnail, the plugin used the playlist cover (the one in the header) and that is what the player showed.",
  },
  {
    es: "Arreglado el nombre del usuario en las listas: al abrir una lista, el dueño aparecía como si fuera el artista (y sonaba en el reproductor). Ahora el dueño no se toma como artista. Además, el Recap lee la lista completa (antes solo la primera página), «Reproducir el Recap» sigue con las siguientes canciones en orden al acabar la primera, y la letra busca con el artista real de la canción aunque la lista no lo traiga (por eso a veces salía la letra de otra canción).",
    en: "Fixed the person's own name in playlists: opening a playlist showed its owner as if it were the artist (and that name played in the player). The owner is no longer taken as the artist. Also, the Recap reads the whole list (before only its first page), «Play the Recap» carries on with the next songs in order when the first one ends, and the lyrics look up the song's real artist even when the list does not carry it (that is why sometimes the lyrics of another song showed up).",
  },
  {
    es: "Nueva pestaña «Recap» (icono de calendario en la barra inferior): reúne los Recap que YouTube Music guarda en tu biblioteca (los de la temporada, p. ej. «Recap: Mar - Mayo del 2026») con su portada, cuántas canciones y minutos suman, tus artistas más escuchados y el top de canciones en orden, cada una a un toque para reproducirla. Se carga en segundo plano, se puede cambiar de temporada con los chips y actualizar con el botón de la barra. La IA pasa al menú «más» porque Kino admite cinco pestañas como máximo.",
    en: "New «Recap» tab (calendar icon in the bottom bar): it gathers the Recaps YouTube Music keeps in your library (the seasonal ones, e.g. «Recap: Mar - May 2026») with their artwork, how many songs and minutes they add up to, your most played artists and the top songs in order, each one tap away from playing. It loads in the background, seasons switch with chips and the bar button refreshes it. AI moved to the «more» menu because Kino shows five tabs at most.",
  },
  {
    es: "Cola de reproducción (apiVersion 32, Kino 0.9.93): al acabar la cola, el plugin sigue solo con canciones similares a la que suena, tomadas de la radio de YouTube Music: la versión de estudio de cada una (no su video), sin repetir lo que ya está en la cola o ya sonó y sin que un artista llene el lote. Se aprueba al instalar y se apaga en Ajustes con «Dejar que continúe y edite mi cola».",
    en: "Play queue (apiVersion 32, Kino 0.9.93): when the queue runs out the plugin carries on by itself with songs similar to the one playing, taken from YouTube Music's radio: the studio version of each (not its video), nothing that is already queued or already played, and no single artist filling the batch. Approved at install and switched off in Settings with «Let it continue and edit my queue».",
  },
  {
    es: "«A continuación» en el reproductor ahora es la cola real de Kino: toca una canción para reproducirla, quítala con la X, vacía la cola o pulsa «Añadir similares»; las canciones similares sugeridas se añaden al final con un toque o a continuación con una pulsación larga.",
    en: "«Up next» in the player is now Kino's real queue: tap a song to play it, remove it with the X, clear the queue or press «Add similar»; suggested similar songs are added to the end with a tap, or played next with a long press.",
  },
  {
    es: "Arreglado de verdad el Inicio y la Biblioteca con sesión iniciada: con cuenta vinculada el estado pasaba de los 65536 bytes que Kino acepta (los mismos carruseles se guardaban dos veces y la biblioteca entera), Kino lo rechazaba y la pantalla nunca se volvía a dibujar. Ahora cada elemento se guarda una sola vez y sin datos de más, y si aun así algo se pasa del límite la pantalla lo recorta sola antes de devolverlo: por eso ya no hay esqueletos para nunca.",
    en: "Home and Library really fixed when signed in: with an account linked the state went over the 65536 bytes Kino accepts (the same rails were stored twice plus the whole library), Kino rejected it and the screen never drew again. Every item is now stored once and without extra data, and if anything still crosses the limit the screen trims it before answering: no more skeletons forever."
  },
  {
    es: "Carga que se recupera sola: el temporizador de fondo ya no depende de banderas que se pierden al recargar el plugin, sino de lo que falta por cargar, así que cualquier dibujo con datos pendientes vuelve a arrancar la carga; «Actualizar» carga en el momento y la comprobación de sesión ya no supera su tiempo de respuesta (ese error reiniciaba el plugin).",
    en: "Self-healing load: the background timer no longer depends on flags that get lost when the plugin reloads, but on what is still missing, so any draw with pending data starts the load again; «Refresh» loads at once and the session check no longer exceeds its response time (that error used to reload the plugin)."
  },
  {
    es: "Biblioteca sin esperas: al tocar la pestaña cambia al instante y muestra «Cargando tu biblioteca...» con su barra de progreso; la carga corre en segundo plano y, si falla, la pantalla lo dice (aviso de error o «No se pudo cargar tu biblioteca») en vez de quedarse en la sección anterior.",
    en: "Library without the wait: tapping the tab switches at once and shows a progress bar with «Loading your library...»; the load runs in the background and, if it fails, the screen says so (error notice or «We couldn't load your library») instead of staying on the previous section."
  },
  {
    es: "El aviso «Novedades» ya no se pierde: el botón «más» del AppBar y Ajustes tienen «Novedades», que muestra el changelog aunque lo hayas descartado.",
    en: "The What's new notice is no longer lost: the AppBar's «more» button and Settings both have «What's new», which shows the changelog even after you dismissed it."
  },
  {
    es: "El Registro abre con una línea de versión y «Creado por JuandreXter» cada vez que arranca el plugin.",
    en: "The Log now opens with a version line and «Creado por JuandreXter» every time the plugin starts."
  },
  {
    es: "Arreglado el inicio de sesión con Google: la ventana ya no se cerraba a mitad del inicio de sesión y ahora recoge todas las cookies (NID, SIDCC y las *PSIDTS) que YouTube Music exige; sin ellas Google respondía como invitado y decía «no se reconoció la sesión».",
    en: "Google sign-in fixed: the window no longer closes in the middle of signing in and now collects every cookie YouTube Music needs (NID, SIDCC and the *PSIDTS); without them Google answered as a guest and said the session was not recognised."
  },
  {
    es: "Si la sesión guardada llegó incompleta, la tarjeta de cuenta lo avisa y ofrece cerrar sesión para vincular otra vez.",
    en: "If the saved session arrived incomplete, the account card says so and offers to log out and link again."
  },
  {
    es: "Una sola barra compacta: la barra del plugin se funde con la de Kino (mergeWithKinoBar + dense) en vez de apilar dos.",
    en: "One compact bar: the plugin's bar merges with Kino's (mergeWithKinoBar + dense) instead of stacking two."
  },
  {
    es: "El Atrás del sistema y la flecha de la barra vuelven a la vista anterior; en la portada, cierran la pantalla.",
    en: "System Back and the bar's arrow return to the previous view; on the home tab they close the screen."
  },
  {
    es: "Barra de navegación inferior con cinco pestañas: Explorar, Buscar, IA, Mi Música y Ajustes.",
    en: "New bottom navigation bar with five tabs: Explore, Search, AI, My Music and Settings."
  },
  {
    es: "Explorar tiene secciones en la parte superior (Para ti, Explorar y Tendencias), cada una con sus carruseles.",
    en: "Explore has sections at the top (For you, Explore and Charts), each with its own rails."
  },
  {
    es: "Aspecto nuevo: tarjeta destacada, carruseles, listas, rejillas, guía de vinculación en pasos y menú de atajos.",
    en: "New look: featured card, rails, lists, grids, a step-by-step linking guide and a shortcuts menu."
  },
  {
    es: "Buscar es una pestaña propia, con botón para limpiar la consulta; y se corrigieron props que Kino descartaba.",
    en: "Search is its own tab with a button to clear the query; props Kino used to drop were also fixed."
  }
];

// Clientes para /player, en orden de preferencia. VISIONOS entrega URLs directas de audio que googlevideo
// sirve completas y por rangos abiertos sin PO token para el opus (itag 251); el aac (itag 140) ahora
// pide PO token y se descarta si falla la prueba. IOS aporta el manifiesto HLS, que no necesita token.
const CLIENTS = [
  {
    ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15",
    id: "101",
    origin: "https://www.youtube.com",
    playerUrl: "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
    client: {
      clientName: "VISIONOS",
      clientVersion: "1.02",
      deviceMake: "Apple",
      deviceModel: "RealityDevice17,1",
      osName: "visionOS",
      osVersion: "26.5.23O471",
    },
  },
  {
    ua: "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)",
    id: "5",
    hls: true,
    origin: "https://www.youtube.com",
    playerUrl: "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
    client: {
      clientName: "IOS",
      clientVersion: "20.10.4",
      deviceMake: "Apple",
      deviceModel: "iPhone16,2",
      osName: "iPhone",
      osVersion: "18.3.2.22D82",
    },
  },
];

const T_ALBUM = "MUSIC_PAGE_TYPE_ALBUM";
const T_PLAYLIST = "MUSIC_PAGE_TYPE_PLAYLIST";
// Filtros de búsqueda de YouTube Music (el parámetro `params` de /search).
const SEARCH_SONGS = "EgWKAQIIAWoMEA4QChADEAQQCRAF";
const SEARCH_ALBUMS = "EgWKAQIYAWoMEA4QChADEAQQCRAF";
const SEARCH_LISTS = "EgeKAQQoADgBagwQDhAKEAMQBBAJEAU%3D";
const SEARCH_ARTISTS = "EgWKAQIgAWoMEA4QChADEAQQCRAF";
const T_ARTIST = "MUSIC_PAGE_TYPE_ARTIST";
const ARTIST_TYPES = [T_ARTIST, "MUSIC_PAGE_TYPE_LIBRARY_ARTIST"];
const T_ARTISTS = [T_ARTIST, "MUSIC_PAGE_TYPE_USER_CHANNEL"];
const GREY_OUT = "MUSIC_ITEM_RENDERER_DISPLAY_POLICY_GREY_OUT";

// ---------------------------------------------------------------------------------------------
// Sesión: las cookies de la persona (ajuste password, cifrado en el aparato)
// ---------------------------------------------------------------------------------------------

function parseCookie(str) {
  const jar = {};
  for (const part of String(str || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) jar[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return jar;
}

// Une las partes, quita un "Cookie:" del comienzo y vuelve a armar "a=b; c=d" (un corte que cayó
// justo en un espacio no importa).
function joinCookie(parts) {
  const joined = parts
    .map((v) => v || "")
    .join("")
    .replace(/[\r\n\t]+/g, "")
    .replace(/^\s*cookie:\s*/i, "");
  const jar = parseCookie(joined);
  return Object.keys(jar)
    .map((k) => k + "=" + jar[k])
    .join("; ");
}

function savedCookie() {
  return joinCookie(COOKIE_KEYS.map((k) => kino.config.get(k)));
}

// Whether the screen shows an active account. Kino writes or clears the cookie settings only after the call that asked, so the
// screen's own state (linkedNow / sessionOff, set by link_account and logout_session) decides in between.
function sessionActive(s) {
  if (s && s.sessionOff === true) return false;
  return !!savedCookie() || (s && s.linkedNow === true);
}

function cookieHealth(cookie) {
  const jar = parseCookie(cookie);
  const auth = !!(jar.SAPISID || jar["__Secure-3PAPISID"]);
  const identity = !!(jar.SID || jar["__Secure-1PSID"] || jar["__Secure-3PSID"]);
  const confirmation = !!(jar.SIDCC || jar["__Secure-1PSIDCC"] || jar["__Secure-3PSIDCC"]);
  return { ok: auth && identity && confirmation, missing: [!auth && "SAPISID", !identity && "SID", !confirmation && "SIDCC"].filter(Boolean) };
}
function resetAccountState(s) {
  return Object.assign({}, s, { linkedNow: false, sessionOff: false, accountChecked: false, accountName: "", accountIssue: "checking", libRows: [], libraryItems: null, libraryError: "", libraryLoaded: false, libraryLoading: !!savedCookie(), recaps: [], recapTracks: [], recapInfo: null, recapError: "", recapLoaded: false, recapSel: null, bootLoading: true, bootTries: 0 });
}
function loginIssue(e) {
  const code = String((e && (e.code || e.status)) || "").toLowerCase();
  if (code.includes("429") || code.includes("rate")) return "rate_limited";
  if (code.includes("timeout") || code.includes("network")) return "network_timeout";
  if (code.includes("401") || code.includes("403") || code.includes("auth")) return "auth_rejected";
  return "network_error";
}
function loginMessage(issue) {
  return ({ capture_empty: "No se recibieron cookies de Google.", capture_incomplete: "La sesión llegó incompleta. Vuelve a vincular y espera a que la ventana llegue a YouTube Music.", auth_rejected: "Google rechazó la sesión. Vuelve a vincularla.", network_timeout: "No se pudo comprobar ahora. La sesión quedó guardada; usa Revisar sesión.", rate_limited: "Google limitó temporalmente las solicitudes. Espera unos minutos.", network_error: "No se pudo comprobar la sesión ahora." })[issue] || "No se pudo vincular la cuenta.";
}

function authHeaders(cookie) {
  if (!cookie) return {};
  const h = { Cookie: cookie, "X-Goog-AuthUser": "0" };
  const jar = parseCookie(cookie);
  const sid = jar.SAPISID || jar["__Secure-3PAPISID"];
  if (sid) {
    const ts = Math.floor(Date.now() / 1000);
    h.Authorization = "SAPISIDHASH " + ts + "_" + kino.crypto.hash("sha1", ts + " " + sid + " " + ORIGIN);
  }
  return h;
}

// ---------------------------------------------------------------------------------------------
// Llamadas a la API interna de YouTube Music
// ---------------------------------------------------------------------------------------------

function locale() {
  const parts = String(kino.lang || "en-US").split(/[-_]/);
  const region = parts[1] || "";
  return { hl: (parts[0] || "en").toLowerCase(), gl: /^[A-Za-z]{2}$/.test(region) ? region.toUpperCase() : "US" };
}

function webClientVersion() {
  const d = new Date(Date.now() - 2 * 86400000);
  const p = (n) => String(n).padStart(2, "0");
  return "1." + d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + ".01.00";
}

// Continuaciones (siguiente página): el token va en el cuerpo y también en la dirección, como hace la web.
function contParams(token) {
  const t = String(token);
  const e = /^[A-Za-z0-9%_.~=-]+$/.test(t) ? t : encodeURIComponent(t);
  return "&ctoken=" + e + "&continuation=" + e;
}

const authErr = (endpoint, status) =>
  kino.error("auth_required", "youtubei " + endpoint + " " + status, {
    userMessage: "La sesión de YouTube Music venció. Vuelve a copiar tus cookies en Ajustes.",
  });

// opts: { cookie, timeoutMs (15 s por defecto), params (texto extra para la dirección) }
async function yt(endpoint, body, opts) {
  await null;
  const o = opts || {};
  const cookie = o.cookie !== undefined ? o.cookie : savedCookie();
  const { hl, gl } = locale();
  const payload = Object.assign(
    { context: { client: { clientName: "WEB_REMIX", clientVersion: webClientVersion(), hl, gl }, user: {} } },
    body || {},
  );
  const call = (ck) =>
    kino.fetch(API + endpoint + "?prettyPrint=false" + (o.params || ""), {
      method: "POST",
      headers: Object.assign(
        {
          "Content-Type": "application/json",
          "User-Agent": WEB_UA,
          Accept: "*/*",
          Origin: ORIGIN,
          Referer: ORIGIN + "/",
          "X-Origin": ORIGIN,
        },
        authHeaders(ck),
      ),
      body: { json: payload },
      cookies: !ck, // con sesión mandamos nuestra cabecera Cookie tal cual; sin sesión, el tarro normal
      timeoutMs: o.timeoutMs || 15000,
    });
  const r = await call(cookie);
  if (r.status === 401) throw authErr(endpoint, r.status);
  if (cookie && r.status === 403) {
    // Un 403 con sesión puede ser la sesión o puede ser YouTube. La misma petición como invitado lo aclara.
    let guestOk = false;
    try {
      guestOk = (await call("")).ok;
    } catch (e) {}
    if (guestOk) throw authErr(endpoint, r.status);
    throw kino.error("unavailable", "youtubei " + endpoint + " 403", {
      userMessage: "YouTube rechazó la petición por ahora. Prueba de nuevo en unos minutos.",
    });
  }
  if (r.status === 429) throw kino.error("rate_limited", "youtubei " + endpoint + " 429");
  if (!r.ok) throw kino.error("unavailable", "youtubei " + endpoint + " " + r.status);
  return r.json();
}

// La página siguiente de algo que ya se pidió (token de continuación).
function ytCont(endpoint, token, opts) {
  return yt(endpoint, { continuation: token }, Object.assign({}, opts, { params: contParams(token) }));
}

// ---------------------------------------------------------------------------------------------
// Lectura de las respuestas (recorren el JSON buscando por nombre: aguantan que YouTube mueva cosas)
// ---------------------------------------------------------------------------------------------

function findAll(root, key) {
  const out = [];
  const stack = [root];
  while (stack.length) {
    const n = stack.pop();
    if (!n || typeof n !== "object") continue;
    if (Array.isArray(n)) {
      for (let i = n.length - 1; i >= 0; i--) stack.push(n[i]);
      continue;
    }
    const keys = Object.keys(n);
    for (let i = keys.length - 1; i >= 0; i--) {
      if (keys[i] === key) out.push(n[key]);
      else stack.push(n[keys[i]]);
    }
  }
  return out;
}

const txt = (t) => (t && (t.simpleText || (t.runs || []).map((r) => r.text).join(""))) || "";
const pageTypeOf = (ep) =>
  ep &&
  ep.browseEndpoint &&
  ep.browseEndpoint.browseEndpointContextSupportedConfigs &&
  ep.browseEndpoint.browseEndpointContextSupportedConfigs.browseEndpointContextMusicConfig &&
  ep.browseEndpoint.browseEndpointContextSupportedConfigs.browseEndpointContextMusicConfig.pageType;

function bigThumb(renderer) {
  const arr = (renderer && renderer.thumbnail && renderer.thumbnail.thumbnails) || [];
  let u = arr.length ? arr[arr.length - 1].url : "";
  if (!u) return undefined;
  if (u.startsWith("//")) u = "https:" + u;
  if (!/^https?:\/\//.test(u)) return undefined;
  return u.replace(/=w\d+-h\d+/, "=w544-h544").slice(0, 2048);
}

function seconds(s) {
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(String(s || "").trim());
  return m ? (Number(m[1] || 0) * 60 + Number(m[2])) * 60 + Number(m[3]) : 0;
}

function artistsOf(runs) {
  return runs
    .filter((x) => T_ARTISTS.includes(pageTypeOf(x.navigationEndpoint)))
    .map((x) => x.text)
    .join(", ");
}

function yearOf(runs) {
  const y = runs.find((x) => /^(19|20)\d{2}$/.test(String(x.text).trim()));
  return y ? String(y.text).trim() : undefined;
}

const explicitOf = (badges) =>
  (badges || []).some((b) => {
    const i = b && b.musicInlineBadgeRenderer && b.musicInlineBadgeRenderer.icon;
    return !!i && i.iconType === "MUSIC_EXPLICIT_BADGE";
  });

// "Álbum", "Sencillo" o "EP": lo dice la primera palabra del subtítulo (si no, el rótulo por defecto).
function kindLabel(sub, fallback) {
  const f = String((sub[0] && sub[0].text) || "").trim();
  if (!/^(sencillo|single|ep|[áa]lbum)$/i.test(f)) return fallback;
  return f.toLowerCase() === "ep" ? "EP" : f.charAt(0).toUpperCase() + f.slice(1).toLowerCase();
}

// Un clip o video musical (no la versión de estudio): se rotula "Video".
function isVideoWatch(we) {
  const c = we && we.watchEndpointMusicSupportedConfigs && we.watchEndpointMusicSupportedConfigs.watchEndpointMusicConfig;
  return !!c && /OMV|UGC|OFFICIAL_SOURCE/.test(String(c.musicVideoType || ""));
}

// Una fila de lista (resultados de búsqueda, pistas de un álbum o de una lista).
function parseList(r) {
  if (r.musicItemRendererDisplayPolicy === GREY_OUT) return null; // no disponible: sale gris y no suena
  const cols = (r.flexColumns || []).map(
    (c) => c.musicResponsiveListItemFlexColumnRenderer && c.musicResponsiveListItemFlexColumnRenderer.text,
  );
  const title = txt(cols[0]).trim();
  if (!title) return null;
  const sub = (cols[1] && cols[1].runs) || [];
  const fixed = r.fixedColumns && r.fixedColumns[0] && r.fixedColumns[0].musicResponsiveListItemFixedColumnRenderer;
  const secs = seconds(txt(fixed && fixed.text)) || seconds(sub.length ? sub[sub.length - 1].text : "");
  const albumRun = sub.find((x) => pageTypeOf(x.navigationEndpoint) === T_ALBUM);
  const base = {
    title,
    artist: artistsOf(sub),
    year: yearOf(sub),
    poster: bigThumb(r.thumbnail && r.thumbnail.musicThumbnailRenderer),
    minutes: secs ? Math.max(1, Math.round(secs / 60)) : undefined,
    explicit: explicitOf(r.badges),
    album: albumRun ? String(albumRun.text).trim() : undefined,
  };
  const browse = r.navigationEndpoint && r.navigationEndpoint.browseEndpoint;
  if (browse && browse.browseId) {
    const pt = pageTypeOf(r.navigationEndpoint);
    if (ARTIST_TYPES.includes(pt)) {
      return Object.assign(base, { type: "artist", id: browse.browseId, artist: "", year: undefined, minutes: undefined, label: "Artista" });
    }
    if (pt !== T_ALBUM && pt !== T_PLAYLIST) return null; // podcasts, perfiles…: fuera de esta versión
    // En una lista, el subtítulo trae al dueño (un canal de usuario): no es el artista de la lista.
    const pick = pt === T_PLAYLIST ? { artist: "" } : {};
    return Object.assign(base, pick, { type: "browse", id: browse.browseId, pt, label: pt === T_ALBUM ? kindLabel(sub, "Álbum") : "Lista" });
  }
  const overlay =
    r.overlay &&
    r.overlay.musicItemThumbnailOverlayRenderer &&
    r.overlay.musicItemThumbnailOverlayRenderer.content &&
    r.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer;
  const we = overlay && overlay.playNavigationEndpoint && overlay.playNavigationEndpoint.watchEndpoint;
  const firstRun = (cols[0] && cols[0].runs && cols[0].runs[0]) || {};
  const videoId =
    (r.playlistItemData && r.playlistItemData.videoId) ||
    (we && we.videoId) ||
    (firstRun.navigationEndpoint && firstRun.navigationEndpoint.watchEndpoint && firstRun.navigationEndpoint.watchEndpoint.videoId);
  if (!videoId) return null;
  return Object.assign(base, { type: "track", id: videoId, video: isVideoWatch(we) });
}

// Un mosaico (Inicio, "Ver más", biblioteca, página de un artista).
function parseTwoRow(t) {
  const title = txt(t.title).trim();
  if (!title) return null;
  const sub = (t.subtitle && t.subtitle.runs) || [];
  const nav = t.navigationEndpoint || {};
  const base = {
    title,
    artist: artistsOf(sub),
    year: yearOf(sub),
    poster: bigThumb(t.thumbnailRenderer && t.thumbnailRenderer.musicThumbnailRenderer),
    explicit: explicitOf(t.subtitleBadges),
  };
  if (nav.watchEndpoint && nav.watchEndpoint.videoId) {
    return Object.assign(base, { type: "track", id: nav.watchEndpoint.videoId, video: isVideoWatch(nav.watchEndpoint) });
  }
  if (nav.browseEndpoint && nav.browseEndpoint.browseId) {
    const pt = pageTypeOf(nav);
    if (ARTIST_TYPES.includes(pt)) {
      return Object.assign(base, { type: "artist", id: nav.browseEndpoint.browseId, artist: "", year: undefined, label: "Artista" });
    }
    if (pt !== T_ALBUM && pt !== T_PLAYLIST) return null;
    const pick = pt === T_PLAYLIST ? { artist: "" } : {};
    return Object.assign(base, pick, { type: "browse", id: nav.browseEndpoint.browseId, pt, label: pt === T_ALBUM ? kindLabel(sub, "Álbum") : "Lista" });
  }
  return null;
}

const ITEM_PARSERS = { musicResponsiveListItemRenderer: parseList, musicTwoRowItemRenderer: parseTwoRow };

// Todas las pistas/álbumes/listas de un trozo de respuesta, en el orden en que aparecen.
function collectItems(root) {
  const out = [];
  const seen = new Set();
  const stack = [root];
  while (stack.length) {
    const n = stack.pop();
    if (!n || typeof n !== "object") continue;
    if (n.__yt) {
      const x = ITEM_PARSERS[n.__yt](n.v);
      if (x && !seen.has(x.type + x.id)) {
        seen.add(x.type + x.id);
        out.push(x);
      }
      continue;
    }
    if (Array.isArray(n)) {
      for (let i = n.length - 1; i >= 0; i--) stack.push(n[i]);
      continue;
    }
    const keys = Object.keys(n);
    for (let i = keys.length - 1; i >= 0; i--) {
      const v = n[keys[i]];
      stack.push(ITEM_PARSERS[keys[i]] ? { __yt: keys[i], v } : v);
    }
  }
  return out;
}

// La lista principal de una página (así no se cuelan las "sugerencias" del final de una lista).
function shelfOf(data) {
  for (const k of ["musicPlaylistShelfRenderer", "musicShelfRenderer", "musicPlaylistShelfContinuation", "musicShelfContinuation", "appendContinuationItemsAction"]) {
    const found = findAll(data, k)[0];
    if (found) return found;
  }
  return data;
}

function nextToken(root, fallback) {
  for (const scope of [root, fallback]) {
    if (!scope) continue;
    const a = findAll(scope, "nextContinuationData")[0];
    if (a && a.continuation) return a.continuation;
    const b = findAll(scope, "continuationCommand")[0];
    if (b && b.token) return b.token;
  }
  return null;
}

// Cabecera de un álbum, lista o artista: título, portada, año y descripción.
function headerOf(data) {
  const h =
    findAll(data, "musicResponsiveHeaderRenderer")[0] ||
    findAll(data, "musicDetailHeaderRenderer")[0] ||
    findAll(data, "musicImmersiveHeaderRenderer")[0];
  if (!h) return {};
  let d = h.description;
  if (d && d.musicDescriptionShelfRenderer) d = d.musicDescriptionShelfRenderer.description;
  const stats = txt(h.secondSubtitle).trim();
  const sub = (h.subtitle && h.subtitle.runs) || [];
  // En una lista el subtítulo es «Lista de reproducción · <dueño> · N canciones»: el dueño no es un artista ni una
  // descripción, así que no se usa para ninguno de los dos (antes salía su nombre donde va el artista).
  const isList = /^(lista de reproducci[oó]n|playlist)$/i.test(String((sub[0] && sub[0].text) || "").trim());
  let overview = txt(d).trim();
  if (!overview && !isList) overview = txt(h.subtitle).trim();
  // Descripción (o subtítulo) y, detrás, las cifras de la cabecera: oyentes, canciones, duración.
  const full = [overview, stats].filter(Boolean).join(" · ");
  return {
    title: txt(h.title).trim() || undefined,
    artist: isList ? undefined : artistsOf(sub) || undefined,
    poster: bigThumb(h.thumbnail && (h.thumbnail.musicThumbnailRenderer || h.thumbnail.croppedSquareThumbnailRenderer)),
    year: yearOf(sub),
    stats: stats || undefined,
    overview: full ? full.slice(0, 2000) : undefined,
  };
}

// Título y artista de la canción que suena, sacados de la fila de la cola de `next` (la primera es la que
// suena). Es lo único fiable cuando la cola de Kino no guarda el artista, como al sonar desde una lista.
function watchMetaOf(data, videoId) {
  const rows = findAll(data, "playlistPanelVideoRenderer");
  const row =
    rows.find((r) => r && r.videoId === videoId) ||
    rows.find((r) => r && r.navigationEndpoint && r.navigationEndpoint.watchEndpoint && r.navigationEndpoint.watchEndpoint.videoId === videoId);
  if (!row) return {};
  return {
    title: txt(row.title).trim() || undefined,
    artist: artistsOf((row.longBylineText && row.longBylineText.runs) || []) || undefined,
  };
}

// ---------------------------------------------------------------------------------------------
// Items y refs
//   ref de una pista:   "t:<videoId>|<título>"   (el título solo sirve para rotular el capítulo)
//   ref de álbum/lista: "b:<browseId>"  (o "b:<browseId>@<params>" para los estados de ánimo y géneros)
//   ref de artista:     "a:<browseId>"
// ---------------------------------------------------------------------------------------------

function trackRef(id, title) {
  return "t:" + id + (title ? "|" + encodeURIComponent(String(title).slice(0, 80)) : "");
}

function parseRef(ref) {
  const m = /^([tba]):([^|@]+)(?:@([^|]*))?(?:\|(.*))?$/.exec(String(ref || ""));
  if (!m) return null;
  let title = "";
  try {
    title = decodeURIComponent(m[4] || "");
  } catch (e) {
    title = "";
  }
  return { type: m[1], id: m[2], params: m[3] || "", title };
}

function toItem(x) {
  const it = { title: x.title.slice(0, 200), kind: "music" };
  const badges = [];
  if (x.type === "track") {
    it.id = "t." + x.id;
    it.ref = trackRef(x.id, x.title);
    // Kino 0.9.81 (apiVersion 19): the video id, so a lyrics plugin finds the exact recording. Older Kinos ignore it.
    it.ids = { youtube: String(x.id).slice(0, 64) };
    badges.push(x.video ? "Video" : "Canción");
  } else if (x.type === "artist") {
    it.id = "a." + x.id;
    it.ref = "a:" + x.id;
    badges.push("Artista");
  } else {
    it.id = "b." + x.id;
    it.ref = "b:" + x.id;
    if (x.label) badges.push(x.label);
  }
  if (x.explicit) badges.push("Explícito");
  it.badges = badges.slice(0, 3);
  if (x.artist) it.artist = x.artist.slice(0, 200);
  if (x.poster) it.poster = x.poster;
  if (x.year) it.year = x.year;
  if (x.minutes) it.runtimeMinutes = x.minutes;
  if (x.type === "track" && x.album) it.overview = ("Álbum: " + x.album).slice(0, 2000);
  return it;
}

// Plugins that add to this one. Each becomes a tile in Ajustes; pressing it opens Kino's own "Agregar un plugin" with the repo
// filled in (go.installPlugin, apiVersion 19), where the person confirms the install. Add an entry to offer another.
const RECOMMENDED_PLUGINS = [
  {
    key: "lyrics_juan",
    title: "Letras de JuanLyrics",
    subtitle: "Instala JuanLyrics, con letras sincronizadas palabra por palabra (Unison, lrc.red y más)",
    repo: "JuandreXter/kino-plugin-betterlyrics"
  },
  {
    key: "lyrics_ytmusic",
    title: "Letras de YouTube Music",
    subtitle: "Instala las letras de YouTube Music: aparece un botón Letra en el reproductor",
    repo: "kinotvapp/kino-plugin-lyrics-ytmusic"
  },
  {
    key: "lyrics_lrclib",
    title: "Letras de LRCLIB",
    subtitle: "Instala las letras de LRCLIB, con la letra sincronizada línea a línea",
    repo: "kinotvapp/kino-plugin-lyrics-lrclib"
  }
];

// Kino tells every call which of the manifest's "recommends" are installed now ({ "owner/name": true|false }, apiVersion 19).
let lastInstalled = {};

// Pressing search: at once (no plugin call) show the spinner card and move the focus onto it, which drops the keyboard; then search.
const SEARCH_ACTION = { ui: [{ show: "search_loading_card" }, { focus: "search_loading_card" }], event: "do_search" };

// Two ways to link the account, in one accordion: the web window Kino opens (kino.visualBrowser, Kino 0.9.81+) and, as the
// original plugin always offered, pasting the cookies by hand following the guide. Without the window only the guide shows.
function accountOptionsNode() {
  const canBrowser = !!(kino.visualBrowser && kino.visualBrowser.available);
  const manual = {
    key: "opt_manual",
    title: "Pegando las cookies (manual)",
    titleEn: "Pasting the cookies (manual)",
    open: !canBrowser,
    children: [
      {
        type: "Text",
        key: "opt_manual_txt",
        text: "Copia las cookies de tu sesión de YouTube Music y pégalas en Mi Música, siguiendo la guía paso a paso.",
        textEn: "Copy the cookies of your YouTube Music session and paste them in My Music, following the step-by-step guide.",
        color: "muted"
      },
      {
        type: "ElevatedButton",
        key: "btn_go_login_guide",
        labelText: "Abrir guía de inicio de sesión",
        labelTextEn: "Open the sign-in guide",
        icon: "info",
        onPressed: "switch_screen_tab_library"
      }
    ]
  };
  if (!canBrowser) return { type: "ExpansionTile", key: "acc_options", items: [manual] };
  return {
    type: "ExpansionTile",
    key: "acc_options",
    items: [
      {
        key: "opt_browser",
        title: "Con el navegador (recomendado)",
        titleEn: "With the browser (recommended)",
        open: true,
        children: [
          {
            type: "Text",
            key: "opt_browser_txt",
            text: "Inicia sesión con Google. En cuanto llegues a YouTube Music, la ventana se cierra sola, vuelves al plugin y Kino guarda las cookies y comprueba la cuenta.",
            textEn: "You sign in with Google in a Kino window. Kino keeps the cookies for the plugin: you copy nothing.",
            color: "muted"
          },
          {
            type: "ElevatedButton",
            key: "btn_link_browser",
            labelText: "Vincular cuenta YT Music",
            labelTextEn: "Link YT Music account",
            icon: "person",
            onPressed: "link_account"
          }
        ]
      },
      manual
    ]
  };
}

// The cookies YouTube Music needs to treat the person as themselves (not a guest): the session ones plus the security and
// token ones (NID, SIDCC and the *PSIDTS that Google only writes at the END of the sign-in chain: without them youtubei
// answers guest content and the account reads "NOT recognised"). Kino writes them as one header cut across cookieA..cookieD
// (500 characters each), which joinCookie() joins again. 18 names, about 1,100 characters: inside 4 x 500.
const LINK_COOKIES = [
  "SID", "HSID", "SSID", "APISID", "SAPISID",
  "__Secure-1PSID", "__Secure-3PSID", "__Secure-1PAPISID", "__Secure-3PAPISID",
  "__Secure-1PSIDTS", "__Secure-3PSIDTS", "SIDCC", "__Secure-1PSIDCC", "__Secure-3PSIDCC", "NID",
  "LOGIN_INFO", "VISITOR_INFO1_LIVE", "YSC"
];

// Asks YouTube Music who the saved cookies are: a session it does not recognise answers 200 with guest content, so the 200 alone
// proves nothing. Logs only the cookie NAMES (never a value) and keeps the result for the account card.
async function checkSession(s) {
  const cookie = savedCookie();
  if (!cookie) {
    s.accountChecked = false;
    s.accountName = "";
    return;
  }
  kino.log("ytmusic account: cookie names", Object.keys(parseCookie(cookie)).join(","));
  const health = cookieHealth(cookie);
  if (!health.ok) { s.accountChecked = true; s.accountName = ""; s.accountIssue = "capture_incomplete"; return; }
  try {
    const name = await accountName(cookie);
    s.accountName = name || "";
    s.accountChecked = true;
    s.accountIssue = name ? "account_ok" : "auth_rejected";
    kino.log("ytmusic account: " + (name ? "recognised" : "NOT recognised"));
  } catch (e) {
    s.accountChecked = false;
    s.accountIssue = loginIssue(e);
    kino.log("ytmusic account: check failed", (e && e.code) || "error");
  }
}

// Ajuste "Ocultar contenido explícito".
function hideExplicit() {
  return kino.config.get("hideExplicit") === true;
}

// Se queda lo que tiene un id válido y, si la persona lo pidió, no es explícito.
const keep = (x) => /^[A-Za-z0-9._~-]{1,120}$/.test(x.id) && !(x.explicit && hideExplicit());

// ---------------------------------------------------------------------------------------------
// ---------------------------------------------------------------------------------------------
// Capacidades
// ---------------------------------------------------------------------------------------------

// Una página de YouTube Music vista como filas (las repisas "carrusel" de Inicio, Explorar, Tendencias…).
function rowsFromShelves(data, prefix, max, fallbackTitle, start) {
  const rows = [];
  const base = start || 0;
  for (const shelf of findAll(data, "musicCarouselShelfRenderer")) {
    if (rows.length >= max) break;
    const header = shelf.header && shelf.header.musicCarouselShelfBasicHeaderRenderer;
    const title = txt(header && header.title).trim();
    if (!title) continue;
    const items = collectItems(shelf.contents).filter(keep).slice(0, 60).map(toItem);
    if (!items.length) continue;
    const row = { id: (prefix + (base + rows.length)).slice(0, 60), title: title.slice(0, 200), items, genre: "musica" };
    const more =
      header.moreContentButton &&
      header.moreContentButton.buttonRenderer &&
      header.moreContentButton.buttonRenderer.navigationEndpoint &&
      header.moreContentButton.buttonRenderer.navigationEndpoint.browseEndpoint;
    if (more && more.browseId) {
      const ref = "b:" + more.browseId + (more.params ? "@" + more.params : "");
      if (ref.length <= 4000) row.ref = ref;
    }
    rows.push(row);
  }
  // Páginas en cuadrícula (p. ej. "Nuevos álbumes"): una sola fila con todo lo que haya.
  if (!rows.length && fallbackTitle) {
    const items = collectItems(data).filter(keep).slice(0, 60).map(toItem);
    if (items.length) rows.push({ id: prefix + "0", title: fallbackTitle, items, genre: "musica" });
  }
  return rows;
}

// El token para pedir más filas de una página de secciones (Inicio, Explorar…).
function sectionToken(data) {
  const sl = findAll(data, "sectionListContinuation")[0] || findAll(data, "sectionListRenderer")[0];
  return sl ? nextToken(sl) : null;
}

// Una llamada que puede fallar sin tumbar al resto (se anota en el Registro, nunca con datos personales).
async function safe(label, fn, fallback) {
  try {
    return await fn();
  } catch (e) {
    kino.log(label + ":", (e && e.code) || "error");
    return fallback;
  }
}

// Filas de una página de secciones. La primera respuesta de YouTube Music trae pocas repisas; el resto
// llega por continuación (como mucho 2 peticiones más y sin pasar del plazo).
async function loadRows(browseId, prefix, max, fallbackTitle, deadline) {
  // 8 s por petición (igual que la continuación): como mucho 8 + 8 = 16 s por fila, siempre dentro de los 20 s que
  // Kino da por llamada. Con sesión este mismo recorrido corre dentro de un tic de bg_load_tick.
  let data = await yt("browse", { browseId }, { timeoutMs: 8000 });
  let rows = rowsFromShelves(data, prefix, max, fallbackTitle);
  for (let i = 0; i < 2 && rows.length < max && Date.now() < deadline; i++) {
    const tok = sectionToken(data);
    if (!tok) break;
    const more = await safe("rows continuation", () => ytCont("browse", tok, { timeoutMs: 8000 }), null);
    if (!more) break;
    data = more;
    rows = rows.concat(rowsFromShelves(more, prefix, max - rows.length, "", rows.length));
  }
  return rows;
}

const norm = (s) => {
  let t = String(s || "");
  try {
    t = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  } catch (e) {}
  return t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
};

// -- Búsqueda ----------------------------------------------------------------------------------
// Pide a la vez las búsquedas filtradas (canciones, álbumes, listas, artistas) y la general, y las junta
// sin repetir: canciones, álbumes, listas y artistas (un artista que se llama igual que la búsqueda va
// primero). "Ver más resultados" sigue con las siguientes canciones (cursor "s:<token>").
// Cada petición espera como mucho 10 s: Kino corta la búsqueda a los 15.
export async function search(query) {
  const q = String((query && query.q) || "").trim();
  if (!q) return [];
  // Dentro de una página de "Ver más": que Kino filtre los títulos ya cargados.
  if (query && query.within) return null;
  if (query && query.cursor) return searchMore(String(query.cursor));
  const run = (label, params) =>
    safe(label, () => yt("search", params ? { query: q, params } : { query: q }, { timeoutMs: 10000 }), null);
  const [songs, albums, lists, artists, general] = await Promise.all([
    run("search songs", SEARCH_SONGS),
    run("search albums", SEARCH_ALBUMS),
    run("search lists", SEARCH_LISTS),
    run("search artists", SEARCH_ARTISTS),
    run("search general", ""),
  ]);
  if (!songs && !albums && !lists && !artists && !general) throw kino.error("unavailable", "search sin respuesta");
  const pick = (d, n) => (d ? collectItems(d).filter(keep).slice(0, n) : []);
  const artistList = pick(artists, 6);
  const exact = artistList.length > 0 && norm(artistList[0].title) === norm(q);
  const out = [];
  const seen = new Set();
  const all = [].concat(
    exact ? artistList.slice(0, 1) : [],
    pick(songs, 25),
    pick(albums, 15),
    pick(lists, 10),
    exact ? artistList.slice(1) : artistList,
    pick(general, 60),
  );
  for (const x of all) {
    const k = x.type + x.id;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(x);
    if (out.length >= 100) break;
  }
  const items = out.map(toItem);
  const tok = songs ? nextToken(shelfOf(songs), songs) : null;
  return tok && tok.length + 2 <= 2048 ? { items, next: "s:" + tok } : items;
}

async function searchMore(cursor) {
  const m = /^s:(.+)$/.exec(cursor);
  if (!m) return { items: [] };
  const data = await ytCont("search", m[1], { timeoutMs: 10000 });
  const shelf = shelfOf(data);
  const items = collectItems(shelf).filter(keep).slice(0, 100).map(toItem);
  const tok = nextToken(shelf, data);
  return tok && tok.length + 2 <= 2048 ? { items, next: "s:" + tok } : { items };
}

// -- Biblioteca (con sesión) ---------------------------------------------------------------------
// Las listas de la biblioteca. `failHard` hace que, si las tres peticiones fallaron (sin red o sesión rechazada),
// lanze un error en vez de devolver «vacío»: así la pantalla puede decir que falló y no «no hay listas».
async function libraryRows(failHard) {
  let failed = 0;
  const soft = async (label, fn) => {
    try {
      return await fn();
    } catch (e) {
      failed++;
      kino.log(label + ":", (e && e.code) || "error");
      return null;
    }
  };
  const rows = [];
  const [likedData, listsData, ownedListsData, libraryData, historyData] = await Promise.all([
    soft("library liked", () => yt("browse", { browseId: "VLLM" }, { timeoutMs: 12000 })),
    soft("library lists", () => yt("browse", { browseId: "FEmusic_liked_playlists" }, { timeoutMs: 12000 })),
    // Estos dos browseId no son compatibles con el cliente WEB_REMIX y devuelven unavailable.
    Promise.resolve(null),
    Promise.resolve(null),
    soft("library history", () => yt("browse", { browseId: "FEmusic_history" }, { timeoutMs: 12000 })),
  ]);
  if (likedData) {
    const items = collectItems(shelfOf(likedData)).filter((x) => x.type === "track" && keep(x)).slice(0, 60).map(toItem);
    if (items.length) rows.push({ id: "yt-liked", title: "Canciones que te gustan", items, ref: "b:VLLM", genre: "musica" });
  }
  const playlistItems = [];
  const seenPlaylistIds = new Set();
  for (const data of [ownedListsData, listsData, libraryData]) {
    if (!data) continue;
    for (const item of collectItems(data)) {
      if (item.type !== "browse" || !keep(item) || seenPlaylistIds.has(item.id)) continue;
      seenPlaylistIds.add(item.id);
      playlistItems.push(toItem(item));
      if (playlistItems.length >= 60) break;
    }
  }
  if (playlistItems.length) {
    rows.push({ id: "yt-lists", title: "Tus listas de reproducción", items: playlistItems, ref: "b:FEmusic_library_playlists", genre: "musica" });
  }
  if (historyData) {
    const items = collectItems(historyData).filter((x) => x.type === "track" && keep(x)).slice(0, 40).map(toItem);
    if (items.length) rows.push({ id: "yt-history", title: "Escuchado hace poco", items, ref: "b:FEmusic_history", genre: "musica" });
  }
  if (failHard && failed >= 3) throw new Error("No se pudo contactar con YouTube Music");
  return rows;
}

// Tu biblioteca y las filas de YouTube Music se piden a la vez. Si solo falla la segunda, queda la biblioteca.
// `home({ library: false })` es solo Inicio: la biblioteca se pide aparte (libraryRows) para no
// guardarla dos veces en el estado ni pedirla dos veces en cada arranque.
export async function home(opts) {
  const withLibrary = !opts || opts.library !== false;
  const deadline = Date.now() + 14000;
  let mainErr = null;
  const [lib, main] = await Promise.all([
    withLibrary && savedCookie() ? libraryRows() : Promise.resolve([]),
    loadRows("FEmusic_home", "yt", 20, "", deadline).catch((e) => {
      mainErr = e;
      return [];
    }),
  ]);
  const rows = (withLibrary ? lib : []).concat(main.slice(0, 20 - (withLibrary ? lib.length : 0)));
  if (!rows.length && mainErr) throw mainErr;
  return rows;
}

// -- Sección propia de YouTube Music (pestañas, destacado y filas) ---------------------------------
const TAB_HOME = "inicio";
const TAB_EXPLORE = "explorar";
const TAB_CHARTS = "tendencias";
const TAB_LIBRARY = "biblioteca";

function sectionTabs() {
  const tabs = [
    { id: TAB_HOME, label: "Para ti" },
    { id: TAB_EXPLORE, label: "Explorar" },
    { id: TAB_CHARTS, label: "Tendencias" },
  ];
  if (savedCookie()) tabs.push({ id: TAB_LIBRARY, label: "Biblioteca" });
  return tabs;
}

// El destacado del día: una pista, álbum o lista con portada, que cambia cada 24 h.
function heroOf(rows) {
  const pool = [];
  for (const r of rows) for (const it of r.items) if (it.poster) pool.push(it);
  if (!pool.length) return null;
  const it = pool[Math.floor(Date.now() / 86400000) % Math.min(pool.length, 12)];
  const hero = { title: it.title.slice(0, 200), image: it.poster };
  hero.text = (it.artist ? "De " + it.artist + ". " : "") + "Tu selección de hoy en YouTube Music.";
  hero.text = hero.text.slice(0, 300);
  return hero;
}

export async function section(arg) {
  const tabs = sectionTabs();
  const wanted = arg && arg.tab;
  const tab = tabs.some((t) => t.id === wanted) ? wanted : TAB_HOME;
  const deadline = Date.now() + 14000;
  let rows = [];
  if (tab === TAB_HOME) {
    rows = await loadRows("FEmusic_home", "inicio", 14, "", deadline);
  } else if (tab === TAB_EXPLORE) {
    const [explore, releases] = await Promise.all([
      loadRows("FEmusic_explore", "explorar", 12, "", deadline),
      safe("explore releases", () => yt("browse", { browseId: "FEmusic_new_releases_albums" }, { timeoutMs: 12000 }), null),
    ]);
    rows = releases ? rowsFromShelves(releases, "nuevos", 1, "Nuevos álbumes") : [];
    rows = rows.concat(explore);
  } else if (tab === TAB_CHARTS) {
    rows = await loadRows("FEmusic_charts", "tendencias", 10, "", deadline);
  } else if (tab === TAB_LIBRARY) {
    rows = await libraryRows();
  }
  const answer = { tabs, tab, rows: rows.slice(0, 20) };
  const hero = tab === TAB_LIBRARY ? null : heroOf(answer.rows);
  if (hero) answer.hero = hero;
  return answer;
}

// -- Categorías: los "estados de ánimo y géneros" de YouTube Music -------------------------------
export async function categories() {
  const data = await safe("categories", () => yt("browse", { browseId: "FEmusic_moods_and_genres" }, { timeoutMs: 12000 }), null);
  if (!data) return [];
  const out = [];
  const seen = new Set();
  for (const b of findAll(data, "musicNavigationButtonRenderer")) {
    const title = txt(b.buttonText).trim();
    const ep = b.clickCommand && b.clickCommand.browseEndpoint;
    if (!title || !ep || !ep.browseId || seen.has(title)) continue;
    seen.add(title);
    const ref = "b:" + ep.browseId + (ep.params ? "@" + ep.params : "");
    if (ref.length > 4000) continue;
    out.push({ id: "m" + kino.crypto.hash("md5", ref).slice(0, 12), title: title.slice(0, 40), ref });
    if (out.length >= 24) break;
  }
  return out;
}

export async function browse(ref, cursor) {
  const p = parseRef(ref);
  if (!p || p.type !== "b") return { items: [] };
  const data = cursor
    ? await ytCont("browse", cursor)
    : await yt("browse", p.params ? { browseId: p.id, params: p.params } : { browseId: p.id });
  const shelf = shelfOf(data);
  const items = collectItems(shelf).filter(keep).slice(0, 100).map(toItem);
  const next = nextToken(shelf, data);
  return next && next.length <= 2048 ? { items, next } : { items };
}

// Las pistas de una página (álbum, lista o "todas las canciones" de un artista), con sus páginas siguientes.
async function trackPages(data, maxPages, deadline) {
  const tracks = [];
  const seen = new Set();
  for (let page = 0; page < maxPages; page++) {
    const shelf = shelfOf(data);
    for (const x of collectItems(shelf)) {
      if (x.type === "track" && keep(x) && !seen.has(x.id)) {
        seen.add(x.id);
        tracks.push(x);
      }
    }
    const next = nextToken(shelf, data);
    if (!next || tracks.length >= 500 || page === maxPages - 1 || Date.now() > deadline) break;
    data = await ytCont("browse", next, { timeoutMs: 8000 });
  }
  return tracks;
}

const episodeOf = (x, i, head) => {
  const facts = [];
  if (x.album) facts.push("Álbum: " + x.album);
  if (x.video) facts.push("Video musical");
  if (x.year) facts.push(String(x.year));
  if (x.explicit) facts.push("Explícito");
  return {
    season: 1,
    number: i + 1,
    ref: trackRef(x.id, x.title),
    title: x.title.slice(0, 200),
    // La carátula es SIEMPRE la de la canción: si su fila no trae miniatura, se arma con el id del video.
    // Antes caía en la portada de la lista (la de la cabecera) y el reproductor enseñaba esa.
    still: x.poster || "https://i.ytimg.com/vi/" + x.id + "/hqdefault.jpg",
    runtimeMinutes: x.minutes,
    overview: facts.length ? facts.join(" · ").slice(0, 2000) : undefined,
  };
};

// La página de un artista: sus canciones como pistas y sus álbumes y sencillos como "temporadas"
// (cada una se abre como su propio álbum).
async function artistEpisodes(id, deadline) {
  const data = await yt("browse", { browseId: id });
  const head = headerOf(data);
  const shelf = findAll(data, "musicShelfRenderer")[0];
  let tracks = await trackPages(data, 1, deadline);
  const bottom = shelf && shelf.bottomEndpoint && shelf.bottomEndpoint.browseEndpoint;
  if (bottom && bottom.browseId && Date.now() < deadline) {
    const all = await safe(
      "artist songs",
      () => yt("browse", bottom.params ? { browseId: bottom.browseId, params: bottom.params } : { browseId: bottom.browseId }, { timeoutMs: 8000 }),
      null,
    );
    if (all) {
      const full = await trackPages(all, 3, deadline);
      if (full.length > tracks.length) tracks = full;
    }
  }
  // Álbumes y sencillos: los de la página y los de sus botones "Ver todo".
  const albums = [];
  const seenAlbum = new Set();
  const addAlbums = (root) => {
    for (const x of collectItems(root)) {
      if (albums.length >= 49) break;
      if (x.type !== "browse" || x.pt !== T_ALBUM || !keep(x) || seenAlbum.has(x.id)) continue;
      seenAlbum.add(x.id);
      albums.push(x);
    }
  };
  addAlbums(data);
  const more = [];
  for (const sh of findAll(data, "musicCarouselShelfRenderer")) {
    const hdr = sh.header && sh.header.musicCarouselShelfBasicHeaderRenderer;
    const ep =
      hdr &&
      hdr.moreContentButton &&
      hdr.moreContentButton.buttonRenderer &&
      hdr.moreContentButton.buttonRenderer.navigationEndpoint &&
      hdr.moreContentButton.buttonRenderer.navigationEndpoint.browseEndpoint;
    if (ep && ep.browseId && collectItems(sh.contents).some((x) => x.type === "browse" && x.pt === T_ALBUM)) more.push(ep);
  }
  if (more.length && Date.now() < deadline) {
    const pages = await Promise.all(
      more.slice(0, 2).map((ep) =>
        safe("artist albums", () => yt("browse", ep.params ? { browseId: ep.browseId, params: ep.params } : { browseId: ep.browseId }, { timeoutMs: 8000 }), null),
      ),
    );
    for (const pg of pages) if (pg) addAlbums(pg);
  }
  if (!tracks.length && albums.length) {
    const d = await safe("artist first album", () => yt("browse", { browseId: albums[0].id }, { timeoutMs: 8000 }), null);
    if (d) tracks = await trackPages(d, 1, deadline);
  }
  if (!tracks.length) throw kino.error("not_found", "artista sin pistas", { userMessage: "No se encontraron canciones de este artista." });
  const counts = [tracks.length + (tracks.length === 1 ? " canción" : " canciones")];
  if (albums.length) counts.push(albums.length + (albums.length === 1 ? " álbum y sencillo" : " álbumes y sencillos"));
  const overview = [head.overview, counts.join(" · ")].filter(Boolean).join(" · ").slice(0, 2000);
  const out = {
    series: { title: head.title, poster: head.poster, backdrop: head.poster, overview },
    episodes: tracks.slice(0, 500).map((x, i) => episodeOf(x, i, head)),
  };
  if (albums.length) {
    out.seasons = [{ id: "a." + id, ref: "a:" + id, title: "Canciones", current: true }].concat(
      albums.map((a) => ({
        id: "b." + a.id,
        ref: "b:" + a.id,
        title: (a.year ? a.title + " (" + a.year + ")" : a.title).slice(0, 200),
      })),
    );
  }
  return out;
}

export async function episodes(ref) {
  const p = parseRef(ref);
  if (!p) throw kino.error("not_found", "ref no válido");
  // Una pista suelta es un álbum de una sola pista.
  if (p.type === "t") {
    const trackTitle = p.title || "Canción";
    const trackCover = "https://i.ytimg.com/vi/" + p.id + "/hqdefault.jpg";
    return {
      series: {
        title: trackTitle,
        poster: trackCover,
        backdrop: trackCover
      },
      episodes: [
        {
          season: 1,
          number: 1,
          ref: String(ref),
          title: trackTitle,
          still: trackCover
        }
      ]
    };
  }
  const deadline = Date.now() + 14000;
  if (p.type === "a") return artistEpisodes(p.id, deadline);

  const data = await yt("browse", { browseId: p.id });
  const head = headerOf(data);
  const tracks = await trackPages(data, 6, deadline);
  if (!tracks.length) throw kino.error("not_found", "sin pistas", { userMessage: "No se encontraron canciones en esta lista." });
  return {
    series: { title: head.title, poster: head.poster, backdrop: head.poster, overview: head.overview, year: head.year },
    episodes: tracks.slice(0, 5000).map((x, i) => episodeOf(x, i, head)),
  };
}

// ---------------------------------------------------------------------------------------------
// ---------------------------------------------------------------------------------------------
// Reproducción
// ---------------------------------------------------------------------------------------------

const mimeOf = (f) => String(f.mimeType || "").split(";")[0].trim();

function describe(f) {
  const codec = /mp4a/.test(f.mimeType || "") ? "AAC" : /opus/.test(f.mimeType || "") ? "Opus" : "Audio";
  return (codec + " " + Math.round((f.bitrate || 0) / 1000) + " kbps").slice(0, 48);
}

function orderFormats(formats, pref) {
  const audio = (formats || []).filter(
    (f) => f && f.url && /^audio\//.test(f.mimeType || "") && !f.isDrc && (!f.audioTrack || f.audioTrack.audioIsDefault) && !/[?&]sabr=1(?:&|$)/.test(f.url),
  );
  const byRate = (a, b) => (b.bitrate || 0) - (a.bitrate || 0);
  const aac = audio.filter((f) => /^audio\/mp4/.test(f.mimeType)).sort(byRate);
  const opus = audio.filter((f) => !/^audio\/mp4/.test(f.mimeType)).sort(byRate);
  return pref === "opus" ? opus.concat(aac) : aac.concat(opus);
}

// Identificador de visitante (lo piden los clientes móviles para no parecer un robot). Se guarda 6 h.
async function visitorData() {
  try {
    const cached = kino.storage.get("visitorData");
    if (cached) return cached;
    const data = await yt("visitor_id", {}, { cookie: "" });
    const v = findAll(data, "visitorData")[0];
    if (typeof v === "string" && v.length > 5 && v.length < 600) {
      kino.storage.set("visitorData", v, { ttlMs: 6 * 3600 * 1000 });
      return v;
    }
  } catch (e) {
    kino.log("visitorData:", e.code || "error");
  }
  return "";
}

// Prueba una URL de audio (o el manifiesto HLS) desde el propio plugin: 2 bytes, mismos encabezados que usará el reproductor.
async function probeUrl(url, ua, isHls, clen) {
  // Un rango de 2 bytes al principio pasa siempre: lo que googlevideo rechaza sin PO token es lo que está
  // más allá de ~1 MB. Se prueba pasado ese punto, que es lo que hará el reproductor.
  const at = Number.isFinite(clen) && clen > 1200000 ? Math.min(1500000, clen - 2) : 0;
  try {
    const r = await kino.fetch(url, {
      headers: Object.assign({ "User-Agent": ua }, isHls ? {} : { Range: "bytes=" + at + "-" + (at + 1) }),
      cookies: false,
      timeoutMs: 8000,
    });
    return r.status;
  } catch (e) {
    return String(e.code || "error");
  }
}

// Último estado de reproducción que dio YouTube en esta llamada (para decidir sin leer textos traducidos).
let lastPlayability = null;

// Aviso al tablero de errores de Kino (solo si el plugin declara telemetría y esta versión de Kino lo trae).
function report(area, detail) {
  try {
    if (kino.log && typeof kino.log.report === "function") kino.log.report(area, detail || "");
  } catch (e) {}
}

async function playerFor(videoId) {
  lastPlayability = null;
  const { hl, gl } = locale();
  const vd = await visitorData();
  let lastStatus = null;
  let fallback = null;
  for (const c of CLIENTS) {
    // BitChord: un cliente que rechazó una pista queda fuera 10 min.
    const exclKey = "excl:" + c.client.clientName;
    if (kino.storage.get(exclKey)) { kino.log("player", c.client.clientName, "excluded (10 min)"); continue; }
    let r;
    try {
      const headers = {
        "Content-Type": "application/json",
        "User-Agent": c.ua,
        "X-YouTube-Client-Name": c.id,
        "X-YouTube-Client-Version": c.client.clientVersion,
        Origin: c.origin || "https://music.youtube.com",
      };
      if (vd) headers["X-Goog-Visitor-Id"] = vd;
      r = await kino.fetch(c.playerUrl || PLAYER_URL, {
        method: "POST",
        headers,
        body: {
          json: {
            videoId,
            context: { client: Object.assign({}, c.client, { hl, gl }, vd ? { visitorData: vd } : {}) },
            contentCheckOk: true,
            racyCheckOk: true,
          },
        },
        cookies: false,
        timeoutMs: 15000,
      });
    } catch (e) {
      kino.log("player", c.client.clientName, e.code || "error");
      if (e.code === "host_not_allowed") throw e;
      continue;
    }
    if (!r.ok) {
      kino.log("player", c.client.clientName, "http", r.status);
      continue;
    }
    const d = r.json();
    const status = d.playabilityStatus || {};
    if (status.status !== "OK") {
      lastStatus = status;
      lastPlayability = { status: String(status.status || "") };
      const sub = JSON.stringify(status.errorScreen || {}).match(/"text":"([^"]{1,120})"/);
      kino.log("player", c.client.clientName, String(status.status), "reason=" + String(status.reason || "").slice(0, 120), sub ? "sub=" + sub[1] : "");
      kino.storage.set(exclKey, "1", { ttlMs: 10 * 60 * 1000 });
      continue;
    }
    const sd = d.streamingData || {};
    const ordered = orderFormats(sd.adaptiveFormats, kino.config.get("quality"));
    let hlsUrl = c.hls && typeof sd.hlsManifestUrl === "string" && /^https:\/\//.test(sd.hlsManifestUrl) ? sd.hlsManifestUrl : "";
    if (!ordered.length && !hlsUrl) {
      kino.log("player", c.client.clientName, "sin audio utilizable");
      continue;
    }
    kino.log("player", c.client.clientName, "OK", hlsUrl ? "hls" : "", ordered.length + " formatos de audio");
    const found = { client: c, sd, ordered, hlsUrl };
    // Diagnóstico sin datos personales: a qué familia de IP está atada la URL (v4/v6), el cliente y los nombres de los parámetros.
    const sample = (ordered[0] && ordered[0].url) || "";
    const ipParam = queryParam(sample, "ip");
    kino.log(
      "url:",
      "ip=" + (ipParam ? (ipParam.indexOf(":") >= 0 ? "v6" : "v4") : "?"),
      "c=" + queryParam(sample, "c"),
      "ratebypass=" + (queryParam(sample, "ratebypass") ? "si" : "no"),
      "pot=" + (queryParam(sample, "pot") ? "si" : "no"),
      "keys=" + (sample.indexOf("?") < 0 ? "" : sample.slice(sample.indexOf("?") + 1).split("&").map((x) => x.split("=")[0]).join(",")).slice(0, 300),
    );
    // ¿Sirve de verdad? Se prueba primero el HLS (si hay) y luego cada formato de audio; se queda con el primero que googlevideo acepte.
    let ok = false;
    if (hlsUrl) {
      const st = await probeUrl(hlsUrl, c.ua, true, 0);
      kino.log("probe", c.client.clientName, "hls", "->", st);
      if (st === 200 || st === 206) ok = true;
      else hlsUrl = "";
    }
    if (!ok) {
      for (const f of ordered) {
        const st = await probeUrl(f.url, c.ua, false, Number(f.contentLength));
        kino.log("probe", c.client.clientName, "itag " + f.itag, "->", st);
        if (st === 200 || st === 206) {
          // Reordenar para que el que funcionó quede primero.
          const i = ordered.indexOf(f);
          if (i > 0) {
            ordered.splice(i, 1);
            ordered.unshift(f);
          }
          ok = true;
          break;
        }
      }
    }
    found.hlsUrl = hlsUrl;
    if (ok) return found;
    kino.storage.set(exclKey, "1", { ttlMs: 10 * 60 * 1000 });
    if (!fallback) fallback = found;
  }
  if (fallback) {
    report("player_degraded", "sin prueba valida");
    return fallback; // ninguna pasó la prueba: se entrega la primera por si el reproductor sí la acepta
  }
  const reason = String((lastStatus && lastStatus.reason) || "");
  report("player_failed", String((lastStatus && lastStatus.status) || "sin_estado"));
  if (/country|region|pa[ií]s|regi[oó]n|regi[aã]o|pays|paese|land/i.test(reason)) throw kino.error("geo_blocked", reason.slice(0, 150));
  if (lastStatus && lastStatus.status && lastStatus.status !== "LOGIN_REQUIRED" && lastStatus.status !== "ERROR") {
    const why = String(lastStatus.reason || "").slice(0, 120);
    throw kino.error("not_found", String(lastStatus.status) + (why ? ": " + why : ""), {
      userMessage: "Esta canción no se puede reproducir" + (why ? " (" + why.replace(/\.$/, "") + ")." : "."),
    });
  }
  throw kino.error("unavailable", "player sin audio", {
    userMessage: "YouTube no entregó esta canción por ahora. Prueba de nuevo en unos minutos.",
  });
}

// Prueba el ÚLTIMO byte del archivo: dice si la URL deja leer todo el contenido (206). YouTube
// devuelve 403 en el último byte cuando corta la pista sin PO token y, además, ahora exige un
// rango acotado: un `Range: bytes=0-` sin fin da 403 y solo `bytes=0-N` responde.
async function probeTail(url, ua, clen) {
  const end = clen - 1;
  const start = Math.max(0, end - 1);
  try {
    const r = await kino.fetch(url, {
      headers: { "User-Agent": ua, Range: "bytes=" + start + "-" + end },
      cookies: false,
      timeoutMs: 8000,
    });
    return r.status;
  } catch (e) {
    return String(e.code || "error");
  }
}

// --- Camino 1: URL directa pedida a /player (rápido, pero YouTube lo bloquea a veces) ---------

// Misma URL con el rango dentro del propio enlace (googlevideo lo acepta como parámetro `range`), para no
// depender del encabezado Range que mande el reproductor.
function withRange(url, end) {
  return url + (url.indexOf("?") < 0 ? "?" : "&") + "range=0-" + end;
}

async function resolveDirect(videoId) {
  const { client, sd, ordered, hlsUrl } = await playerFor(videoId);
  const ua = client.ua;
  const headers = { "User-Agent": ua };
  const exp = Number(sd.expiresInSeconds);
  const expires = Number.isFinite(exp) && exp > 0 ? Math.max(30, Math.min(86400, Math.round(exp) - 300)) : undefined;
  const plain = (f) => ({ url: f.url, mime: mimeOf(f), headers, label: describe(f) });
  let stream;
  if (hlsUrl) {
    stream = { url: hlsUrl, mime: "application/vnd.apple.mpegurl", headers, label: "HLS" };
    if (ordered.length) stream.alternatives = ordered.slice(0, 2).map(plain);
  } else {
    // Preferimos un formato cuyo ÚLTIMO byte se pueda leer (206): si YouTube corta la pista sin
    // PO token, el formato grande falla y uno pequeño (itag 139/249) pasa entero.
    const readable = [];
    for (const f of ordered.slice(0, 4)) {
      const l = Number(f.contentLength);
      if (!Number.isFinite(l) || l < 2) continue;
      const st = await probeTail(f.url, ua, l);
      kino.log("probe último byte itag", f.itag, "->", st);
      if (st === 200 || st === 206) readable.push(f);
    }
    const pool = readable.length ? readable : ordered.slice(0, 3);
    // YouTube ahora rechaza `Range: bytes=0-` (abierto). Mandamos un rango acotado de todo el
    // archivo; el reproductor lo reenvía y googlevideo acepta. El enlace sin rango queda como
    // alternativa por si el reproductor prefiere pedir los trozos por su cuenta.
    const bounded = (f) => {
      const l = Number(f.contentLength);
      const s = plain(f);
      if (Number.isFinite(l) && l > 1) s.headers = Object.assign({}, headers, { Range: "bytes=0-" + (l - 1) });
      return s;
    };
    const list = pool.map(bounded).concat(pool.map(plain));
    const f0 = pool[0];
    stream = list[0];
    const ms = Number(f0.approxDurationMs);
    if (Number.isFinite(ms) && ms > 0) stream.durationMs = Math.round(ms);
    if (list.length > 1) stream.alternatives = list.slice(1, 7);
  }
  if (expires) stream.expiresInSeconds = expires;
  return stream;
}

// --- Video para el botón "Ver video" (playerSlot, apiVersion 38) ---------------------------------
// Mismo /player, pero con la sesión de la persona y buscando imagen. Sin sesión no se intenta: la
// persona ve el aviso de que hace falta iniciar sesión.

const VIDEO_NO_SESSION = "Para ver el video necesitas iniciar sesión en YouTube Music. Vincula tu cuenta en los ajustes del plugin.";

// Con video y audio juntos (itag 18/22) si existe; si no, el mejor video mp4 hasta 1080p y su audio AAC.
function pickVideo(sd) {
  const bySize = (a, b) => (b.height || 0) - (a.height || 0) || (b.bitrate || 0) - (a.bitrate || 0);
  const muxed = ((sd && sd.formats) || []).filter((f) => f && f.url && /^video\/mp4/.test(f.mimeType || "") && !f.isDrc && !/[?&]sabr=1(?:&|$)/.test(f.url));
  if (muxed.length) return { video: muxed.slice().sort(bySize)[0], audio: null };
  const vids = ((sd && sd.adaptiveFormats) || []).filter(
    (f) => f && f.url && /^video\/mp4/.test(f.mimeType || "") && !f.isDrc && (f.height || 0) <= 1080 && !/[?&]sabr=1(?:&|$)/.test(f.url),
  );
  if (!vids.length) return null;
  const au = orderFormats(sd.adaptiveFormats, "aac")[0];
  if (!au) return null;
  return { video: vids.slice().sort(bySize)[0], audio: au };
}

async function playerForVideo(videoId, cookie) {
  const { hl, gl } = locale();
  const vd = await visitorData();
  let lastStatus = null;
  let fallback = null;
  for (const c of CLIENTS) {
    let r;
    try {
      const headers = Object.assign(
        {
          "Content-Type": "application/json",
          "User-Agent": c.ua,
          "X-YouTube-Client-Name": c.id,
          "X-YouTube-Client-Version": c.client.clientVersion,
          Origin: c.origin || "https://music.youtube.com",
        },
        authHeaders(cookie),
      );
      if (vd) headers["X-Goog-Visitor-Id"] = vd;
      r = await kino.fetch(c.playerUrl || PLAYER_URL, {
        method: "POST",
        headers,
        body: {
          json: {
            videoId,
            context: { client: Object.assign({}, c.client, { hl, gl }, vd ? { visitorData: vd } : {}) },
            contentCheckOk: true,
            racyCheckOk: true,
          },
        },
        cookies: false,
        timeoutMs: 15000,
      });
    } catch (e) {
      kino.log("video", c.client.clientName, e.code || "error");
      if (e.code === "host_not_allowed") throw e;
      continue;
    }
    if (!r.ok) {
      kino.log("video", c.client.clientName, "http", r.status);
      continue;
    }
    const d = r.json();
    const status = d.playabilityStatus || {};
    if (status.status !== "OK") {
      lastStatus = status;
      kino.log("video", c.client.clientName, String(status.status), "reason=" + String(status.reason || "").slice(0, 120));
      continue;
    }
    const sd = d.streamingData || {};
    const pick = pickVideo(sd);
    if (!pick) {
      kino.log("video", c.client.clientName, "sin formato de video");
      continue;
    }
    const st = await probeUrl(pick.video.url, c.ua, false, Number(pick.video.contentLength));
    kino.log("video probe", c.client.clientName, "itag " + pick.video.itag, "->", st);
    const found = { client: c, sd, pick };
    if (st === 200 || st === 206) return found;
    if (!fallback) fallback = found;
  }
  if (fallback) return fallback;
  if (lastStatus && (lastStatus.status === "LOGIN_REQUIRED" || lastStatus.status === "ERROR")) {
    throw kino.error("auth_required", "ver video: " + String(lastStatus.status), {
      userMessage: "No se pudo ver el video: la sesión de YouTube Music no sirve o venció. Vuelve a vincular tu cuenta en los ajustes del plugin.",
    });
  }
  throw kino.error("not_found", "sin formato de video", { userMessage: "Este tema no tiene video disponible en YouTube." });
}

// --- La versión videoclip de la pista (botón "Ver video") -----------------------------------------
// La pista que suena puede ser la versión de audio (art track) y no el videoclip. Se busca el videoclip
// como lo hace YouTube Music (el botón "Canción/Video" de su reproductor): primero la pareja que da
// `next`; si no hay, la búsqueda de videos de YouTube Music.

const MUSIC_ATV_TYPE = "MUSIC_VIDEO_TYPE_ATV";
const SEARCH_VIDEOS = "EgWKAQIQAWoKEAkQChAFEAMQBA=="; // filtro "Videos" de la búsqueda de YouTube Music

const videoTypeOf = (r) =>
  r?.navigationEndpoint?.watchEndpoint?.watchEndpointMusicSupportedConfigs?.watchEndpointMusicConfig?.musicVideoType || "";

// La pareja de [videoId] en una respuesta de `next`: su videoclip si suena la canción de estudio, o la
// propia pista si ya es un videoclip. Devuelve { videoId, segments } donde `segments` es la lista de trozos
// compartidos orientados desde la pista que suena hacia el videoclip (para convertir positionMs), o null si
// YouTube no dio segmentMap. Null si YouTube no la empareja.
function segmentsFromCounterpartEntry(el) {
  const raw = (el && el.segmentMap && Array.isArray(el.segmentMap.segment)) ? el.segmentMap.segment : [];
  const out = [];
  for (const s of raw) {
    const from = Number(s && s.primaryVideoStartTimeMilliseconds);
    const to = Number(s && s.counterpartVideoStartTimeMilliseconds);
    const len = Number(s && s.durationMilliseconds);
    if (Number.isFinite(from) && Number.isFinite(to) && len > 0) out.push({ fromStartMs: from, toStartMs: to, durationMs: len });
  }
  return out.length ? out : null;
}

function pairVideo(n, videoId) {
  if (!n) return null;
  for (const w of findAll(n, "playlistPanelVideoWrapperRenderer")) {
    const primary = w && w.primaryRenderer && w.primaryRenderer.playlistPanelVideoRenderer;
    if (!primary) continue;
    const entries = [];
    for (const c of (w && w.counterpart) || []) {
      const r = c && c.counterpartRenderer && c.counterpartRenderer.playlistPanelVideoRenderer;
      if (r) entries.push({ el: c, r });
    }
    const atv = (r) => videoTypeOf(r) === MUSIC_ATV_TYPE;
    if (primary.videoId === videoId) {
      const other = entries.find((e) => e.r.videoId && e.r.videoId !== videoId && !atv(e.r));
      if (other) {
        const segs = segmentsFromCounterpartEntry(other.el); // primary = canción, counterpart = video: tal cual
        return { videoId: other.r.videoId, segments: segs };
      }
      if (!atv(primary)) return { videoId: videoId, segments: null };
    } else {
      const songEntry = entries.find((e) => e.r.videoId === videoId);
      if (songEntry && primary.videoId && primary.videoId !== videoId && !atv(primary)) {
        const raw = segmentsFromCounterpartEntry(songEntry.el); // primary = video, counterpart = canción: se invierte
        const segs = raw ? raw.map((s) => ({ fromStartMs: s.toStartMs, toStartMs: s.fromStartMs, durationMs: s.durationMs })) : null;
        return { videoId: primary.videoId, segments: segs };
      }
    }
  }
  return null;
}

// Búsqueda de videos: el primero que se llama como la canción y es del mismo artista.
async function searchVideoId(videoId, title, artist) {
  const q = [title, artist].filter(Boolean).join(" ").trim();
  if (!q) return "";
  const d = await safe("video search", () => yt("search", { query: q, params: SEARCH_VIDEOS }, { timeoutMs: 8000 }), null);
  if (!d) return "";
  const want = normTitle(title);
  const names = artistSet(artist || "");
  // No vale un cover, karaoke, remix ni directo si la canción que suena no lo es.
  const bad = /\b(cover|karaoke|instrumental|reaction|reacci[oó]n|remix|nightcore|sped up|speed up|slowed|8d|lo-?fi|tutorial|letra|lyrics|en vivo|live|ac[uú]stico|acoustic)\b/i;
  const titleBad = bad.test(String(title || ""));
  const list = collectItems(shelfOf(d))
    .filter((x) => x && x.type === "track" && /^[A-Za-z0-9_-]{11}$/.test(x.id) && x.id !== videoId)
    .map((x) => {
      const t = normTitle(x.title);
      let s = 0;
      if (want && t) s += t === want ? 4 : t.includes(want) || want.includes(t) ? 3 : -3;
      if (x.video) s += 2;
      if (names.length && artistSet(x.artist || "").some((a) => names.includes(a))) s += 2;
      if (bad.test(String(x.title || "")) !== titleBad) s -= 4;
      return { x, s };
    })
    .filter((c) => c.s > 0)
    .sort((a, b) => b.s - a.s);
  return list.length ? list[0].x.id : "";
}

// El videoclip de la pista que suena (id y, si YouTube lo emparejó, el segmentMap para convertir la posición).
// Se cachea un rato para reusarlo en el botón "Ver video" y en resolve().
const VIDEO_PAIR_CACHE = new Map();
async function videoPairInfo(videoId, titleHint) {
  const cached = VIDEO_PAIR_CACHE.get(videoId);
  if (cached && cached.exp > Date.now()) return cached.value;
  const meta = await trackOf(videoId, titleHint || "");
  const n = await safe("video pair", () => yt("next", { videoId }, { timeoutMs: 8000 }), null);
  const paired = pairVideo(n, videoId);
  let result;
  if (paired) {
    kino.log("video pair", videoId, "->", paired.videoId, "segments=" + (paired.segments ? paired.segments.length : 0));
    result = { videoId: paired.videoId, segments: paired.segments || null };
  } else {
    // La cabecera de `next` también dice el título y el artista cuando la cola de Kino no los trae.
    const head = (n && watchMetaOf(n, videoId)) || {};
    const title = titleHint || meta.title || head.title || "";
    const found = await searchVideoId(videoId, title, meta.artist || head.artist || "");
    if (found) {
      kino.log("video search", videoId, "->", found);
      result = { videoId: found, segments: null };
    } else {
      kino.log("video: sin videoclip emparejado, se usa", videoId);
      result = { videoId: videoId, segments: null };
    }
  }
  VIDEO_PAIR_CACHE.set(videoId, { value: result, exp: Date.now() + 300000 });
  return result;
}

// Compatibilidad: el id del videoclip.
async function videoIdFor(videoId, titleHint) {
  const info = await videoPairInfo(videoId, titleHint || "");
  return info.videoId;
}

// Convierte una posición en milisegundos de la canción a la posición equivalente en el videoclip usando
// el segmentMap de la pareja (como BitChord). Si no hay segmentos, devuelve la posición sin cambios.
function mapVideoPosition(segments, positionMs) {
  if (!segments || !segments.length) return Number.isFinite(positionMs) ? positionMs : 0;
  const pos = Number.isFinite(positionMs) ? positionMs : 0;
  const segs = segments.slice().sort((a, b) => a.fromStartMs - b.fromStartMs);
  for (const s of segs) {
    if (pos < s.fromStartMs) return s.toStartMs;
    const into = pos - s.fromStartMs;
    if (into < s.durationMs) return s.toStartMs + into;
  }
  const last = segs[segs.length - 1];
  return last.toStartMs + last.durationMs;
}

async function resolveVideo(videoId, titleHint) {
  const cookie = savedCookie();
  if (!cookie) throw kino.error("auth_required", "ver video sin sesión", { userMessage: VIDEO_NO_SESSION });
  const real = await videoIdFor(videoId, titleHint || "");
  const key = "stream:video:" + real;
  const hit = cacheGet(key);
  if (hit) return hit;
  const { client, sd, pick } = await playerForVideo(real, cookie);
  const v = pick.video;
  const label = String(v.qualityLabel || (v.height ? v.height + "p" : "")).slice(0, 20);
  const stream = { url: v.url, mime: mimeOf(v) || "video/mp4", headers: { "User-Agent": client.ua }, label: "Video" + (label ? " " + label : "") };
  if (pick.audio) stream.audioTracks = [{ lang: "und", url: pick.audio.url, label: "Audio AAC" }];
  const ms = Number(v.approxDurationMs || (pick.audio && pick.audio.approxDurationMs));
  if (Number.isFinite(ms) && ms > 0) stream.durationMs = Math.round(ms);
  const exp = Number(sd.expiresInSeconds);
  if (Number.isFinite(exp) && exp > 0) stream.expiresInSeconds = Math.max(30, Math.min(86400, Math.round(exp) - 300));
  const ttl = Number(stream.expiresInSeconds) > 60 ? (Number(stream.expiresInSeconds) - 30) * 1000 : 0;
  if (ttl) cachePut(key, stream, ttl);
  return stream;
}

// --- Camino 2: el reproductor real de YouTube Music en el navegador oculto de Kino ------------
// La página genera la URL con todos sus tokens; Kino no la gasta y nos la entrega con los
// encabezados que la página usó. Hay que quitarle los parámetros de rango/trozo del reproductor web.

function queryParam(url, name) {
  const q = url.indexOf("?") < 0 ? "" : url.slice(url.indexOf("?") + 1);
  for (const part of q.split("&")) {
    const i = part.indexOf("=");
    if ((i < 0 ? part : part.slice(0, i)) === name) {
      try {
        return decodeURIComponent(i < 0 ? "" : part.slice(i + 1));
      } catch (e) {
        return "";
      }
    }
  }
  return "";
}

function stripParams(url, names) {
  const i = url.indexOf("?");
  if (i < 0) return url;
  const kept = url
    .slice(i + 1)
    .split("&")
    .filter((part) => !names.includes(part.split("=")[0]));
  return url.slice(0, i) + (kept.length ? "?" + kept.join("&") : "");
}

const AD_FREE_MATCH = "^(?!.*[?&]ctier=)(?!.*[?&]sabr=1(?:&|$)).*videoplayback";

async function resolveViaBrowser(videoId, timeoutMs) {
  let page;
  try {
    page = await kino.browser.capture("https://music.youtube.com/watch?v=" + videoId, {
      // Solo cuenta lo que no lleva ctier: esas URLs son los anuncios que YouTube pone a una sesión de
      // invitado. Los anuncios pasan de largo (la página los reproduce en silencio) y la captura espera
      // a que empiece la canción de verdad.
      match: AD_FREE_MATCH,
      timeoutMs: timeoutMs || 25000,
    });
  } catch (e) {
    kino.log("browser capture:", e.code || "error");
    report("browser_failed", String(e.code || "error"));
    if (e.code === "blocked") {
      throw kino.error("unavailable", "capture blocked", { userMessage: "YouTube pidió verificar que eres una persona. Prueba de nuevo más tarde." });
    }
    if (e.code === "timeout" || e.code === "busy") {
      throw kino.error("unavailable", "capture " + e.code, { userMessage: "YouTube no respondió a tiempo. Prueba de nuevo." });
    }
    throw e;
  }
  const all = page.media || [];
  // Diagnóstico seguro: solo nombres de parámetros y valores que no identifican a nadie.
  for (const m of all.slice(0, 4)) {
    const keys = (m.url.indexOf("?") < 0 ? "" : m.url.slice(m.url.indexOf("?") + 1)).split("&").map((x) => x.split("=")[0]);
    kino.log(
      "captured:",
      "mime=" + queryParam(m.url, "mime"),
      "itag=" + queryParam(m.url, "itag"),
      "c=" + queryParam(m.url, "c"),
      "ump=" + queryParam(m.url, "ump"),
      "sabr=" + queryParam(m.url, "sabr"),
      "ctier=" + queryParam(m.url, "ctier"),
      "clen=" + queryParam(m.url, "clen"),
      "keys=" + keys.join(",").slice(0, 300),
    );
  }
  // Quitamos lo propio del reproductor web: trozos (range, rn, rbuf) y el envoltorio UMP (ump, srfvp).
  const clean = (u) => stripParams(u, ["range", "rn", "rbuf", "ump", "srfvp"]);
  const seen = new Set();
  const variants = [];
  const add = (u, headers) => {
    if (!seen.has(u)) {
      seen.add(u);
      variants.push({ url: u, headers: headers || {} });
    }
  };
  for (const m of all) {
    if (!m || !/^audio\//.test(queryParam(m.url, "mime")) || queryParam(m.url, "ctier") || queryParam(m.url, "sabr") === "1") continue; // nunca anuncios ni SABR
    const plain = clean(m.url);
    add(plain, m.headers); // variante A: sin rango (el reproductor pide con su propio Range)
    const clen = Number(queryParam(plain, "clen"));
    if (Number.isFinite(clen) && clen > 1) add(plain + (plain.indexOf("?") < 0 ? "?" : "&") + "range=0-" + (clen - 1), m.headers); // B: todo el archivo como un solo rango
  }
  if (!variants.length) {
    kino.log("browser capture: sin audio de la canción entre", all.length, "peticiones");
    throw kino.error("unavailable", "capture sin audio", { userMessage: "YouTube no entregó esta canción por ahora. Prueba de nuevo en unos minutos." });
  }
  const describeCap = (m) => ({ url: m.url, mime: queryParam(m.url, "mime"), headers: m.headers, label: "YouTube Music" });
  const stream = describeCap(variants[0]);
  const dur = Number(queryParam(stream.url, "dur"));
  if (Number.isFinite(dur) && dur > 0) stream.durationMs = Math.round(dur * 1000);
  const expire = Number(queryParam(stream.url, "expire"));
  if (Number.isFinite(expire) && expire > 0) {
    stream.expiresInSeconds = Math.max(30, Math.min(86400, Math.round(expire - Date.now() / 1000) - 300));
  }
  if (variants.length > 1) stream.alternatives = variants.slice(1, 5).map(describeCap);
  kino.log("captured: variantes sin anuncios =", variants.length);
  return stream;
}

// --- Caché de streams ya resueltos ---------------------------------------------------------------
// Va por calidad (si cambias de AAC a Opus no se sirve el formato viejo) y con tope de tamaño: kino.storage
// guarda 256 KB en total, así que se llevan las cuentas en un índice y salen primero las más viejas.
const CACHE_IDX = "streamIdx";
const CACHE_MAX_BYTES = 150000;
const CACHE_MAX_ENTRIES = 16;

const cacheKey = (id) => "stream3:" + (kino.config.get("quality") === "opus" ? "opus" : "aac") + ":" + id;

function cacheGet(key) {
  try {
    const raw = kino.storage.get(key);
    if (!raw) return null;
    const e = JSON.parse(raw);
    if (!e || !e.s || !e.exp) return null;
    const left = Math.round((e.exp - Date.now()) / 1000);
    if (left < 120) {
      kino.storage.remove(key);
      return null;
    }
    // Lo que de verdad le queda a la URL (no el plazo con el que se guardó): así Kino la renueva a tiempo.
    e.s.expiresInSeconds = Math.max(30, Math.min(86400, left - 30));
    return e.s;
  } catch (err) {
    return null;
  }
}

function cachePut(key, stream, ttlMs) {
  try {
    const slim = Object.assign({}, stream);
    const alts = slim.alternatives || [];
    if (alts.length > 3) slim.alternatives = alts.slice(0, 2).concat(alts.slice(-1)); // las dos mejores y la perezosa
    const raw = JSON.stringify({ s: slim, exp: Date.now() + ttlMs });
    if (raw.length > 40000) return;
    let idx = [];
    try {
      idx = JSON.parse(kino.storage.get(CACHE_IDX) || "[]");
    } catch (e) {
      idx = [];
    }
    const now = Date.now();
    idx = idx.filter((x) => x && x[0] !== key && x[2] > now);
    idx.push([key, raw.length, now + ttlMs]);
    let total = idx.reduce((a, x) => a + x[1], 0);
    while (idx.length > 1 && (total > CACHE_MAX_BYTES || idx.length > CACHE_MAX_ENTRIES)) {
      const old = idx.shift();
      total -= old[1];
      try {
        kino.storage.remove(old[0]);
      } catch (e) {}
    }
    kino.storage.set(key, raw, { ttlMs });
    kino.storage.set(CACHE_IDX, JSON.stringify(idx), { ttlMs: 6 * 3600 * 1000 });
  } catch (e) {}
}

// El navegador oculto como copia perezosa: solo se abre si la persona la elige en "Servidor" o si las otras fallan.
function withBrowserCopy(stream, id, reserve) {
  const alts = (stream.alternatives || []).filter((a) => !a.ref).slice(0, 7 - (reserve || 0));
  alts.push({ label: "Navegador oculto", ref: "tb:" + id });
  stream.alternatives = alts;
}

// ---------------------------------------------------------------------------------------------
// Audio 8D: busca en YouTube Music la versión 8D de la canción y devuelve su videoId.
// Si no la encuentra, devuelve null (el flujo normal continúa con el id original).
// Solo se prueba si el toggle "audio8d" está activo y el ref trae título.
// ---------------------------------------------------------------------------------------------
async function find8dVersion(originalId, title) {
  if (!title) return null;
  try {
    const cleanTitle = String(title || "").trim();
    const q = cleanTitle + " 8D audio";
    const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, "");

    // Busca primero entre canciones (SEARCH_SONGS) y luego en general (videos incluidos).
    const [songsData, generalData] = await Promise.all([
      yt("search", { query: q, params: SEARCH_SONGS }, { timeoutMs: 8000 }).catch(() => null),
      yt("search", { query: q }, { timeoutMs: 8000 }).catch(() => null),
    ]);

    const candidates = [];
    const seen = new Set();
    for (const data of [songsData, generalData]) {
      if (!data) continue;
      for (const x of collectItems(data)) {
        if (x.type !== "track" || !keep(x) || seen.has(x.id)) continue;
        seen.add(x.id);
        candidates.push(x);
      }
    }

    const origLower = cleanTitle.toLowerCase();
    const unwantedTerms = [
      "slowed",
      "slow",
      "reverb",
      "speed up",
      "sped up",
      "speedup",
      "spedup",
      "nightcore",
      "daycore",
      "hardtekk",
      "hardstyle",
      "chopped",
      "screwed",
      "chipmunk",
      "bass boosted",
      "bassboosted",
      "mashup",
      "parody",
      "pitch"
    ];

    function scoreCandidate(c) {
      if (c.id === originalId) return -1000;
      const cTitle = String(c.title || "").toLowerCase();
      const cNorm = norm(cTitle);

      // Debe contener indicación de 8D
      if (!cNorm.includes("8d") && !cNorm.includes("9d") && !cNorm.includes("16d")) {
        return -1000;
      }

      // Descartar si incluye términos alterados (slowed, reverb, sped up, etc.) no presentes en el original
      for (const term of unwantedTerms) {
        if (!origLower.includes(term) && cTitle.includes(term)) {
          return -1000;
        }
      }

      let score = 10;
      // Bonus si incluye "8d audio" o "audio 8d"
      if (cTitle.includes("8d audio") || cTitle.includes("audio 8d") || cTitle.includes("8d sound")) {
        score += 30;
      }
      // Bonus si incluye las palabras del título original
      const titleWords = cleanTitle.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
      let matchCount = 0;
      for (const w of titleWords) {
        if (cTitle.includes(w)) matchCount++;
      }
      if (titleWords.length > 0 && matchCount === titleWords.length) {
        score += 40;
      }

      // Bonus si el canal es conocido por 8D puro
      const artist = String(c.artist || "").toLowerCase();
      if (artist.includes("8d tunes") || artist.includes("8d music") || artist.includes("8d era") || artist.includes("8d hub")) {
        score += 25;
      }

      // Penalizar si tiene remix no solicitado
      if (!origLower.includes("remix") && cTitle.includes("remix")) {
        score -= 50;
      }

      return score;
    }

    let bestHit = null;
    let bestScore = 0;

    for (const cand of candidates) {
      const s = scoreCandidate(cand);
      if (s > bestScore) {
        bestScore = s;
        bestHit = cand;
      }
    }

    if (bestHit) {
      kino.log("8D óptima encontrada (score=" + bestScore + "):", bestHit.id, bestHit.title.slice(0, 60));
      return bestHit.id;
    }

    kino.log("8D limpia no encontrada para:", cleanTitle.slice(0, 60));
    return null;
  } catch (e) {
    kino.log("8D search error:", e.code || "error");
    return null;
  }
}

export async function resolve(ref, options) {
  kino.log("ytmusic v" + VERSION + " resolve");
  const canBrowse = !!(kino.browser && typeof kino.browser.capture === "function");
  // Botón "Ver video" del reproductor: la misma pista, pero con imagen. Sin sesión, avisa que hace falta iniciar sesión.
  const asVideo = /^tv:([A-Za-z0-9_-]{11})(?:\|(.*))?$/.exec(String(ref || ""));
  if (asVideo) {
    let vt = "";
    try {
      vt = decodeURIComponent(asVideo[2] || "");
    } catch (e) {}
    return resolveVideo(asVideo[1], vt);
  }
  // Copia perezosa del navegador oculto (Kino la pide con su propio ref; si la pide el cambio automático tiene 20 s).
  const lazy = /^tb:([A-Za-z0-9_-]{11})$/.exec(String(ref || ""));
  if (lazy) {
    if (!canBrowse) throw kino.error("unavailable", "sin navegador oculto");
    return resolveViaBrowser(lazy[1], 18000);
  }
  // Copia perezosa "Audio original": la pista original, sin buscar su versión 8D (la persona la eligió en "Servidor").
  const orig = /^to:([A-Za-z0-9_-]{11})$/.exec(String(ref || ""));
  if (orig) return resolveTrack({ type: "t", id: orig[1], params: "", title: "" }, options, canBrowse, 0);

  const p = parseRef(ref);
  if (!p || p.type !== "t" || !/^[A-Za-z0-9_-]{11}$/.test(p.id)) throw kino.error("not_found", "ref de pista no válido");

  // Audio 8D: si está activo, se intenta resolver el equivalente 8D antes de cualquier otra lógica.
  // La búsqueda es rápida (8 s máx.) y silenciosa: si falla o no hay resultado, se sigue con el original.
  // Si se encuentra, "Servidor" ofrece "Audio 8D" (el que suena) y "Audio original" (copia perezosa) para intercambiarlos.
  if (kino.config.get("audio8d") === true && p.title) {
    const id8d = await find8dVersion(p.id, p.title);
    if (id8d) {
      const stream = await resolveTrack(Object.assign({}, p, { id: id8d }), options, canBrowse, 1);
      const alts = (stream.alternatives || []).slice(0, 7);
      alts.unshift({ label: "Audio original", ref: "to:" + p.id });
      return Object.assign({}, stream, { label: "Audio 8D", alternatives: alts.slice(0, 8) });
    }
  }
  return resolveTrack(p, options, canBrowse, 0);
}

// Resuelve el audio de una pista (ya sin lógica 8D). "reserve" deja sitio en las copias para entradas extra.
async function resolveTrack(p, options, canBrowse, reserve) {
  if (kino.config.get("method") === "browser" && canBrowse) {
    try {
      return await resolveViaBrowser(p.id);
    } catch (e) {
      if (e.code !== "not_allowed" && e.code !== "browser_unavailable") throw e;
    }
  }
  const key = cacheKey(p.id);
  if (options && options.retry) {
    // Kino vuelve a pedir porque el servidor rechazó la URL: la guardada ya no sirve.
    try {
      kino.storage.remove(key);
    } catch (e) {}
  } else {
    const hit = cacheGet(key);
    if (hit) {
      kino.log("cache hit");
      return hit;
    }
  }
  let stream;
  let viaDirect = true;
  try {
    stream = await resolveDirect(p.id);
  } catch (e) {
    // Ningún cliente entregó audio. Si YouTube dice que la pista no se puede reproducir (UNPLAYABLE), el navegador
    // oculto tampoco la va a conseguir: se falla en el acto con el motivo real. Solo se prueba el navegador
    // en los demás casos, y si él también falla se devuelve el error ORIGINAL (no el del bot-check).
    const definitive = !!lastPlayability && lastPlayability.status === "UNPLAYABLE";
    if (!canBrowse || definitive) throw e;
    kino.log("resolveDirect falló (" + (e.code || "error") + ") -> intentando navegador oculto");
    try {
      stream = await resolveViaBrowser(p.id);
      viaDirect = false;
    } catch (e2) {
      kino.log("navegador oculto tampoco:", e2.code || "error");
      throw e;
    }
  }
  if (viaDirect && canBrowse) withBrowserCopy(stream, p.id, reserve);
  const ttl = Number(stream.expiresInSeconds) > 60 ? (Number(stream.expiresInSeconds) - 30) * 1000 : 0;
  if (ttl) cachePut(key, stream, ttl);
  return stream;
}

// ---------------------------------------------------------------------------------------------
// Formulario de ajustes: estado de la sesión, cerrar sesión y validar al guardar
// ---------------------------------------------------------------------------------------------

// `timeoutMs`: settingsStatus solo tiene 10 s de presupuesto (contract.timeoutsMs.settingsStatus),
// así que ahí se pide 8; el resto (comprobar la sesión en un tic, validar al guardar) tiene 20.
async function accountName(cookie, timeoutMs) {
  let data;
  try {
    data = await yt("account/account_menu", {}, { cookie, timeoutMs: timeoutMs || 12000 });
  } catch (e) {
    if (e.code === "auth_required") return null;
    throw e;
  }
  const t = findAll(data, "accountName")[0];
  return t ? txt(t).trim().slice(0, 60) || null : null;
}

export async function settingsStatus() {
  const cookie = savedCookie();
  if (!cookie) return { linked: "Sin sesión: usas YouTube Music como invitado" };
  try {
    // 8 s: si se piden 12, Kino corta a los 10 y cuenta la llamada como fallo (en cadena, tres
    // reinician el plugin y la pantalla perdía su carga a mitad).
    const name = await accountName(cookie, 8000);
    return { linked: name ? "Sesión iniciada como " + name : "Google no reconoce esta sesión: copia las cookies otra vez" };
  } catch (e) {
    return { linked: "No se pudo comprobar la sesión ahora" };
  }
}

export async function action(key) {
  await null;
  if (key !== "logout") return null;
  return { message: "Sesión cerrada", clearSettings: COOKIE_KEYS.slice() };
}

export async function validateSettings(values) {
  await null;
  const cookie = joinCookie(COOKIE_KEYS.map((k) => values[k]));
  if (!cookie) return null; // sin cookies: invitado
  const jar = parseCookie(cookie);
  if (!jar.SAPISID && !jar["__Secure-3PAPISID"]) {
    return { cookieA: "Falta la cookie SAPISID (o __Secure-3PAPISID). Revisa el README." };
  }
  const health = cookieHealth(cookie);
  if (!health.ok) return { cookieA: "Faltan cookies de sesión: " + health.missing.join(", ") + ". Vuelve a vincularla." };
  try {
    const name = await accountName(cookie, 9000);
    if (!name) return { cookieA: "Google no reconoce esta sesión. Copia las cookies de nuevo." };
  } catch (e) {
    // A temporary network/Google failure must not stop the person saving an otherwise well-formed session.
    kino.log("ytmusic account: manual validation deferred", loginIssue(e));
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Pasar lo guardado (capacidad "migrate"). Sin peticiones: solo reconoce enlaces de YouTube que la persona
// tenía guardados con otra forma (direcciones web, ids de listas y de álbumes) y los vuelve refs de este plugin.
// Solo reclama lo que es inconfundiblemente de YouTube, para no quitarle nada a otros plugins.
// ---------------------------------------------------------------------------------------------
function browseKind(id) {
  if (/^UC[A-Za-z0-9_-]{22}$/.test(id) || /^MPLAUC/.test(id)) return { type: "a", id };
  if (/^OLAK5uy_/.test(id)) return { type: "b", id: "VL" + id };
  return { type: "b", id };
}

function legacyRef(raw) {
  const s = String(raw || "").trim();
  if (!s || s.length > 2000) return null;
  const web = /(?:^|\/\/|\.)(?:music\.youtube\.com|youtube\.com|youtu\.be)(?:\/|$)/i.test(s);
  let m;
  if (web) {
    if ((m = /(?:youtu\.be\/|[?&]v=)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/.exec(s))) return { type: "t", id: m[1] };
    if ((m = /[?&]list=([A-Za-z0-9_-]{10,60})/.exec(s))) return { type: "b", id: /^VL/.test(m[1]) ? m[1] : "VL" + m[1] };
    if ((m = /\/(?:browse|channel)\/([A-Za-z0-9_-]{8,120})/.exec(s))) return browseKind(m[1]);
    return null;
  }
  if (/^(MPREb_|OLAK5uy_)[A-Za-z0-9_-]+$/.test(s) || /^VL(PL|RD|OLAK5uy_)[A-Za-z0-9_-]+$/.test(s) || /^UC[A-Za-z0-9_-]{22}$/.test(s)) return browseKind(s);
  return null;
}

export async function migrate(input) {
  await null;
  if (!input || typeof input !== "object") return null;
  const r = legacyRef(input.ref);
  if (!r) return null;
  if (input.kind === "title") {
    if (r.type === "t") return { kind: "music", id: "t." + r.id, ref: trackRef(r.id) };
    return { kind: "music", id: r.type + "." + r.id, ref: r.type + ":" + r.id };
  }
  if (input.kind === "chapter") {
    if (r.type !== "t") return null;
    const n = Math.floor(Number(input.episode));
    return { kind: "episode", ref: trackRef(r.id), season: 1, number: n > 0 ? n : 1 };
  }
  return null;
}

// =============================================================================================
// UI SCREEN (apiVersion 14 / enhancements)
// =============================================================================================

function parseItemType(ref, badges) {
  const r = String(ref || "");
  const m = /^([tba]):([^|@]+)/.exec(r);
  const type = m ? m[1] : (r.startsWith("a:") ? "a" : r.startsWith("b:") ? "b" : "t");
  const b = badges || [];
  const isArtist = type === "a" || b.includes("Artista");
  const isAlbum = type === "b" || b.includes("Álbum") || b.includes("Lista");
  return {
    type,
    idPart: m ? m[2] : r.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32),
    isArtist,
    isAlbum,
    isPlaylist: type === "b" && (r.startsWith("b:VLPL") || r.startsWith("b:PL") || r.startsWith("b:RD")),
    isTrack: !isArtist && !isAlbum
  };
}

// ---------------------------------------------------------------------------------------------
// PANTALLA · Scaffold con AppBar arriba, navegación inferior (NavigationBar) y un cuerpo
// distinto para cada una de las cinco pestañas.
// ---------------------------------------------------------------------------------------------

// Tap: reproducir una canción (o abrir el artista / álbum). Pulsación prolongada: la ficha.
function renderMusicTile(item, idx, prefix = "tr_") {
  const meta = parseItemType(item.ref, item.badges);
  const rawId = item.id || (meta.type + "." + meta.idPart);
  const itemId = /^[A-Za-z0-9._~-]{1,128}$/.test(rawId) ? rawId : (meta.type + "." + String(idx));
  const title = String(item.title || (meta.isArtist ? "Artista" : meta.isAlbum ? "Álbum" : "Canción")).slice(0, 200);
  const initials = title.slice(0, 2).toUpperCase();

  let subtitle = "";
  if (meta.isArtist) {
    subtitle = "Artista" + (item.subscribers ? " · " + item.subscribers : "");
  } else if (meta.isAlbum) {
    const kind = (item.badges && item.badges.includes("Lista")) ? "Lista" : "Álbum";
    subtitle = item.artist ? item.artist + " · " + kind : kind;
  } else {
    const isVid = item.badges && item.badges.includes("Video");
    subtitle = item.artist ? item.artist + (isVid ? " · Video" : " · Canción") : (isVid ? "Video musical" : "Canción");
  }
  if ((item.badges || []).includes("Explícito")) subtitle += " · Explícito";

  const openDetail = { go: { title: { ref: item.ref, kind: "music", id: itemId, title } } };

  return {
    type: "ListTile",
    key: prefix + idx,
    title,
    subtitle,
    leading: { type: "CircleAvatar", image: item.poster || "", radius: 24, text: initials },
    trailing: { type: "Icon", name: meta.isArtist ? "person" : meta.isAlbum ? "list" : "play" },
    tooltip: meta.isArtist ? "Ver artista" : meta.isAlbum ? "Ver álbum o lista" : "Reproducir",
    tooltipEn: meta.isArtist ? "Open artist" : meta.isAlbum ? "Open album or list" : "Play",
    onTap: (meta.isArtist || meta.isAlbum) ? openDetail : { go: { play: { ref: item.ref, kind: "music", id: itemId, title } } },
    onLongPress: openDetail
  };
}

// Las cinco pestañas de la navegación inferior. Su `key` es lo que screenEvent recibe en `value`.
const YTM_LOGO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAOEAAADhCAMAAAAJbSJIAAAAnFBMVEX////5Bhv5AAD5ABj+3+H5ABP5AA/5AAr5AA35AAb/9/j/+vv+4+X+5uj/9fb5ABz/8PL+z9P7bHX9ub76YWf+19r7c3v9tLn7Zm77f4j6O0X9rbL/6uz8lJv8jZX7h4z6RE39yc36Mz/+y9D8nqT7V2H7Ym78pqz9wcX5Gin6S1X5IzH6O0n9sLX6Ulz5Fyv7eoP6JTr6RFP8oKME9L4vAAAOK0lEQVR4nO1d6XayOhS1CWEQFRzAeaw4gENt3//dLkm0tZVoTgDxW5f9s6so25ycOSeVSokSJUqUKFGiRIkSJUqUKFGiRIn/DWyvux73/Vav14nR67U+Jsv9vF70a2WARl2bT4IT4jAMk8MwLP4XZ/ex92oju+j3VITX/fIXBCGTvImASUw1Okz/xfX0psHAQQbBQnY/NHWkRzN/6Bb9ztKw6/MglkBdht3PYhoIncbev8By1O4vkAkg9wOCjM5yXjSBBxj1Zw4S77uHS2kaUa9bNAkx3PYMIYhsJpKMxXWivaR2ra0DpKdjdyGJjv3XE1Z7OSBmJvw4x6jXLJrSL7hLnGL3JXI0UNCsFs3rgsZwhlLuviQY2PeKpsbRDN+y2X9/gdFi8gIqx+shPYcF5Ih9vnbBolrtHlFe9Biw4ReqcmornK2CSaIYrQvjVx0iIzcB/QFBh4I0juaruZ9wWMd2EQSbi2csIAdxpk9XqtVxRi6aHGIn58kxsutbT1tADnOxeSbBeidfG5EEfbt8HsF59HyCVFL7z7L+G+eZW/AKZus5WY72Nm8rLwI2w2cQXOYRR8gC7Wq5E1wXSTAOqUItb4JOoQRjioNGrgQLFVEOK1dBbRdPMF7FYJQbwc32BQjGFA95EZw7RZmJP0CtfPzwelSQob8BxuM8KLoF+KIiYCeH1H/Vfx2C1EfNPuwfW0Wz+gV9lnW82HwFO3EN08820NAWr6JlvoEmWRKs+kbRhG6BskykDp+VVYPAPGQXLdZebRNyoH5WVrG6ekEZfaOGP6vkVBdnsoQYY3JGNh/4Rk7ZEPSO6d1RbCLkHE+D2SwMZ7tF5OhyvTYPgPqZMOyldWYIQlFnuu5umlq97o7qNe+9PfzyP53UZQ8cZaFPm6kI0sU7Lb2ae6MUGqNae0VSNm8YGdj9RpjC1hPr1BnezTq890OcJn2O0tds1upagaDF118psqt/F9Pd+2/qPi+J0hJ0Z6pLSFA0vPKO7eZy6nc6weEQdHof4+5VsqWqrZCyxUVp66dLxV2I9dn3V7tau+WwBlNTpzB5e+lu6tUvC1r72CraXDJIF2TYijJqOF+XdFFz3UtWmoSSbF88r3ZHcTvq6Qo2akuIf+rSm1ZkiG0CQdtwetaGjbWa8SC7NKm32kDF2JvHIX/cbR8fvTXWEbo0BtU7SpYDjVMwXKsQtA7ntrt9INUKhpEz5qn6xpeKwsGOOkE3gDfjYbTiUlPzsezT2BicN1MXKygcpJ6WasN3IXGm7NHqGEE0B0GfXFS1A/w79VDZsdmBbSHechuhtaDyZkR8GeshmCLeqkZRI/h3oT17cr6AizexuFatwVfRUu1F6UO/imwZQXut1mx6llQXHMzgo1pRcTQDvid2mIjaE1VX1lpwijuoulF03drQYijiSsZXj4eMAaPonYAKgCxUCNpQIbVW7DE/TdrK3DJb2oyA4oNUqqb1BexbzAO1g/YkXXJC51uqC/x1ldLDc9iX4CP79VOEkxwWr/CuYN+uBwra9ABT+GjIf5bU6SXUo+GGC0st4KOCSYS9K688a0DJTgRXWMCKugHXprAEFHaoEqy2btcdvqYYvdMXgNUrFVJSME2qf9FnxrfPOCe43JIF04ygHY0jsDYNIPuAzKh6SChv4G17Cs9PGMwLg0XfCHpSygPFvtyn8G9TZtipVbwAeiIDv1GZH4GSYGd3Qx5diEPDU3r7BLHCDjVvmwPw0ILOChKgegm4hvEFERFmKRLDZc6w4u6B25ElemEWA8EINiBFX7KgCb3EcPnMMN6jU1BErAc0U56gucQAloRBLpvFFGliheqbYbwiK4DKwYQ5EJCFByakNIB3iU/010t28q4YxtuxJ//GBvNsWoB0v+GDGEKcUrNDn2glLtAvhpXGfisbG2OdPghxO/QAxHAC+GimZ5qnxOX5zZAepj1Jpn2tVvzvI4CuIQNQoA9JIyKqFNbJD/xlSIctOFKfjQ363wBdgyOQzT/JKxpmiNxesha5ZVixtZ3UgSLmpADyDMBuPoiQ0iygJniTBIYV6gFYj39Bi2qOGiBXBErW2BCG1MMS5Y6TGVYay8XDb9BDKv0d+e0CMhceRPypU5+sSYUMY4Pbf1izOdEgair/JtYHIIACpEnMFTVcou0iZBgLYOuBB0Bo8nUj/yZ6AOgCW8t/LqIHyoVSfYch3Y53PQAmda78m5BPQCERoKTZ/hZa5rsMK+7w3iAUw6cbEcBwAah396W9Ja6jhcHqfYb0m8RnbXlYLW+38BEQ5stHFjzJJdQHDxnGHoDIOnIddpD2ajAGODUi1ZjwscztFv4ijxlW7PlnsqhiooFe5c0AMOxJWyHuDQr/X4JhjPaMJHFE9FmAh4zyYch65jsiUZJjWBktFwk7n/kSgHwUhKG8J8EZChNzkgxjL2d1+xHMMy2eYRib2apQHcgyHCUJI6JKbF88w1il22kZDj+TeDCGEOfjZaW07uPE5/OUUoCmYSc6hb+IBEN3LGpMZJoG4l5BGEobIcJK78L/f8xwEwidU/bGH/LJKAhDgMWP3u+9xiOGdmsrFBf+7Eo+QDQBDOV/OLyl2WmhKD3wvNfOneiCd47u5P3SLYAhIO7UaaZN2B52l2Gzczd64vGefAESnwCeN2R704R3TYGhPYnuS4rFDv0AoqcdIHoCmNn7UZyQYXVjPEqA3488b6EfABEwIOXNI2tRSkzEsOk/LCnyHQ4w+GYPkMWoAzJRDpV+0cYVMFxGjzPfhPVHJVRdRUCg/j1INpH+1KLkXCLDzUKmQmP2KrDzLLDmNkAF2KBvMhIo9QSG2kSuOsMyze+R/IvoQwhDQBUfk/j/bYGY3jJcDiRLM4ju7728vccO6IAQwFd6Y+0vggafvwybgozFLcgu/vcGIIeBF6Ai8BCyEekhQEHN/TfD0VTso918KpW52lFeSFmkKg9AWv9NZx+dLKa/a8ChfA2YsEQbwC6fC7XSqAF2OMY0/W4nvv0Vw3oImdJnsTIL5PQq8DzpSD5NSetgtCSS2If2zdBdPvDR/jx38oCSdG6OlIZINya/DqPhJVmYC8PmZ2K+UPy6rO0AYO7PuheAPaRZh/c/jxP0Hmeo+cAxkhjRrT0HbJV4r8AIwj6dt1lrCUaUMmzswUMIWVOzPYUsoQlrxYj1AugoAvqgzyQkjbAz0jrgSbw6i31FlXPBK4BbaEGzPngcUPm8fWa7gl+UcD7lk/Bpd54h4EMlEJsfO6crGiV6CYcIFI4Rc70PqP7SrwnB5ywBxVcKiwnJMotBRDqmURCkWehN7TgCoKXmjWo/lkKAGBkBSKTBPwnodnOAWh9jOe1QOa1+pl1F7LDTYW3YuQ2iMmrQg507xoT1YHqLlJNeuLhVgdNGjBacYMUFNOtQYH5Y1RukueYC68zuNA5AUUBKZyy/gKtxrqN72xSDNHSWQbT70HOBwBboM2BuzRs9N8O0zfyouhcx+mDJpCX0dJixUmIIqM+cgUK237VATaMSh6v8IfQQCrYUJ/BBj8jFFPn4rRGg3fkHesQPEe/BM0RNSL/XL8DfE/WYa+FOwSeBMTq3wwzho6aR8mgMSC/05ct2XGDegfcK6Fs+msxWmOML7H++hqYwc9Y48ZRXrQ9wSTEacHXf6CscQeWRjRLAR4Ep9Ih3I9veSfK8E0ZowstG1YPKGVulQ8BngA0GBUGr88ZvB0SiPmGd/Mv/K9kZA5Zk+wOwwWBA4dnFaAx7+v3DQARF47OqH02VLq3B5D0NQ8VRZvr2coDF1VoGshKlFRMTod3wImKQbOo1UCvdCPNAzZGOdf/yOySd++GJzdj7ZoCJbqHtoPf9P7b2qXjnCfCYxS2aqqfPMZp1v+1w43049mcROV+5ipxB0F+3fxyRed9RDUmUooprpBiQrOPw+nxAY1TTNG+z2cw9Tatfz+Br+pH6ULr0I5M99QPodAZUq3k/f9KoDY+gk4l/Carbwm8oODZXJA0Ujtsie9V437eOqa4VPB/7Tofkkos8dOTMOtPNzVI2134YmSmnX6p7pNdop57BSc0CQqdDa7pcDtfL8cdqEPsxAiMCgRlkctlFVoOgiW6cVallZjCdlSKrcdDgaTHPAoIdjL0DQNvOM6F/ZjfuGpr6egrUh5glIIthyZkjozHJZ4CnYuUPc5clwUwKEtmCnDK+4cKOsruxOQtgPfPbSeuvdf9DqqGlArzIVUgcCFq1l4Lq0OQcYO3yuX3t41VuudAHOV2fmzTKqwjgTG8n+QUXPj01B2BgfxcM4LmbORDM4zarH9TCwinmuoIV2tpVrBOO8zCEv9EoVFCxk/MKUtQUk8SZEEwxuhuA0f1xFjlCz3sPfqOV0V0/QBiDVDUYCOxxEeHipbz8HIrdp94dT4FRkPdNwL/hzZ7rwRE9dyvxF/Wn3mlpnjIPeB+jOkHPWkb81C14heaTzIa+zTSrBoHbV6q8A4E+M8yLQmFvFAYhw2AiP7vMthL6UZ5OHEFBbtGuNJp+qhrnXaDTMt+74uVQbUe5cMQG+sjzongQ1gM9a44YRa1iTEQy6stdtirHIK2UfTKZYzR2oIPJhSAIrd5fYQP+RTfcprms8QxsosHr7L8/qG6m6ZpHqHqxguVzgwgYbG29QKrSiokRi6dXsIGXQG0SHO/cCCiipyNn0CrQP4Nhs/YjBJDXeO+RcCLsnXpJVGvz6YlezKnfvcAZ824iHKy1NPc0FofmxA8GkUPbn35fVR0z02NqurMIO/3hv0nuG9q8ux5/BJ+LI770RCFze9odetOvYbv5+npFDlV6WbV2hVp9dHvNc4kSJUqUKFGiRIkSJUqUKFGiRIkS/zL+A/GuECMw+2mpAAAAAElFTkSuQmCC";

// Kino dibuja como mucho 5 pestañas en la barra (contract.scaffold.maxNavItems), así que la IA vive en el menú «más»
// («Playlist con IA») y su pestaña sigue existiendo: solo deja de ocupar un hueco fijo en la barra.
const NAV_ITEMS = [
  { key: "trending", icon: "home", label: "Explorar", labelEn: "Explore" },
  { key: "search", icon: "search", label: "Buscar", labelEn: "Search" },
  { key: "recap", icon: "calendar", label: "Recap", labelEn: "Recap" },
  { key: "library", icon: "music", label: "Biblioteca", labelEn: "Library" },
  { key: "account", icon: "settings", label: "Ajustes", labelEn: "Settings" }
];

// Título del AppBar en cada pestaña.
const TAB_TITLES = {
  trending: { title: "YouTube Music", titleEn: "YouTube Music" },
  search: { title: "Buscar", titleEn: "Search" },
  recap: { title: "Tu Recap", titleEn: "Your Recap" },
  ai: { title: "Playlist con IA", titleEn: "AI Playlist" },
  library: { title: "Mi Música", titleEn: "My Music" },
  account: { title: "Ajustes", titleEn: "Settings" }
};

// Secciones del carrusel de Explorar (las pestañas del AppBar, no confundir con las de abajo).
const TREND_SECTIONS = [
  { value: "inicio", label: "Para ti", labelEn: "For you" },
  { value: "explorar", label: "Explorar", labelEn: "Explore" },
  { value: "tendencias", label: "Tendencias", labelEn: "Charts" }
];

const isNavTab = (t) => NAV_ITEMS.some((n) => n.key === t);
const isTrendSection = (t) => TREND_SECTIONS.some((n) => n.value === t);

// Las filas que devuelve una capacidad, como carruseles: título y hasta 15 elementos, sin repetir
// títulos. Es lo que se guarda en el estado, así que los elementos van sin `id` (screen() lo
// devuelve al dibujar) y el tope mantiene el estado por debajo del límite de Kino.
function railsFromRows(rows) {
  const out = [];
  const seen = new Set();
  for (const r of rows || []) {
    if (!r || !r.items || !r.items.length) continue;
    const title = r.title || "Música destacada";
    if (seen.has(title)) continue;
    seen.add(title);
    out.push({ title, items: slimItems(r.items, 15) });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// ESTADO LIGERO · Kino rechaza un estado de más de 65536 bytes (contract.maxStateBytes) y se
// conserva el anterior: la pantalla nunca se vuelve a dibujar y por eso ni Inicio ni Biblioteca
// cargaban con sesión. Tres reglas, aquí, para que eso no pueda volver a pasar:
//   1) cada elemento se guarda UNA sola vez (los carruseles no se duplican en `rails`);
//   2) se guarda sin `id` (ref ya lo contiene) y screen() se lo devuelve al dibujar;
//   3) fitState mide antes de responder y recorta si hace falta, siempre por debajo del límite.
// ---------------------------------------------------------------------------------------------

const STATE_BUDGET = 60000; // ~5 KB de holgura bajo los 65536 de Kino
const ITEM_ID_RE = /^[A-Za-z0-9._~-]{1,128}$/;

// El id que Kino exige en cada elemento, derivado del ref (que es donde ya está).
function itemIdOf(it) {
  const meta = parseItemType(it.ref, it.badges);
  let id = meta.type + "." + meta.idPart;
  if (!ITEM_ID_RE.test(id)) id = id.replace(/[^A-Za-z0-9._~-]/g, "").slice(0, 128);
  if (!ITEM_ID_RE.test(id)) id = "x." + kino.crypto.hash("md5", String(it.ref || "")).slice(0, 24);
  return id;
}

// Lo que se guarda: el mismo elemento sin `id` (unos 42 bytes menos por elemento).
function slimItem(it) {
  if (!it || typeof it !== "object" || !it.id) return it;
  const out = {};
  for (const k of Object.keys(it)) if (k !== "id") out[k] = it[k];
  return out;
}

function slimItems(list, max) {
  if (!Array.isArray(list)) return [];
  const src = max && list.length > max ? list.slice(0, max) : list;
  return src.map(slimItem);
}

// La biblioteca, con su tope por fila: la interfaz muestra 25 listas, 30 álbumes y 40 canciones.
const LIB_ROW_CAPS = { "yt-liked": 40, "yt-lists": 45, "yt-history": 20 };
function slimLibRows(rows) {
  const out = [];
  for (const r of rows || []) {
    if (!r || !Array.isArray(r.items) || !r.items.length) continue;
    out.push(Object.assign({}, r, { items: slimItems(r.items, LIB_ROW_CAPS[r.id] || 30) }));
  }
  return out;
}

// De vuelta, al dibujar: screen() es el único que pinta, así que basta con pasarlo por aquí.
function hydrateItems(list) {
  if (!Array.isArray(list) || !list.length) return list;
  let changed = false;
  const out = list.map((it) => {
    if (!it || typeof it !== "object" || it.id || !it.ref) return it;
    changed = true;
    return Object.assign({}, it, { id: itemIdOf(it) });
  });
  return changed ? out : list;
}

function hydrateRows(rows) {
  if (!Array.isArray(rows) || !rows.length) return rows;
  let changed = false;
  const out = rows.map((r) => {
    if (!r || !Array.isArray(r.items)) return r;
    const items = hydrateItems(r.items);
    if (items === r.items) return r;
    changed = true;
    return Object.assign({}, r, { items });
  });
  return changed ? out : rows;
}

function hydrateState(state) {
  const s = Object.assign({}, state || {});
  if (s.sections && typeof s.sections === "object") {
    const sec = {};
    let changed = false;
    for (const k of Object.keys(s.sections)) {
      const rows = hydrateRows(s.sections[k]);
      if (rows !== s.sections[k]) changed = true;
      sec[k] = rows;
    }
    if (changed) s.sections = sec;
  }
  if (Array.isArray(s.libRows)) s.libRows = hydrateRows(s.libRows);
  if (Array.isArray(s.rails)) s.rails = hydrateRows(s.rails); // estados guardados en 0.6.10 o antes
  if (Array.isArray(s.libraryItems)) s.libraryItems = hydrateItems(s.libraryItems);
  if (Array.isArray(s.recapTracks)) s.recapTracks = hydrateItems(s.recapTracks);
  if (Array.isArray(s.searchResults)) s.searchResults = hydrateItems(s.searchResults);
  if (Array.isArray(s.aiTracks)) s.aiTracks = hydrateItems(s.aiTracks);
  if (Array.isArray(s.genres)) s.genres = hydrateItems(s.genres);
  return s;
}

// Bytes del estado como los cuenta Kino (UTF-8): un carácter no ASCII pesa 2 de más, por eso se
// sobrecuenta y el recorte siempre queda del lado seguro.
function stateBytes(s) {
  const t = JSON.stringify(s) || "";
  let extra = 0;
  for (let i = 0; i < t.length; i++) if (t.charCodeAt(i) > 127) extra += 2;
  return t.length + extra;
}

// El tope, antes de responder. Recorta por orden de lo menos importante y nunca toca la sección
// activa: si algo se pasa, Kino lo rechazaría y la pantalla se quedaría congelada para siempre.
function fitState(s) {
  if (!s || typeof s !== "object") return s;
  // 0.6.10 guardaba los mismos carruseles en `rails` y en `sections`, y el primer elemento en
  // `heroItem`: fuera, siempre (con `null` Kino borra la clave del estado).
  if (s.rails !== undefined) s.rails = null;
  if (s.heroItem !== undefined) s.heroItem = null;
  const heavy = !!(s.sections || s.libRows || s.libraryItems || s.searchResults);
  if (!heavy || stateBytes(s) <= STATE_BUDGET) return s;
  const active = isTrendSection(s.trendSection) ? s.trendSection : "inicio";
  const trim = (fn) => {
    fn();
    return stateBytes(s) <= STATE_BUDGET;
  };
  const rowsOf = (rows, n) => (Array.isArray(rows) ? rows.map((r) => (r && Array.isArray(r.items) && r.items.length > n ? Object.assign({}, r, { items: r.items.slice(0, n) }) : r)) : rows);
  if (Array.isArray(s.recapTracks) && s.recapTracks.length > 30 && trim(() => { s.recapTracks = s.recapTracks.slice(0, 30); })) return s;
  if (Array.isArray(s.searchResults) && s.searchResults.length > 10 && trim(() => { s.searchResults = s.searchResults.slice(0, 10); })) return s;
  if (Array.isArray(s.searchResults) && s.searchResults.length && trim(() => { s.searchResults = []; s.searched = false; })) return s;
  if (s.libRows && trim(() => { s.libRows = rowsOf(s.libRows, 30); })) return s;
  if (Array.isArray(s.libraryItems) && s.libraryItems.length > 60 && trim(() => { s.libraryItems = s.libraryItems.slice(0, 60); })) return s;
  if (s.sections && trim(() => { const o = {}; for (const k of Object.keys(s.sections)) o[k] = rowsOf(s.sections[k], 10); s.sections = o; })) return s;
  if (s.sections && Object.keys(s.sections).length > 1 && Array.isArray(s.sections[active]) && s.sections[active].length && trim(() => { const o = {}; o[active] = s.sections[active]; s.sections = o; })) return s;
  if (Array.isArray(s.genres) && s.genres.length > 16 && trim(() => { s.genres = s.genres.slice(0, 16); })) return s;
  if (s.libRows && s.sections && trim(() => { s.libRows = rowsOf(s.libRows, 15); const o = {}; for (const k of Object.keys(s.sections)) o[k] = rowsOf(s.sections[k], 8); s.sections = o; })) return s;
  // Último recurso: una sección con sus carruseles y la biblioteca, lo mínimo con lo que se usa. Con
  // esto el estado baja de 40 KB pase lo que pase, y Kino siempre acepta la respuesta.
  if (s.sections) {
    const keys = Object.keys(s.sections);
    const keep = Array.isArray(s.sections[active]) && s.sections[active].length
      ? active
      : (keys.find((k) => Array.isArray(s.sections[k]) && s.sections[k].length) || active);
    const o = {};
    o[keep] = rowsOf(s.sections[keep] || [], 8).slice(0, 8);
    s.sections = o;
    if (keep !== active) s.trendSection = keep;
  }
  if (s.libRows) s.libRows = rowsOf(s.libRows, 10).slice(0, 3);
  if (Array.isArray(s.libraryItems)) s.libraryItems = s.libraryItems.slice(0, 30);
  if (Array.isArray(s.genres)) s.genres = s.genres.slice(0, 12);
  if (Array.isArray(s.searchResults)) s.searchResults = [];
  const after = stateBytes(s);
  if (after > STATE_BUDGET) kino.log("ytmusic: estado recortado sigue en", after, "bytes (límite", STATE_BUDGET + ")");
  return s;
}

// -- Lo que muestra cada sitio, derivado del estado (sin duplicar nada) --------------------------
function libRowsOf(s) {
  return s && Array.isArray(s.libRows) ? s.libRows : [];
}

// La biblioteca completa: sus filas y, en los estados guardados hasta 0.6.10, la lista plana.
function libItemsOf(s) {
  const rows = libRowsOf(s);
  if (rows.length) {
    const out = [];
    for (const r of rows) {
      for (const it of r.items || []) {
        if (it && it.ref && !out.some((x) => x.ref === it.ref)) out.push(it);
      }
    }
    return out;
  }
  return s && Array.isArray(s.libraryItems) ? s.libraryItems : [];
}

const libCount = (s) => libItemsOf(s).length;

// ---------------------------------------------------------------------------------------------
// RECAP · Lo que escuchaste, tal como YouTube Music lo publica en tu biblioteca
// ---------------------------------------------------------------------------------------------
// YouTube Music guarda el Recap de cada temporada como una lista privada de la biblioteca
// (p. ej. «Recap: Mar - Mayo del 2026»). La página /recap solo abre en la app: en la web contesta
// «Actualiza YouTube Music». Esas listas, en cambio, sí se leen con la sesión, y de ellas salen la
// portada, las canciones (en orden de lo más escuchado) y los artistas. Ninguna cifra se inventa:
// canciones, artistas y minutos se cuentan sobre lo que la lista trae de verdad.
const RECAP_TITLE_RE = /^recap\b/i;

// Las listas de Recap de la biblioteca, en el orden en que YouTube Music las devuelve (la más nueva primero).
async function recapList() {
  const data = await yt("browse", { browseId: "FEmusic_liked_playlists" }, { timeoutMs: 12000 });
  const out = [];
  const seen = new Set();
  for (const it of collectItems(data)) {
    if (it.type !== "browse") continue;
    const title = String(it.title || "").trim();
    if (!RECAP_TITLE_RE.test(title)) continue;
    const ref = "b:" + it.id;
    if (seen.has(ref)) continue;
    seen.add(ref);
    out.push({ id: it.id, ref, title: title.slice(0, 120), poster: it.poster || "" });
    if (out.length >= 6) break;
  }
  return out;
}

// Las canciones de un Recap, en el orden en que vienen (de la más escuchada a la menos). Una lista larga
// llega en varias páginas: se leen las que quepan en el tiempo (antes solo se leía la primera y faltaban canciones).
async function recapTracksOf(ref, deadline) {
  const p = parseRef(ref);
  if (!p || p.type !== "b") throw new Error("Recap no válido");
  let data = await yt("browse", { browseId: p.id }, { timeoutMs: 12000 });
  const tracks = [];
  const seen = new Set();
  for (let page = 0; page < 4; page++) {
    const shelf = shelfOf(data);
    for (const x of collectItems(shelf)) {
      if (x.type !== "track" || !keep(x) || seen.has(x.id)) continue;
      seen.add(x.id);
      tracks.push(x);
      if (tracks.length >= 100) break;
    }
    const next = nextToken(shelf, data);
    if (!next || tracks.length >= 100 || page === 3) break;
    if (deadline && Date.now() + 6000 > deadline) break;
    data = await ytCont("browse", next, { timeoutMs: 8000 });
  }
  return tracks;
}

// La lista del Recap guardada: la cola la usa para seguir con las canciones siguientes en orden.
// Se renueva al cargar el Recap y caduca a las 12 horas.
const RECAP_QUEUE_KEY = "recapQueue";
function recapQueueSave(tracks) {
  try {
    const list = (tracks || [])
      .filter((t) => t && /^t:/.test(String(t.ref || "")))
      .slice(0, 100)
      .map((t) => ({ ref: t.ref, title: String(t.title || "").slice(0, 200), artist: String(t.artist || "").slice(0, 200) }));
    // kino.storage guarda texto: el valor va como JSON.
    if (list.length) kino.storage.set(RECAP_QUEUE_KEY, JSON.stringify({ at: Date.now(), tracks: list }), { ttlMs: 12 * 3600 * 1000 });
    else kino.storage.remove(RECAP_QUEUE_KEY);
  } catch (e) {}
}
function recapQueueOf() {
  try {
    const raw = kino.storage.get(RECAP_QUEUE_KEY);
    const saved = typeof raw === "string" ? JSON.parse(raw) : null;
    const list = saved && Array.isArray(saved.tracks) ? saved.tracks : [];
    if (!list.length || Date.now() - Number(saved.at || 0) > 12 * 3600 * 1000) return [];
    return list
      .map((t) => Object.assign({}, t, { id: (parseRef(t.ref) || {}).id || "" }))
      .filter((t) => t.id);
  } catch (e) {
    return [];
  }
}

// Canciones, artistas distintos, minutos y los artistas que más suenan, contados sobre la lista.
function recapStats(tracks) {
  const artists = new Map();
  let minutes = 0;
  for (const t of tracks) {
    minutes += t.minutes || 0;
    const parts = String(t.artist || "").split(/\s*(?:,|&|\/|\by\b)\s*/i);
    for (const raw of parts) {
      const name = raw.trim();
      if (!name) continue;
      artists.set(name, (artists.get(name) || 0) + 1);
    }
  }
  const top = Array.from(artists.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map((e) => e[0]);
  return { count: tracks.length, artists: artists.size, minutes, top };
}

// El resumen del destacado, en los dos idiomas (sin palabras raras: cifras y nombres).
function recapSummary(stats, en) {
  const parts = [];
  if (stats.count) parts.push(stats.count + (en ? (stats.count === 1 ? " song" : " songs") : (stats.count === 1 ? " canción" : " canciones")));
  if (stats.minutes) {
    const h = Math.floor(stats.minutes / 60);
    const m = stats.minutes % 60;
    if (h) parts.push(en ? h + " h" + (m ? " " + m + " min" : "") : h + " h" + (m ? " " + m + " min" : ""));
    else parts.push(m + " min");
  }
  if (stats.top.length) parts.push((en ? "with " : "con ") + stats.top.join(", "));
  return parts.join(" · ").slice(0, 300);
}

// ¿Hay que cargar el Recap? Solo mientras el propio carga: al terminar (aunque no haya Recap) se apaga.
const recapPending = (s) => !!savedCookie() && !!s.recapLoading;

// Entrar en la pestaña: se dibuja ya y la carga corre en el temporizador de fondo.
function enterRecap(s, force) {
  if (!savedCookie()) {
    s.recapLoading = false;
    s.recapLoaded = true;
    s.recapError = "";
    return;
  }
  const hasContent = !!(s.recapInfo && Array.isArray(s.recapTracks) && s.recapTracks.length);
  s.recapLoading = !!force || !s.recapLoaded || !!s.recapError || !hasContent;
}

// Una vuelta completa: lista de Recaps y el elegido. Nunca lanza (el temporizador se apaga a los tres fallos).
async function recapTick(s) {
  s.recapLoading = true;
  s.recapError = "";
  try {
    let list = Array.isArray(s.recaps) ? s.recaps : [];
    if (!list.length) list = await recapList();
    s.recaps = list.slice(0, 6);
    if (!s.recaps.length) {
      s.recapTracks = [];
      s.recapInfo = null;
      s.recapLoaded = true;
      s.recapLoading = false;
      return null;
    }
    const sel = s.recaps.find((r) => r.ref === s.recapSel) || s.recaps[0];
    s.recapSel = sel.ref;
    const tracks = await recapTracksOf(sel.ref, Date.now() + 20000);
    const stats = recapStats(tracks);
    s.recapTracks = slimItems(tracks.map(toItem), 40);
    // El orden completo (no el recortado) es el que sigue la cola al acabar una canción del Recap.
    recapQueueSave(tracks.map(toItem));
    s.recapInfo = {
      title: sel.title,
      poster: sel.poster || "",
      ref: sel.ref,
      id: sel.id,
      count: stats.count,
      artists: stats.artists,
      minutes: stats.minutes,
      top: stats.top,
      summary: recapSummary(stats, false),
      summaryEn: recapSummary(stats, true)
    };
    s.recapLoaded = true;
    s.recapLoading = false;
    kino.log("ytmusic recap: tracks", stats.count, "artists", stats.artists);
    return null;
  } catch (e) {
    kino.log("ytmusic recap failed:", e && e.message ? e.message : e);
    s.recapError = "No se pudo cargar tu Recap";
    s.recapLoaded = true;
    s.recapLoading = false;
    return s.recapInfo ? "No se pudo actualizar tu Recap" : "No se pudo cargar tu Recap";
  }
}

// Los carruseles de la sección activa de Explorar; en «Para ti» van los de biblioteca delante
// (que es como los ordena home()).
function trendRails(s) {
  const sectionId = isTrendSection(s.trendSection) ? s.trendSection : "inicio";
  const own = s && s.sections && Array.isArray(s.sections[sectionId]) ? s.sections[sectionId] : [];
  if (sectionId !== "inicio") return own;
  const lib = libRowsOf(s);
  if (!lib.length) return own;
  const titles = new Set();
  for (const r of lib) if (r && r.title) titles.add(r.title);
  return lib.concat(own.filter((r) => r && !titles.has(r.title)));
}

const homeHasContent = (s) => trendRails(s).length > 0;

// ¿Queda algo por cargar? Se decide con los datos, no con banderas: así el temporizador vuelve a
// arrancar aunque el plugin se recargue y el estado se quede como estaba.
const bootPending = (s) => !!s.bootLoading || !s.trendingLoaded;
const libPending = (s) => !!savedCookie() && (!s.libraryLoaded || !!s.libraryLoading);

// Entrar en la pestaña Biblioteca: cambia al instante y solo se (re)sincroniza si no había nada o si
// la última vez falló, para no gastar red (ni un aviso de «sincronizada») en cada visita.
// `force` es para el botón «Sincronizar» / «Reintentar» (switch_screen_tab_library), que sí pide
// la biblioteca otra vez aunque la última sincronización haya salido bien.
function enterLibrary(s, force) {
  if (!savedCookie()) {
    s.libraryLoading = false;
    s.libraryLoaded = true;
    s.libraryError = "";
    return;
  }
  s.libraryLoading = force || !s.libraryLoaded || !!s.libraryError;
}

// El cuerpo de cada pestaña: un scroll vertical con una columna dentro (Kino le da la altura).
function scrollCol(key, children) {
  return {
    type: "SingleChildScrollView",
    key,
    children: [{ type: "Column", key: key + "_col", gap: 16, padding: 12, children }]
  };
}

// Fila de chips desplazable en horizontal (filtros, ideas rápidas).
function chipsRow(key, value, onChange, options) {
  return {
    type: "SingleChildScrollView",
    key: key + "_scroll",
    direction: "horizontal",
    children: [{ type: "Chips", key, value, onChange, options }]
  };
}

// Encabezado de una sección del cuerpo.
function sectionHead(key, text, textEn) {
  return { type: "Text", key, text, textEn, style: "h4", bold: true };
}

// Lista de elementos como columna de ListTiles: nunca un ListView dentro de un scroll (no tendría altura).
function tileColumn(key, items, prefix, max) {
  return {
    type: "Column",
    key,
    gap: 4,
    children: items.slice(0, max || 20).map((it, i) => renderMusicTile(it, i, prefix))
  };
}

// Una fila del top del Recap: el puesto, la canción y su artista; un toque la reproduce.
function recapTile(item, idx) {
  const title = String(item.title || "").slice(0, 160);
  const ref = { ref: item.ref, kind: "music", id: item.id, title };
  return {
    type: "ListTile",
    key: "recap_track_" + idx,
    title,
    subtitle: (item.artist || "YouTube Music") + (idx === 0 ? " · Tu nº 1" : ""),
    leading: {
      type: "CircleAvatar",
      key: "recap_rank_" + idx,
      radius: 18,
      text: String(idx + 1),
      backgroundColor: idx === 0 ? "primaryContainer" : "surface"
    },
    trailing: { type: "Icon", key: "recap_play_" + idx, name: "play" },
    onTap: { go: { play: ref } },
    onLongPress: { go: { title: ref } }
  };
}

// Las cifras del Recap en tarjetas iguales (la rejilla reparte el ancho entre las tres).
function recapStatsGrid(info) {
  const rows = [
    { key: "songs", value: String(info.count), label: "canciones", labelEn: "songs" },
    { key: "artists", value: String(info.artists), label: "artistas", labelEn: "artists" },
    {
      key: "minutes",
      value: info.minutes >= 60 ? Math.round(info.minutes / 60) + " h" : String(info.minutes),
      label: "de música",
      labelEn: "of music"
    }
  ];
  return {
    type: "grid",
    key: "recap_stats",
    columns: 3,
    gap: 8,
    children: rows.map((r) => ({
      type: "Card",
      key: "recap_stat_" + r.key,
      variant: "filled",
      padding: 12,
      children: [{
        type: "Column",
        key: "recap_stat_col_" + r.key,
        gap: 4,
        crossAxisAlignment: "center",
        children: [
          { type: "Text", key: "recap_stat_v_" + r.key, text: r.value, style: "h3", bold: true },
          { type: "Text", key: "recap_stat_l_" + r.key, text: r.label, textEn: r.labelEn, style: "caption", color: "muted" }
        ]
      }]
    }))
  };
}

// Destacado: tarjeta grande con portada y su acción principal (reproducir o abrir).
function editorialHeader() {
  return { type: "Row", key: "ytm_editorial", gap: 12, padding: { top: 8, bottom: 4, start: 4, end: 4 }, crossAxisAlignment: "center", children: [{ type: "Image", key: "ytm_editorial_logo", url: YTM_LOGO, w: 40, h: 40, aspect: "1:1", fit: "contain", alt: "YT Music" }, { type: "Column", key: "ytm_editorial_copy", gap: 2, children: [{ type: "Text", key: "ytm_editorial_kicker", text: "TU MÚSICA", style: "label", color: "muted", bold: true }, { type: "Text", key: "ytm_editorial_title", text: "Escucha algo que te mueva", style: "h3", bold: true }] }] };
}

function heroCardFor(item, key) {
  const meta = parseItemType(item.ref, item.badges);
  const rawId = item.id || (meta.type + "." + meta.idPart);
  const itemId = /^[A-Za-z0-9._~-]{1,128}$/.test(rawId) ? rawId : (meta.type + "." + key);
  const title = String(item.title || "YouTube Music").slice(0, 160);
  const ref = { ref: item.ref, kind: "music", id: itemId, title };
  const isTrack = meta.isTrack;
  const kind = meta.isArtist ? "Artista" : meta.isAlbum ? "Álbum o lista" : "Canción";
  const text = [item.artist, kind].filter(Boolean).join(" · ").slice(0, 240);

  const buttons = [{
    type: "ElevatedButton",
    key: key + "_primary",
    labelText: isTrack ? "Reproducir" : "Abrir",
    labelTextEn: isTrack ? "Play" : "Open",
    icon: isTrack ? "play" : "arrow_forward",
    onPressed: isTrack ? { go: { play: ref } } : { go: { title: ref } }
  }];
  if (isTrack) {
    buttons.push({
      type: "TextButton",
      key: key + "_secondary",
      labelText: "Ver ficha",
      labelTextEn: "Details",
      icon: "info",
      onPressed: { go: { title: ref } }
    });
  }

  return { type: "heroCard", key, title, text, image: item.poster || "", buttons };
}

// Los géneros y estados de ánimo como botones que abren su «Ver más».
function genresRow(genres) {
  return {
    type: "SingleChildScrollView",
    key: "genres_scroll",
    direction: "horizontal",
    children: [{
      type: "Row",
      key: "genres_row",
      gap: 8,
      children: genres.slice(0, 16).map((g, i) => ({
        type: "Button",
        key: "genre_" + i,
        variant: "secondary",
        icon: "music",
        labelText: g.title,
        onPressed: { go: { browse: { ref: g.ref, title: g.title, titleEn: g.title } } }
      }))
    }]
  };
}

// El menú de atajos que abre el botón «más» del AppBar: el único pop-up de la pantalla.
function overflowMenu() {
  return {
    type: "PopupMenuButton",
    key: "ytm_overflow",
    title: "Ir a",
    titleEn: "Go to",
    items: [
      { label: "Recargar", labelEn: "Refresh", icon: "refresh", onTap: "refresh_screen" },
      { label: "Novedades", labelEn: "What's new", icon: "info", onTap: "show_whats_new" },
      { label: "Buscar", labelEn: "Search", icon: "search", onTap: "open_search" },
      { label: "Tu Recap", labelEn: "Your Recap", icon: "calendar", onTap: "switch_screen_tab", arg: "recap" },
      { label: "Playlist con IA", labelEn: "AI Playlist", icon: "magic", onTap: "switch_screen_tab", arg: "ai" },
      { label: "Mi Música", labelEn: "My Music", icon: "music", onTap: "switch_screen_tab", arg: "library" },
      { label: "Ajustes", labelEn: "Settings", icon: "settings", onTap: "switch_screen_tab", arg: "account" }
    ]
  };
}

// Las novedades de la versión actual: el aviso (arriba) y el detalle en un accordion abierto. Se ocultan solas cuando la
// persona ya las vio en ESTA versión, pero nunca desaparecen del todo: el menú «más» y Ajustes tienen «Novedades», que
// las vuelve a mostrar (whatsNewOpen) aunque ya estén descartadas. Las claves llevan la versión para que una actualización
// nueva no herede el «oculto» de la vieja.
function whatsNewDismissed() {
  try {
    return kino.storage.get(WHATS_NEW_KEY) === VERSION;
  } catch (e) {
    return false;
  }
}

function whatsNewKey(part) {
  return part + "_" + String(VERSION).replace(/[^A-Za-z0-9]+/g, "_");
}

function whatsNewNodes(s) {
  const forced = !!(s && s.whatsNewOpen === true);
  if (!forced && whatsNewDismissed()) return [];
  const bannerKey = whatsNewKey("whats_new");
  const listKey = whatsNewKey("whats_new_list");
  return [
    {
      type: "MaterialBanner",
      key: bannerKey,
      role: "info",
      title: "Novedades de la " + VERSION,
      titleEn: "What's new in " + VERSION,
      text: "Acabamos de actualizar el plugin: aquí está lo que ha cambiado.",
      textEn: "We just updated the plugin: here is what changed.",
      action: { label: "Entendido", labelEn: "Got it", onTap: "whats_new_dismiss" }
    },
    {
      type: "ExpansionTile",
      key: listKey,
      items: [{
        key: listKey + "_item",
        title: "Qué ha cambiado en la " + VERSION,
        titleEn: "What changed in " + VERSION,
        open: true,
        children: CHANGELOG.map((line, i) => ({
          type: "Text",
          key: whatsNewKey("whats_new_line") + "_" + i,
          text: "• " + line.es,
          textEn: "• " + line.en
        }))
      }]
    }
  ];
}

export async function screen({ state, route, device, size, lang, installed }) {
  lastInstalled = installed || {};
  // El estado llega sin `id` en los elementos (se ahorra ~42 bytes por uno); aquí se lo devolvemos,
  // una sola vez, para que todo lo que se pinta por debajo tenga el id que Kino exige.
  const s = hydrateState(state);
  const tab = isNavTab(s.tab) ? s.tab : "trending";
  const hasSess = sessionActive(s);
  const sessionBad = hasSess && s.accountIssue && s.accountIssue !== "account_ok" && s.accountIssue !== "checking";
  const sessionChecking = hasSess && s.accountIssue === "checking";

  let bodyNode = null;
  let fab = null;

  // --------------------------------------------------------------- 1 · Explorar (con secciones)
  if (tab === "trending") {
    const sectionId = isTrendSection(s.trendSection) ? s.trendSection : "inicio";
    const sectionLoading = s.sectionLoading === sectionId;
    const rails = trendRails(s);
    const filter = s.trendFilter || "all";
    const children = [];

    // El Inicio se cargó con otra cuenta (vinculada o cerrada): ofrecemos cargarlo otra vez.
    if (s.trendingLoaded && s.railsAuth !== hasSess) {
      children.push({
        type: "MaterialBanner",
        key: "banner_reload_home",
        role: hasSess ? "success" : "info",
        title: hasSess ? "Cuenta vinculada" : "Sesión cerrada",
        titleEn: hasSess ? "Account linked" : "Signed out",
        text: hasSess ? "Carga tu Inicio para ver tu música guardada." : "Vuelve al Inicio general de YouTube Music.",
        textEn: hasSess ? "Load your Home to see your saved music." : "Back to the general YouTube Music Home.",
        action: {
          label: hasSess ? "Cargar mi Inicio" : "Actualizar",
          labelEn: hasSess ? "Load my Home" : "Refresh",
          onTap: "refresh_screen"
        }
      });
    }

    if (sectionLoading || !s.trendingLoaded) {
      // El primer dibujo llega ya de open (que ya no espera a la red): esto se ve mientras bg_load_tick trae las filas.
      children.push({
        type: "Column",
        key: "trend_loading_col",
        gap: 12,
        crossAxisAlignment: "center",
        padding: { top: 24, bottom: 8 },
        children: [{
          type: "CircularProgressIndicator",
          key: "trend_loading_cpi",
          text: sectionLoading ? "Cargando esta sección..." : "Cargando tu Inicio...",
          textEn: sectionLoading ? "Loading this section..." : "Loading your Home..."
        }]
      });
      children.push({ type: "Skeleton", key: "skel_hero", shape: "card" });
      children.push({ type: "Skeleton", key: "skel_lines_a", shape: "line", lines: 4 });
      children.push({ type: "Skeleton", key: "skel_lines_b", shape: "line", lines: 6 });
    } else if (!rails.length) {
      children.push({
        type: "emptyState",
        key: "trend_empty_all",
        title: "No pudimos cargar la música",
        titleEn: "We couldn't load the music",
        text: "Comprueba tu conexión y vuelve a intentarlo.",
        textEn: "Check your connection and try again.",
        icon: "warning"
      });
      children.push({
        type: "ElevatedButton",
        key: "btn_trend_retry",
        labelText: "Reintentar",
        labelTextEn: "Retry",
        icon: "refresh",
        onPressed: "refresh_screen"
      });
    } else {
      const hero = rails[0] && rails[0].items ? rails[0].items.find((x) => x && x.ref && x.poster) : null;
      children.push(editorialHeader());
      if (hero) children.push(heroCardFor(hero, "hero_trend"));
      if (hero) children.push({ type: "ElevatedButton", key: "donate_btn", labelText: "Donar", labelTextEn: "Donate", onPressed: { ui: [{ toggle: "donate_card", prop: "hidden" }] } });
      if (hero) children.push({ type: "Card", key: "donate_card", hidden: true, title: "Donar", titleEn: "Donate", children: [
        { type: "Text", key: "donate_hint", text: "Elige método de pago", textEn: "Choose a payment method" },
        { type: "Row", key: "donate_row", wrap: true, gap: 8, children: [
          { type: "ElevatedButton", key: "donate_kofi", labelText: "Ko-fi", labelTextEn: "Ko-fi", onPressed: { go: { url: { href: "https://ko-fi.com/JuandreXter" } } } },
          { type: "ElevatedButton", key: "donate_mp", labelText: "MercadoPago", labelTextEn: "MercadoPago", onPressed: { go: { url: { href: "https://link.mercadopago.com.co/juandrexterplugins" } } } }
        ] }
      ] });

      children.push(chipsRow("trend_filter", filter, "filter_trending", [
        { value: "all", label: "Todo", labelEn: "All" },
        { value: "songs", label: "Canciones", labelEn: "Songs" },
        { value: "artists", label: "Artistas", labelEn: "Artists" },
        { value: "albums", label: "Álbumes y Listas", labelEn: "Albums & Lists" }
      ]));

      if (filter === "all") {
        if (s.genres && s.genres.length) {
          children.push(sectionHead("genres_head", "Géneros y estados de ánimo", "Moods and genres"));
          children.push(genresRow(s.genres));
        }
        rails.forEach((rail, idx) => {
          if (rail.items && rail.items.length) {
            children.push({ type: "titleRail", key: "rail_" + idx, title: rail.title, items: rail.items });
          }
        });
      } else {
        const filtered = [];
        const seen = new Set();
        for (const r of rails) {
          for (const it of r.items || []) {
            if (!it.ref || seen.has(it.ref)) continue;
            seen.add(it.ref);
            const meta = parseItemType(it.ref, it.badges);
            if (filter === "songs" && meta.isTrack) filtered.push(it);
            else if (filter === "artists" && meta.isArtist) filtered.push(it);
            else if (filter === "albums" && meta.isAlbum) filtered.push(it);
          }
        }

        if (filtered.length) {
          const label = filter === "songs" ? "Canciones destacadas"
            : filter === "artists" ? "Artistas principales" : "Álbumes y Listas";
          children.push(sectionHead("flt_head", label, label));
          if (filter === "songs") {
            children.push(tileColumn("flt_list", filtered, "flt_", 20));
          } else {
            children.push({ type: "titleGrid", key: "flt_grid", columns: 3, items: filtered.slice(0, 30) });
          }
        } else {
          children.push({
            type: "emptyState",
            key: "trend_empty",
            title: "Sin resultados en esta categoría",
            titleEn: "No items in this category",
            text: "Selecciona otra categoría arriba o vuelve a cargar la página.",
            textEn: "Pick another category above or reload the page.",
            icon: "filter_list"
          });
          children.push({
            type: "ElevatedButton",
            key: "btn_trend_refresh",
            labelText: "Actualizar",
            labelTextEn: "Refresh",
            icon: "refresh",
            onPressed: "refresh_screen"
          });
        }
      }
    }

    bodyNode = scrollCol("trend_scroll", whatsNewNodes(s).concat(children, [overflowMenu()]));
    fab = {
      type: "FloatingActionButton",
      key: "fab_search",
      icon: "search",
      labelText: "Buscar música",
      labelTextEn: "Search music",
      onPressed: "open_search"
    };

  // ------------------------------------------------------------------------ 2 · Buscar
  } else if (tab === "search") {
    const rawResults = s.searchResults || [];
    const filter = s.searchFilter || "all";
    const tracks = [];
    const others = [];
    for (const it of rawResults) (parseItemType(it.ref, it.badges).isTrack ? tracks : others).push(it);
    const artists = [];
    const albums = [];
    for (const it of others) (parseItemType(it.ref, it.badges).isArtist ? artists : albums).push(it);
    const shownTracks = filter === "artists" || filter === "albums" ? [] : tracks;
    const shownOthers = filter === "all" ? others : filter === "songs" ? [] : filter === "artists" ? artists : albums;

    const children = [];

    children.push({
      type: "Card",
      key: "search_card",
      padding: 12,
      variant: "filled",
      children: [{
        type: "TextField",
        key: "searchQuery",
        kind: "search",
        labelText: "Buscar en YouTube Music",
        labelTextEn: "Search YouTube Music",
        hintText: "Canción, artista, álbum o playlist...",
        hintTextEn: "Song, artist, album or playlist...",
        onSubmitted: SEARCH_ACTION,
        trailingIcon: "search",
        trailingLabel: "Buscar",
        trailingLabelEn: "Search",
        onTrailingTap: SEARCH_ACTION
      }]
    });

    children.push(chipsRow("search_filter", filter, "filter_search", [
      { value: "all", label: "Todo", labelEn: "All" },
      { value: "songs", label: "Canciones", labelEn: "Songs" },
      { value: "artists", label: "Artistas", labelEn: "Artists" },
      { value: "albums", label: "Álbumes", labelEn: "Albums" }
    ]));

    // Siempre presente y oculta: pulsar Buscar la muestra antes de que el plugin responda.
    children.push({
      type: "Card",
      key: "search_loading_card",
      padding: 24,
      hidden: true,
      canRequestFocus: true,
      children: [{
        type: "Column",
        key: "search_loading_col",
        gap: 8,
        crossAxisAlignment: "center",
        children: [{
          type: "CircularProgressIndicator",
          key: "search_cpi",
          text: "Buscando en YouTube Music...",
          textEn: "Searching YouTube Music..."
        }]
      }]
    });

    if (s.searching) {
      children.push({ type: "Skeleton", key: "skel_search", shape: "line", lines: 6 });
      children.push({ type: "Skeleton", key: "skel_search_block", shape: "block", height: 160 });
    } else if (rawResults.length && (shownTracks.length || shownOthers.length)) {
      const top = shownTracks[0] || shownOthers[0];
      if (filter === "all" && top && top.poster) children.push(heroCardFor(top, "sr_hero"));

      if (shownOthers.length) {
        children.push({
          type: "titleRail",
          key: "sr_rail_others",
          title: filter === "artists" ? "Artistas encontrados"
            : filter === "albums" ? "Álbumes y Listas encontrados" : "Artistas y Álbumes encontrados",
          items: shownOthers.slice(0, 20)
        });
      }

      if (shownTracks.length) {
        children.push({ type: "titleRail", key: "sr_rail_tracks", title: "Canciones destacadas", items: shownTracks.slice(0, 20) });
        children.push(sectionHead("sr_track_head", "Reproducir una canción", "Play a song"));
        children.push(tileColumn("sr_track_list", shownTracks, "sr_t_", 15));
      }
    } else if (rawResults.length) {
      children.push({
        type: "emptyState",
        key: "sr_filter_empty",
        title: "Sin resultados en este filtro",
        titleEn: "No results in this filter",
        text: "Selecciona «Todo» arriba o pulsa la flecha para cambiar la búsqueda.",
        textEn: "Pick «All» above or go back to change the search.",
        icon: "filter_list"
      });
    } else if (s.searched) {
      children.push({
        type: "emptyState",
        key: "sr_empty",
        title: "Sin resultados para «" + (s.lastQuery || "") + "»",
        titleEn: "No results",
        text: "Prueba con otra palabra o toca uno de los géneros de Explorar.",
        textEn: "Try another word or open a genre from Explore.",
        icon: "search"
      });
    } else {
      children.push(sectionHead("sr_sug_head", "Para empezar", "To get started"));
      const recRails = trendRails(s).slice(0, 2);
      if (recRails.length) {
        recRails.forEach((r, idx) => {
          if (r.items && r.items.length) {
            children.push({ type: "titleRail", key: "sr_rec_rail_" + idx, title: "Recomendado: " + r.title, items: r.items.slice(0, 15) });
          }
        });
      } else {
        children.push({
          type: "emptyState",
          key: "sr_init",
          title: "Buscador de YouTube Music",
          titleEn: "YouTube Music Search",
          text: "Escribe cualquier canción, artista o playlist y pulsa Buscar.",
          textEn: "Type any song, artist or playlist and press Search.",
          icon: "music"
        });
      }
    }

    bodyNode = scrollCol("search_scroll", whatsNewNodes(s).concat(children, [overflowMenu()]));

  // ---------------------------------------------------------------------------- 3 · Playlist IA
  } else if (tab === "ai") {
    const aiList = s.aiTracks || [];
    const children = [];

    children.push({
      type: "heroCard",
      key: "hero_ai",
      title: "Playlist Inteligente con IA",
      titleEn: "AI Smart Playlist",
      text: "Describe cualquier momento o estilo musical y la IA creará una selección real y personalizada.",
      textEn: "Describe any mood or style and the AI will build a real, personalised selection.",
      image: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1200&q=80",
      buttons: [{
        type: "TextButton",
        key: "hero_ai_scroll",
        labelText: "Ver ideas rápidas",
        labelTextEn: "See quick ideas",
        icon: "expand_more",
        onPressed: { ui: [{ focus: "ai_prompt_card" }] }
      }]
    });

    children.push({
      type: "Card",
      key: "ai_prompt_card",
      padding: 16,
      variant: "filled",
      children: [
        { type: "Text", key: "ai_t1", text: "¿Qué te apetece escuchar?", textEn: "What do you feel like hearing?", style: "h3" },
        { type: "Text", key: "ai_desc", text: "Toca una idea rápida o escribe tu propia descripción:", textEn: "Tap a quick idea or write your own description:", color: "muted" },
        {
          type: "Chips",
          key: "ai_quick_chips",
          onChange: "quick_ai_prompt",
          options: [
            { value: "Rock clásico legendario de los 70 y 80", label: "Rock Clásico", labelEn: "Classic Rock" },
            { value: "Éxitos de reggaetón y pop latino 2024", label: "Pop & Urbano", labelEn: "Pop & Urban" },
            { value: "Lo-Fi relajante y chill para estudiar concentrado", label: "Lo-Fi Chill", labelEn: "Lo-Fi Chill" },
            { value: "Música electrónica energizante para entrenar en el gym", label: "Gym & Workout", labelEn: "Gym & Workout" },
            { value: "Synthwave y retrowave de noche en la ciudad", label: "Synthwave 80s", labelEn: "Synthwave 80s" }
          ]
        },
        {
          type: "TextField",
          key: "aiPrompt",
          labelText: "Escribe tu idea temática",
          labelTextEn: "What music do you want today?",
          hintText: "Ej. Baladas acústicas melancólicas para un día lluvioso",
          hintTextEn: "E.g. 80s synthwave for driving",
          onSubmitted: "generate_ai",
          trailingIcon: "magic",
          trailingLabel: "Crear",
          trailingLabelEn: "Create",
          onTrailingTap: "generate_ai"
        },
        {
          type: "ElevatedButton",
          key: "btn_ai_exec",
          labelText: "Generar Playlist con IA",
          labelTextEn: "Generate AI Playlist",
          icon: "magic",
          onPressed: "generate_ai"
        }
      ]
    });

    if (s.aiLoading) {
      children.push({
        type: "LinearProgressIndicator",
        key: "ai_progress",
        labelText: "La IA está eligiendo tus canciones...",
        labelTextEn: "The AI is picking your songs..."
      });
      children.push({ type: "Skeleton", key: "skel_ai", shape: "line", lines: 5 });
    } else if (aiList.length) {
      children.push(sectionHead("ai_list_head", "Selección creada por la IA", "Created by the AI"));
      children.push({ type: "titleRail", key: "ai_rail_results", title: "Tu lista de hoy", items: aiList });
      children.push(tileColumn("ai_tiles", aiList, "ai_it_", 15));
    } else {
      children.push({
        type: "emptyState",
        key: "ai_init",
        title: "Tu DJ Personal con Inteligencia Artificial",
        titleEn: "Your AI Playlist Creator",
        text: "Toca una de las sugerencias rápidas de arriba o escribe cualquier descripción.",
        textEn: "Tap one of the quick ideas above or write any description.",
        icon: "magic"
      });
    }

    bodyNode = scrollCol("ai_scroll", whatsNewNodes(s).concat(children, [overflowMenu()]));
    fab = {
      type: "FloatingActionButton",
      key: "fab_ai",
      icon: "magic",
      labelText: "Generar",
      labelTextEn: "Generate",
      onPressed: "generate_ai"
    };

  // ------------------------------------------------------------------------- 4 · Recap
  } else if (tab === "recap") {
    const recapInfo = s.recapInfo || null;
    const recapTracks = s.recapTracks || [];
    const recaps = Array.isArray(s.recaps) ? s.recaps : [];
    const children = [];

    if (!hasSess) {
      children.push({
        type: "MaterialBanner",
        key: "recap_guest_banner",
        role: "info",
        title: "Tu Recap se guarda en tu cuenta",
        titleEn: "Your Recap lives in your account",
        text: "Vincula tu cuenta de YouTube Music para ver el Recap que YouTube publica en tu biblioteca.",
        textEn: "Link your YouTube Music account to see the Recap YouTube publishes in your library.",
        action: { label: "Vincular cuenta", labelEn: "Link account", onTap: "link_account" }
      });
      children.push({
        type: "emptyState",
        key: "recap_guest",
        title: "Inicia sesión para ver tu Recap",
        titleEn: "Sign in to see your Recap",
        text: "Tu Recap es privado: con la cuenta vinculada aparecen aquí las canciones que más escuchaste.",
        textEn: "Your Recap is private: with your account linked, the songs you played most show up here.",
        icon: "calendar"
      });
    } else if (recapInfo) {
      const first = recapTracks[0];
      const buttons = [];
      if (first) {
        buttons.push({
          type: "ElevatedButton",
          key: "recap_play_top",
          labelText: "Reproducir el Recap",
          labelTextEn: "Play the Recap",
          icon: "play",
          onPressed: { go: { play: { ref: first.ref, kind: "music", id: first.id, title: first.title } } }
        });
      }
      buttons.push({
        type: "TextButton",
        key: "recap_refresh_btn",
        labelText: "Actualizar",
        labelTextEn: "Refresh",
        icon: "refresh",
        onPressed: "refresh_recap"
      });

      children.push({
        type: "heroCard",
        key: "recap_hero",
        title: recapInfo.title || "Tu Recap",
        text: recapInfo.summary || "",
        textEn: recapInfo.summaryEn || "",
        image: recapInfo.poster || "",
        buttons
      });

      if (recaps.length > 1) {
        children.push(chipsRow("recap_periods", s.recapSel, "switch_recap_period", recaps.map((r) => ({
          value: r.ref,
          label: r.title.replace(RECAP_TITLE_RE, "").replace(/^[\s:·—-]+/, "").slice(0, 40) || r.title.slice(0, 40)
        }))));
      }

      if (recapInfo.count) children.push(recapStatsGrid(recapInfo));

      if (recapInfo.top && recapInfo.top.length) {
        children.push({
          type: "Card",
          key: "recap_top_artists",
          variant: "filled",
          padding: 12,
          children: [
            { type: "Text", key: "recap_top_artists_kicker", text: "TUS ARTISTAS", textEn: "YOUR ARTISTS", style: "label", color: "muted", bold: true },
            { type: "Text", key: "recap_top_artists_text", text: recapInfo.top.join(" · "), style: "h4", bold: true }
          ]
        });
      }

      if (recapTracks.length) {
        children.push(sectionHead("recap_tracks_head", "Tu top de canciones", "Your top songs"));
        children.push({
          type: "Column",
          key: "recap_tracks",
          gap: 4,
          children: recapTracks.slice(0, 30).map((t, i) => recapTile(t, i))
        });
      }

      if (s.recapLoading) {
        children.push({ type: "LinearProgressIndicator", key: "recap_progress", labelText: "Actualizando tu Recap...", labelTextEn: "Refreshing your Recap..." });
      }
    } else if (s.recapLoading || !s.recapLoaded) {
      children.push({
        type: "Column",
        key: "recap_loading_col",
        gap: 12,
        crossAxisAlignment: "center",
        padding: { top: 24, bottom: 8 },
        children: [{
          type: "CircularProgressIndicator",
          key: "recap_loading_cpi",
          text: "Buscando tu Recap...",
          textEn: "Looking for your Recap..."
        }]
      });
      children.push({ type: "Skeleton", key: "skel_recap_hero", shape: "card" });
      children.push({ type: "Skeleton", key: "skel_recap_lines", shape: "line", lines: 6 });
    } else {
      children.push({
        type: "emptyState",
        key: "recap_empty",
        title: s.recapError ? "No se pudo cargar tu Recap" : "Todavía no hay Recap",
        titleEn: s.recapError ? "We couldn't load your Recap" : "No Recap yet",
        text: s.recapError || "Cuando YouTube Music publique tu Recap aparecerá aquí, con tus canciones y artistas más escuchados. Prueba a actualizar más tarde.",
        textEn: s.recapError || "When YouTube Music publishes your Recap it will show up here, with the songs and artists you played most. Try refreshing later.",
        icon: "calendar"
      });
      children.push({
        type: "ElevatedButton",
        key: "recap_retry",
        labelText: "Actualizar",
        labelTextEn: "Refresh",
        icon: "refresh",
        onPressed: "refresh_recap"
      });
    }

    bodyNode = scrollCol("recap_scroll", whatsNewNodes(s).concat(children, [overflowMenu()]));

  // --------------------------------------------------------------------------- 5 · Mi Música
  } else if (tab === "library") {
    const rawLib = libItemsOf(s);
    const filter = s.libFilter || "all";
    const children = [];

    if (hasSess) {
      const tracks = [];
      const playlists = [];
      const albums = [];
      for (const it of rawLib) {
        const meta = parseItemType(it.ref, it.badges);
        if (meta.isTrack) tracks.push(it);
        else if (String(it.ref || "").startsWith("b:")) playlists.push(it);
        else albums.push(it);
      }

      children.push({
        type: "Card",
        key: "lib_user_card",
        padding: 8,
        variant: "filled",
        children: [{
          type: "ListTile",
          key: "lib_user_tile",
          title: s.accountName || "Mi Biblioteca Sincronizada",
          titleEn: s.accountName || "My synced library",
          subtitle: rawLib.length
            ? "Conectado a tu cuenta · " + rawLib.length + " elementos guardados"
            : "Conectado a tu cuenta oficial de YouTube Music",
          subtitleEn: rawLib.length
            ? "Connected to your account · " + rawLib.length + " saved items"
            : "Connected to your YouTube Music account",
          leading: { type: "CircleAvatar", key: "lib_avatar", radius: 32, icon: "music" },
          trailing: { type: "Icon", key: "lib_open_account", name: "arrow_forward" },
          onTap: "switch_screen_tab_account"
        }]
      });

      children.push(chipsRow("lib_filter", filter, "filter_library", [
        { value: "all", label: "Todo", labelEn: "All" },
        { value: "playlists", label: "Listas", labelEn: "Playlists" },
        { value: "albums", label: "Álbumes", labelEn: "Albums" },
        { value: "tracks", label: "Me gusta", labelEn: "Liked" }
      ]));

      // Si ya había cosas guardadas y la recarga falló, el error no puede esconderse detrás de los elementos viejos.
      if (!s.libraryLoading && s.libraryError && rawLib.length) {
        children.push({
          type: "MaterialBanner",
          key: "lib_error_banner",
          role: "error",
          title: "No se pudo actualizar tu biblioteca",
          titleEn: "Your library could not be refreshed",
          text: s.libraryError,
          textEn: "Check your session and use Sync to try again.",
          action: { label: "Reintentar", labelEn: "Retry", onTap: "switch_screen_tab_library" }
        });
      }

      // Cargando: la pestaña ya cambió (switch_screen_tab no espera) y el temporizador trae las listas en segundo
      // plano. La barra y el texto dicen «Cargando...» para que nadie crea que la pantalla se congeló. Si ya hay
      // cosas guardadas se siguen mostrando (una recarga nunca esconde lo que había).
      if (s.libraryLoading && !rawLib.length) {
        children.push({
          type: "Column",
          key: "lib_loading_col",
          gap: 12,
          crossAxisAlignment: "center",
          padding: { top: 32, bottom: 16 },
          children: [{
            type: "CircularProgressIndicator",
            key: "lib_loading_cpi",
            text: "Cargando tu biblioteca...",
            textEn: "Loading your library..."
          }]
        });
      } else if (!s.libraryLoaded && !rawLib.length) {
        children.push({ type: "Skeleton", key: "skel_lib", shape: "card" });
        children.push({ type: "Skeleton", key: "skel_lib_lines", shape: "line", lines: 6 });
      } else if (rawLib.length) {
        let shown = 0;
        if ((filter === "all" || filter === "playlists") && playlists.length) {
          shown++;
          children.push({ type: "titleRail", key: "lib_rail_playlists", title: "Tus listas de reproducción", items: playlists.slice(0, 25) });
        }
        if ((filter === "all" || filter === "albums") && albums.length) {
          shown++;
          children.push(sectionHead("lib_albums_head", "Álbumes guardados", "Saved albums"));
          children.push({ type: "titleGrid", key: "lib_grid_albums", columns: 3, items: albums.slice(0, 30) });
        }
        if ((filter === "all" || filter === "tracks") && tracks.length) {
          shown++;
          children.push(sectionHead("lib_tracks_head", "Canciones que te gustan", "Songs you like"));
          children.push({ type: "titleRail", key: "lib_rail_tracks", title: "Me gusta", items: tracks.slice(0, 25) });
          children.push(tileColumn("lib_tiles", tracks, "lib_t_", 15));
        }
        if (!shown) {
          children.push({
            type: "emptyState",
            key: "lib_filter_empty",
            title: "Nada en este filtro",
            titleEn: "Nothing in this filter",
            text: "Selecciona «Todo» arriba para ver toda tu biblioteca.",
            textEn: "Pick «All» above to see your whole library.",
            icon: "filter_list"
          });
        }
      } else {
        children.push({
          type: "emptyState",
          key: "lib_empty",
          title: s.libraryError ? "No se pudo cargar tu biblioteca" : "No se encontraron listas guardadas",
          titleEn: s.libraryError ? "We couldn't load your library" : "No saved lists found",
          text: s.libraryError || "Comprueba que las listas estén guardadas en la biblioteca de YouTube Music y actualiza para volver a sincronizar.",
          textEn: "Make sure the lists are saved in your YouTube Music library and refresh to sync again.",
          icon: s.libraryError ? "warning" : "music"
        });
      }

      fab = {
        type: "FloatingActionButton",
        key: "fab_sync",
        icon: "sync",
        labelText: "Sincronizar",
        labelTextEn: "Sync",
        onPressed: "switch_screen_tab_library"
      };
    } else {
      // Modo invitado: la guía completa en un flujo de pasos, con el formulario siempre a la vista.
      children.push({
        type: "MaterialBanner",
        key: "guest_banner",
        role: "info",
        title: "Estás en Modo Invitado",
        titleEn: "You are in guest mode",
        text: "Vincula tu cuenta de YouTube Music para acceder a tus «Me gusta», artistas seguidos y playlists personales.",
        textEn: "Link your YouTube Music account to reach your liked songs, followed artists and personal playlists.",
        action: { label: "Vincular cuenta", labelEn: "Link account", onTap: "link_account" }
      });

      children.push({
        type: "steps",
        key: "guest_steps",
        items: [
          {
            key: "step_copy",
            title: "Copia tus cookies",
            titleEn: "Copy your cookies",
            subtitle: "Desde Android o PC, en menos de un minuto",
            subtitleEn: "From Android or a PC, in under a minute",
            state: "current",
            children: [{
              type: "ExpansionTile",
              key: "guest_guide_methods",
              items: [
                {
                  key: "m_android",
                  title: "Método 1: En tu celular Android",
                  titleEn: "Method 1: On your Android phone",
                  open: true,
                  children: [
                    { type: "Text", key: "g_m1_1", text: "1. Instala Kiwi Browser desde la Google Play Store." },
                    { type: "Text", key: "g_m1_2", text: "2. En Kiwi, abre la Chrome Web Store e instala la extensión Cookie-Editor." },
                    { type: "Text", key: "g_m1_3", text: "3. Entra a music.youtube.com e inicia sesión con tu cuenta de Google." },
                    { type: "Text", key: "g_m1_4", text: "4. Toca el menú de tres puntos de Kiwi, elige Cookie-Editor, Export y Export as Header Value." },
                    { type: "Text", key: "g_m1_5", text: "5. Pega el texto en la caja de abajo y pulsa Vincular." }
                  ]
                },
                {
                  key: "m_pc",
                  title: "Método 2: Desde una PC",
                  titleEn: "Method 2: From a computer",
                  children: [
                    { type: "Text", key: "g_m2_1", text: "1. Abre music.youtube.com en Chrome o Edge con tu cuenta de Google." },
                    { type: "Text", key: "g_m2_2", text: "2. Presiona F12 (Herramientas de Desarrollador) y ve a la pestaña Red (Network)." },
                    { type: "Text", key: "g_m2_3", text: "3. Recarga la página y haz clic en cualquier petición (por ejemplo browse o next)." },
                    { type: "Text", key: "g_m2_4", text: "4. En Encabezados de solicitud, copia todo el valor que sale en «cookie»." },
                    { type: "Text", key: "g_m2_5", text: "5. Envíatelo a tu móvil por WhatsApp o Telegram y pégalo abajo." }
                  ]
                }
              ]
            }]
          },
          {
            key: "step_paste",
            title: "Pega las cookies",
            titleEn: "Paste the cookies",
            subtitle: "En el formulario de abajo, en un solo paso",
            subtitleEn: "In the form below, in one step",
            state: "pending"
          },
          {
            key: "step_enjoy",
            title: "Disfruta de tu biblioteca",
            titleEn: "Enjoy your library",
            subtitle: "Listas, álbumes y Me gusta aparecerán aquí",
            subtitleEn: "Lists, albums and liked songs will show here",
            state: "pending"
          }
        ]
      });

      children.push({
        type: "Card",
        key: "card_paste",
        padding: 16,
        variant: "filled",
        children: [
          { type: "Text", key: "p_title", text: "Vincular cuenta en 1 solo paso", textEn: "Link your account in one step", style: "h3" },
          { type: "Text", key: "p_desc", text: "Pega aquí todo el texto de tus cookies. El plugin lo analiza, divide y guarda automáticamente:", textEn: "Paste all of your cookie text here. The plugin splits and saves it for you:", color: "muted" },
          {
            type: "TextField",
            key: "rawCookiesInput",
            labelText: "Pegar cookies aquí",
            labelTextEn: "Paste cookies here",
            hintText: "Ej. SAPISID=...; __Secure-3PAPISID=...; (o texto de Cookie-Editor)",
            hintTextEn: "E.g. SAPISID=...; __Secure-3PAPISID=...; (or Cookie-Editor output)",
            maxLines: 4
          },
          {
            type: "ElevatedButton",
            key: "btn_save_cookies",
            labelText: "Vincular cuenta ahora",
            labelTextEn: "Link account now",
            icon: "check",
            onPressed: "save_cookies"
          }
        ]
      });

      fab = {
        type: "FloatingActionButton",
        key: "fab_link",
        icon: "person",
        labelText: "Vincular",
        labelTextEn: "Link",
        onPressed: "link_account"
      };
    }

    bodyNode = scrollCol("lib_scroll", whatsNewNodes(s).concat(children, [overflowMenu()]));

  // ------------------------------------------------------------------------------- 5 · Ajustes
  } else {
    const qual = kino.config.get("quality") || "aac";
    const is8d = kino.config.get("audio8d") === true;
    const children = [];

    children.push({
      type: "Card",
      key: "card_account",
      padding: 8,
      variant: "filled",
      children: [
        {
          type: "ListTile",
          key: "acc_status_tile",
          title: "Cuenta de YouTube Music",
          titleEn: "YouTube Music account",
          subtitle: !hasSess ? "Modo invitado (sin sesión)"
            : sessionChecking ? "Verificando cuenta…"
            : sessionBad ? loginMessage(s.accountIssue)
            : s.accountName ? "Sesión iniciada como " + s.accountName
            : "Sesión guardada; usa Revisar sesión",
          subtitleEn: !hasSess ? "Guest mode (no session)"
            : sessionChecking ? "Checking account…"
            : sessionBad ? "Session needs attention"
            : s.accountName ? "Signed in as " + s.accountName
            : "Session saved; check session",
          leading: {
            type: "CircleAvatar",
            key: "acc_avatar",
            radius: 32,
            icon: !hasSess ? "person" : sessionChecking ? "sync" : sessionBad ? "warning" : "check"
          },
          trailing: { type: "Icon", key: "acc_status_icon", name: !hasSess ? "info" : sessionChecking ? "sync" : sessionBad ? "warning" : "check" }
        },
        ...(hasSess ? [
          {
            type: "ElevatedButton",
            key: "btn_linked",
            labelText: "Cuenta vinculada",
            labelTextEn: "Account linked",
            icon: "check",
            enabled: false
          },
          {
            type: "TextButton",
            key: "btn_check_session",
            labelText: "Revisar sesión",
            labelTextEn: "Check session",
            icon: "sync",
            onPressed: "check_session"
          },
          {
            type: "TextButton",
            key: "btn_logout",
            labelText: "Cerrar sesión",
            labelTextEn: "Log out",
            onPressed: "logout_session"
          },
          ...(sessionBad ? [{
            type: "Text",
            key: "acc_relink_hint",
            text: "Esta sesión llegó incompleta: cierra sesión y vincula otra vez. La ventana debe llegar a YouTube Music antes de cerrarse.",
            textEn: "This session arrived incomplete: log out and link again. The window must reach YouTube Music before it closes.",
            color: "muted"
          }] : [])
        ] : [accountOptionsNode()])
      ]
    });

    children.push({
      type: "Card",
      key: "card_quick",
      padding: 8,
      variant: "outlined",
      children: [
        { type: "ListTile", key: "quick_qual", dense: true, title: "Formato de audio", titleEn: "Audio format", subtitle: qual === "opus" ? "Opus (más calidad)" : "AAC (más compatible)", subtitleEn: qual === "opus" ? "Opus (higher quality)" : "AAC (most compatible)", trailing: { type: "Icon", name: "tune" }, onTap: "toggle_quality_setting" },
        { type: "ListTile", key: "quick_8d", dense: true, title: "Audio 8D", titleEn: "8D audio", subtitle: is8d ? "Activado" : "Desactivado", subtitleEn: is8d ? "On" : "Off", trailing: { type: "Icon", name: is8d ? "check" : "close" }, onTap: "toggle_8d_setting" },
        { type: "ListTile", key: "quick_whatsnew", dense: true, title: "Novedades de la " + VERSION, titleEn: "What's new in " + VERSION, subtitle: "Ver qué ha cambiado en esta versión", subtitleEn: "See what changed in this version", trailing: { type: "Icon", name: "info" }, onTap: "show_whats_new" }
      ]
    });

    children.push({ type: "Divider", key: "acc_div_1" });

    children.push({
      type: "settings",
      key: "acc_settings_form",
      keys: ["about", "account", "cookieA", "cookieB", "cookieC", "cookieD", "linked", "logout", "playback", "quality", "method", "audio8d", "content", "hideExplicit"],
      onSaved: "settings_saved"
    });

    children.push(sectionHead("rec_head", "Plugins recomendados", "Recommended plugins"));
    children.push({
      type: "Column",
      key: "rec_col",
      gap: 8,
      children: RECOMMENDED_PLUGINS.map((p) => ({
        type: "Card",
        key: "tile_install_" + p.key,
        padding: 0,
        variant: "outlined",
        children: [{
          type: "ListTile",
          key: "install_inner_" + p.key,
          title: p.title,
          subtitle: lastInstalled[p.repo] === true ? "Instalado" : p.subtitle,
          subtitleEn: lastInstalled[p.repo] === true ? "Installed" : p.subtitle,
          leading: { type: "CircleAvatar", key: "install_avatar_" + p.key, radius: 24, icon: lastInstalled[p.repo] === true ? "check" : "download" },
          trailing: { type: "Icon", name: lastInstalled[p.repo] === true ? "check" : "download" },
          onTap: "install_plugin_" + p.key
        }]
      }))
    });

    children.push({ type: "Divider", key: "acc_div_2" });

    children.push({
      type: "Card",
      key: "card_about",
      padding: 8,
      variant: "outlined",
      children: [{
        type: "ListTile",
        key: "about_tile",
        title: "Acerca de YTMusic para Kino",
        titleEn: "About YTMusic for Kino",
        subtitle: "Versión " + VERSION + " · Creado por JuandreXter",
        subtitleEn: "Version " + VERSION + " · Created by JuandreXter",
        leading: { type: "CircleAvatar", key: "about_avatar", radius: 24, icon: "info" },
        dense: true
      }]
    });

    bodyNode = scrollCol("acc_scroll", whatsNewNodes(s).concat(children, [overflowMenu()]));
  }

  // ---------------------------------------------------------------------- barra superior
  const bar = TAB_TITLES[tab] || TAB_TITLES.trending;
  const barActions = [];
  if (tab === "search") {
    barActions.push({
      type: "IconButton",
      key: "ab_clear",
      icon: "close",
      labelText: "Limpiar búsqueda",
      labelTextEn: "Clear search",
      onPressed: "clear_search"
    });
  } else if (tab === "trending") {
    barActions.push({
      type: "IconButton",
      key: "ab_refresh",
      icon: "refresh",
      labelText: "Recargar",
      labelTextEn: "Refresh",
      onPressed: "refresh_screen"
    });
  } else if (tab === "recap") {
    barActions.push({
      type: "IconButton",
      key: "ab_recap_refresh",
      icon: "refresh",
      labelText: "Actualizar Recap",
      labelTextEn: "Refresh Recap",
      onPressed: "refresh_recap"
    });
  } else if (tab === "ai") {
    barActions.push({
      type: "IconButton",
      key: "ab_generate",
      icon: "magic",
      labelText: "Generar playlist",
      labelTextEn: "Generate playlist",
      onPressed: "generate_ai"
    });
  } else if (tab === "library" && hasSess) {
    barActions.push({
      type: "IconButton",
      key: "ab_sync",
      icon: "sync",
      labelText: "Sincronizar biblioteca",
      labelTextEn: "Sync library",
      onPressed: "switch_screen_tab_library"
    });
  }
  barActions.push({
    type: "IconButton",
    key: "ab_overflow",
    icon: "more_vert",
    labelText: "Más opciones",
    labelTextEn: "More options",
    onPressed: { ui: [{ open: "ytm_overflow" }] }
  });

  // Una sola barra compacta: la nuestra se fusiona con la de Kino (su Cerrar pasa a ser nuestro leading).
  const appBar = {
    type: "AppBar",
    key: "ytm_appbar",
    title: tab === "trending" ? { type: "Row", key: "ytm_brand_title", gap: 8, crossAxisAlignment: "center", children: [{ type: "Image", key: "ytm_app_logo", url: YTM_LOGO, w: 24, h: 24, aspect: "1:1", fit: "contain", alt: "YT Music" }, { type: "Text", key: "ytm_app_name", text: "YT Music", style: "h6", bold: true }] } : bar.title,
    titleEn: bar.titleEn,
    backgroundColor: "surface",
    dense: true,
    mergeWithKinoBar: true,
    actions: barActions
  };
  if (tab === "trending") {
    // La portada se cierra, como el Cerrar de Kino.
    appBar.leading = {
      type: "IconButton",
      key: "ab_close",
      icon: "close",
      labelText: "Cerrar",
      labelTextEn: "Close",
      onPressed: { close: true }
    };
  } else if (tab === "search") {
    appBar.leading = {
      type: "IconButton",
      key: "ab_back",
      icon: "arrow_back",
      labelText: "Volver",
      labelTextEn: "Back",
      onPressed: "close_search"
    };
  } else {
    appBar.leading = {
      type: "IconButton",
      key: "ab_back",
      icon: "arrow_back",
      labelText: "Volver",
      labelTextEn: "Back",
      onPressed: "go_back"
    };
  }
  if (tab === "trending") {
    appBar.bottom = {
      type: "TabBar",
      key: "trend_sections",
      value: isTrendSection(s.trendSection) ? s.trendSection : "inicio",
      onChanged: "switch_trend_section",
      tabs: TREND_SECTIONS
    };
  }

  // ----------------------------------------------------------- navegación inferior (5 pestañas)
  const navItems = NAV_ITEMS.map((n) => {
    if (n.key === "account" && sessionBad) return { ...n, badge: { text: "!", color: "warning" } };
    if (n.key === "library" && hasSess && libCount(s)) return { ...n, badge: "dot" };
    return n;
  });

  const root = {
    type: "Scaffold",
    key: "ytm_main_scaffold",
    appBar,
    bottomNavigationBar: {
      type: "NavigationBar",
      key: "ytm_nav",
      // La IA ya no es una pestaña de la barra: su pantalla se abre desde el menú «más» y ahí no marca ninguna.
      value: NAV_ITEMS.some((n) => n.key === tab) ? tab : undefined,
      onChanged: "switch_screen_tab",
      items: navItems
    },
    floatingActionButton: fab,
    body: bodyNode
  };
  // Fuera de la portada, el Atrás del sistema vuelve a la vista anterior en vez de cerrar la pantalla.
  if (tab !== "trending") root.onBack = "go_back";
  // Mientras haya carga pendiente (Inicio o biblioteca), la raíz trae un temporizador: bg_load_tick la trae en segundo
  // plano y la pantalla se dibuja ya. Al terminar se dibuja sin `every` y el temporizador deja de correr.
  // La decisión es de los datos, no de banderas: si el plugin se recarga a mitad de carga (el Registro lo hace al
  // fallar una llamada), el siguiente dibujo vuelve a arrancar el temporizador y la carga sigue sola.
  if (bootPending(s) || libPending(s) || recapPending(s)) root.every = { ms: 1000, event: "bg_load_tick" };
  return root;
}

// =============================================================================================
// CARGA EN SEGUNDO PLANO (el temporizador bg_load_tick que la raíz trae mientras hay algo pendiente)
// =============================================================================================
// Kino da 20 s por llamada y apaga un temporizador cuyos tres tics fallen seguidos. Por eso cada tic hace UNA vuelta
// completa, con todas las peticiones en paralelo (12 s cada una) y sin lanzar nunca: si algo falla lo anota y el
// siguiente tic reintenta; al tercer intento rinde y deja el estado vacío, que ya muestra «No pudimos cargar» con su
// botón Reintentar. Ninguna de estas funciones toca la red fuera de su propio tic.

// La biblioteca de la pestaña: se guarda en filas (cada elemento una sola vez, sin `id`) y se guarda
// aunque falle lo demás, porque tiene su propio aviso en la interfaz.
function storeLibrary(s, lib) {
  if (!lib) return;
  if (lib.ok) {
    s.libRows = slimLibRows(lib.rows);
    s.libraryItems = null; // los estados hasta 0.6.10 la guardaban como lista plana: fuera
    s.libraryError = "";
    s.libraryLoaded = true;
    s.libraryLoading = false;
    kino.log("ytmusic bg: library synced items:", libCount(s));
  } else {
    s.libraryError = "No se pudieron cargar las listas. Revisa la sesión y vuelve a sincronizar.";
    s.libraryLoaded = true;
    s.libraryLoading = false;
    kino.log("ytmusic bg: library load failed:", lib.error && lib.error.message);
  }
}

// Inicio + Tendencias + géneros + cuenta + biblioteca, todo a la vez. Devuelve un toast o null.
async function bootTick(s) {
  s.bootTries = (s.bootTries || 0) + 1;
  // Los géneros solo se piden la primera vez: después viven en el estado.
  const genresPromise = (Array.isArray(s.genres) && s.genres.length)
    ? Promise.resolve(s.genres)
    : categories().catch(() => []);
  const libPromise = savedCookie()
    ? libraryRows(true).then((rows) => ({ ok: true, rows })).catch((e) => ({ ok: false, error: e }))
    : Promise.resolve({ ok: true, rows: [] });

  const [session, homeRows, sectionData, genres, lib] = await Promise.all([
    checkSession(s).catch((e) => { kino.log("ytmusic bg: account check failed:", e && e.message); }),
    // Solo Inicio: la biblioteca la trae libPromise, para no guardarla dos veces en el estado.
    home({ library: false }).catch((e) => { kino.log("ytmusic bg: home failed:", e && e.message); return null; }),
    section({ tab: "tendencias" }).catch((e) => { kino.log("ytmusic bg: charts failed:", e && e.message); return null; }),
    genresPromise,
    libPromise
  ]);

  storeLibrary(s, lib);

  const homeRowsOk = Array.isArray(homeRows) && homeRows.length > 0;
  const chartsOk = !!(sectionData && Array.isArray(sectionData.rows) && sectionData.rows.length);
  if (!homeRowsOk && !chartsOk) {
    // Ni Inicio ni Tendencias trajeron nada: dos reintentos y se rinde (si no, la pantalla se quedaría cargando).
    if (s.bootTries < 3) {
      kino.log("ytmusic bg: empty home, try", s.bootTries);
      return null;
    }
    kino.log("ytmusic bg: giving up after", s.bootTries, "tries");
    s.trendingLoaded = true;
    s.railsAuth = sessionActive(s);
    s.bootLoading = false;
    return "No se pudo cargar Inicio";
  }

  const inicio = railsFromRows(homeRows || []);
  const tendencias = railsFromRows((sectionData && sectionData.rows) || []);
  s.sections = { inicio, tendencias };
  s.trendSection = isTrendSection(s.trendSection) ? s.trendSection : (inicio.length ? "inicio" : "tendencias");
  s.sectionLoading = null;
  s.genres = Array.isArray(genres) ? genres.filter((g) => g && g.ref && g.title) : (s.genres || []);
  // Ni `rails` ni `heroItem`: eran exactamente los mismos carruseles otra vez (con sesión eso pasaba
  // el estado de 64 KB y Kino lo rechazaba). fitState borra las claves que hubiera dejado 0.6.10.
  s.trendingLoaded = true;
  // Whether this Inicio was asked with the account: after linking or logging out the screen offers to load it again.
  s.railsAuth = sessionActive(s);
  s.bootLoading = false;
  s.bootTries = 0;
  kino.log("ytmusic bg: rails loaded count:", inicio.length + tendencias.length, "genres:", s.genres.length, "account:", session ? "checked" : "-");
  return null;
}

// La biblioteca de la pestaña, sola (cuando la pidió un toque en vez del arranque). Devuelve un toast o null.
async function libraryTick(s) {
  if (!savedCookie()) {
    s.libRows = [];
    s.libraryItems = null;
    s.libraryError = "";
    s.libraryLoaded = true;
    s.libraryLoading = false;
    return null;
  }
  try {
    const rows = await libraryRows(true);
    s.libRows = slimLibRows(rows);
    s.libraryItems = null;
    s.libraryError = "";
    s.libraryLoaded = true;
    s.libraryLoading = false;
    const n = libCount(s);
    kino.log("ytmusic bg: library synced items:", n);
    return n ? "Biblioteca sincronizada" : "Biblioteca vacía";
  } catch (e) {
    kino.log("ytmusic bg: library load failed:", e && e.message);
    s.libraryError = "No se pudieron cargar las listas. Revisa la sesión y vuelve a sincronizar.";
    s.libraryLoaded = true;
    s.libraryLoading = false;
    return "No se pudo cargar tu biblioteca";
  }
}

async function screenEventImpl({ name, arg, value, state, route, device, lang, installed }) {
  lastInstalled = installed || {};
  kino.log("ytmusic screenEvent called:", { name, arg, value, stateInputs: state && state.inputs });
  const s = Object.assign({}, state || {});

  // "account_linked": Kino saved the cookies (storeAs.thenEvent) and tells the screen; it reloads like a refresh, now with the account.
  if (name === "open" || name === "account_linked") {
    // New stored cookies replace all private state before any library request starts.
    Object.assign(s, resetAccountState(s));
    // Recap: si el plugin se abrió en esa pestaña, se busca en segundo plano como la biblioteca.
    if (isNavTab(s.tab)) enterRecap(s);
    // NADA de red aquí. Kino corta cualquier llamada a los 20 s y esta ruta (comprobar la sesión → cargar las filas →
    // cargar la biblioteca, una tras otra) llegaba a 36 s con sesión: la respuesta nunca llegaba, la pantalla se quedaba
    // en los esqueletos de Inicio y parecía congelada para siempre. Sin sesión se saltaba la biblioteca y por eso
    // funcionaba. Ahora open responde ya y bg_load_tick (temporizador de la raíz) hace la carga en paralelo, con
    // peticiones de 12 s cada una, bien dentro del presupuesto de 20 s. El temporizador lo decide `every` con lo que
    // falta por cargar, así que aunque el plugin se recargue a mitad de carga la pantalla arranca sola de nuevo.
    s.bootLoading = true;
    s.bootTries = 0;
    s.libraryLoading = !!savedCookie();
    if (!s.libraryLoading) s.libraryLoaded = true;
    return { state: s };
  }

  // "refresh_screen": lo pide la persona (el aviso de cuenta vinculada, el botón Reintentar, el Ajuste «Actualizar»).
  // Carga aquí mismo y con la pantalla vieja a la vista: no depende del temporizador y el tope sigue siendo 20 s.
  if (name === "check_session") {
    Object.assign(s, resetAccountState(s));
    return { state: s, toast: "Comprobando sesión…" };
  }

  if (name === "refresh_screen") {
    s.sessionOff = false;
    s.linkedNow = false;
    s.bootTries = 0;
    s.bootLoading = true;
    if (!savedCookie()) {
      s.libraryLoaded = true;
      s.libraryLoading = false;
    }
    try {
      const toast = await bootTick(s);
      if (toast) return { state: s, toast };
      if (s.bootTries) {
        return { state: s, toast: homeHasContent(s) ? "No se pudo actualizar Inicio" : "No se pudo cargar Inicio" };
      }
      return { state: s, toast: "Actualizado" };
    } catch (e) {
      kino.log("ytmusic refresh failed:", e && e.message);
      s.bootLoading = false;
      s.bootTries = (s.bootTries || 0) + 1;
      return { state: s, toast: homeHasContent(s) ? "No se pudo actualizar Inicio" : "No se pudo cargar Inicio" };
    }
  }

  if (name === "open_search") {
    if (s.tab !== "search") s.backTab = isNavTab(s.tab) ? s.tab : "trending";
    s.prevTab = s.tab !== "search" ? s.tab : (s.prevTab || "trending");
    s.tab = "search";
    return { state: s };
  }

  if (name === "close_search") {
    s.tab = s.prevTab || "trending";
    return { state: s };
  }

  // El regreso de la barra fusionada (y del Atrás del sistema) fuera de la portada.
  if (name === "go_back") {
    s.tab = isNavTab(s.backTab) && s.backTab !== s.tab ? s.backTab : "trending";
    return { state: s };
  }

  if (name === "switch_screen_tab") {
    // La navegación inferior manda el valor de la pestaña; el menú de atajos lo manda como arg.
    const wanted = String(value || arg || "trending");
    const from = s.tab;
    s.tab = isNavTab(wanted) ? wanted : "trending";
    if (s.tab !== from) s.backTab = isNavTab(from) ? from : "trending";
    // Al entrar en Biblioteca la pestaña cambia AL INSTANTE y la carga corre en segundo plano (bg_load_tick):
    // así el usuario ve «Cargando...» en Biblioteca en vez de quedarse mirando la sección anterior.
    if (s.tab === "library") {
      enterLibrary(s);
      return { state: s };
    }
    if (s.tab === "recap") {
      enterRecap(s);
      return { state: s };
    }
    return { state: s };
  }

  // Recap: el botón de la barra, el del destacado y el vacío cargan aquí mismo y cuentan lo que pasó.
  if (name === "refresh_recap") {
    enterRecap(s, true);
    const toast = await recapTick(s);
    if (toast) return { state: s, toast };
    return { state: s, toast: s.recapInfo ? "Recap actualizado" : "Todavía no hay Recap" };
  }

  // Cambiar de temporada (los chips): se queda con el elegido y carga sus canciones.
  if (name === "switch_recap_period") {
    const wanted = String(value || arg || "");
    if (!wanted || wanted === s.recapSel) return { state: s };
    s.recapSel = wanted;
    s.recapTracks = null;
    s.recapInfo = null;
    s.recapLoading = true;
    const toast = await recapTick(s);
    if (toast) return { state: s, toast };
    return { state: s };
  }

  // El temporizador de la raíz: existe mientras algo falte por cargar (lo decide `every` con los datos, no con
  // banderas). Prioridad a lo que se ve en Explorar; la biblioteca, si quedó pendiente, va en el siguiente tic.
  // Nunca lanza: un tic que falla tres veces seguidas lo apaga Kino.
  if (name === "bg_load_tick") {
    try {
      if (bootPending(s)) {
        const toast = await bootTick(s);
        return { state: s, toast };
      }
      if (libPending(s)) {
        const toast = await libraryTick(s);
        return { state: s, toast };
      }
      if (recapPending(s)) {
        const toast = await recapTick(s);
        if (toast) return { state: s, toast };
        return { state: s };
      }
      return { state: s };
    } catch (e) {
      kino.log("ytmusic bg_load_tick failed:", e && e.message);
      if (bootPending(s)) {
        // bootTick ya sumó el intento: al tercero se rinde y el estado vacío muestra «No pudimos cargar» con su
        // botón Reintentar, nunca esqueletos eternos.
        if ((s.bootTries || 0) >= 3) {
          s.bootLoading = false;
          s.libraryLoading = false;
          s.libraryLoaded = true;
          s.trendingLoaded = true;
          s.railsAuth = sessionActive(s);
          return { state: s, toast: "No se pudo cargar Inicio" };
        }
        return { state: s };
      }
      // Falló la biblioteca: se anota (su pestaña lo muestra) y se deja de intentar.
      s.libraryError = "No se pudieron cargar las listas. Revisa la sesión y vuelve a sincronizar.";
      s.libraryLoaded = true;
      s.libraryLoading = false;
      return { state: s, toast: "No se pudo cargar tu biblioteca" };
    }
  }

  // Pestañas del AppBar en Explorar: Para ti / Explorar / Tendencias. La que falta se carga al vuelo.
  if (name === "switch_trend_section") {
    const wanted = String(value || arg || "inicio");
    if (!isTrendSection(wanted)) return { state: s };
    s.trendSection = wanted;
    if (!s.sections) s.sections = {};
    const cached = s.sections[wanted];
    if (Array.isArray(cached) && cached.length) return { state: s };
    s.sectionLoading = wanted;
    try {
      const data = await section({ tab: wanted });
      s.sections[wanted] = railsFromRows((data && data.rows) || []);
    } catch (e) {
      kino.log("ytmusic screenEvent: section load failed:", wanted, e && e.message);
      s.sections[wanted] = [];
    }
    s.sectionLoading = null;
    return { state: s, toast: s.sections[wanted].length ? undefined : "No hay contenido en esta sección" };
  }

  // El botón «limpiar» del AppBar de Buscar: borra la consulta y los resultados.
  if (name === "clear_search") {
    if (!s.inputs) s.inputs = {};
    s.inputs.searchQuery = "";
    s.searchResults = [];
    s.searched = false;
    s.lastQuery = "";
    s.searching = false;
    s.searchFilter = "all";
    return { state: s, ui: [{ hide: "search_loading_card" }, { focus: "searchQuery" }] };
  }

  // «Entendido» del aviso de novedades: se guarda la vista en kino.storage (no en ajustes) y el aviso deja de salir
  // solo hasta la próxima actualización. El detalle NO se pierde: el menú «más» y Ajustes lo vuelven a mostrar.
  if (name === "whats_new_dismiss") {
    try {
      kino.storage.set(WHATS_NEW_KEY, String(VERSION));
    } catch (e) {
      kino.log("ytmusic screenEvent: could not save what's new:", e && e.message);
    }
    return {
      state: Object.assign({}, s, { whatsNewOpen: false }),
      ui: [{ hide: whatsNewKey("whats_new") }, { hide: whatsNewKey("whats_new_list") }],
      toast: "Novedades guardadas: las ves otra vez desde el menú «más»"
    };
  }

  // «Novedades» del menú «más» y de Ajustes: muestra el changelog aunque ya esté descartado.
  if (name === "show_whats_new") {
    return {
      state: Object.assign({}, s, { whatsNewOpen: true }),
      ui: [{ show: whatsNewKey("whats_new") }, { show: whatsNewKey("whats_new_list") }]
    };
  }

  if (name === "switch_screen_tab_account") {
    if (s.tab !== "account") s.backTab = isNavTab(s.tab) ? s.tab : "trending";
    s.tab = "account";
    return { state: s };
  }

  if (name === "switch_screen_tab_library") {
    if (s.tab !== "library") s.backTab = isNavTab(s.tab) ? s.tab : "trending";
    s.tab = "library";
    // Es el botón «Sincronizar» / «Reintentar» (y el atajo): cambia ya y pide la biblioteca otra
    // vez en bg_load_tick, aunque la sincronización anterior haya salido bien.
    enterLibrary(s, true);
    return { state: s };
  }

  if (name === "filter_trending") {
    s.trendFilter = value || "all";
    return { state: s };
  }

  if (name === "filter_search") {
    s.searchFilter = value || "all";
    return { state: s };
  }

  if (name === "filter_library") {
    s.libFilter = value || "all";
    return { state: s };
  }

  if (name === "quick_search_chip") {
    const q = String(value || "").trim();
    if (q) {
      if (!s.inputs) s.inputs = {};
      s.inputs.searchQuery = q;
      return screenEventImpl({ name: "do_search", value: q, state: s, route, device, lang });
    }
    return { state: s };
  }

  if (name === "quick_ai_prompt") {
    const prompt = String(value || "").trim();
    if (prompt) {
      if (!s.inputs) s.inputs = {};
      s.inputs.aiPrompt = prompt;
      return screenEventImpl({ name: "generate_ai", value: prompt, state: s, route, device, lang });
    }
    return { state: s };
  }

  if (name === "save_cookies") {
    let raw = String(
      value || arg || (s.inputs && (s.inputs.rawCookiesInput || s.inputs.cookies)) || ""
    ).trim();
    if (!raw) {
      return { toast: "Pega tus cookies antes de vincular" };
    }
    if (raw.startsWith("cookie:") || raw.startsWith("Cookie:")) {
      raw = raw.slice(7).trim();
    }
    if (raw.startsWith("[") && raw.endsWith("]")) {
      try {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          raw = arr.map((c) => c.name + "=" + c.value).join("; ");
        }
      } catch (e) {}
    }
    if (!/SAPISID|__Secure-3PAPISID|HSID|SSID|SID/i.test(raw)) {
      return { toast: "Las cookies no parecen válidas (deben contener SAPISID o SID)" };
    }
    const chunk = 500;
    const cfg = {
      cookieA: raw.slice(0, chunk),
      cookieB: raw.slice(chunk, chunk * 2),
      cookieC: raw.slice(chunk * 2, chunk * 3),
      cookieD: raw.slice(chunk * 3, chunk * 4)
    };
    s.tab = "library";
    // Ya con la pestaña abierta: «Cargando...» en vez del esqueleto mientras settings_saved trae las listas.
    s.libraryLoading = true;
    s.libraryLoaded = false;
    return {
      config: cfg,
      state: s,
      toast: "¡Cuenta vinculada con éxito!"
    };
  }

  if (name === "do_search" || name === "searched") {
    const q = String(value || arg || (s.inputs && (s.inputs.searchQuery || s.inputs.search)) || "").trim();
    if (!q) {
      return { toast: "Escribe algo para buscar", ui: [{ hide: "search_loading_card" }] };
    }
    s.searching = true;
    s.searched = true;
    s.lastQuery = q;
    try {
      const rawResults = await search({ q });
      const items = Array.isArray(rawResults) ? rawResults : (rawResults && Array.isArray(rawResults.items) ? rawResults.items : []);
      // 30 como máximo: la interfaz muestra 20 canciones y 20 de artistas/álbumes, y cada resultado
      // de más pesa en el estado (que Kino rechaza si pasa de 64 KB).
      s.searchResults = slimItems(items, 30);
    } catch (e) {
      kino.log("ytmusic screenEvent: search exception:", e && e.message ? e.message : e);
      s.searchResults = [];
    }
    s.searching = false;
    return { state: s, ui: [{ hide: "search_loading_card" }] };
  }

  if (name === "generate_ai") {
    const prompt = String(value || arg || (s.inputs && (s.inputs.aiPrompt || s.inputs.prompt)) || "").trim();
    if (!prompt) {
      return { toast: "Escribe tu idea para la playlist" };
    }
    if (typeof kino.ai !== "object" || typeof kino.ai.ask !== "function") {
      return { toast: "Kino AI no está disponible en este dispositivo" };
    }
    s.aiLoading = true;
    try {
      const system = "You are a professional music curator. Return ONLY a valid JSON array of 5 to 7 song recommendations for the given user request. Each array element MUST be an object with string fields \"title\" and \"artist\". Do not include markdown codeblocks, notes, or explanations.";
      const res = await kino.ai.ask({ prompt, system, json: true, maxChars: 1200 });
      if (!res || !res.ok) {
        s.aiLoading = false;
        return { state: s, toast: res?.error || "Error al consultar a la IA" };
      }
      let list = [];
      try {
        const cleaned = (res.text || "").replace(/```json/gi, "").replace(/```/g, "").trim();
        const parsed = JSON.parse(cleaned);
        list = Array.isArray(parsed) ? parsed : (parsed.songs || parsed.tracks || parsed.items || []);
      } catch (e) {}
      const tracks = [];
      for (const song of list.slice(0, 7)) {
        if (!song || !song.title) continue;
        const trackQ = song.title + (song.artist ? " " + song.artist : "");
        try {
          const found = await search({ q: trackQ });
          const items = Array.isArray(found) ? found : (found && Array.isArray(found.items) ? found.items : []);
          if (items.length) {
            const track = items.find((x) => x.ref && x.ref.startsWith("t:")) || items[0];
            if (track && !tracks.some((x) => x.ref === track.ref)) {
              tracks.push(track);
            }
          }
        } catch (err) {}
      }
      s.aiTracks = tracks;
    } catch (e) {
      kino.log("ytmusic screenEvent: generate_ai exception:", e && e.message ? e.message : e);
    }
    s.aiLoading = false;
    return { state: s };
  }

  if (name === "toggle_quality_setting") {
    const cur = kino.config.get("quality") === "opus" ? "aac" : "opus";
    return { state: s, config: { quality: cur }, toast: "Formato: " + cur.toUpperCase() };
  }

  if (name.startsWith("install_plugin_")) {
    const wanted = RECOMMENDED_PLUGINS.find((p) => "install_plugin_" + p.key === name);
    if (!wanted) return { state: s };
    return { state: s, go: { installPlugin: { repo: wanted.repo } } };
  }

  if (name === "link_account") {
    if (!(kino.visualBrowser && kino.visualBrowser.available)) {
      return { state: s, toast: "Este aparato no permite vincular con el navegador. Usa la opción manual." };
    }
    // The cookies go straight into the first cookie setting (Kino writes them; this script never sees them).
    let r;
    try {
      r = await kino.visualBrowser.open({
        url: "https://accounts.google.com/ServiceLogin?service=youtube&continue=" + encodeURIComponent("https://music.youtube.com/"),
        title: "YouTube Music",
        userAgent: "browser",
        // Callback: Google ends the sign-in chain on YouTube Music. The window closes there by itself, so the person comes back
        // to the plugin without doing anything else. Closing on SAPISID (mid-chain) collected too few cookies and opened YouTube
        // Music as a guest; this URL is the end of the chain, where NID, SIDCC and the *PSIDTS are already written.
        doneWhen: { urlMatches: "https://music.youtube.com/*" },
        collect: { cookies: LINK_COOKIES, finalUrl: true, storeAs: { setting: "cookieA", spill: ["cookieB", "cookieC", "cookieD"], format: "header", thenEvent: "account_linked" } },
        timeoutMs: 600000
      });
    } catch (e) {
      kino.log("link_account: visualBrowser.open failed:", e && (e.code || e.message));
      return { state: s, toast: "No se pudo abrir la ventana de Google. Usa la opción manual." };
    }
    // `stored` proves persistence only. account_linked performs the authenticated verification before declaring success.
    if (r.status === "done" && r.stored) return { state: Object.assign({}, s, { linkedNow: true, sessionOff: false, accountIssue: "checking" }), toast: "Verificando cuenta…" };
    if (r.status === "timeout") return { state: s, toast: "La ventana agotó el tiempo sin llegar a YouTube Music. Vuelve a intentarlo." };
    return { state: s, toast: r.status === "closed" ? "Se cerró la ventana antes de llegar a YouTube Music: la cuenta no se vinculó." : "No se pudo vincular la cuenta" };
  }

  if (name === "toggle_8d_setting") {
    const cur = kino.config.get("audio8d") === true;
    return { state: s, config: { audio8d: !cur }, toast: !cur ? "Audio 8D activado" : "Audio 8D desactivado" };
  }

  if (name === "logout_session") {
    // Kino drops `clearSettings` from a screen answer: only a settings action clears settings. A password setting written as
    // null from the screen IS emptied, saved and synced, so these four writes really remove the cookies (and the jar with them).
    return {
      state: Object.assign({}, s, { libRows: [], libraryItems: null, linkedNow: false, sessionOff: true }),
      config: { cookieA: null, cookieB: null, cookieC: null, cookieD: null },
      toast: "Sesión cerrada"
    };
  }

  // El formulario de ajustes de Kino terminó de guardar (Guardar o un cambio automático).
  if (name === "settings_saved") {
    const keys = value && Array.isArray(value.keys) ? value.keys : [];
    const acted = (value && value.action) || "";
    const ok = !value || value.ok !== false;
    if (keys.includes("logout") || acted === "logout") {
      s.libRows = [];
      s.libraryItems = null;
      s.libraryError = "";
      s.libraryLoaded = true;
      s.libraryLoading = false;
    } else if (keys.some((k) => k === "cookieA" || k === "cookieB" || k === "cookieC" || k === "cookieD")) {
      // Las cookies cambiaron: la biblioteca se recarga en segundo plano (bg_load_tick) mientras la pestaña
      // Biblioteca muestra «Cargando...», en vez de congelar este evento a mitad de la carga.
      Object.assign(s, resetAccountState(s));
      if (!s.libraryLoading) {
        s.libRows = [];
        s.libraryItems = null;
      }
    }
    return { state: s, toast: ok ? "Ajustes guardados" : "Revisa los ajustes: no se pudieron guardar" };
  }

  return { state: s };
}

// Toda respuesta con estado pasa por aquí: mide y recorta antes de devolverlo. Kino rechaza un
// estado de más de 65536 bytes y se queda con el anterior, con lo que la pantalla dejaría de
// dibujarse para siempre (era lo que pasaba con sesión iniciada en 0.6.10).
export async function screenEvent(args) {
  const out = await screenEventImpl(args);
  if (out && out.state) out.state = fitState(out.state);
  return out;
}

// =============================================================================================
// PANEL DEL REPRODUCTOR (apiVersion 14 / enhancements)
// =============================================================================================

// Title and artist of the track that is playing: the ref's own title (refs carry it) plus Kino's queue, which has both.
// The `next` header is only the last resort: its shape changes between YouTube Music builds.
async function trackOf(videoId, hintTitle) {
  let title = hintTitle || "";
  let artist = "";
  const api = queueApi();
  if (api && typeof api.list === "function") {
    try {
      const q = await api.list();
      const t = ((q && q.tracks) || []).find((x) => x && (x.ref === "t:" + videoId || String(x.ref || "").startsWith("t:" + videoId + "|")));
      if (t) { if (!title) title = t.title || ""; artist = t.artist || ""; }
    } catch (e) {}
  }
  return { title, artist };
}

async function fetchLyrics(videoId, hintTitle) {
  // One `next` read for both paths: its header can name the song and its lyrics tab is the fallback.
  const n = await safe("lyrics next", () => yt("next", { videoId }), null);
  const head = n ? Object.assign({}, headerOf(n) || {}, watchMetaOf(n, videoId)) : {};
  const meta = await trackOf(videoId, hintTitle);
  const title = meta.title || head.title || "";
  // El artista de la cola puede faltar (al sonar desde una lista, Kino no lo guarda): la cabecera de la
  // pista en `next` sí lo dice, y con él la letra no cae en otra canción que se llama igual.
  const artist = meta.artist || head.artist || "";

  // Try JuanLyrics first (via protocol) when available, so its word-synced lyrics are prioritized.
  try {
    if (title && typeof kino !== "undefined" && kino && kino.plugins && typeof kino.plugins.call === "function") {
      const answer = await safe("juanlyrics", () => kino.plugins.call("juanLyrics", "lyrics", { title, artist, ids: { youtube: videoId } }), null);
      if (answer && (Array.isArray(answer.synced) || typeof answer.plain === "string")) {
        let text = "";
        if (Array.isArray(answer.synced)) {
          text = answer.synced.map((l) => (l && l.text ? l.text : "")).filter(Boolean).join("\n");
        } else if (typeof answer.plain === "string") {
          text = answer.plain;
        }
        if (text) return { text, footer: answer.label ? String(answer.label) : "" };
      }
    }
  } catch (e) {}

  // Fallback: YouTube Music's own lyrics.
  try {
    if (!n) return null;
    const tabs = n.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer?.watchNextTabbedResultsRenderer?.tabs || [];
    let browseId = null;
    for (const t of tabs) {
      const b = t.tabRenderer?.endpoint?.browseEndpoint?.browseId;
      if (b && (b.startsWith("MPLY") || /letra|lyrics/i.test(t.tabRenderer?.title?.runs?.[0]?.text || ""))) {
        browseId = b;
        break;
      }
    }
    if (!browseId) return null;
    const b = await safe("lyrics browse", () => yt("browse", { browseId }), null);
    const shelf = b?.contents?.sectionListRenderer?.contents?.[0]?.musicDescriptionShelfRenderer;
    if (!shelf) return null;
    const text = shelf.description?.runs?.map((r) => r.text).join("") || "";
    const footer = shelf.footer?.runs?.map((r) => r.text).join("") || "";
    return { text, footer };
  } catch (e) {
    return null;
  }
}

// =============================================================================================
// COLA (apiVersion 32, capacidad "queue")
// =============================================================================================
// Kino guarda la cola de lo que suena de este plugin. Cuando se acaba, pregunta a upNext() qué sigue; la respuesta son
// canciones parecidas a la que suena (la radio "RDAMVM<id>" de YouTube Music, el mismo camino del AutoPlay de BitChord):
// del `next` se toma la versión de estudio de cada canción (no su video), se descarta lo que ya está en la cola o ya sonó
// (mismo título y algún artista en común, aunque el id sea otro) y ningún artista llena el lote.

const QUEUE_BATCH = 25; // canciones por respuesta de upNext (Kino acepta hasta 50)
const PER_ARTIST_LIMIT = 2; // como mucho, por artista y lote
const SEED_ARTIST_LIMIT = 4; // el artista de la canción que suena tiene más sitio, pero no todo el lote
const MUSIC_ATV = "MUSIC_VIDEO_TYPE_ATV"; // YouTube marca así la versión de audio (de estudio) de una canción

// Letras para comparar títulos y artistas (sin \p{L}: el motor de Kino no lo garantiza): ASCII, latín ampliado y escrituras no latinas.
const NON_WORD = /[^a-z0-9\u00c0-\u024f\u0370-\u1fff\u2c00-\ud7ff\uf900-\ufdff]+/g;
const TITLE_NOISE = /\((?:official|lyric|lyrics|lyrical|audio|video|visuali[sz]er|full song|hd|4k)[^)]*\)|\(from[^)]*\)|\[[^\]]*\]|\b(?:official (?:video|audio|music video)|lyrical video|full video|4k video)\b/gi;

// "Kesariya (From "Brahmastra") | Official Video" y "Kesariya" son la misma grabación; remix y cover se conservan (son otras).
function normTitle(raw) {
  return String(raw || "")
    .toLowerCase()
    .split(" | ")[0]
    .replace(TITLE_NOISE, " ")
    .replace(NON_WORD, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// El reparto de un crédito, sin importar el orden ("A, B & C" = "C, A & B").
function artistSet(raw) {
  const out = [];
  String(raw || "")
    .toLowerCase()
    .replace(/\s*-\s*topic\b/g, " ")
    .split(/,|&|·|•|;| feat| ft\.| ft | x | with /)
    .forEach((part) => {
      const n = part.replace(NON_WORD, " ").replace(/\s+/g, " ").trim();
      if (n && !out.includes(n)) out.push(n);
    });
  return out;
}

// Dos entradas son la misma grabación: mismo id, o mismo título normalizado con un artista en común (o sin crédito en un lado).
function sameRecording(a, b) {
  if (a.id && a.id === b.id) return true;
  const t = normTitle(a.title);
  if (!t || t !== normTitle(b.title)) return false;
  const left = artistSet(a.artist);
  const right = artistSet(b.artist);
  return !left.length || !right.length || left.some((x) => right.includes(x));
}

const panelVideoType = (r) =>
  r?.navigationEndpoint?.watchEndpoint?.watchEndpointMusicSupportedConfigs?.watchEndpointMusicConfig?.musicVideoType || "";

// Una fila de la cola de `next` como canción, o null si no sirve (sin id ni título, o no reproducible).
function radioSong(r) {
  const id = r && r.videoId;
  if (!id || !/^[A-Za-z0-9._~-]{1,120}$/.test(id) || r.unplayableText) return null;
  const title = txt(r.title).trim();
  if (!title) return null;
  // La línea larga mezcla artistas, vistas y años: el crédito es lo que va antes del primer punto medio.
  const runs = r.longBylineText?.runs || r.shortBylineText?.runs || [];
  const names = [];
  for (const run of runs) {
    if (String(run.text).includes("•")) break;
    names.push(run.text);
  }
  const type = panelVideoType(r);
  const secs = seconds(txt(r.lengthText));
  return {
    id,
    title,
    artist: names.join("").trim(),
    minutes: secs ? Math.max(1, Math.round(secs / 60)) : undefined,
    explicit: explicitOf(r.badges),
    video: !!type && type !== MUSIC_ATV,
  };
}

// Las canciones de una respuesta de `next`. YouTube agrupa una canción y su video como pareja (playlistPanelVideoWrapperRenderer):
// de cada pareja queda una sola fila, la de audio si la hay, y la otra mitad se descarta.
function radioSongs(data) {
  const replace = {};
  const dropped = new Set();
  for (const w of findAll(data, "playlistPanelVideoWrapperRenderer")) {
    const halves = [];
    const primary = w?.primaryRenderer?.playlistPanelVideoRenderer;
    if (primary) halves.push(primary);
    for (const c of w?.counterpart || []) {
      const r = c?.counterpartRenderer?.playlistPanelVideoRenderer;
      if (r) halves.push(r);
    }
    const audio = halves.find((h) => panelVideoType(h) === MUSIC_ATV);
    if (!primary || !primary.videoId || !audio) continue;
    replace[primary.videoId] = audio;
    for (const h of halves) if (h !== primary && h.videoId) dropped.add(h.videoId);
  }
  const out = [];
  const seen = new Set();
  for (const found of findAll(data, "playlistPanelVideoRenderer")) {
    const id = found && found.videoId;
    if (!id || dropped.has(id)) continue;
    const song = radioSong(replace[id] || found);
    if (!song || seen.has(song.id)) continue;
    seen.add(song.id);
    out.push(song);
  }
  return out;
}

// El token con el que YouTube Music da más canciones de la misma radio (sale en la lista de reproducción de la respuesta).
function radioToken(data) {
  const panelNode = findAll(data, "playlistPanelRenderer")[0];
  const c = (panelNode && panelNode.continuations && panelNode.continuations[0]) || {};
  const d = c.nextRadioContinuationData || c.nextContinuationData;
  return (d && d.continuation) || null;
}

// De los candidatos, lo que vale la pena añadir tras lo que ya hay: nada repetido y, como mucho, `limit`. Las canciones van
// antes que los videos (los videos solo entran si no hay otra cosa) y ningún artista llena el lote.
function pickSimilar(cands, taken, limit, seedArtists) {
  const have = taken.slice();
  const perArtist = {};
  const songs = cands.filter((c) => !c.video);
  const out = [];
  for (const c of songs.length ? songs : cands) {
    if (out.length >= limit) break;
    if (c.explicit && hideExplicit()) continue;
    if (have.some((t) => sameRecording(t, c))) continue;
    const artists = artistSet(c.artist);
    if (artists.length) {
      const key = artists.slice().sort()[0];
      const cap = artists.some((a) => seedArtists.includes(a)) ? SEED_ARTIST_LIMIT : PER_ARTIST_LIMIT;
      const n = perArtist[key] || 0;
      if (n >= cap) continue;
      perArtist[key] = n + 1;
    }
    have.push(c);
    out.push(c);
  }
  return out;
}

// Lo que ya hay en la cola de Kino, en la forma que compara sameRecording.
const takenOf = (e) => ({ id: (parseRef(e && e.ref) || {}).id || "", title: (e && e.title) || "", artist: (e && e.artist) || "" });
const takenFromQueue = (q) =>
  [q.current].concat(q.upcoming || [], q.history || []).filter(Boolean).map(takenOf);

// Canciones parecidas a `videoId`: la radio de YouTube Music, filtrada. Si la primera página deja pocas, pide una más por su
// continuación. Nunca lanza: sin respuesta de YouTube, lista vacía.
async function similarTo(videoId, taken, limit, seedArtists, deadline) {
  const first = await safe("radio", () => yt("next", { videoId, playlistId: "RDAMVM" + videoId, isAudioOnly: true }, { timeoutMs: 9000 }), null);
  if (!first) return [];
  let cands = radioSongs(first);
  let picked = pickSimilar(cands, taken, limit, seedArtists);
  let token = radioToken(first);
  let pages = 0;
  while (picked.length < Math.min(limit, 12) && token && pages++ < 2 && Date.now() < deadline - 6000) {
    const more = await safe(
      "radio+",
      () => yt("next", { continuation: token }, { params: contParams(token) + "&type=next", timeoutMs: 8000 }),
      null,
    );
    if (!more) break;
    const known = new Set(cands.map((c) => c.id));
    const fresh = radioSongs(more).filter((c) => !known.has(c.id));
    if (!fresh.length) break;
    cands = cands.concat(fresh);
    picked = pickSimilar(cands, taken, limit, seedArtists);
    token = radioToken(more);
  }
  return picked;
}

const stillOf = (id) => "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg";

// Una canción de la radio como la quiere kino.player.queue.add y la respuesta de upNext (ids: Kino solo guarda tmdb, imdb, mbid e isrc).
function queueTrack(x) {
  const t = { ref: trackRef(x.id, x.title), title: x.title.slice(0, 200), still: stillOf(x.id) };
  if (x.artist) t.artist = x.artist.slice(0, 200);
  if (x.minutes) t.runtimeMinutes = x.minutes;
  return t;
}

// Kino pregunta qué suena después cuando la cola se queda sin siguientes (con la capacidad "queue" aprobada y el interruptor
// de Ajustes encendido). Responde canciones parecidas a la que suena; vacío = nada que añadir (3 vacíos seguidos y Kino deja de preguntar).
export async function upNext(arg) {
  const a = arg || {};
  const queue = a.queue || {};
  const current = a.current || queue.current;
  const seed = current && parseRef(current.ref);
  if (!seed || seed.type !== "t") return { tracks: [] };
  const taken = takenFromQueue(Object.assign({}, queue, { current }));
  // Si la canción es de un Recap, la cola sigue con las siguientes de ese Recap en orden (y no con la radio).
  const recap = recapQueueOf();
  const at = recap.findIndex((t) => t.id === seed.id);
  if (at >= 0) {
    const known = new Set(taken.map((t) => t.id));
    const rest = recap.slice(at + 1).filter((t) => !known.has(t.id)).slice(0, QUEUE_BATCH);
    if (rest.length) {
      return { tracks: rest.map((t) => ({ ref: t.ref, title: t.title, artist: t.artist || undefined, still: stillOf(t.id) })) };
    }
    try {
      kino.storage.remove(RECAP_QUEUE_KEY);
    } catch (e) {}
  }
  const deadline = Date.now() + 18000;
  let tracks = await similarTo(seed.id, taken, QUEUE_BATCH, artistSet(current.artist), deadline);
  if (!tracks.length) {
    // La radio de esta canción no trajo nada nuevo: se prueba con la que sonó antes, para no cortar la cola.
    const prev = (queue.history || []).slice().reverse().map((e) => parseRef(e.ref)).find((p) => p && p.type === "t" && p.id !== seed.id);
    if (prev && Date.now() < deadline - 7000) tracks = await similarTo(prev.id, taken, QUEUE_BATCH, artistSet(current.artist), deadline);
  }
  return { tracks: tracks.map(queueTrack) };
}

// ---- Pestaña «A continuación» del reproductor ----

const queueApi = () => (typeof kino.player === "object" && kino.player && kino.player.queue) || null;

// La cola de Kino, o { error: <código> } (not_allowed: la capacidad o su interruptor están apagados; not_playing: no suena nada de este plugin).
async function readQueue() {
  const api = queueApi();
  if (!api) return { error: "unavailable" };
  try {
    return await api.list();
  } catch (e) {
    return { error: (e && e.code) || "error" };
  }
}

const QUEUE_ERRORS = {
  not_allowed: "Activa «Dejar que continúe y edite mi cola» en Ajustes (plugin YouTube Music) para usar la cola.",
  not_playing: "No suena nada de YouTube Music ahora.",
  too_many: "La cola está llena.",
  not_found: "Esa canción ya no está en la cola.",
  invalid_request: "No se pudo hacer eso con la cola.",
  unavailable: "Esta versión de Kino no tiene cola de música.",
};
const queueMessage = (e) => (QUEUE_ERRORS[e && e.code] || "No se pudo cambiar la cola.").slice(0, 160);

// Una canción sugerida como argumento de un evento (id, título y artista; \"|\" va escapado dentro de cada campo).
const suggestArg = (x) => [x.id, encodeURIComponent(x.title.slice(0, 80)), encodeURIComponent((x.artist || "").slice(0, 60)), x.minutes || 0].join("|");
function parseSuggestArg(arg) {
  const p = String(arg || "").split("|");
  if (!/^[A-Za-z0-9._~-]{1,120}$/.test(p[0] || "")) return null;
  let title = "";
  let artist = "";
  try {
    title = decodeURIComponent(p[1] || "");
    artist = decodeURIComponent(p[2] || "");
  } catch (e) {
    return null;
  }
  return { id: p[0], title: title || "Canción", artist, minutes: Number(p[3]) || undefined };
}

const qThumb = (e) => e.still || (parseRef(e.ref) && parseRef(e.ref).type === "t" ? stillOf(parseRef(e.ref).id) : "");
const qAvatar = (img, title) => ({ type: "CircleAvatar", image: img || "", radius: 24, text: (title || "YT").slice(0, 2).toUpperCase() });
const MAX_QUEUE_ROWS = 25;
const MAX_SUGGESTIONS = 8;

// Lo que se sugiere ahora (canciones parecidas a la que suena, fuera de lo que ya está en la cola).
async function suggestions(seedId, queue) {
  if (!seedId) return [];
  const live = queue && !queue.error && queue.current;
  const taken = live ? takenFromQueue(queue) : [{ id: seedId, title: "", artist: "" }];
  return similarTo(seedId, taken, MAX_SUGGESTIONS, artistSet(live ? queue.current.artist : ""), Date.now() + 14000);
}

// «A continuación» (formato pantalla): la cola de Kino (tocar = reproducir ahí, X = quitar), añadir parecidas y vaciar.
// Sin cola disponible, la lista de sugeridas de siempre (tocar = reproducir esa canción).
async function upNextNode(videoId) {
  const queue = await readQueue();
  const live = !queue.error && queue.current;
  const cur = live ? parseRef(queue.current.ref) : null;
  const seedId = cur && cur.type === "t" ? cur.id : videoId;
  const sims = await suggestions(seedId, queue);
  const children = [];

  if (live) {
    const up = queue.upcoming || [];
    children.push(
      { type: "Text", key: "pq_now_h", text: "Reproduciendo ahora", textEn: "Now playing", style: "h4" },
      {
        type: "ListTile",
        key: "pq_now",
        title: queue.current.title,
        subtitle: queue.current.artist || "",
        leading: qAvatar(qThumb(queue.current), queue.current.title),
        trailing: { type: "Icon", name: "music" },
      },
      {
        type: "Row",
        key: "pq_actions",
        gap: 8,
        children: [
          { type: "ElevatedButton", key: "pq_similar", labelText: "Añadir similares", labelTextEn: "Add similar", icon: "add", onPressed: { event: "q_add_similar" } },
          { type: "TextButton", key: "pq_clear", labelText: "Vaciar", labelTextEn: "Clear", icon: "delete", enabled: up.length > 0, confirm: "¿Quitar lo que viene a continuación?", confirmEn: "Remove everything coming up?", onPressed: { event: "q_clear" } },
        ],
      },
      { type: "Text", key: "pq_up_h", text: "En cola (" + (queue.upcomingTotal || up.length) + ")", textEn: "Up next (" + (queue.upcomingTotal || up.length) + ")", style: "h4" },
    );
    if (!up.length) {
      children.push({ type: "Text", key: "pq_up_empty", text: "Nada en cola: al terminar esta canción seguirán otras parecidas.", textEn: "Nothing queued: similar songs follow when this one ends.", style: "caption", color: "muted" });
    }
    up.slice(0, MAX_QUEUE_ROWS).forEach((e, i) => {
      children.push({
        type: "ListTile",
        key: "pq_" + i,
        title: e.title,
        subtitle: e.artist || "",
        leading: qAvatar(qThumb(e), e.title),
        trailing: { type: "IconButton", key: "pq_rm_" + i, icon: "close", onPressed: { event: "q_remove", arg: e.queueId } },
        onTap: { event: "q_play", arg: e.queueId },
      });
    });
  } else if (queue.error === "not_allowed") {
    children.push({ type: "emptyState", key: "pq_off", title: "Cola desactivada", titleEn: "Queue is off", text: QUEUE_ERRORS.not_allowed, icon: "music" });
  }

  if (sims.length) {
    children.push(
      { type: "Text", key: "pq_sim_h", text: "Canciones similares", textEn: "Similar songs", style: "h4" },
      live ? { type: "Text", key: "pq_sim_hint", text: "Toca para añadir al final; mantén pulsado para reproducir a continuación.", textEn: "Tap to add to the end; press and hold to play next.", style: "caption", color: "muted" } : null,
    );
    sims.forEach((x, i) => {
      const common = { type: "ListTile", key: "ps_" + i, title: x.title, subtitle: x.artist + (x.minutes ? " · " + x.minutes + " min" : ""), leading: qAvatar(stillOf(x.id), x.title) };
      children.push(
        live
          ? Object.assign(common, { trailing: { type: "Icon", name: "add" }, onTap: { event: "q_add", arg: suggestArg(x) }, onLongPress: { event: "q_add_next", arg: suggestArg(x) } })
          : Object.assign(common, { trailing: { type: "Icon", name: "play" }, onTap: { go: { play: { ref: trackRef(x.id, x.title), kind: "music", id: "t." + x.id, title: x.title } } } }),
      );
    });
  } else if (!live && queue.error !== "not_allowed") {
    children.push({ type: "emptyState", key: "p_q_empty", title: "Sin canciones sugeridas", titleEn: "No suggested songs", text: "No se encontraron canciones sugeridas.", icon: "music" });
  }

  return {
    type: "SingleChildScrollView",
    key: "p_queue_scroll",
    children: [{ type: "Column", key: "p_queue_col", padding: 16, gap: 8, children: children.filter(Boolean) }],
  };
}

// «A continuación» (formato antiguo): lo que viene en la cola (o las sugeridas) y los botones de añadir y vaciar.
async function upNextElements(videoId) {
  const queue = await readQueue();
  const live = !queue.error && queue.current;
  const cur = live ? parseRef(queue.current.ref) : null;
  const seedId = cur && cur.type === "t" ? cur.id : videoId;
  const sims = await suggestions(seedId, queue);
  const elements = [{ type: "section", title: "A continuación" }];
  if (live) {
    const up = queue.upcoming || [];
    if (!up.length) elements.push({ type: "status", text: "Nada en cola" });
    for (const e of up.slice(0, 6)) elements.push({ type: "status", text: e.title + (e.artist ? " · " + e.artist : "") });
    elements.push({ type: "button", key: "q_add_similar", label: "Añadir canciones similares" });
    if (up.length) elements.push({ type: "button", key: "q_clear", label: "Vaciar cola" });
  } else if (queue.error === "not_allowed") {
    elements.push({ type: "status", text: QUEUE_ERRORS.not_allowed });
  } else if (sims.length) {
    for (const x of sims.slice(0, 6)) elements.push({ type: "status", text: x.title + " · " + x.artist });
  } else {
    elements.push({ type: "status", text: "Sin canciones siguientes" });
  }
  return elements;
}

// Las acciones de la cola (solo desde una pulsación de la persona: kino.player.queue no deja escribir de otro modo).
// Devuelve la respuesta del panel, o null si el evento no es de la cola.
async function queueAction(name, arg, context) {
  const known = ["q_play", "q_remove", "q_clear", "q_add", "q_add_next", "q_add_similar"];
  if (!known.includes(name)) return null;
  const isScreen = ((context && context.features) || []).includes("screen");
  const say = (text) => (isScreen ? { toast: text } : { message: text });
  const api = queueApi();
  if (!api) return say(QUEUE_ERRORS.unavailable);
  let note = "";
  try {
    if (name === "q_play") {
      await api.playAt(String(arg));
    } else if (name === "q_remove") {
      await api.remove(String(arg));
    } else if (name === "q_clear") {
      await api.clear();
      note = "Cola vaciada";
    } else if (name === "q_add" || name === "q_add_next") {
      const x = parseSuggestArg(arg);
      if (!x) return say("Esa canción no se pudo añadir.");
      await api.add([queueTrack(x)], { position: name === "q_add_next" ? "next" : "end" });
      note = name === "q_add_next" ? "Sonará a continuación" : "Añadida a la cola";
    } else {
      const q = await api.list();
      const cur = parseRef(q.current && q.current.ref);
      if (!cur || cur.type !== "t") return say("No hay una canción con la que buscar parecidas.");
      const found = await similarTo(cur.id, takenFromQueue(q), 10, artistSet(q.current.artist), Date.now() + 15000);
      if (!found.length) return say("No se encontraron canciones nuevas parecidas.");
      await api.add(found.map(queueTrack), { position: "end" });
      note = found.length === 1 ? "Se añadió 1 canción similar" : "Se añadieron " + found.length + " canciones similares";
    }
  } catch (e) {
    return say(queueMessage(e));
  }
  // La pestaña se dibuja otra vez con la cola ya cambiada (en la misma pestaña, con la canción que suena ahora).
  const q = await readQueue();
  const ref = (q && q.current && q.current.ref) || (context && context.ref) || "";
  const next = await panel(Object.assign({}, context, { tab: "upnext", ref }));
  return Object.assign({ panel: next }, note ? say(note) : {});
}

export async function panel(context) {
  const c = context || {};
  const currentTab = c.tab || "lyrics";
  const p = parseRef(c.ref);
  const videoId = p && p.type === "t" ? p.id : "";
  const isScreen = (c.features || []).includes("screen");

  if (isScreen) {
    let rootNode;
    if (currentTab === "lyrics") {
      const lyricsData = videoId ? await fetchLyrics(videoId, p && p.title) : null;
      rootNode = {
        type: "SingleChildScrollView",
        key: "p_lyrics_scroll",
        children: [
          {
            type: "Column",
            key: "p_lyrics_col",
            padding: 16,
            gap: 12,
            children: lyricsData && lyricsData.text ? [
              { type: "Text", key: "p_ly_head", text: "Letra de la Canción", style: "h3" },
              { type: "Text", key: "p_ly_text", text: lyricsData.text, style: "body" },
              ...(lyricsData.footer ? [{ type: "Text", key: "p_ly_foot", text: lyricsData.footer, style: "caption", color: "muted" }] : [])
            ] : [
              { type: "emptyState", key: "p_ly_empty", title: "Sin letra disponible", titleEn: "No lyrics available", text: "No se encontró letra para este tema.", icon: "subtitles" }
            ]
          }
        ]
      };
    } else if (currentTab === "upnext") {
      rootNode = await upNextNode(videoId);
    } else {
      const is8d = kino.config.get("audio8d") === true;
      const qual = kino.config.get("quality") || "aac";
      rootNode = {
        type: "Column",
        key: "p_opt_col",
        padding: 16,
        gap: 12,
        children: [
          { type: "Text", key: "p_opt_head", text: "Opciones de Sonido", style: "h3" },
          {
            type: "Card",
            key: "p_card_8d",
            padding: 12,
            children: [
              { type: "Text", key: "p_t_8d", text: "Audio 8D envolvente", style: "h4" },
              { type: "Text", key: "p_s_8d", text: is8d ? "Actualmente activo" : "Desactivado", color: "muted" },
              { type: "ElevatedButton", key: "btn_p_8d", labelText: is8d ? "Desactivar 8D" : "Activar 8D", icon: "bolt", onPressed: "toggle_panel_8d" }
            ]
          },
          {
            type: "Card",
            key: "p_card_qual",
            padding: 12,
            children: [
              { type: "Text", key: "p_t_q", text: "Formato de Audio", style: "h4" },
              { type: "Text", key: "p_s_q", text: qual === "opus" ? "Opus (mayor fidelidad)" : "AAC (alta compatibilidad)", color: "muted" },
              { type: "ElevatedButton", key: "btn_p_q", labelText: qual === "opus" ? "Cambiar a AAC" : "Cambiar a Opus", icon: "tune", onPressed: "toggle_panel_quality" }
            ]
          }
        ]
      };
    }

    return {
      format: "screen",
      title: "YouTube Music",
      tabs: [
        { id: "lyrics", label: "Letras", labelEn: "Lyrics" },
        { id: "upnext", label: "A continuación", labelEn: "Up next" },
        { id: "audio", label: "Opciones", labelEn: "Options" }
      ],
      tab: currentTab,
      root: rootNode
    };
  }

  // Legacy panel format
  const elements = [];
  if (currentTab === "lyrics") {
    const lyricsData = videoId ? await fetchLyrics(videoId) : null;
    elements.push({ type: "section", title: "Letra" });
    if (lyricsData && lyricsData.text) {
      elements.push({ type: "text", text: lyricsData.text });
      if (lyricsData.footer) elements.push({ type: "status", text: lyricsData.footer });
    } else {
      elements.push({ type: "status", text: "Sin letra disponible" });
    }
  } else if (currentTab === "upnext") {
    elements.push(...(await upNextElements(videoId)));
  } else {
    const is8d = kino.config.get("audio8d") === true;
    const qual = kino.config.get("quality") || "aac";
    elements.push({ type: "section", title: "Opciones" });
    elements.push({ type: "status", text: "Audio 8D: " + (is8d ? "Activo" : "Desactivado") });
    elements.push({ type: "button", key: "btn_p_8d", label: is8d ? "Desactivar 8D" : "Activar 8D" });
    elements.push({ type: "status", text: "Formato: " + qual.toUpperCase() });
    elements.push({ type: "button", key: "btn_p_q", label: "Alternar AAC/Opus" });
  }

  return {
    presentation: "panel",
    title: "YouTube Music",
    tabs: [
      { id: "lyrics", label: "Letras", labelEn: "Lyrics" },
      { id: "upnext", label: "A continuación", labelEn: "Up next" },
      { id: "audio", label: "Opciones", labelEn: "Options" }
    ],
    tab: currentTab,
    elements
  };
}

export async function panelAction(event, context) {
  const name = typeof event === "string" ? event : (event.name || event.key);
  const queued = await queueAction(name, typeof event === "string" ? "" : event.arg, context);
  if (queued) return queued;
  if (name === "toggle_panel_8d" || name === "btn_p_8d") {
    const cur = kino.config.get("audio8d") === true;
    return { toast: !cur ? "Audio 8D activado" : "Audio 8D desactivado", config: { audio8d: !cur } };
  }
  if (name === "toggle_panel_quality" || name === "btn_p_q") {
    const cur = kino.config.get("quality") === "opus" ? "aac" : "opus";
    return { toast: "Formato: " + cur.toUpperCase(), config: { quality: cur } };
  }
  return null;
}

export async function playerEvent(event, context) {
  return null;
}

// ---------------------------------------------------------------------------------------------
// Botón "Ver video" en el reproductor (capability "playerSlot", apiVersion 38)
// Se dibuja en el reproductor de música del celular ("music") y en el de la TV ("tv").
// ---------------------------------------------------------------------------------------------

const SLOT_VIDEO = "video";

// Kino 0.9.99 pasa la referencia de un título del plugin codificada: "plg1:<plugin>:<base64url(JSON)>".
// El JSON trae {"id":"t.<videoId>", ...}; de ahí se saca el videoId.
function decodePlgRef(ref) {
  const m = /^plg1:[^:]*:([A-Za-z0-9_-]+)$/.exec(String(ref || ""));
  if (!m) return null;
  try {
    let b = m[1].replace(/-/g, "+").replace(/_/g, "/");
    while (b.length % 4) b += "=";
    const bin = atob(b);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const j = JSON.parse(new TextDecoder("utf-8").decode(bytes));
    return j && typeof j === "object" ? j : null;
  } catch (e) {
    return null;
  }
}

// La pista que suena, solo si es de este plugin: { id, title } o null.
function slotTrack(context) {
  const c = context || {};
  if (c.foreign === true || c.live === true) return null;
  let p = parseRef(c.ref);
  const ok = (x) => !!x && x.type === "t" && /^[A-Za-z0-9_-]{11}$/.test(x.id);
  if (!ok(p) && /^plg1:/.test(String(c.ref || ""))) {
    const j = decodePlgRef(c.ref);
    const idOf = (v) => {
      const m = /^t\.([A-Za-z0-9_-]{11})$/.exec(String(v || "")) || /^t:([A-Za-z0-9_-]{11})/.exec(String(v || ""));
      return m ? m[1] : "";
    };
    let id = j ? idOf(j.id) || idOf(j.ref) || idOf(j.k) || idOf(j.r) : "";
    if (!id && j) {
      for (const k of Object.keys(j)) {
        id = idOf(j[k]);
        if (id) break;
      }
    }
    if (id) p = { type: "t", id, params: "", title: String((j && (j.title || j.t)) || c.title || "").slice(0, 200) };
  }
  if (!ok(p)) return null;
  return p;
}

export async function playerSlot(context) {
  await null;
  const c = context || {};
  const p = slotTrack(c);
  kino.log(
    "slot",
    "surface=" + String(c.surface || "-"),
    "kind=" + String(c.kind || "-"),
    "ref=" + String(c.ref || "").slice(0, 240),
    (c.foreign === true ? "foreign " : "") + (c.live === true ? "live " : "") + "-> " + (p ? "button" : "none"),
  );
  if (!p) return { items: [] };
  const linked = !!savedCookie();
  return { items: [{ id: SLOT_VIDEO, label: "Ver video", icon: linked ? "movie" : "lock" }] };
}

export async function playerSlotAction(event, context) {
  await null;
  const e = event || {};
  const c = (e && e.context) || context || {};
  const id = String(e.id || "");
  if (id !== SLOT_VIDEO) return null;
  const p = slotTrack(c);
  if (!p) return null;
  // El cambio lo hace Kino con su resolve() normal (ref "tv:"). Si no hay sesión, resolve() devuelve
  // el aviso "Para ver el video necesitas iniciar sesión en YouTube Music...".
  const title = String(c.title || p.title || "Video").slice(0, 200);
  // Busca el videoclip oficial y convierte la posición de la canción a la del videoclip con su segmentMap.
  const info = await videoPairInfo(p.id, title);
  const play = { ref: "tv:" + p.id + "|" + encodeURIComponent(title), kind: "movie", id: p.id, title };
  const pos = Number(c.positionMs);
  const basePos = Number.isFinite(pos) ? pos : 0;
  if (info && info.segments && info.segments.length) {
    play.positionMs = Math.max(0, Math.floor(mapVideoPosition(info.segments, basePos)));
  } else if (Number.isFinite(pos) && Math.floor(pos) > 0) {
    play.positionMs = Math.floor(pos);
  }
  return { play };
}
