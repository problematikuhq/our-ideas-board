# Our ideas board

An idea board for two people that looks like outer space. Each type of idea (code, business...) is a sun, and its ideas are planets moving slowly around it: yellow for one person, blue for the other. Ideas can be compared side by side and linked. The page is in English and French.

"Ask Claude" suggests links between both people's ideas, or first steps for one idea. Nothing is sent before someone clicks, it counts toward that person's own Claude plan, and nothing Claude says is saved before a second click.

| File | What it does |
|---|---|
| `index.html` | The page: list, editor, idea panel, saving, languages, Claude's help |
| `graph.js` | The Space view; every planet and sun is computed, no pictures |
| `outfit.woff2` | The Outfit typeface |
| `check.cjs` | Self-check |

## Where it runs

The page is a Claude artifact and saves ideas in the artifact's own database. Opened anywhere else, GitHub Pages included, it loads but cannot save or show ideas. No ideas are stored in this repository.

## Check

Needs Node.js and Playwright.

```bash
node check.cjs
```

## Credits

The Outfit typeface is under the SIL Open Font License 1.1, see `THIRD-PARTY-LICENSES.txt`.
