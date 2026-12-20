# SketchAhead implementation guide

## 1. What to show first

A host creates a room, a second player joins and the artist receives a private prompt. The server sends only the strokes to other players. At the reveal, open **Review in sketch lab**. Scrub backwards through the final drawing to see when the top guess changes. The lab replays pen distance, so the timing can differ from live play.

## 2. Runtime architecture

```mermaid
flowchart TD
  A["Drawing IDs and stroke coordinates"] --> B["train.py splits originals"]
  B --> C["matrix.js creates four views"]
  C --> D["engine.js measures each view"]
  D --> E["scikit-learn trains three classifiers"]
  E --> F["Export models and verify scores"]
  F --> G["models.json and results.json"]
  G --> H["build.js packages offline HTML"]
  G --> I["server.js handles API requests"]
  H --> J["Browser UI and offline play"]
  J -->|"/room actions and state"| I
  I --> K["game.js keeps one authoritative room state"]
  K --> L["engine.js scores visible ink"]
  L --> K
  I -->|"Snapshot for this player"| J
```

Use Node 22 or 24. No separate frontend deployment is required. The runtime has no npm dependencies. The page contains a copy of the same engine so that replay stays smooth and local play works when disconnected. In hosted mode, the server rescores lab inputs and adjudicates the shared game. The lab reports a local fallback if the scoring service cannot respond. A room needs a live server.

| File | Responsibility |
| --- | --- |
| `page.html`, `midnight.css` | Accessible labels, responsive navigation, dark glass panels and reduced-motion handling |
| `app.js` | Pointer capture, SVG ink, replay cursor, interactive decision paths, comparison and error analysis |
| `party.js` | Room controls, polling, shared-screen play, sound, challenge timing and local best score |
| `game.js` | Room lifecycle, hidden prompts, scoring, eligible actions, timeouts and rematches |
| `engine.js` | Cropping to visible ink, feature extraction, tree traversal, bag averages and boosting updates |
| `build.js` | Packages source, models, fonts and art into `index.html`. Edit the source and rebuild instead of editing the generated HTML |
| `data/*.jsonl`, `splits.json` | Coordinate pairs, source IDs and the membership of each split |
| `train.py`, `matrix.js` | Training, selection, export, test matrices and score parity checks |
| `server.js`, `render.yaml` | HTTP service and single-instance deployment |
| `room.test.js`, `http-room.js`, `test.js` | Room logic, two separate HTTP players, inference, UI state and error handling |
| `report.py` | Regenerates the PDF for the included experiment |

## 3. Interaction design

- **Play with friends.** Create a nickname, share a six-character code or invitation link and start with two to six players. Each player draws once. Prompt sampling is without replacement.
- **Local duo.** Play on one screen. The other player looks away while the artist reads the prompt. This mode relies on cooperation.
- **Daily challenge.** Five different held-out drawings are selected deterministically for each UTC date. Each round lasts 12 seconds. A player makes one guess. A correct answer earns 60 points and beating the AI earns an extra 40. The maximum is 500. Copy the result, try again and compare the best score stored on this device.
- **Try solo / Sketch lab.** Touch or drag to draw. An update follows each pen lift. Undo, clear, inspect training samples, replay an example or remove a stroke. A new freehand stroke replaces a loaded example. The eight categories are always available in the gallery.
- **How it works.** One tree shows the actual path. The bagging view lets you inspect each tree. Boosting lets you step through 45 rounds. A single score represents a preference among the eight objects, not a guarantee.
- **Results and suitability.** Compare mean validation and test macro F1, complete-sketch accuracy and the confusion matrix. Rows contain the original class and columns contain the model guess.

## 4. Multiplayer protocol

```mermaid
stateDiagram-v2
    [*] --> Lobby: Create room
    Lobby --> Lobby: Join by code
    Lobby --> Ready: Host starts
    Ready --> Draw: Artist confirms
    Ready --> Reveal: Prompt times out
    Draw --> Reveal: Guesses complete or clock expires
    Reveal --> Ready: Next artist
    Reveal --> Final: No turns left
    Final --> Lobby: Rematch
```

- **Lobby.** The host starts when at least two players are connected. A code identifies the room. A separate private player key authorises actions and stays in session storage. The invite link contains only the room code.
- **Ready.** The artist has 30 seconds to confirm. The UI conceals the prompt for other seats. Failure to confirm skips the turn.
- **Draw.** The clock runs for 35 seconds. The browser sends changed snapshots with a sequence number, at most once per 100 ms while the network is responsive. It polls for state roughly every 300 ms during play and about once a second in the lobby. The server discards stale sequences and checks the room, role, match and round. Strokes are arrays of integer coordinates on a 480 × 340 board. The game allows 80 strokes and 5,000 points.
- **Guess.** Each non-artist has two different choices and locks after the first correct one. The bot checks visible ink on incoming actions about every two seconds and on reveal. Its first correct check counts. The server clock determines the result, so latency matters.
- **Reveal.** A correct answer earns 60 and a strictly earlier correct answer than the AI earns 40 more. A correct answer also receives the bonus if the AI misses. The artist earns 60 if at least one player is correct. Ties at the top of the final table share the win.
- **Reconnect.** Reloading the same tab keeps its session key if storage is available. Inactive players are considered away after 30 seconds. An available player inherits hosting when required. An idle room expires after 30 minutes. A server restart drops all rooms. Avoid deploying during a live match.

## 5. Endpoints

| Method | Path | Result |
| --- | --- | --- |
| GET | `/` | Game and learning lab |
| GET | `/health` | Running state and selected model |
| GET | `/results` | Counts, F1, accuracy, matrices and export parity |
| GET | `/report.pdf`, `/demo.mp4` | Report and animated walkthrough |
| POST | `/predict` | Class scores, path, member scores and stage scores |
| POST | `/room` | Create, join, state, start, ready, ink, guess, next, rematch or leave |

Example prediction payload for a simple triangle-like stroke

```json
{"drawing":[[[30,150],[90,30],[160,150],[30,150]]]}
```

For the room endpoint, the first request can be `{"action":"create","name":"Ari"}`. To join, pass `action` set to `join`, the code and a unique nickname. Follow-up requests carry the code and private key. Mutations also include the current match token and round. See `http-room.js` for an executable example. The service returns 422 for invalid sketches, 400 for rejected room actions and 413 for oversized requests.

## 6. Research method

1. Load eight files containing 200 drawings each. Require unique source IDs and complete drawing sequences. Only coordinates enter the features. The object name is the target.
2. Use stratified 70/15/15 splits with seed 42. Keep each drawing in one split. Generate views at 25%, 50%, 75% and 100% of cumulative pen-down path length. A partial segment is interpolated, and pen lifts contribute no distance.
3. Compute a square frame from each visible prefix. The 58 inputs comprise six shape and stroke measurements, four direction fractions, eleven regional fractions, occupied-cell count and 36 cell fractions. The lab overlays a grid or region for supported threshold features.
4. Fit a tree of depth at most 9, a bag of 31 bootstrapped trees of depth at most 13 and 45 gradient boosting stages with depth-3 trees. Bagging samples training rows including partial views. The train/test boundary remains at drawing level.
5. Pick the highest mean validation macro F1. Inspect test performance once with that choice fixed. Full-drawing accuracy is a separate measurement. Four views per drawing are correlated and must not be described as four independent participants.
6. Export leaf distributions for the single tree and bag. Export scalar tree contributions and log class priors for boosting. Add the learning-rate-scaled contributions and apply softmax. Compare each exported score to Python on every saved view with tolerance `1e-8`.
7. For an explanation, leave out each complete stroke in turn and recompute all features. Highlight the removal that most reduces the original winner’s score. The same removal can also change the frame. It is a sensitivity test, not a causal explanation.

## 7. Release checks

Run `npm test` before pushing. It regenerates the standalone build, exercises UI state with a small DOM test double, checks all 128 gallery examples at every checkpoint, starts a temporary server, checks a pair of independent HTTP seats and runs a deterministic three-seat rules test. The automated suite does not certify a browser layout.

After deployment, use two devices to check touch drawing, invite links, countdown, second-turn role reversal, reconnect, score reveal, rematch, sound, reduced motion, offline HTML and report/video links. The server is designed for small private rooms. For a public tournament add rate limiting, moderation, shared durable room state and load testing first.

See [Render web services](https://render.com/docs/web-services), [blueprints](https://render.com/docs/blueprint-spec) and [free service limits](https://render.com/docs/free).
