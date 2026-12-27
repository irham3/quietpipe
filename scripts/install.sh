#!/bin/sh
# Installs Quietpipe on macOS or Linux, without root:
#   curl -fsSL https://github.com/irham3/quietpipe/releases/latest/download/install.sh | sh
#
# Files go to ~/.local/share/quietpipe, with a link at ~/.local/bin/quietpipe.
# Optional: QUIETPIPE_VERSION=v1.2.3 picks a release, QUIETPIPE_BIN_DIR another link folder.
# To remove it, delete that folder and the link.
set -eu

REPO="https://github.com/irham3/quietpipe"

fail() {
  echo "quietpipe install: $1" >&2
  exit 1
}

fetch() { # url file
  curl -fsSL --proto '=https' --tlsv1.2 -o "$2" "$1" || fail "cannot download $1"
}

verify() { # file expected-sha256
  if command -v sha256sum >/dev/null 2>&1; then sum="$(sha256sum "$1")"; else sum="$(shasum -a 256 "$1")"; fi
  [ "${sum%% *}" = "$2" ] || fail "checksum mismatch for ${1##*/}"
}

# Everything runs from main, so a download cut short does nothing.
main() {
  case "$(uname -s)" in
    Darwin) system=macos ;;
    Linux) system=linux ;;
    *) fail "this installer is for macOS and Linux. For Windows, see https://quietpipe.pages.dev/docs#install" ;;
  esac
  case "$(uname -m)" in
    arm64 | aarch64) chip=arm64 ;;
    x86_64 | amd64) chip=x64 ;;
    *) fail "there is no build for a $(uname -m) processor" ;;
  esac
  # A terminal running under Rosetta reports an Intel processor.
  if [ "$system-$chip" = macos-x64 ] && [ "$(sysctl -n sysctl.proc_translated 2>/dev/null)" = 1 ]; then chip=arm64; fi

  version="${QUIETPIPE_VERSION:-}"
  if [ -z "$version" ]; then
    from="$REPO/releases/latest/download"
  else
    echo "$version" | grep -Eq '^v[0-9]+\.[0-9]+\.[0-9]+$' || fail "'$version' is not a release like v1.2.3"
    from="$REPO/releases/download/$version"
  fi

  archive="quietpipe-$system-$chip.tar.gz"
  data="${XDG_DATA_HOME:-$HOME/.local/share}/quietpipe"
  bin="${QUIETPIPE_BIN_DIR:-$HOME/.local/bin}"
  if [ -e "$bin/quietpipe" ] && [ ! -L "$bin/quietpipe" ]; then
    fail "$bin/quietpipe exists and is not a link made by this script. Move it away first"
  fi

  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  echo "Downloading $archive"
  fetch "$from/$archive" "$tmp/$archive"
  fetch "$from/SHA256SUMS" "$tmp/SHA256SUMS"
  want="$(awk -v file="$archive" '$2 == file { print $1 }' "$tmp/SHA256SUMS")"
  [ -n "$want" ] || fail "SHA256SUMS does not list $archive"
  verify "$tmp/$archive" "$want"
  tar -xzf "$tmp/$archive" -C "$tmp"
  "$tmp/quietpipe/quietpipe" --version >/dev/null || fail "the program does not start on this system"

  mkdir -p "$(dirname "$data")" "$bin"
  # Copied next to the old one first, so a full disk or Ctrl+C leaves the old one working.
  trap 'rm -rf "$tmp" "$data.new"' EXIT
  rm -rf "${data:?}.new" "${data:?}.old"
  mv "$tmp/quietpipe" "$data.new"
  if [ -e "$data" ]; then mv "$data" "$data.old"; fi
  if ! mv "$data.new" "$data"; then
    if [ -e "$data.old" ]; then mv "$data.old" "$data"; fi
    fail "could not write to $data"
  fi
  rm -rf "${data:?}.old"
  ln -sf "$data/quietpipe" "$bin/quietpipe"

  echo "Installed Quietpipe $("$bin/quietpipe" --version)"
  echo "Start it: $bin/quietpipe proxy bsc"
  case ":$PATH:" in
    *":$bin:"*) ;;
    *) echo "To type just 'quietpipe', add this to your shell profile: export PATH=\"$bin:\$PATH\"" ;;
  esac
}

main
