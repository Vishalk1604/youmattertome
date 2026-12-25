#!/bin/bash
J="$APPDATA/.minecraft/runtime/java-runtime-epsilon/windows/java-runtime-epsilon/bin/java.exe"; cd "$(dirname "$0")"
"$J" -Xmx300m -m jdk.jdeps/com.sun.tools.javap.Main -c -p -cp "build/ref;$(cat build/cp.txt)" "$@" | grep -E "^(public|final|class)|^  [a-z].*\(|invoke|getstatic|ldc |new " | sed -E 's/^ +[0-9]+: (invoke[a-z]+|getstatic|ldc|new|ldc_w) +#[0-9]+(, +[0-9]+)? +\/\/ /    \1 /; s/net\/minecraft\///g; s/java\/lang\///g'
