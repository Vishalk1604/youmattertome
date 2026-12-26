# Ours

Our Minecraft world as a place you can walk around in, in a normal browser: the house, the stable, the farm, the oasis, the library, the lake and the castle behind it. Everything runs on the visitor's own computer. No Minecraft and no server needed.

W A S D to walk, mouse to look, Space to jump (twice to fly), C to dive or sink, click the animals to pet them. She carries a music disk: at the jukebox by the dancing floor on the island the words "Insert disk" float in the air, and a click (or E, or a tap) puts it in. Then the song plays and the two of us dance. On a phone, held sideways: left thumb walks, right thumb looks. Held upright it asks to be turned and waits. The picture stays 16:9 there, with the controls in the corners and a button for full screen.

## Run it

```
npm install
npm run dev
```

The world is included (`public/world/world.bin`, with the raw extract in `data/`), so that is all it takes. The next section is only needed after changing the world in the game.

## Bring in the world

Save and leave the world first, then:

```
pip install numpy
python -I tools/mc/extract.py "C:/path/to/.minecraft/saves/FriendsServer" data
bash tools/mc/avatars.sh
npm run bake
```

- `extract.py` only reads the save. It never writes to it.
- `avatars.sh` exports the two of us, from the avatar mod in `mod/`: shapes, outfits and poses go to `data/avatars/`. Only needed after an avatar was moved, posed or dressed. `src/engine/rig.js`, `scenes.js` and `dance.js` move them with the same sums as the mod; `tools/mc/check-rig.mjs` compares the two.
- `npm run bake` turns it into one file of about 8 MB, with the models and pictures from the installed game, its mods and its resource packs.
- `npm run visible` works out what can be seen from where, so hidden parts are never drawn. It needs `npm run dev` running in a second window. Bake once more afterwards. The site also works without this step, only slower.
- Animals need `data/entity_models.json`, a list of the game's animal shapes written by `tools/mc/Dump.java`. It only has to be made again after a game update.

Which part of the world is taken is set by `BOX` at the top of `extract.py`.

## Put it online

```
npm run build
```

writes the finished site, world included, to `dist/`. Either upload that folder as it is, or connect this repository to Cloudflare Pages with the build command `npm run build` and the output folder `dist`.

## The words at the start

The page opens with a blurred view and a few lines, one after another, while the world loads behind them. The lines are read from `data/opening.json`. Without that file a neutral text is shown. The format:

```json
[
  { "text": "Hello...", "seconds": 3 },
  { "text": "here it is...", "seconds": 6, "reveal": true },
  { "text": "explore", "seconds": 5 }
]
```

During the line marked `reveal` the blur turns into the real view. The lines after it are shown while she is already walking. Enter skips to the world. Where she starts is `START` in `src/places.js`.

## Add letters

Edit `src/notes.js`. Each letter becomes a floating heart at the Minecraft coordinates you give it, and opens when it is clicked.

## The song

`public/world/dance.mp3` is one round of the dance: 35 seconds of the song with a slow start and end, then a short silence. It is made with `python tools/mc/song.py song.m4a 51`, where 51 is the second at which the piece begins. The bars of the music are written at the top of `src/engine/dance.js`; another song needs other numbers there. Without the file the two dance in silence.

## How it is put together

| Folder | What is in it |
| --- | --- |
| `src/engine/` | the picture: light, shadows, sky, water, glass, animals, the two of us and particles, written directly in WebGL 2 |
| `src/opening.js` | the lines at the start and the loading behind them |
| `src/player.js`, `src/audio.js`, `src/places.js` | walking, swimming and flying; the sounds and music, made by code except for the song on the disk; the list of places |
| `src/jukebox.js`, `src/engine/disk.js` | her disk, the floating words, and what happens when it goes in |
| `tools/mc/` | from a Minecraft save to `world.bin` |

There are three looks: Light, Pretty and Beautiful. The page picks one for the computer it runs on and steps down by itself if it gets slow.

`minecraft/fairytale-castle.schem` is an earlier castle made for this project. It is no longer part of the world.

## Credits

Typeface: Cormorant Garamond (OFL). Minecraft and its textures and models belong to Mojang; the world file and the extract here contain some of them. Not affiliated with Mojang or Microsoft.
