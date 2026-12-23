# HABIT.exe

**It learns you.**

HABIT.exe is an offline-first, single-player survival arcade prototype. The hunter observes repeated movement directions and begins firing counter-patterns toward the player's habitual escape route. Players can deliberately change rhythm or bait the hunter into learning a false pattern.

## Prototype features
- Responsive canvas arena for mobile and desktop.
- Keyboard controls (WASD / arrow keys) and on-screen touch controls.
- Adaptive hunter that tracks repeated movement and changes its attack pattern.
- Waves, health, score, hit feedback, readable boss wind-up telegraphs and restart loop.
- Pointer-captured mobile controls, focus-safe input clearing and pause/resume when the browser tab is hidden.
- Installable app manifest with a custom icon.
- No external art assets or gameplay libraries; Playgama Bridge is loaded from its official SDK CDN for platform integration.
- Service worker caches the game shell for repeat offline play after the first successful load.

## Run
Open `index.html` in a modern browser. For install/offline caching, serve the folder over HTTPS or localhost so the service worker can register.

## Controls
- Move: WASD / arrow keys or on-screen directional pad.
- Fire: Space or FIRE button.

## Status
Prototype build 0.1. This is not yet monetized, submitted to Playgama, or verified across a range of physical devices. Ads and analytics are intentionally excluded from this offline prototype.


## Playgama build

This HTML5 build integrates Playgama Bridge from its official stable CDN and includes `playgama-bridge-config.json` beside `index.html`. Player best score and sound preference use Bridge Storage; there is no browser-local persistence. The standalone fallback remains playable when the Bridge SDK is unavailable. The game is a small single-player prototype; Playgama QA and moderation are required before catalog publication.
