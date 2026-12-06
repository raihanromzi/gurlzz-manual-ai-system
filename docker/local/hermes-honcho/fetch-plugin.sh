#!/bin/sh
# Rebuild deps/patched: the Honcho Hermes plugin at the pinned commit with the F-8 patch.
# Needs git and GitHub access. Run from any directory. Fails if the result changes.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
SHA=894b88321872e01702a1aa638ddfdde6ad60f173
EXPECTED=0d793b1c5f62289865fc8c135651e0ce60c892a56e9fe32be79399a636b42a92
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git clone -q --filter=blob:none --no-checkout https://github.com/plastic-labs/honcho "$tmp/honcho"
git -C "$tmp/honcho" sparse-checkout set hermes-plugin-honcho >/dev/null
git -C "$tmp/honcho" checkout -q "$SHA"
rm -rf "$here/deps/patched"
mkdir -p "$here/deps/patched"
cp -R "$tmp/honcho/hermes-plugin-honcho" "$here/deps/patched/"
cd "$here/deps/patched"
patch -p1 < "$here/patches/honcho-plugin-f8-batching.patch" >/dev/null
actual=$(shasum -a 256 hermes-plugin-honcho/session.py | cut -d' ' -f1)
if [ "$actual" != "$EXPECTED" ]; then
  echo "session.py hash mismatch: $actual" >&2
  exit 1
fi
echo "ok: deps/patched matches the pinned commit plus the F-8 patch"
