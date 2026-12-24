#!/bin/bash
# Hands the signature of Breath over from the first, public key to a private one: sign.sh <in.apk> <out.apk> <new.jks> <alias>   (password of the new key: $BREATH_KEY_PASSWORD)
# "permission" has to stay true: Breath declares a signature permission of its own (androidx), and Android refuses the update without it (seen on the emulator, 2026-12-24).
# Android 9 and newer accept it as an update of the older versions and from then on refuse an APK that only has the public key. Android 8 goes on with the old signature.
set -euo pipefail; B="$ANDROID_HOME/build-tools/$(ls "$ANDROID_HOME/build-tools" | sort -V | tail -1)"; D=$(cd "$(dirname "$0")/../../android/app" && pwd); L=$(mktemp -u)
OLD=(--ks "$D/breath-debug.keystore" --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android); NEW=(--ks "$3" --ks-key-alias "$4" --ks-pass env:BREATH_KEY_PASSWORD --key-pass env:BREATH_KEY_PASSWORD)
"$B/apksigner" rotate --out "$L" --old-signer "${OLD[@]}" --set-installed-data true --set-shared-uid false --set-permission true --set-rollback false --set-auth false --new-signer "${NEW[@]}"
"$B/apksigner" sign "${OLD[@]}" --next-signer "${NEW[@]}" --lineage "$L" --rotation-min-sdk-version 28 --out "$2" "$1"
rm -f "$L"; "$B/apksigner" verify --print-certs "$2"
