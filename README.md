# Our ideas board

A simple idea board for two people. Each type of idea (code, business...) is a big dot with its ideas around it. A second view shows the same ideas on a realistic 3D human brain, one person per hemisphere. Ideas can be compared side by side and linked.

| File | What it does |
|---|---|
| `index.html` | The page: list, editor, idea panel, saving |
| `graph.js` | The Ideas view |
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

The brain model combines modified scans and atlases: pycortex subject S1 (BSD 2-Clause), SUITPy cerebellum (MIT) and the Harvard-Oxford brainstem atlas (CC BY-SA 4.0). See `THIRD-PARTY-LICENSES.txt`. Blood vessels and colors are computed, not scanned.
