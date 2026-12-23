# Ours

A small walkable world: the house, garden and dock from our Minecraft world, with a fairytale castle across the lake. It runs in a normal browser, with no Minecraft needed.

## Run it

```
npm install
npm run dev
```

`npm run build` writes the finished site to `dist/`.

## Put it online

**Cloudflare Pages:** Workers & Pages > Create > Pages > connect this repository. Build command `npm run build`, output folder `dist`.

The build uses relative paths, so it also works on GitHub Pages.

## Add letters

Edit `src/notes.js`. Each letter becomes a floating envelope at the Minecraft coordinates you give it.

## Update it after building more in Minecraft

Close the game, then:

```
pip install numpy
python -I tools/extract.py "C:/path/to/.minecraft/saves/FriendsServer" data
npm run bake
```

`extract.py` only reads the world. It never writes to it.

## The castle in Minecraft

`minecraft/fairytale-castle.schem` is the same castle, including its hill (106 x 116 x 106 blocks). In the website its lowest north-west corner sits at 1204, 49, -2127.

Back up the world first. With WorldEdit, stand at that corner and run:

```
//schem load fairytale-castle
//paste -n -a
//size
//paste -a
```

`//undo` reverts the paste. `-a` leaves existing trees and terrain in place, so clear any that poke through.

## Credits

Built with [three.js](https://threejs.org) (MIT) and the Cormorant Garamond typeface (OFL). All textures, sounds and the castle were made for this project; no Minecraft assets are included. Not affiliated with Mojang or Microsoft.
