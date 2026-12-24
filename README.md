# Our ideas board

An idea board for two people that looks like outer space. Each type of idea (code, business...) is a sun, and its ideas are planets moving slowly around it: yellow for one person, blue for the other. Ideas can be compared side by side and linked. A second view shows the same ideas on a realistic 3D human brain. The page is in English and French.

"Ask Claude" suggests links between both people's ideas, or first steps for one idea. Nothing is sent before someone clicks, it counts toward that person's own Claude plan, and nothing Claude says is saved before a second click.

| File | What it does |
|---|---|
| `index.html` | The page: list, editor, idea panel, saving, languages, Claude's help |
| `graph.js` | The Space view; every planet and sun is computed, no pictures |
| `outfit.woff2` | The Outfit typeface |
| `brain.js`, `brain.json` | The Brain view and its 3D model |
| `check.cjs` | Self-check |

## Where it runs

The page is a Claude artifact and saves ideas in the artifact's own database. Opened anywhere else, GitHub Pages included, it loads but cannot save or show ideas. No ideas are stored in this repository.

## Check

Needs Node.js and Playwright.

```bash
node check.cjs
```

Pass the folder of an unpacked `three@0.170.0` npm package to test the 3D brain too.

## Credits

The brain model combines modified scans and atlases: pycortex subject S1 (BSD 2-Clause), SUITPy cerebellum (MIT) and the Harvard-Oxford brainstem atlas (CC BY-SA 4.0). See `THIRD-PARTY-LICENSES.txt`. Blood vessels and colors are computed, not scanned. The Outfit typeface is under the SIL Open Font License 1.1, in the same file.
