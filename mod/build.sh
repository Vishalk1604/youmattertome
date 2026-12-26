#!/bin/bash
# Builds build/ours-avatars-1.3.0.jar with the Java that comes with the game (no downloads needed).
cd "$(dirname "$0")"; J="$APPDATA/.minecraft/runtime/java-runtime-epsilon/windows/java-runtime-epsilon/bin/java.exe"
rm -rf build/classes; mkdir -p build/classes; find src -name '*.java' > build/sources.txt
printf -- '-cp "%s"\n' "$(sed 's/\\/\\\\/g' build/cp.txt)" > build/args.txt
"$J" -Xmx500m -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -proc:none -nowarn -Xmaxerrs 60 -d build/classes @build/args.txt @build/sources.txt || exit 1
cp -r res/. build/classes/; "$J" -m jdk.jartool/sun.tools.jar.Main --create --file build/ours-avatars-1.3.0.jar -C build/classes . && ls -la build/*.jar
