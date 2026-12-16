#!/bin/bash
# Installs the downloaded WritersBox plugin. Double-click it (right-click > Open the first time).
set -e
cd "$(dirname "$0")"
mkdir -p ~/Library/Audio/Plug-Ins/Components ~/Library/Audio/Plug-Ins/VST3
rm -rf ~/Library/Audio/Plug-Ins/Components/WritersBox.component ~/Library/Audio/Plug-Ins/VST3/WritersBox.vst3
cp -R WritersBox.component ~/Library/Audio/Plug-Ins/Components/
cp -R WritersBox.vst3 ~/Library/Audio/Plug-Ins/VST3/
# downloaded files are flagged by macOS; this clears the flag on the plugin only
xattr -dr com.apple.quarantine ~/Library/Audio/Plug-Ins/Components/WritersBox.component ~/Library/Audio/Plug-Ins/VST3/WritersBox.vst3 || true
codesign --force --deep --sign - ~/Library/Audio/Plug-Ins/Components/WritersBox.component ~/Library/Audio/Plug-Ins/VST3/WritersBox.vst3 2>/dev/null || true
killall -9 AudioComponentRegistrar 2>/dev/null || true
echo "WritersBox installed. Open Logic or Reaper."
