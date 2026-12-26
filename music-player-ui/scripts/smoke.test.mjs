import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const readSource = (relativePath) => readFile(resolve(root, relativePath), "utf8");

test("the app keeps discovery and stream resolution separate", async () => {
  const resolver = await readSource("src/services/trackResolver.ts");
  const metadata = await readSource("src/services/metadataDiscovery.ts");
  const searchEngine = await readSource("src/services/searchEngine.ts");
  const tidal = await readSource("src/services/tidalApiFixed.ts");
  const tidalFacade = await readSource("src/services/tidalApi.ts");
  const app = await readSource("src/App.tsx");
  const browseShell = await readSource("src/components/apple/BrowseShell.tsx");
  const glassPlayerLogo = await readSource("public/glass-player-logo.svg");

  assert.match(resolver, /export const resolveTrackStream/);
  assert.match(resolver, /const tidal = await tryTidal/);
  assert.match(resolver, /const jio = await tryJioSaavn/);
  assert.match(resolver, /return tryITunesPreview/);
  assert.match(resolver, /candidate\.source !== "itunes"/);
  assert.match(resolver, /candidate\.isPreview !== true/);
  assert.match(metadata, /searchGlobalTracks/);
  assert.match(app, /sources: \["tidal", "itunes"\]/);
  assert.match(app, /resolveTrackStream\(metadataTrack/);
  assert.match(app, /resolved\.isPreview \|\| resolved\.source === "itunes"/);
  assert.match(app, /const resolutionRequestRef = useRef\(0\)/);
  assert.match(app, /const isCurrentResolution = \(\) =>/);
  assert.match(app, /verifiedPreview = resolved\.source === "itunes" && resolved\.isPreview === true/);
  assert.match(app, /verifiedFull/);
  assert.match(app, /streamResolution: resolved/);
  assert.match(app, /isPreview: resolvedPreview/);
  assert.match(app, /isPreview: result\.isPreview/);
  assert.match(searchEngine, /const results = await Promise\.allSettled\(searchTasks\.map/);
  assert.match(searchEngine, /if \(result\.status === 'fulfilled'\)/);
  assert.match(searchEngine, /Optional provider failures are isolated from the other indexes/);
  assert.match(searchEngine, /if \(response === null\)\s*\{/);
  assert.match(tidal, /const endpointUrls = readConfiguredEndpointUrls\(\)/);
  assert.doesNotMatch(tidal, /const DEFAULT_TIDAL_ENDPOINT/);
  assert.match(tidalFacade, /Keep the separate HiFi diagnostic module lazy/);
  assert.doesNotMatch(tidalFacade, /Enhanced Tidal API with HiFi endpoint loaded/);
  assert.match(app, /sources: \["jiosaavn"\]/);
  assert.match(app, /if \(results\.length === 0\)/);
  assert.match(app, /Preview only/);
  assert.match(app, /PREVIEW_FALLBACK_DURATION_SECONDS = 30/);
  assert.match(app, /initialPlaybackDuration/);
  assert.match(app, /mediaPlaybackDuration/);
  assert.match(app, /app-playback-state--\$\{playbackState\(currentTrack\)\}/);
  assert.match(app, /src=\{currentTrack\?\.audioSrc/);
  assert.match(browseShell, /glass-player-logo\.svg/);
  assert.match(glassPlayerLogo, /linearGradient id="glass"/);
});

test("a newer selection invalidates stale or aborted stream resolutions", async () => {
  const app = await readSource("src/App.tsx");

  assert.match(app, /const resolutionRequestRef = useRef\(0\)/);
  assert.match(app, /const requestId = resolutionRequestRef\.current \+ 1/);
  assert.match(app, /resolutionRequestRef\.current = requestId/);
  assert.match(app, /resolutionAbortRef\.current\?\.abort\(\)/);
  assert.match(app, /const isCurrentResolution = \(\) =>/);
  assert.match(app, /generation !== mediaGenerationRef\.current/);

  const resolutionAwait = app.indexOf("const resolved = await resolveTrackStream");
  const staleGuard = app.indexOf("if (!isCurrentResolution()) return;", resolutionAwait);
  const commit = app.indexOf("commitTrack(resolvedTrack, true)", staleGuard);
  assert.ok(resolutionAwait >= 0, "the selected result must await strict resolution");
  assert.ok(staleGuard > resolutionAwait, "stale results must be ignored after resolution settles");
  assert.ok(commit > staleGuard, "a stale result must be checked before committing playback");

  const commitTrack = app.indexOf("const commitTrack = useCallback");
  const invalidation = app.indexOf("invalidatePendingResolution();", commitTrack);
  assert.ok(invalidation > commitTrack, "newer queue/selection commits must abort older resolution");
});

test("the app waits for media readiness and owns immersive scroll cleanup", async () => {
  const app = await readSource("src/App.tsx");
  const immersive = await readSource("src/components/apple/ImmersivePlayer.tsx");
  const immersiveStyles = await readSource("src/components/apple/ImmersivePlayer.css");
  const syncedLyrics = await readSource("src/components/apple/SyncedLyrics.tsx");
  const browseStyles = await readSource("src/components/apple/BrowseShell.css");

  assert.match(app, /addEventListener\("loadedmetadata"/);
  assert.match(app, /addEventListener\("canplay"/);
  assert.match(app, /audio\.load\(\)/);
  assert.match(app, /event\.key !== "Escape"/);
  assert.match(app, /body\.style\.overflow = "hidden"/);
  assert.match(app, /body\.style\.overflow = previousBodyOverflow/);
  assert.doesNotMatch(immersive, /documentElement\.style\.overflow/);
  assert.match(app, /onClose=\{handleCloseImmersive\}/);
  assert.match(immersive, /className="apple-immersive-back-label">Back/);
  assert.match(immersiveStyles, /height:\s*100dvh/);
  assert.match(immersiveStyles, /\.apple-immersive-player__content[\s\S]*?overflow:\s*hidden/);
  assert.match(immersiveStyles, /\.apple-immersive-player__lyrics[\s\S]*?overflow:\s*hidden/);
  assert.match(immersiveStyles, /@media \(max-width: 900px\)[\s\S]*?flex-direction:\s*column/);
  assert.match(immersiveStyles, /width:\s*min\(100%, 31rem, 45dvh\)/);
  assert.match(syncedLyrics, /const lyricsScrollRef = useRef/);
  assert.match(syncedLyrics, /scrollContainer\.scrollTo/);
  assert.doesNotMatch(syncedLyrics, /scrollIntoView/);
  assert.match(browseStyles, /background:\s*var\(--apple-accent\)/);
});

test("every shelf's See All button opens a full listing", async () => {
  const browseShell = await readSource("src/components/apple/BrowseShell.tsx");
  const seeAllPage = await readSource("src/components/apple/SeeAllPage.tsx");
  const mediaItems = await readSource("src/components/apple/mediaItems.ts");

  assert.match(browseShell, /onClick=\{\(\) => openSeeAll\("songs", viralTitle, viralNote\)\}/);
  assert.match(browseShell, /onClick=\{\(\) => openSeeAll\("albums", albumsTitle, albumsNote\)\}/);
  assert.match(browseShell, /<SeeAllPage/);
  assert.match(browseShell, /allMediaItems/);
  assert.match(browseShell, /dedupeByAlbum\(allMediaItems\)/);
  assert.match(seeAllPage, /apple-see-all-page/);
  assert.match(seeAllPage, /apple-viral-grid/);
  assert.match(seeAllPage, /apple-album-grid/);
  assert.match(mediaItems, /export const dedupeByAlbum/);
});

test("the browse home ships curated pop recommendations and a persistent theme switch", async () => {  const browseShell = await readSource("src/components/apple/BrowseShell.tsx");
  const browseStyles = await readSource("src/components/apple/BrowseShell.css");
  const recommendationStart = browseShell.indexOf("const POPULAR_RECOMMENDATIONS");
  const recommendationEnd = browseShell.indexOf("];", recommendationStart);
  const recommendationSource = browseShell.slice(recommendationStart, recommendationEnd);

  assert.ok(recommendationStart >= 0, "the home needs a static recommendation catalog");
  assert.ok(recommendationEnd > recommendationStart, "the recommendation catalog must be closed");
  for (const title of [
    "Blinding Lights",
    "As It Was",
    "Flowers",
    "Levitating",
    "Shape of You",
    "Anti-Hero",
    "Cruel Summer",
    "Espresso",
    "Stay",
    "Watermelon Sugar",
    "Bad Guy",
    "Uptown Funk",
    "Cheap Thrills",
    "Dance Monkey",
  ]) {
    assert.match(recommendationSource, new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.doesNotMatch(recommendationSource, /audioUrl|previewUrl/, "recommendations must not invent playable URLs");
  assert.equal((recommendationSource.match(/artworkUrl:/g) ?? []).length, 14, "every recommendation needs album art");
  assert.equal((recommendationSource.match(/duration:/g) ?? []).length, 14, "every recommendation needs a metadata duration");
  assert.match(browseShell, /onSelectResult\(item\)/);
  assert.match(browseShell, /isCuratedSection/);
  assert.match(browseShell, /Top Pop Picks/);
  assert.match(browseShell, /Made for you/);
  assert.match(browseShell, /THEME_STORAGE_KEY = "glass-player-theme"/);
  assert.match(browseShell, /localStorage\.getItem\(THEME_STORAGE_KEY\)/);
  assert.match(browseShell, /localStorage\.setItem\(THEME_STORAGE_KEY, theme\)/);
  assert.match(browseShell, /apple-browse-shell--dark/);
  assert.match(browseStyles, /\.apple-browse-shell--dark\s*\{[^}]*color-scheme:\s*dark;/);
  assert.match(browseShell, /useState<BrowseSection>\("Home"\)/);
  assert.match(browseShell, /<HomeSpotlight onPlay=\{selectMedia\}/);
  assert.match(browseShell, /aria-label="Previous featured song"/);
  assert.match(browseShell, /aria-label="Next featured song"/);
  assert.match(browseStyles, /\.apple-viral-row--recommendation/);
});

test("autoplay suggestions and backend-free playlist imports are wired into the player", async () => {
  const app = await readSource("src/App.tsx");
  const browseShell = await readSource("src/components/apple/BrowseShell.tsx");
  const importer = await readSource("src/services/playlistImport.ts");

  assert.match(app, /AUTOPLAY_SUGGESTIONS_STORAGE_KEY/);
  assert.match(app, /handleAudioEnded/);
  assert.match(app, /handleSuggestionPlayback/);
  assert.match(app, /parsePlaylistImport/);
  assert.match(app, /importedPlaylistNames/);
  assert.match(browseShell, /Shuffle suggestions/);
  assert.match(browseShell, /onImportPlaylist/);
  assert.match(browseShell, /Bring in a playlist/);
  assert.match(importer, /export const parsePlaylistImport/);
  assert.match(importer, /createImportedPlaylistDedupeKey/);
});

test("an album click opens a dedicated album page with its full track list", async () => {
  const browseShell = await readSource("src/components/apple/BrowseShell.tsx");
  const albumPage = await readSource("src/components/apple/AlbumDetailPage.tsx");
  const albumLookup = await readSource("src/services/albumLookup.ts");

  assert.match(browseShell, /onClick=\{\(\) => openAlbum\(item\)\}/);
  assert.match(browseShell, /<AlbumDetailPage/);
  assert.match(browseShell, /lookupAlbum\(/);
  assert.match(browseShell, /onSelectResult\(albumTrackToSearchResult\(track\)\)/);
  assert.match(browseShell, /getLocalAlbumTracks/);
  assert.match(albumPage, /apple-album-track-list/);
  assert.match(albumPage, /onSelectTrack\(track\)/);
  assert.match(albumPage, /Back to browse/);
  assert.match(albumLookup, /ITUNES_LOOKUP_URL/);
  assert.match(albumLookup, /entity: "song"/);
});

test("the production build has a pinned, reproducible dependency manifest", async () => {
  const packageJson = JSON.parse(await readSource("package.json"));
  const lockfile = await readSource("package-lock.json");

  assert.equal(packageJson.scripts.dev, "node node_modules/vite/bin/vite.js");
  assert.equal(
    packageJson.scripts.build,
    "node node_modules/typescript/bin/tsc -b && node node_modules/vite/bin/vite.js build",
  );
  assert.equal(packageJson.scripts.lint, "node node_modules/eslint/bin/eslint.js .");
  assert.equal(packageJson.scripts.preview, "node node_modules/vite/bin/vite.js preview");
  assert.equal(
    packageJson.scripts.test,
    "node --test scripts/smoke.test.mjs scripts/lyrics.test.mjs scripts/jiosaavn.test.mjs scripts/playlist-import.test.mjs scripts/album-lookup.test.mjs scripts/media-items.test.mjs",
  );
  assert.match(lockfile, /\"lockfileVersion\"\s*:\s*\d+/);
});
