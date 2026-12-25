#!/bin/bash
# javap with the game on the classpath: jp.sh [-c] class...
J="$APPDATA/.minecraft/runtime/java-runtime-epsilon/windows/java-runtime-epsilon/bin/java.exe"; cd "$(dirname "$0")"
"$J" -Xmx300m -m jdk.jdeps/com.sun.tools.javap.Main -cp "$(cat build/cp.txt)" "$@"
