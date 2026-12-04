#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export VERSION="$(cat VERSION)"
mkdir -p build/tools dist
GO_BIN="${GO_BIN:-go}"
fetch() {
  local url="$1" dest="$2" digest="$3"
  if ! echo "$digest  $dest" | sha256sum --check --status 2>/dev/null; then
    curl --fail --location --retry 3 "$url" -o "$dest.part"
    echo "$digest  $dest.part" | sha256sum --check
    mv "$dest.part" "$dest"
  fi
}
fetch https://github.com/goreleaser/nfpm/releases/download/v2.43.0/nfpm_2.43.0_Linux_x86_64.tar.gz build/tools/nfpm.tar.gz a80d5f724ed70b192ffa8a2bde469c013cef559c8afa3441eb51dd9a918beb6b
fetch https://github.com/AppImage/type2-runtime/releases/download/20251108/runtime-x86_64 build/tools/runtime 2fca8b443c92510f1483a883f60061ad09b46b978b2631c807cd873a47ec260d
tar -xzf build/tools/nfpm.tar.gz -C build/tools nfpm
export CGO_ENABLED=0 GOARCH=amd64
GOOS=linux "$GO_BIN" build -buildvcs=false -trimpath -ldflags='-s -w' -o build/expression-mirror .
GOOS=windows "$GO_BIN" build -buildvcs=false -trimpath -ldflags='-s -w -H=windowsgui' -o "dist/ExpressionMirror-$VERSION-windows-x64.exe" .
for format in deb rpm; do
  build/tools/nfpm package --config packaging/nfpm.yaml --packager "$format" --target "dist/ExpressionMirror-$VERSION-linux-x86_64.$format"
done
mkdir -p build/AppDir
install -m755 build/expression-mirror build/AppDir/AppRun
cp packaging/expression-mirror.desktop build/AppDir/
cp web/icon.svg build/AppDir/expression-mirror.svg
ln -sfn expression-mirror.svg build/AppDir/.DirIcon
mksquashfs build/AppDir build/root.squashfs -all-root -noappend -comp zstd -no-progress
cat build/tools/runtime build/root.squashfs > "dist/ExpressionMirror-$VERSION-linux-x86_64.AppImage"
chmod +x "dist/ExpressionMirror-$VERSION-linux-x86_64.AppImage"
python3 tools/archives.py
(cd dist && sha256sum "ExpressionMirror-$VERSION-"* > SHA256SUMS.txt)
