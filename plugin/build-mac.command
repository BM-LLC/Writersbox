#!/bin/bash
# WritersBox plugin: build and install on this Mac (Logic = AU, Reaper = AU or VST3).
# Double-click this file, or run it in Terminal. It needs Apple's free command line tools and CMake.
set -e
cd "$(dirname "$0")"
echo "== WritersBox plugin build =="
if ! xcode-select -p >/dev/null 2>&1; then
  echo "Apple's command line tools are missing. A window will ask to install them."
  echo "When that finishes, run this again."
  xcode-select --install || true
  exit 1
fi
if ! command -v cmake >/dev/null 2>&1; then
  echo "CMake is missing. Get it from https://cmake.org/download/ (macOS .dmg),"
  echo "open CMake once, then run this again."
  if [ -x /Applications/CMake.app/Contents/bin/cmake ]; then export PATH="/Applications/CMake.app/Contents/bin:$PATH"; else exit 1; fi
fi
cmake -B build-mac -DCMAKE_BUILD_TYPE=Release
cmake --build build-mac --config Release -j "$(sysctl -n hw.ncpu)" --target WritersBox_AU WritersBox_VST3
# the build copies the plugin into ~/Library/Audio/Plug-Ins (Components and VST3)
for b in ~/Library/Audio/Plug-Ins/Components/WritersBox.component ~/Library/Audio/Plug-Ins/VST3/WritersBox.vst3; do
  codesign --force --deep --sign - "$b"   # local signature, so Logic will load it
done
killall -9 AudioComponentRegistrar 2>/dev/null || true
echo "Checking the AU the way Logic does..."
auval -v aumu Wbx1 Bmus | tail -3 || true
echo
echo "Done. WritersBox is installed:"
ls -d ~/Library/Audio/Plug-Ins/Components/WritersBox.component ~/Library/Audio/Plug-Ins/VST3/WritersBox.vst3
echo "Logic: make a Software Instrument track, open the instrument slot, AU Instruments > Barrington Music > WritersBox."
echo "Reaper: Options > Preferences > Plug-ins > VST > Re-scan, then add WritersBox as an instrument."
