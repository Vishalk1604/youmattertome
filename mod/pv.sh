#!/bin/bash
# offline preview of the avatars
cd "$(dirname "$0")"; B="$APPDATA/.minecraft/runtime/java-runtime-epsilon/windows/java-runtime-epsilon/bin/java.exe"; JO=$(ls "$APPDATA"/.minecraft/libraries/org/joml/joml/1.10.9/*.jar); JO="$JO;$(ls "$APPDATA"/.minecraft/libraries/com/google/code/gson/gson/*/*.jar | tail -1)"
if [ -n "$C" ]; then "$B" -Xmx300m -m jdk.compiler/com.sun.tools.javac.Main -nowarn -d build/rig -cp "$JO" src/ours/avatars/rig/*.java test/*.java || exit 1; fi
"$B" -Xmx400m -Djava.awt.headless=true -cp "build/rig;$JO" "$@"
