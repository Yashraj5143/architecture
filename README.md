# STRATA — architecture studio website (concept)

An interactive website for a fictional architecture and landscape studio, styled as a set of architectural drawings (sheets A-000 to A-900). Built as a portfolio piece by Yashraj Chavan. It's plain HTML, CSS and JavaScript with no libraries and no build step. Set in Poppins.

## What's interactive

- **Hero site model (A-000).** A live 3D city model drawn on a canvas. Drag it to orbit, scroll to twist the tower, and move the sun-study slider to change the light, the sky colour and the shadows. The north arrow follows the camera.
- **Manifesto (A-100).** Words light up as you read down the page.
- **Selected works (A-200).** Six projects with status filters. Hover a row to see a rotating model under the cursor. Click it to open the project sheet, which has axonometric, plan and elevation camera views, a sun slider and previous/next buttons (arrow keys and Esc also work).
- **Massing Lab (A-300).** Design a tower by setting footprint, floors, plate size, twist, taper, shift, profile, finish and sun. Height, floor area, plate size and embodied carbon update live. Includes "Surprise me" and Save PNG.
- **Process (A-400).** A sticky elevation drawing builds itself as you scroll: site → sketch → model → detail → build.
- **Plan (A-500).** An interactive floor plan. Hover or tap a room to read its card, and toggle the furniture, afternoon-light and dimension layers.
- **Materials (A-600).** Texture samples drawn in CSS that tilt and catch a glare under the cursor.
- **Studio and contact (A-700, A-800).** Number counters, a principles accordion, a magnetic call-to-action and a drawing title block in the footer.
- **CAD-style cursor** (crosshair with live coordinates) on desktop, a sheet index on the right, and live clocks for Mumbai and Lisbon.

## Files

```
index.html
css/style.css
js/engine.js   tiny canvas 3D renderer: painter's algorithm, sun shading, ground shadows
js/models.js   the massing models (hero city, six projects, lab tower)
js/main.js     page interactions
fonts/         Poppins (woff2) + OFL licence
```

## Run locally

```
python -m http.server 5230
```

Then open http://localhost:5230.

To publish with GitHub Pages: Settings → Pages → Deploy from branch → `main` / root.

STRATA, its projects, people and figures are fictional.
