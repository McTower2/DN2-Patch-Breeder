# DN2 Patch Breeder 1.1.0

[Italiano](README.it.md) · [User guide](DOCUMENTATION.md) · [Architecture](ARCHITECTURE.md) · [Development](DEVELOPMENT.md) · [Changes](CHANGELOG.md)

A browser-based patch editor and evolutionary generator for Elektron Digitone II, inspired by Sean Luke’s Edisyn. The instrument produces the sound. No npm dependencies or server account.

![Desktop workspace with simulated MIDI](assets/screenshot.png)

## First session

1. Open **DN2_patch_breeder_offline.html** in a Web MIDI browser. For local development run `python -m http.server 8000 --bind 127.0.0.1` at the project root and open [the local app](http://127.0.0.1:8000/src/).
2. Connect the instrument, enable incoming notes and CC/NRPN, grant MIDI access and verify the output and channel. Start with low monitoring volume and an expendable track. Patch sends change the active sound.
3. Load a parent from Preset Pool. Choose a shape and press Generate. Hold a tile to audition. Use + on two tiles, open Weights / Morph, audition Preview Next Parent and breed.
4. Save the active patch and export the user bank before changing browser, address or file path. Keep and Lineage are session-only. Save to hardware separately.

The source is in `src/`. Build with `python scripts/build_offline.py`. Test with `node scripts/test.cjs` and `node scripts/browser-test.cjs`. Hardware calibration is pending. [MIT license](LICENSE).
