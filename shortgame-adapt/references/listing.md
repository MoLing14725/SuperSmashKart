# Prepare the listing

Create `listing.json` beside the ZIP, outside the build. Use paths relative to this JSON file.

```json
{
  "title": "Three in a row",
  "tagline": "Take turns lining up three marks.",
  "description": "Place Xs and Os on a shared three-by-three board. Get three marks across, down, or diagonally before the other player.",
  "devices": ["desktop", "mobile"],
  "orientation": "any",
  "multiplayer": true,
  "zip": "game.zip",
  "cover": "cover.png",
  "screenshots": ["shot-1.png", "shot-2.png", "shot-3.png", "shot-4.png"],
  "video": "gameplay.mp4"
}
```

- Title up to 160 characters, tagline up to 80, description from 40 to 24,000. Describe the round you played and the real controls. Add a `How to play` heading and controls when useful.
- The optional `sdk` field declares the SDK major version the game was built for and defaults to `1`.
- Declare only tested devices. The orientation is `portrait`, `landscape` or `any`. For fixed-size games optionally supply `aspectRatio` as width:height. Set `multiplayer` to true for a game with platform rooms or its own backend. Add `externalMultiplayer: true` for the latter.
- Use a real gameplay frame or existing game art for the 16:9 cover. Compose around an identifiable moment without stretching the game. Use PNG, JPEG, WebP or AVIF at 1280 × 720 or larger and at most 16 MiB.
- Optionally add `"screenshots": [...]` with up to 6 real 16:9 gameplay screenshots (PNG, JPEG, WebP or AVIF, recommended 1280 × 720 or larger, at most 16 MiB each) showing distinct mechanics, HUD states, or modes for the store gallery and featured carousel.
- Optionally add `"video": "gameplay.mp4"` for an actual recording. MP4 and WebM are accepted, up to 50 MiB and 60 seconds. Updates retain the existing media when its path is omitted.
