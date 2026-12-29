# MatchLayer

A manually controlled football scoreboard and transparent browser-source overlay for OBS Studio. Designed for live streaming with customizable club crests, match clocks, added time, penalties and goal animations.

**[Open MatchLayer](https://prajwal-match-layer.vercel.app/)** · [Source code](https://github.com/prajwal-purohit/Match-Layer) · [Portfolio](https://prajwalpurohit.vercel.app/)

## Features

- Single-page match controller with live overlay preview and a copyable OBS source URL.
- Manual score corrections, adjustable running clock, stoppage-time badge and penalty shootout counters.
- Searchable team directory, editable colors and names, and custom crest uploads.
- Transparent broadcast overlay with directional goal animations and optional team labels.
- Local Node.js mode with server-sent events; hosted Vercel sessions use temporary Runtime Cache without a separate database by default.

## Technology

HTML, CSS, JavaScript, Node.js, Server-Sent Events, Vercel Functions and Runtime Cache. Offline checks use Node's built-in test runner.

## Public website
Open the HTTPS dashboard in a browser that allows cookies. Wait for **Temporary sync** or **Hosted match**, click **Copy OBS URL** and paste the complete link into an OBS Browser Source at 800 × 180. Keep the controller tab open. No sign-in, personal API key or separate database is required for temporary sync. Refresh the OBS source after a long pause. If disconnected, use Retry sync. The downloadable HTML is an independent preview.

## Local Node mode
1. Unzip the folder. Install Node.js 22 or 24 and open a terminal inside MatchLayer. Run `npm start`. No npm install, keys or accounts needed.
2. Open http://localhost:4173 in one controlling browser. Keep the terminal running. The standalone HTML is an independent preview.
3. Click Copy OBS URL. In OBS add Browser Source, leave Local file unchecked, paste http://localhost:4173/overlay and set width 800 and height 180. Leave background transparent. Position the source in your scene. Use OBS setup for the selectable link. If another application occupies 4173, close that application before starting.
4. Edit each club, filter or search, select a result and Save team. Crests are shown by default. Full names may truncate, especially long ones. Accent colours and codes are editable suggestions. A missing crest leaves the name visible. Upload a transparent PNG, SVG, JPEG or WebP for local use. Images are resized in-browser to a transparent 240px square and sent to your local Node server or the configured hosted session. Use transparent originals to avoid a solid background.
5. Start or pause the clock. Selecting a phase pauses at its standard start. Set time takes absolute elapsed minutes and seconds, including while running. During a break, setting time returns to a playing phase inferred from the minutes. Choose the desired playing phase first for stoppage. Elapsed time continues normally past 45, 90, 105 and 120 minutes. Enter the announced minutes in Added time (min) to show a separate badge below the clock. Enter 0 or press Clear to hide it. Phase changes reset the badge. The announcement has no effect on the running clock. Select the break or end state yourself. No automatic cutoffs.
6. + Goal triggers the three-second side animation. Small minus and plus buttons correct scores silently. Penalty shootout has independent counters. Reset retains club details. Scores are manual only.

The loopback server stores a single match in memory and sends snapshots to OBS via Server-Sent Events. Restart clears it. Refresh the controller after a server restart. Use a trusted computer and one controller. Do not expose this unauthenticated server publicly.

## Vercel hosting
Deploy the repository root. The same controller and overlay use Vercel Runtime Cache in iad1 automatically if both Redis variables are absent. Cache is temporary, quota-limited and subject to eviction. Use the included local server for offline operation. Optional Upstash instructions, timing limits and recovery steps are in [docs/VERCEL.md](docs/VERCEL.md). Run `npm test` for offline checks.

## 2026/27 reference snapshot
- Champions League league phase, provisional 36 https://www.uefa.com/uefachampionsleague/clubs/
- La Liga 20 https://www.laliga.com/en-US/laliga-easports/clubs
- Copa pool includes top flight plus named clubs and starred preliminary candidates from the RFEF draw, not a final entrant list https://rfef.es/es/noticias/conocida-la-distribucion-de-los-grupos-para-el-sorteo-de-la-primera-eliminatoria
- The searchable index is stored in catalogue.js and embedded in the standalone preview. Crest paths come from https://github.com/JoseArroyave/football-logos tree 5ab11fed47427b3003f4b276554491fe683387b1. Real Madrid, Barcelona, Manchester United, Manchester City, Portugal, England and Argentina are embedded for offline preview. Other linked images load from GitHub on selection and require internet. Some clubs need uploads. Club marks belong to their respective rights holders. Check permission before public streaming.
- Barlow Condensed Bold embedded under the SIL Open Font License, see docs/OFL.txt.

## Team directory and controls
Use Edit on either side. Search by name, common code or country, select an entry and save. The list renders 45 rows at a time without fetching images. All Teams includes 4,765 directory graphics plus name-only entries. Artwork detection uses filenames, so alternate graphics, duplicate clubs, historical sides and competitions can appear. The national filter includes 228 national or representative sides plus Portugal using its federation emblem. No flag substitutions. Check editable codes before broadcast.

The 2026/27 league filters are confined to the listed top-flight clubs. The FA Cup includes the 743 accepted names from The FA's PDF, with 334 directory matches by name or alias. More English entries are separate and unconfirmed. Check the badge when names are similar. See docs/SOURCES.md for the added official references.

The side determines the initial Home kit or Away kit preset. Click either preset for a clash, or use Manual colour and Save team. The nine researched pairs represent approximate dominant shirt shades for Real Madrid, Barcelona, Atlético Madrid, Arsenal, Bayern, Manchester United, Manchester City, Liverpool and PSG. Stripes, gradients and secondary colours are simplified. Suggested colours for other sides can reflect familiar club branding. Generic blue and white are placeholders when colours are unknown. Check the actual match shirts.

## Broadcast
The compact top-left graphic uses a central clock below the score. Crests only is the default. Choose codes or full names to add a label row. Missing crests show the team code. Leave room on the right for goal animations. The number changes immediately. + GOAL triggers the scoring crest and a directional banner, with initials if the image fails. Use − or +1 for silent corrections. Fade goals swaps the broadcast pop for a gentler transition. The controller respects reduced motion for button transitions. Select a 60 fps browser source where supported and verify smoothness on your own machine.

## Source layout
- public/index.html and public/css/styles.css provide the dashboard and transparent overlay.
- public/js contains controls, hosted transport and the team catalogue.
- public/assets, the web manifest and service worker support the app shell.
- server/server.js is the local loopback server.
- api/match.js and vercel.json provide hosted sync and routes.
- tests contains dependency-free Node tests. docs contains hosting guidance, sources and the font licence.
