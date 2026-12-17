# WritersBox plugin v0.1 (Barrington Music)

Builds a song (chords, drums, bass, keys) inside Logic or Reaper, plays it in time with the DAW,
and drags each part onto a track as MIDI. The Coach teaches 5 Logic and 5 Reaper basics.

- `src/` the plugin window (HTML + WritersBox bricks). Also runs in a browser.
- `plugin/` the JUCE 8 shell: AU + VST3 (+ Standalone). `plugin/web/` is made from `src/` by `tools/make-plugin-web.py`.
- `plugin/build-mac.command` builds and installs on a Mac (needs Apple command line tools + CMake).
- `.github/workflows/mac.yml` builds the Mac plugin zip on GitHub on every push (Actions > Mac build > WritersBox-mac).
- `test/` window and engine tests: `node test/engine.js`, `node test/ui.js` (needs jsdom),
  plugin tests: `cmake -B build -DWB_BUILD_TESTS=ON` then EngineTest and HostTest.

Not in v0.1: live linked tracks, audio stems, mixing, Windows.
Drag-out on a Mac is untested until it runs in Logic; if a drag does not start, the file is saved to
Music > WritersBox and shown in Finder.
