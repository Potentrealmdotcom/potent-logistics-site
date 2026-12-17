# NOIR car walk-around: what goes in a car's folder

One folder per car, named by its roster id: `noir/cars/envista-2024/`, `noir/cars/stelvio-quadrifoglio/`.
Nothing is shown until real photos exist; a car with no `manifest.json` shows "walk-around coming". No placeholder or made-up pictures, ever.

## Files
- `manifest.json` (below)
- `ext/01.webp … NN.webp`: exterior spin, 36 frames (every 10 degrees) or 72 (every 5), same height, same distance, even light, car centred, same crop and size in every frame, going round in one direction.
- `doors/01.webp … NN.webp`: the same circle with the doors open and the hood up (optional; shows the DOORS button).
- `interior.webp`: ONE equirectangular 360 panorama (2:1, for example 4096x2048) shot from the driver or centre seat (optional; shows the INTERIOR switch).
- `hs/*.webp`: one close-up photo per hotspot.
- `g/*.webp`: gallery photos (the photo strip and fullscreen gallery).

## manifest.json
```json
{
  "name": "Buick Envista",
  "exterior": { "frames": 36, "pattern": "ext/{n}.webp", "start": 1, "pad": 2 },
  "doors":    { "frames": 36, "pattern": "doors/{n}.webp", "start": 1, "pad": 2 },
  "interior": { "pano": "interior.webp", "yaw": 0, "pitch": 0 },
  "hotspots": [
    { "id": "grille", "view": "exterior", "title": "Front grille", "text": "…", "photo": "hs/grille.webp",
      "keys": [ { "frame": 0, "x": 30, "y": 55 }, { "frame": 4, "x": 52, "y": 55 } ], "range": 5 },
    { "id": "carbon-dash", "view": "interior", "title": "Carbon fiber dash", "text": "…", "photo": "hs/dash.webp", "yaw": 20, "pitch": -5 }
  ],
  "gallery": [ { "src": "g/01.webp", "caption": "…" } ]
}
```
- Exterior hotspots are pinned with `keys`: at frame N the dot sits at x%, y% of the picture; between keys it slides, and it disappears when you turn more than `range` frames away.
- Interior hotspots use `yaw` (0 to 360, left/right) and `pitch` (-80 to 80, down/up) in the panorama.
- Alfa Stelvio Quadrifoglio hotspots to shoot: woven carbon strip across the dash, carbon centre-console surround (shifter + DNA Pro dial), carbon strips on the door panels.
- [SUPERSEDED Dec 17: the plan car is Carvana 4672274, ALFA ROSSO (red), red/black interior; the white note below is retired] The Stelvio listing was the WHITE Quadrifoglio (Tony, Dec 9): the car he expects to buy. Shoot/generate it in white; the approved white showroom hero from Quill goes in as the listing image. Still COMING SOON, arrives Feb 1 2027, pre-bookings open for Feb 1+. No price or down-payment figures anywhere.
