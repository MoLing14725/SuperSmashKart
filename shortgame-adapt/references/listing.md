# Prepare the listing

Create `listing.json` beside the ZIP, outside the build. Use paths relative to this JSON file.

```json
{
  "analysis": {
    "language": "en",
    "observedInputs": ["mouse", "touch"],
    "text": "Take turns placing a mark. Line up three to win."
  },
  "title": "Three in a row",
  "tagline": "Take turns lining up three marks.",
  "description": "Place Xs and Os on a shared three-by-three board. Get three marks across, down, or diagonally before the other player.",
  "genre": "card-board",
  "playTags": ["turn-based", "strategy"],
  "guide": {
    "min": 2,
    "max": 2,
    "inputs": ["mouse", "touch"],
    "keyboard": "Click – Place a mark in an empty square",
    "touch": "Tap – Place a mark in an empty square"
  },
  "devices": ["desktop", "mobile"],
  "orientation": "any",
  "multiplayer": true,
  "externalMultiplayer": false,
  "initialVisibility": "public",
  "zip": "game.zip",
  "cover": "cover.png",
  "screenshots": ["shot-1.png", "shot-2.png", "shot-3.png", "shot-4.png"],
  "video": "gameplay.mp4"
}
```

The CLI runs the same listing analysis as the upload page. It uses bounded client-code hints, the room configuration and up to five distinct screenshots selected for upload. The analysis object is separate from the public listing. Use the requested ShortGame locale (default en). Record only keyboard, mouse and touch modes actually tried, and up to 3,000 characters of visible instructions. Exclude private content and typed text. Never include credentials or source code.

Use author-approved values whenever available. High-confidence suggestions fill gaps. If you need help with a field, leave it blank and check the response before release. Medium and low confidence suggestions require review. Never infer mobile compatibility or player counts from artwork. For updates retain the owner's metadata and specify changes explicitly.

The upload page and Adapt check the same fields before release. Required for a new game: ZIP, cover, title, tagline, description, tested devices, orientation and player mode. Fix every field in `needs_review.missing` before staging again. Keep the author’s wording unless they approve a change.

- Title up to 160 characters, tagline up to 80, description from 40 to 24,000. Describe the round you played and the real controls. Keep the objective and winning condition in the description. Put controls in the structured guide.
- Optionally choose one verified `genre` from action, puzzle, arcade, racing, shooter, sports, strategy, casual, adventure, simulation, card-board, rpg, platformer, rhythm, fighting, survival. Set multiplayer separately.
- Automatically choose 3–5 concise, distinct `playTags` describing observed mechanics, goals or modes. For a game where one tap jumps over obstacles to beat a record, examples include `["one button", "timing", "obstacle avoidance", "high score"]`. Avoid repeating the genre, title, device names or generic praise. Use only supported tags, up to 8 of 1–32 characters each, without commas, slashes or backslashes.
- Optional controls. `guide.inputs` accepts keyboard, mouse and touch. Write one key or gesture followed by a dash and its action per line (for example `Space – Jump`) in `guide.keyboard` (desktop) and `guide.touch` (mobile), up to 2,000 characters each. Only include tested actions. Use at most six essential controls per device, one short key or gesture – action per line, most important first. The first three are shown by default. Limit each key or gesture to 24 characters and the action to 56. No walkthroughs, credits, source names or URLs in controls. For multiplayer include known `min` (1–10,000) and `max` (2–10,000) with min ≤ max. Omit counts for single player.
- For a credited original author, use `"credit": {"name":"Original creator","url":"https://example.org"}` with the real name (≤100) and optional HTTPS link (≤2,048). For updates add `notes` (≤1,000) describing actual changes. Never invent credits or changes.
- Confirm `initialVisibility` with the owner before the first release. Choices are public (listed), unlisted (link only), private (owner only). Staging keeps the game unpublished. Existing releases retain their visibility.
- On updates, omitted optional fields retain their saved values. Explicitly clear with `playTags: []`, `guide: {}`, `screenshots: []`, `genre: null`, `aspectRatio: null`, `credit: null` or `removeVideo: true` only if requested. Omit the video file when removing it.
- The optional `sdk` field declares the SDK major version the game was built for and defaults to `1`.
- Declare only tested devices. The orientation is `portrait`, `landscape` or `any`. For fixed-size games optionally supply `aspectRatio` as width:height. Set `multiplayer` to true for a game with platform rooms or its own backend. Add `externalMultiplayer: true` for the latter.
- Use a real gameplay frame or existing game art for the cover. Covers and screenshots accept PNG, JPEG, WebP or AVIF up to 16 MiB and 40 megapixels each. Prefer 1280 × 720 or larger. Any aspect ratio is accepted. Keep the full image. ShortGame fits it into 16:9 and fills empty space with a blurred background. Do not crop, stretch or add bars.
- Optionally add `"screenshots": [...]` with up to 6 real gameplay screenshots showing distinct mechanics, HUD states, or modes for the store gallery and featured carousel.
- Optionally add `"video": "gameplay.mp4"` for an actual recording. MP4 and WebM are accepted, up to 50 MiB and 60 seconds. Aim for 20 seconds of action and 3–5 sharp, distinct screenshots. Skip loading screens and black frames. ShortGame makes the silent card preview automatically. Updates retain the existing media when its path is omitted.
