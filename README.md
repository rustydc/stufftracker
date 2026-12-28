# StuffTracker

An independent inventory tree and an interactive map of the systems connecting it.
Rust owns the graph model, collapse projection, layout and orthogonal routing. The
same core runs in the browser through WASM or natively on the Rust server. SQLite
stores the inventory and saved perspectives. The TypeScript shell renders SVG and
handles browser input.

## Run standalone

Prerequisites: Rust 1.95+, Node 22+, a C compiler (bundled SQLite), the
`wasm32-unknown-unknown` Rust target, `wasm-bindgen-cli` **0.2.114**, and the
Cap’n Proto compiler (`capnp`, tested with 1.0.2).

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.114 --locked
npm ci
npm run build
cargo run -p stufftracker
# Open http://127.0.0.1:8090
```

The server embeds the entire viewer, including WASM, into its binary. Build the
viewer before compiling the server. `STUFFTRACKER_STATE_DIR` defaults to `data/`;
the database is `stufftracker.sqlite3`. `STUFFTRACKER_BIND` defaults to
`127.0.0.1:8090`. Standalone mode is a trusted local app without user accounts.

A sample Juniper House inventory is seeded transactionally on first boot only.
It includes spaces, devices, power circuits, Ethernet/Wi-Fi, water, and an
automation. Subsequent boots preserve your data.

## Explore and edit

- Spaces are nested boxes: a house contains floors, floors contain rooms, and rooms
  contain devices. Drag a space header to move its entire subtree, or drag a device
  within its parent. Drag empty canvas/space interiors to pan; scroll to zoom;
  **Fit all** reframes.
- Click a card or a tree row to inspect it. Use a space's +/− button or double-click
  its card to collapse/expand. Collapse and layer toggles preserve all positions.
- Toggle power, network, water, and automation layers independently.
- **Add item** opens a form for the name, type and location. It starts inside
  the selected space or alongside a selected device. **Add inside** and the
  diagram sidebar's **+** always start inside the selection. Choose **Top
  level** to create another root. Cancelling leaves the inventory untouched.
- **Edit item** renames, changes type or moves the selection. Deleting an
  item asks for confirmation and shows how many items and connections are
  affected. **Save changes** commits pending edits to SQLite.
- Use **Add a connection** in the inspector to link endpoints. Choose a
  direction or undirected peers. Multiple targets make a hyperedge.
- **Details.** **Edit details** adds key/value details to a thing: text (an IP
  address, a model or serial number), a link for more information, or a file
  (a photo, a PDF manual) uploaded from your device. They show in the
  inspector, and search finds things by them.
- **Connections and ports.** Click a wire to inspect its connection: its
  layer, its ends (with ports), other links sharing the wire, and its details
  (a cable's label, length or colour, a circuit's wire gauge); rename it,
  change its layer, edit its details or delete it there. Click a breaker or
  port, on a faceplate or in the schedule, to inspect it: its position and
  rating, what it connects to, and its own details (a VLAN, a wire colour, the
  directory label, a multi-interface device's IP address). Ends, ports and
  connection lists all link to each other; phones show the same on the sheet.
- **Live status.** Things linked to Home Assistant (`home_assistant` links of
  kind `entity`, or `area` for a room) show their current state: a pill on the
  card ("on 78%", "21.4 °C", "open", "unavailable"; a linked room summarises
  its temperature, lights on and anything open) and a Home Assistant section
  in the inspector with each entity's state, attributes and last change.
  A `device` link (a Home Assistant device id) brings in all of that
  device's entities. The card picks the most useful state: a problem first,
  then whether it is reachable (a router-seen tracker reads online/offline,
  not "home"), then a reading such as temperature or power. Entities named
  for a port number ("Port 8 PoE", `…_port_8_poe_power`) belong to the
  port at that position: a switch's faceplate tags each port with its PoE
  draw, "PoE off" or "off", plus traffic where HA has the per-port RX/TX
  sensors turned on, and the port inspector lists them. On a switch faceplate
  each port number sits in a link light, like UniFi's own port view: green
  for gigabit, lime for fast ethernet, grey for nothing plugged in, dashed
  for switched off, with a bolt on PoE ports (amber when it is powering
  something). A switch with more than 8 ports is laid out in two columns,
  odd ports on the left and even on the right, like its front panel.
  Outline links show their document's title and open it. Status loads after
  the page draws and refreshes every 15 seconds; it never delays drawing or
  layout. Everyone who can open StuffTracker sees it.
- **Inventory** opens as a tree with live status, details and previews of
  contents or connection layers. Up to 24 items open fully expanded. Larger
  inventories show the roots and their immediate children. Use **Expand all**
  or **Collapse all** to change the whole tree.
- **Search** with **/** and filter by type using **All types**. The **?**
  button shows examples. Press **Down** to focus the first match, use the
  arrow keys to navigate, **Space** to check a row and **Enter** to inspect
  it. **Escape** in the search field clears the filters.
  Type in the filter box to narrow it, all terms must hold: plain words
  search everything; `key:value` searches a detail whose key starts with
  `key` (`ip:192.168`, `model:us8`), `key=value` matches exactly, `has:key`
  needs the detail, and `name:`, `kind:`, `in:` (inside a space),
  `status:` (live state, e.g. `status:offline`) and `is:checked` do what they
  say; `-` in front means "not", and quotes keep spaces together
  (`"IP address":10.0`). Matches show inside their (dimmed) spaces. Each row
  has a checkbox, and checks stay as you change the query, so you can
  gather things with several queries. **Review checked** shows all your
  checks together. **Back to results** restores the query and type filter.
  **Diagram N →** draws just the
  checked things (inside their spaces), with the usual hops and direction
  controls. **☰ List** comes back, checks intact. A trace ("What feeds this", "Show
  only this", a filter, picked things or a saved view with a focus) opens as
  a dialog over what you were looking at: **✓ Keep these** checks just what
  it shows and diagrams them, **＋ Add to checked** adds them to the checks
  and diagrams the lot, and **↩ Back** returns to where you were (the list
  or the previous diagram). A diagram of your checks, or a saved view, opens
  without the bar. **☰ List** in the toolbar goes back. **Diagram all** draws the
  whole inventory, and choosing a saved view opens it. A detail's key or ⧉
  button filters the list. Open `#everything` to start on the full diagram.
- **Flat diagrams, areas optional.** Diagrams are flat by default: every
  thing is its own card, and a space appears only where a connection ends on
  it. Things are arranged by flow (what feeds on the left, what it feeds to
  the right; unconnected things in a grid below, by area). Columns are
  ordered by where each thing's neighbours sit (a faceplate's port order
  counts, so a panel's breakers fan out in order), then neighbours swap
  while that removes crossings; each thing then lines up with the median of
  the things it connects to, at the port row where the wire lands, so chains
  run straight. A wire leaving a panel's left-column breaker
  sends what it feeds to the panel's left (and everything downstream keeps
  going left), so a panel feeds out to both its sides as it does on the
  wall. Then a quick search untangles it: swapping neighbours in a
  column and moving a card to another column (say, a second feeder to the
  far side of what it feeds), keeping each move that crosses less, scored
  by the straight lines between where wires land, with a charge for a port
  wire that would have to wrap around its card and a smaller one for
  running against the flow. **⟲ Re-arrange** lays the current diagram (or
  focus) out again this way, after dragging. In a panel faceplate, runs of two or more wholly
  empty rows fold into one dashed "⋯ spaces 23–36 empty ⋯" strip (the
  schedule still lists every space). Wires are routed by a cost search over a sparse grid around the
  cards (length, bends, crossings, running alongside other wires), leaving
  by whichever side, top and bottom included, suits where they go; each
  wire is then rerouted once knowing where the others went, and parallel
  runs are spread apart and ordered so they don't cross where they part
  (pins slide along a card's side to match). A faceplate's ports keep their
  rows. **Areas** in the toolbar draws spaces as nested containers instead
  (the older router, slower with a big inventory); the flat and nested
  arrangements are kept separately in the view.
- **Filters.** **Filter** (beside the saved views) shows only the things whose
  details match: pick a detail key (or Name, Kind, Any field), a test
  (contains, is, has, doesn't have) and a value, and combine conditions with
  all or any, with a live count of matches. Clicking a detail's key in the
  inspector shows everything with that key, ⧉ beside a value everything with
  the same value, and **Show matches on canvas** under the inventory search
  shows what the search finds. A thing also matches through its ports'
  details, and a connection that matches brings its ends. A filter is a focus: the focus bar widens it to
  the matches' neighbours (Only, 1, 2, 3, All hops), and it saves with a view.
- **Physical layouts.** A thing can carry ports: switch ports, breaker-panel
  spaces, or controller terminals. Edit them under **Physical layout & ports**:
  pick a layout (breaker panel, network switch, terminal strip), add ports one
  at a time or numbered in bulk, and give each an ID, starting position, pole
  count, tandem half (A/B), rating in amps, GFCI/AFCI/dual protection, and
  label. Breakers draw with their rating sideways on the handle, like the
  real thing, and a GF/AF/DF badge. Panels number spaces odd down the left
  and even down the right; a breaker of N poles covers position, position+2, …
  on its side (a 240 V breaker is 2), and tandem halves share one space. A
  linked breaker that changes half between spaces takes one half per space
  (type `B/A` for 7B/9A; a quad is 1A/3B plus 1B/3A), and non-adjacent spaces
  are drawn tied together. Type `main` as the position for a supply with no
  space of its own (main breaker, main lugs): it gets its own row on top,
  where incoming feeds land. A supply that has a position (a switch's uplink
  port, a breaker back-fed from a generator) stays in place: give it its
  number and tick **Supply**; it's marked with a caret on a switch, ▲ on a
  panel.
  Connections are assigned a port from the inspector's connection list. The
  inspector shows the port schedule (printable), and **Show physical layout**
  draws the thing as its faceplate, with each wire leaving from its own port
  and unassigned connections gathered on a "not assigned" row.
- **Focus.** **Show only this** shows a thing and what is one connection away;
  **↑ What feeds this** and **↓ What this feeds** trace sources or targets
  through directed connections. The focus bar changes direction and hops
  (1, 2, 3, all) and **Show everything** leaves it. Shift-click or shift-drag a
  lasso to pick several things, then **Show only these**. A focus starts with a compact layout of its own and keeps its own
  arrangement: drag things within it (swaps and pushes work as usual) and the
  focus remembers, while the full view's positions never change. Changing
  hops or direction keeps the arrangement; it saves with the view. Faceplates and focus are part of the view, so they save with it.
- **Save view** stores positions, folded branches, layer visibility, faceplates
  and focus separately from inventory data. Selecting a saved view and saving
  updates it.
- **Export viewer** downloads one self-contained HTML file with the current
  inventory and perspective, JS, CSS, and embedded Rust/WASM. Open it directly
  from disk, offline. Viewers can drag, expand/collapse, pan/zoom, toggle layers,
  and export another snapshot. They cannot edit the inventory or save to a server.
  Interaction is stateless unless exported again.

On narrow screens (phones) the inspector column is hidden. Tap a thing to open
its details in a bottom sheet: show only it, trace what feeds it or what it
feeds, toggle its physical layout, and read its port schedule and connections.
**Select** (beside the zoom controls) turns taps into picks and a drag into a
lasso, for **Show only these**. On a writable share you can add, edit, move,
delete and save items from a phone. Use the desktop inspector to edit details,
connections and ports.

## Darude grain

This is a separate repository, not a Darude workspace crate. It follows Darude's
[grain-authoring contract](https://github.com/rustydc/darude/blob/main/docs/grain-authoring.md).

On Linux, with the standalone build prerequisites plus Python 3:

```sh
scripts/pack-darude.sh
```

That produces `img.tar` beside `darude.app.yaml`. The packer includes the Rust
binary and its shared-library closure in a standard OCI archive, without Docker
or a dependency on the Darude checkout. Install the directory through
Darude's `POST /api/apps` with `{"appDir":"/absolute/path/to/stufftracker"}`.
State uses `DARUDE_STATE_DIR`; HTTP uses `DARUDE_HTTP_SOCKET`. After SQLite
setup and HTTP binding, the grain registers with `DARUDE_PLATFORM_SOCKET` and
announces its app-owned `stufftracker.v1` capability schema. Registration is the
Darude readiness signal. See [the capability API](docs/darude-api.md) for methods,
revision handling, permission rules, and examples.
A grain never binds a TCP listener. Missing Darude permissions fail closed for
writes: only `write` or `owner` in the proxy-injected `X-Darude-Permissions` allows
inventory or saved-view mutation. Read shares can rearrange their local view and
export snapshots. The app requires no egress.

### Live status in Darude

The grain declares two optional slots at registration, `home_assistant`
(`homeassistant.v1`, read) and `outline` (`outline.v1`, read), and requires
`self.v1` to pull their bindings at startup and on every wiring change. Wire
them from the Darude shell's powerbox (or `POST /api/powerbox/offer` with the
slot name). StuffTracker only reads: it cannot call services. `GET
/api/live/status` returns the states of linked entities and of the entities in
linked areas (cached 10 s; area membership 10 min), and `GET
/api/live/documents` the titles and URLs of linked Outline documents (cached
1 h); both answer `{"connected": false}` until wired. The client schemas are
copies of the bridges' (`crates/server/schemas/`).

## Model and API

Each entity has one parent and arbitrary external references
`{provider, kind, external_id}`. Home Assistant references will point to its areas,
devices or entities without making its hierarchy authoritative here. A sample
link is attached to the kitchen pendants; no live HA connection exists yet.

Entities also carry **details**: ordered key/value `properties`, each a `text`
value, a `link` (http, https or mailto, with an optional title), or a `file`
naming an uploaded attachment (a photo, a PDF manual). The inspector and the
phone sheet show them (images as thumbnails, other files as downloads), the
inspector's **Edit details** changes them, and the inventory search matches
detail keys and values. Attachments are stored in SQLite, named by the
SHA-256 of their bytes: `POST /api/attachments` (raw body, `Content-Type`,
URL-encoded `X-File-Name`, at most 25 MiB, write access) returns the
`{attachment, name, mime, size}` to put in a file detail, and
`GET /api/attachments/{id}` serves it. Images (not SVG), PDFs and plain text
open in the browser; anything else downloads; responses are `nosniff` and
sandboxed. A document may only name stored attachments, and an upload that no
detail refers to is removed a day later. The exported offline viewer lists
attachments by name but does not embed them.

Connections contain two or more unique entity endpoints. Endpoints have `source`,
`target`, or `peer` roles. One source and several targets represent fanout;
all peers represent an undirected connection; several source/target endpoints
can represent richer relationships. Each connection belongs to a layer.

The projection replaces hidden endpoints with visible collapsed ancestors and
bundles connections with identical visible endpoint/role sets and layer. Each
bundle routes branches to a shared junction inside the endpoints’ common ancestor. Orthogonal paths use a rectilinear
visibility grid and Dijkstra search with a bend penalty around card rectangles.
Positions are parent-relative offsets, allocated once and retained for hidden
entities. Rust computes nested container sizes and absolute frames. Dragging beyond a
parent grows its bounds, recursively expanding ancestors; bounds shrink again
to the current contents when that space is no longer needed. Dragging left or up
moves container origins while preserving sibling world positions. Moving a space translates all descendants
without rewriting their offsets. Siblings never overlap: dragging a box onto
another (covering a third of the smaller one, or its centre) swaps them, and
any remaining overlap pushes siblings aside, cascading through containers that
grow. Each drag frame is computed from the view the drag started with, so
pushed boxes spring back as the drag moves on, and is drawn with plain elbows
instead of routes; the full routing pass runs once on drop, in a Web Worker. Collapse retains expanded sibling slots so
neighbors stay fixed. Routing follows the hierarchy one level at a time: each space treats its immediate
child boxes as solid obstacles. A connection crosses each ancestor through a shared
boundary gateway, then continues through the containing space. Unrelated rooms
cannot become shortcuts, and branches cannot leave and re-enter an endpoint room.
Junctions are selected in nearby common-space corridors rather than at the far
edge of the floor. Room-local branches share the same gateway. Independent connections reserve separate tracks with a 10-unit
centerline gap (8 units of padding around 2-unit strokes). Device ports and room
gateways use separate attachment positions. All ports and space boundary crossings
use the left or right edge, with horizontal approaches; routing and subsequent
geometry optimization cannot introduce top/bottom entries.

Connections crossing the same region of the hierarchy prefer a shared corridor.
Lane pools are centered in gaps between expanded sibling footprints, with the
existing 10-unit separation. A source space linking to neighboring spaces uses
the same preferred gap, and lower hierarchy levels inherit the approach side.
Collapsed spaces retain their expanded footprint for corridor planning, keeping
these assignments stable. Affinity is a soft cost on vertical runs: long runs
prefer the shared lanes, while an obvious direct horizontal link stays straight.
The router tries distinct free-space regions and may relax affinity when needed
to fit a complete connection; side-only crossings and padding remain hard rules.

Parallel runs in either flow direction
respect this spacing; right-angle crossings remain allowed. Branches of the same
bundled connection may intentionally share trunks. Junction dots are derived from the union
of the final routed line segments: only points with three or four distinct
directions receive markers. Overlapping tails are deduplicated, so a solver anchor,
ordinary bend, or straight run does not automatically get a dot. Each connection
is analyzed independently; crossings of unrelated connections are not joins. Reservations affect routes,
not entity positions. A final geometry pass removes avoidable elbows across nested
space boundaries. It keeps endpoint attachment directions, required track
clearance, shared room entries, and existing branch joins, and rejects shortcuts
through unrelated rooms or room headers. Unshared boundary crossings may align
into a single straight run instead of adding a step for every nesting level. Shared tracks can also align as a unit: all incident branches and their
room crossings move together, and unused common tails to a solver anchor are
trimmed. Entity positions and endpoint ports remain fixed. If a corridor cannot fit a complete connection with the
required spacing, the layout reports it in `unrouted_connections` and the viewer
shows a “need more routing space” count instead of drawing overlapping or partial
connections. Moving a card
recomputes routes without relaying out neighbors. This is a starting engine,
not a full hierarchical channel router: partial-route trunk bundling across different connections, incremental route
caching and manual waypoints are future work.
Overlapping cards or congested corridors can make a connection unroutable; it is
reported rather than drawn through obstacles or without the required padding. Prototype limits are 500 entities/2,000 connections;
performance at those limits is not yet established.

| Endpoint               | Behavior                                                                     |
| ---------------------- | ---------------------------------------------------------------------------- |
| `GET api/document`     | `{revision, document}`                                                       |
| `PUT api/document`     | Validated atomic replacement with matching revision; stale revisions get 409 |
| `GET api/views`        | Saved perspectives                                                           |
| `POST api/views`       | Upsert `{id, name, view}`                                                    |
| `DELETE api/views/:id` | Delete perspective                                                           |
| `POST api/layout`      | Native layout of `{document, view}` using the same Rust crate                |
| `GET api/session`      | Whether this request can persist changes                                     |

SQLite uses WAL and a transaction for inventory writes. Schema v1 separates
entities, connections, layers, views, and the document revision. Entity/connection
payloads are JSON within those tables so model changes can evolve independently.
Concurrent inventory editors use revision checks; saved views currently use
last-write-wins. View layout version 2 stores parent-relative positions. Earlier
flat views rebuild coordinates once while retaining their collapse and layer
choices; saving the view persists the migrated geometry.

## Validation

```sh
npm run build
npm run check
npm run export:sample
cargo test --workspace
cargo fmt --all -- --check
# With a disposable sample server running (browser tests edit its inventory):
CHROMIUM_PATH=/usr/bin/chromium npm run test:browser
# Or omit CHROMIUM_PATH if using Playwright-managed Chromium.
cargo build --release -p stufftracker
npm run test:grain
python3 scripts/verify-oci.py img.tar
```

Browser coverage exercises real WASM rendering, dragging, stable collapse/filter
positions, saved views, directed connections, conflict handling, and a downloaded
HTML loaded offline with no HTTP requests. Managed Chrome blocks `file:` navigation
in this environment, so the test feeds the downloaded HTML directly to an offline
browser context. The Darude package should additionally
be verified against a running platform across cold start, restart and hibernation
before treating it as released. Capability-mediated Home Assistant integration
is deferred; `stufftracker.v1` can already read and write external-link metadata.

`test:grain` runs an isolated process with a disposable SQLite database and Unix
socket, checking readiness, share permissions, revision conflicts, saved views,
and state persistence across a stop/start. Full Darude sandbox/hibernation tests
require a running platform and are not covered by this process-level check.

`npm run export:sample` generates `work/sample-viewer.html` from the current
build and the sample inventory. It is a self-contained stateless viewer with the
nested-space layout. `POST api/move` accepts `{document, view, entity, position}`
and returns a view with a parent-constrained move, using the same Rust operation
as browser dragging; `position` is in world coordinates.

Routing retains per-connection attachment hints in saved views and offline exports.
Previous device ports and space gateways receive a hysteresis preference during
dragging, so nearly equal paths do not repeatedly swap attachment sides or slots.
Obstacle clearance and wire spacing remain hard constraints.

Mobile canvas gestures support two-finger pinch zoom and pan around the moving
finger midpoint. Lifting one finger continues panning without resuming a node drag.
Run `npm run test:mobile` for touch-input checks against the server and offline export.
