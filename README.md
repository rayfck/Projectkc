# PROJECT KC

A mobile-first third-person 3D browser game prototype set in downtown Kansas City.

## Current build

Prototype 01 is a playable greybox foundation built with Babylon.js:
- Runs directly in mobile Safari and desktop browsers.
- Third-person follow camera with touch-look controls.
- Virtual movement joystick and keyboard fallback.
- Procedurally generated downtown block with roads, sidewalks, buildings, streetlights and simple city details.
- Basic player movement and building collision.
- Responsive rendering and clear loading/error states.

## Run it

The project is static: open `index.html` through a local web server or deploy the repository with GitHub Pages. Babylon.js is loaded from its official CDN, so an internet connection is required.

### GitHub Pages
1. Open **Settings → Pages**.
2. Set the source to **Deploy from a branch**.
3. Select **main** and **/(root)**, then save.
4. Wait for the Pages deployment to finish, then open the published URL on your iPhone.

## Controls
- **Touch:** left virtual joystick moves; drag the open game area to look.
- **Desktop:** WASD / arrow keys move; drag the game area to look.
- **Reset Camera:** restores the default follow-camera angle.

## Project structure
```
index.html
styles.css
src/main.js
docs/PROTOTYPE_01.md
```

## Roadmap
1. Stable mobile 3D foundation and downtown greybox.
2. Player animation, improved movement and camera.
3. Interactive downtown points of interest and mission loop.
4. Combat prototype and AI.
5. Audio, optimization, save data and expanded city streaming.

This is an original game project. Real-world Kansas City is the setting inspiration; art, characters, missions and assets will be developed specifically for Project KC.
