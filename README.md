# Atlas

**English** · [Traditional Chinese](README.zh-Hant.md) · [Simplified Chinese](README.zh-Hans.md)

**Live demo: [status.yddsfj.uk](https://status.yddsfj.uk)** (the banner picture there is the site owner's own and doesn't ship with the theme)

![Atlas: globe with node topology, dark appearance](preview.png)

A theme for the [monitor](https://monitor-document.pages.dev/) server probe: a globe / flat world map with the nodes lit on it, a node topology drawn as arches, node cards, a table, latency charts and detail pages. Light or dark; Traditional Chinese, Simplified Chinese or English.

The theme works on any hub as it is. Four extras are **optional** and need a little setup on your side, because they run on your servers rather than in the browser: [real routes](#real-routes), a [submarine cable map](#submarine-cable-map) , [streaming checks](#streaming-checks) and the [return path to China](#return-path-to-china). Without them the theme simply doesn't show those parts.

## Install

In the hub's admin panel, open the Themes page and install from a repository, using this repository's URL (the hub fetches `theme.tar.gz` from the latest release). Or download `theme.tar.gz` from Releases and upload it on the same page.

### Komari (paused)

Komari support is paused and no longer released; the code below stays for reference. The same theme runs on [Komari](https://github.com/komari-monitor/komari) (1.6 or later): download `atlas-komari.zip` from Releases and upload it on the theme settings page of Komari's admin panel. Settings appear on Komari's theme settings page. Live data comes from Komari's public API (`/api/nodes`, `/api/rpc2` `common:getNodesLatestStatus`, `/api/records/load` and `/api/records/ping`); Komari's ping tasks show as the latency probes, and the traffic column shows Komari's traffic counter. Topology and location lines take node names (or `#<uuid>`).

Your own data (routes, streaming snapshot) is keyed by the monitor hub's node ids; `node scripts/komari-ids.mjs` matches both hubs' nodes by name and writes `src/data/ids.json`, then `npm run pack:komari` builds `atlas-komari.zip` with it. `npm run dev:komari` proxies to `KOMARI_HUB` from `.env.local`. The live relay (`relay/`) is written for the monitor hub; on Komari the theme falls back to the bundled snapshots.

## Settings (admin panel → Themes → Atlas → Settings)

The panel shows the setting names in Chinese; the key each one is stored under is given in brackets.

- **Node locations** (`locations`): one line per node, `name or #id = city` or `= lat,lng`. Nodes without a line are placed by a city keyword in their name (English, Chinese or IATA code, see `src/lib/geo.ts`), then by country.
  ```
  Tokyo Node A = Osaka
  #8 = -36.85,174.76
  ```
- **Node topology** (`topology`): one chain per line, hops joined by `->`. A hop is a node name, `#id`, a city name or `lat,lng`; text after `|` is the label.
  ```
  Guangzhou -> HK Relay -> SG Node | relay
  #1 -> #4 | exit
  ```
  Links are blue and animated while every node on them is online, red and dashed otherwise. With no custom topology, the hub node (`topology_hub`, or else the first node) is linked to every other node.
- Map mode, auto-rotation, lit countries, map labels, grey-out of cables no route rides, summary tiles, which latency probes the cards show, offline ordering, a notice line, and the switches for the optional extras.

- **Banner** (`show_hero`, `hero_*`) above the overview: eyebrow, headline (the site name when empty), subtitle and a live status line, over your own pictures (one `name | https://url | focus` per line, focus being the `x% y%` spot to keep in frame, e.g. a face; the banner keeps one shape as the screen widens, so that spot stays whole; switched with the arrows, optionally rotating) and an optional corner avatar. The status line can show the fleet's total value (`show_hero_value`, `value_currency`, `value_rates`): every priced node scaled from its billing cycle to a year and summed, other currencies converted with your own rates (one `CNY = 0.14` per line), nothing fetched from outside. No artwork ships with the theme. It can be switched off.
- **Background image** (`background_url`, `background_blur`, `background_dim`; glass: `glass`, `glass_blur`, `glass_opacity`): with one set, panels turn to frosted glass, its blur and opacity adjustable. Visitors can use their own picture instead (a URL, or an upload that stays in their browser), tune it, or switch it off in ⚙.

- **Archive** (`show_archive`, `archived_nodes`): machines no longer renewed leave the lists, the map's points, the summary and the yearly value, and sit in a collapsed "Archive" section under the lists with their service period, place, specs, price, traffic totals, a latency summary and their lines to China. The countries they were in stay lit on the map in a fainter, dashed style, their places drawn as hollow rings. The hub keeps only recent history, so freeze a record into your own package when you archive: `node scripts/archive.mjs --ssh <hub ssh alias> 6 7` (`--refresh` to take it again, `--drop 7` to take one out). Without your own package, list names or `#id`s in `archived_nodes`. Turn the nodes' notifications off in the panel so they stop raising offline alerts.

Clicking a node in the cards, table or latency view opens its details in a dialog (resources, network and traffic, latency and loss, server info, with a time range); "Full details" opens the full page. Esc or Back closes it.

The map zooms with Ctrl/⌘ + wheel or the +/− buttons, so plain scrolling still scrolls the page.

## Optional extras

| Extra | What it shows | What you need |
|---|---|---|
| Real routes | each topology link along the path packets take, coloured by network (AS) | SSH to one node with `mtr`; Node.js locally; build your own package |
| Submarine cable map | sea crossings along cables, a cable base map | the TeleGeography 2022 snapshot (non-commercial licence) |
| Streaming checks | Netflix / Disney+ / ChatGPT … per node | a snapshot over SSH, or the live relay on the hub |
| Return path to China | the line each node takes back to China Telecom / Unicom / Mobile (CN2 GIA, 9929, CMI …) | a snapshot over SSH, or typed into the settings |

Real routes and snapshot streaming checks are baked into **your own build**: generate the data, then `npm run pack` and upload that `theme.tar.gz` to your hub. The data lands in `src/data/` and `scripts/data/`, which are git-ignored and never part of the public release.

### Real routes

The "Routes" map button (and the "Real routes" switch in ⚙) redraws each topology link along the real path, coloured by network, with a legend and an AS-by-AS timeline in the node sidebar.

```bash
cp routes.local.example.json routes.local.json   # then fill in your nodes
node scripts/routes.mjs          # every link listed in routes.local.json
node scripts/routes.mjs 1>3      # just one link, merged into the existing data
node scripts/routes.mjs --replan # no tracing: redo only the sea crossings
npm run pack
```

`routes.local.json` (git-ignored) maps hub node IDs to an SSH alias, the address to trace and the node's coordinates; `"links": ["1>*"]` traces from node 1 to every other node. For each link the script SSHes into the source and runs `mtr --json`, then places routers by the city codes in their reverse DNS (`syd14`, `sjc01`, `tokyjp05`, Equinix `me1` …), falling back to ip-api.com, and discards any location the RTT makes physically impossible or that sends the path on a detour. Router addresses (never the nodes' own) go to ip-api.com for that lookup; unnamed AS numbers are looked up on RIPEstat. The written `src/data/routes.json` holds only AS numbers, cities, coordinates and RTTs, and both the script and `npm run pack` refuse to continue if a node address would end up in the bundle.

Without the cable data below, sea crossings are drawn as plain water paths over a 0.25° raster of Natural Earth land (public domain, via `world-atlas`).

**Live mode**: with the relay from [`relay/`](relay/README.md) installed, routes are traced by the relay instead (from the source node to every node, daily, and when a logged-in admin presses "Trace route" / "Trace again"), new nodes included as soon as their agent runs; no repacking.

Caveats: a traceroute shows one direction only (the return path can differ), routes change, and which cable carries a leg is an inference; re-run and repack to refresh.

### Submarine cable map

With it, sea crossings follow submarine cables and the full cable map is drawn underneath in TeleGeography's colours (name, ready-for-service year, length and owners on hover). The data is TeleGeography's Submarine Cable Map as TeleGeography published it on GitHub under **CC BY-NC-SA 3.0** (last snapshot 2022-08-05, 516 cables, 1,375 landing stations). The repository has since been taken down; the Internet Archive keeps the snapshot (`web.archive.org/web/2022*/github.com/telegeography/www.submarinecablemap.com`). It is **not included here**: the licence is non-commercial, so import it yourself only for a non-commercial status page.

```bash
node scripts/import-cables.mjs <path to …/web/public/api/v3>   # from the repository archive
node scripts/routes.mjs --replan
npm run pack
```

This writes `scripts/data/submarine-cables.json` (for matching) and `src/data/cables.json` (the base map, loaded only when routes are shown). Both stay under CC BY-NC-SA 3.0; the map credits TeleGeography in its corner whenever the cables are shown. See `scripts/data/README.md`.

A traceroute can't name the cable, so for each leg between two shores `scripts/lib/cables.mjs` finds the cheapest path through a graph of every in-service cable's drawing: by land to a landing in reach (same country and landmass, or under 300 km), along one or more cables (each extra system costs a little, stations within 60 km count as one), by land to the far waypoint; cables the carrier co-owns are a fifth cheaper. Cables still planned in the snapshot are drawn dashed but never matched. The lines are TeleGeography's stylised drawings, not surveyed routes, and the snapshot predates cables opened after mid-2022.

### Streaming checks

Node details, the sidebar and the node cards show whether streaming and AI services work from each node: Netflix (full / originals only), Disney+, YouTube Premium, Prime Video, ChatGPT (full / web only), Claude, Gemini, Bilibili HK/MO/TW, Abema, Spotify and TikTok, each with the country the service places the node in (amber when it differs from the node's own country). Two ways to feed it:

- **Snapshot**, baked into your build:
  ```bash
  node scripts/media.mjs           # every node in routes.local.json with an ssh alias
  node scripts/media.mjs 2 7       # just these nodes, merged into the existing data
  node scripts/media.mjs --local   # run the probes on this machine, print only
  npm run pack
  ```
  The script pipes `scripts/lib/media-check.sh` into `sh -s` over SSH: plain IPv4 HTTPS requests with curl, nothing installed on the node. A node whose `mtr` runs as another user is checked as that user too. Only verdicts and country codes are written.
- **Live**, with the relay from [`relay/`](relay/README.md) next to the hub: results come from it, nodes re-check once a day on their own, and a logged-in admin gets "Check now" / "Check again" buttons; a request is picked up within a minute. This works with the public release too, no rebuild needed: the theme looks for the relay at `/atlas-media/` and uses it when it answers.

Without either, the section isn't shown. Bahamut Anime Crazy isn't included: it answers scripted requests with a 403 whatever the region. TikTok sometimes serves a challenge page to datacenter addresses, shown as "Unknown".

### Return path to China

Cards, the table, node details and the map's side panel mark the line each node's traffic takes back to the three Chinese carriers. **Optimised lines** wear an amber tint and a medal: CN2 GIA, CTG GIA / CTG, 9929, CUG (10099), CMIN2. **Standard lines** keep the panel's own quiet tint: 163, CN2 GT, 4837, CMI, CMNET. The details also list the networks crossed and where the answer came from.

- **Snapshot**: each node traces to China Telecom, Unicom and Mobile in Fujian (the same addresses as the hub's Fujian latency tasks, TCP port 80); the line follows from the backbones the path crosses. Bundled into your own package:
  ```bash
  node scripts/china-lines.mjs                # nodes in routes.local.json with an ssh alias
  node scripts/china-lines.mjs 2 5            # only these, merged into the existing data
  node scripts/china-lines.mjs 12=jp-tokyo    # a node not in routes.local.json: hub id=ssh alias
  node scripts/china-lines.mjs --reclassify   # no tracing: decide the saved paths again
  npm run pack
  ```
  Nothing is installed on the nodes; the script uses what's there: `traceroute -T -p 80` as root, else `mtr`, busybox `traceroute -I`, UDP `traceroute`, or TTL-limited `ping`. The rules: 59.43 (AS4809) without 202.97 is CN2 GIA, with it CN2 GT, and via CTGNet (AS23764) abroad CTG GIA; AS9929 is 9929, AS10099 CUG; AS58807 is CMIN2, AS58453 CMI; only the 163, 4837 or CMNET backbones mean a standard line. When the handover into the carrier isn't seen (routers silent all the way to the destination) the line is unknown and not shown. Other routers' networks come from ip-api.com; the output holds AS numbers and line names only, no addresses.
- **By hand** (`cn_lines`): one `name or #id = CT CN2 GIA, CU 9929, CM CMI` per line (the carriers' Chinese names work too); it wins over the snapshot. A carrier can be left out, and `-` hides it. `show_cn_lines` turns the whole thing off.

Traceroute sees one direction only, and return paths change over time and with the hour.

## Language and appearance

The interface comes in Traditional Chinese, Simplified Chinese and English (the globe button in the top bar), and light or dark (the moon / sun button; the settings menu also offers "system"). The site's defaults are theme settings (`default_lang`, `color_scheme`); a visitor's choice is kept in their browser. Strings live in `src/lib/i18n.ts`, written in Traditional Chinese in the code and looked up there for the other two.

## Development

```bash
npm ci
echo MONITOR_HUB=https://status.example.com > .env.local   # a hub with its public page on
npm run dev          # proxies /api, the WebSocket and /atlas-media to MONITOR_HUB
```

While developing, `theme.dev.json` (git-ignored, optional) stands in for the settings an owner would save in the panel; it is never part of the build.

```bash
npm run pack         # your build: type-check, build with your local data, write theme.tar.gz
npm run pack:base    # the public build: same, but leaves src/data out even if it exists
```

## Releasing

Bump `version` in `theme.json`, commit, and push a tag `v<version>`. The workflow in `.github/workflows/release.yml` builds the base theme from the clean checkout and publishes it as the release asset `theme.tar.gz`.

## Pages

`/` (overview: map, roster, summary), `/cards`, `/table`, `/latency` and `/node/{id}` (live gauges plus history charts). The hub serves `index.html` for all of them. Data comes from `/api/me`, `/api/nodes`, `/api/ws`, `/api/nodes/{id}/metrics` and `/api/themes/atlas/config`, plus `/favicon.svg` and, if present, `/atlas-media/results`. Allow these if a WAF or reverse proxy whitelists paths.

## Licence

The code is MIT (see `LICENSE`). The optional cable data keeps its own CC BY-NC-SA 3.0 licence and isn't in the repository.
