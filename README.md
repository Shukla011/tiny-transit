# Tiny Transit

Small city. Big decisions.

Tiny Transit is a daily city-network puzzle. Connect two homes to a school, hospital, and workplace with a limited road budget. After submitting, compare your network with the roads other players used.

## Run the game

Use Node.js 24 or newer.

```sh
npm ci
npm run build
npm start
```

Open [127.0.0.1:5173](http://127.0.0.1:5173). Use `npm run dev` for development. `PORT` changes the local port. The server binds to loopback, and saved results live in the ignored `.tiny-transit` directory. Set `TINY_TRANSIT_DB=:memory:` for an isolated session that clears on restart.

The [short gameplay recording](demo/Tiny-Transit.mp4) shows onboarding, a daily solve, and a labeled sample of the community overlay. The playable game starts with an empty results store.

## How it works

- Tap a clear tile to place a road and tap a road to remove it. Roads meet at their sides. Parks and water block roads, and buildings only serve as endpoints.
- Test Network previews the first available trip. Select a connected route in the checklist to preview that trip. Reduced-motion settings show a static trace.
- The first valid submission counts. Every home must reach every destination. Replays are unranked.
- The score is `round(600 + 200 × (B − R)/B + 200 × L/D)`. Here `B` is the budget, `R` is the road count, `L` is the sum of Manhattan distances, and `D` is the sum of shortest trip lengths. Ties share their rank.
- After five distinct browser sessions finish the same map, the Community Ghost Network shows the share of finishes that paved each tile. The result share text contains the score and road count.

## Implementation and checks

The React and TypeScript client renders the custom SVG board. Client and server both use the same breadth-first search and scoring engine. The Node server validates the active puzzle and version, accepts a layout for the session identified by a signed cookie, and saves the first valid result under a unique puzzle and session key in SQLite. Community counts and rank are computed from those saved results. Clearing the browser cookie starts a new anonymous local session. Drafts and undo history live in browser storage.

There are 14 versioned layout templates across four districts. Maps advance at midnight UTC and repeat after 14 days, with a distinct puzzle ID and independent results for each date. Keep existing version-one layouts and the date mapping stable to preserve historical scores.

```sh
npm run validate          # Verify all 14 stored solutions
npm test                  # Engine and local HTTP API tests
npm run test:ui           # Browser flow using the production build
```

The browser test uses Google Chrome if installed in its standard macOS location. Otherwise set `CHROME_PATH` to a Chrome executable or run `npx playwright install chromium` before the test. The HTTP and browser tests bind to loopback and use isolated data.

This is the independent portfolio build described in the specification. The automated checks cover the 360 px flow, keyboard control, reduced motion, slow puzzle loading, reload, concurrent submission retries, and the community reveal. The specification’s five-person usability session still needs participants.
