# The recorded instruments (`sounds/1/`)

How the files of `sounds/1/` and `assets/timbres.js` were made, from free sample libraries (`sounds/CREDITS.txt`). Python 3
with numpy and scipy, ffmpeg and `gh`. Run in a work folder of its own (about 1 GB), never here, with these scripts copied in:

1. `gh api "repos/<owner>/<repo>/git/trees/<branch>?recursive=1" > t_<repo>.json` for every repository of `recipe.py`;
   the MP3 of FluidR3 (`choir_aahs`, `acoustic_guitar_steel`, one every three semitones) in `dl/<instrument>/<midi>.mp3`
2. `python3 get.py` writes `work/get.txt`; `curl -sSfL -Z -K work/get.txt` downloads the notes chosen by `recipe.py`
3. `python3 build.py [instrument…]` finds the pitch, trims, evens out the loudness, compresses and packs: `build/*.bin`
4. `python3 spectra.py` measures the spectra for the digital sound: `work/timbres.json` (the data of `assets/timbres.js`)

The files are kept by the browsers for good: a new version of them goes in a new folder (`sounds/2/`: `DIR` in
`assets/sounds.js`, `SOUNDS` in `sw.js`).
