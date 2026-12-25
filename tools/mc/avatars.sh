#!/bin/bash
# the couple for the website: data/world.json + the mod's shapes -> data/avatars/ (run after extract.py, before the bake). An argument names a file for the test of src/engine/rig.js
cd "$(dirname "$0")/../.."; B="$APPDATA/.minecraft/runtime/java-runtime-epsilon/windows/java-runtime-epsilon/bin/java.exe"; L="$APPDATA/.minecraft/libraries"; J="$(ls "$L"/org/joml/joml/1.10.9/*.jar | head -1);$(ls "$L"/com/google/code/gson/gson/*/*.jar | tail -1)"; T="$(mktemp -d)"
"$B" -Xmx300m -m jdk.compiler/com.sun.tools.javac.Main -nowarn -d "$(cygpath -m "$T")" -cp "$J" mod/src/ours/avatars/rig/*.java tools/mc/Avatars.java && "$B" -Xmx500m -Djava.awt.headless=true -cp "$(cygpath -m "$T");$J" Avatars . "$@"; R=$?; rm -r "$T"; exit $R
