#!/bin/bash
# builds the mod and the test driver
cd "$(dirname "$0")"; ./build.sh || exit 1; J="$APPDATA/.minecraft/runtime/java-runtime-epsilon/windows/java-runtime-epsilon/bin/java.exe"; rm -rf build/drive; mkdir -p build/drive
printf -- '-cp "%s;%s"\n' "build/classes" "$(sed 's/\\/\\\\/g' build/cp.txt)" > build/args2.txt; "$J" -Xmx400m -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -proc:none -nowarn -d build/drive @build/args2.txt test/drive/ours/avatars/client/Drive.java || exit 1
echo '{"schemaVersion":1,"id":"ourstest","version":"1.0.0","environment":"client","entrypoints":{"client":["ours.avatars.client.Drive"]},"depends":{"ours":"*"}}' > build/drive/fabric.mod.json; "$J" -m jdk.jartool/sun.tools.jar.Main --create --file build/drive.jar -C build/drive .
