# Our ideas board

An idea board for two people in real 3D space. Each type of idea (code, business...) is a sun, and its ideas are planets orbiting it: warm ones (Mars, Jupiter, Saturn...) for one person, cool ones (Earth, Neptune, the Moon...) for the other. Drag to look around, use the wheel to fly, click a planet to land beside it and read the idea. Ideas can be compared side by side and linked. The page is in English and French.

"Ask Claude" suggests links between both people's ideas, or first steps for one idea. Nothing is sent before someone clicks, it counts toward that person's own Claude plan, and nothing Claude says is saved before a second click.

| File | What it does |
|---|---|
| `index.html` | The page: list, editor, idea panel, saving, languages, Claude's help |
| `graph.js` | The 3D space, made with three.js 0.170 (loaded from jsDelivr) |
| `tex/` | Pictures of the planets, the sun and the Milky Way |
| `outfit.woff2` | The Outfit typeface |
| `check.cjs` | Self-check |

## Where it runs

The page is a Claude artifact and saves ideas in the artifact's own database. Opened anywhere else, GitHub Pages included, it loads but cannot save or show ideas. No ideas are stored in this repository.

## Check

Needs Node.js and Playwright.

```bash
node check.cjs
```

This checks everything with the 3D library blocked. To check the 3D space too:

```bash
npm pack three@0.170.0 && tar xf three-0.170.0.tgz && node check.cjs "$PWD/package"
```

## Credits

The pictures in `tex/` are by [Solar System Scope](https://www.solarsystemscope.com/textures/), based on NASA data, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They were resized, and the sky and one planet (`haumea.jpg`) were recolored.

The Outfit typeface is under the SIL Open Font License 1.1, see `THIRD-PARTY-LICENSES.txt`.
