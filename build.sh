#!/bin/bash
# Build the practice app with Apple's macOS command line tools.
set -euo pipefail
cd "$(dirname "$0")"
for tool in /usr/bin/clang /usr/bin/python3 /usr/bin/sandbox-exec /usr/bin/codesign; do
    test -x "$tool" || { printf '缺少 %s，请确认已安装 macOS 命令行工具。\n' "$tool" >&2; exit 1; }
done
xcrun --sdk macosx --show-sdk-path > /dev/null
mkdir -p build
stage=$(mktemp -d "$PWD/build/stage.XXXXXX")
trap 'rm -rf "$stage"' EXIT
app="$stage/OC练习室.app"
resources="$app/Contents/Resources"
mkdir -p "$app/Contents/MacOS" "$resources"
cp Info.plist "$app/Contents/"
cp Lab.icns Sources/*.{js,html,css,py,json,m,sb} "$resources/"
cp -R Sources/editor "$resources/"
/usr/bin/clang -Wall -O2 -fblocks -fobjc-arc -framework Cocoa -framework WebKit Host.m -o "$app/Contents/MacOS/OCLab"
/usr/bin/codesign --force -s - "$app"
/usr/bin/codesign --verify --strict --deep "$app"
if [[ -e "build/OC练习室.app" ]]; then
    mv "build/OC练习室.app" "$stage/old.app"
fi
mv "$app" build/
printf '已构建 %s/build/OC练习室.app\n' "$PWD"
