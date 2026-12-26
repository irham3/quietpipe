#!/bin/sh
# Installs Quietpipe on macOS or Linux, without root:
#   curl -fsSL https://github.com/irham3/quietpipe/releases/latest/download/install.sh | sh
#
# Files go to ~/.local/share/quietpipe, with a link at ~/.local/bin/quietpipe.
# Without Node.js 22.17 or later, it also fetches one from nodejs.org into that folder.
# Optional: QUIETPIPE_VERSION=v1.2.3 picks a release, QUIETPIPE_BIN_DIR another link folder.
# To remove it, delete that folder and the link.
set -eu

REPO="https://github.com/irham3/quietpipe"
NODE="v24.24.0"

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

node_is_recent() {
  command -v node >/dev/null 2>&1 &&
    node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 17) ? 0 : 1)'
}

# The checksums come from https://nodejs.org/dist/v24.24.0/SHASUMS256.txt
fetch_node() {
  case "$(uname -s)-$(uname -m)" in
    Darwin-arm64) build=darwin-arm64 want=a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14 ;;
    Darwin-x86_64) build=darwin-x64 want=584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272 ;;
    Linux-aarch64 | Linux-arm64) build=linux-arm64 want=b6f6681e3560e4d61ffbcd6686e25640624276f4b6b28015647bbeee0fb9a5a8 ;;
    Linux-x86_64 | Linux-amd64) build=linux-x64 want=dde10a3a9dc4b3a942ecd0aef322dd9ed3ad869eebe7988cfba8101efd6ea937 ;;
    *) fail "install Node.js 22.17 or later first: https://nodejs.org" ;;
  esac
  echo "Downloading Node.js $NODE from nodejs.org"
  fetch "https://nodejs.org/dist/$NODE/node-$NODE-$build.tar.gz" "$tmp/node.tar.gz"
  verify "$tmp/node.tar.gz" "$want"
  tar -xzf "$tmp/node.tar.gz" -C "$tmp"
  rm -rf "${data:?}/node"
  mv "$tmp/node-$NODE-$build" "$data/node"
}

# Everything runs from main, so a download cut short does nothing.
main() {
  case "$(uname -s)" in
    Darwin | Linux) ;;
    *) fail "this installer is for macOS and Linux. On Windows, run it inside WSL" ;;
  esac

  version="${QUIETPIPE_VERSION:-}"
  if [ -z "$version" ]; then
    latest="$(curl -fsSLI --proto '=https' --tlsv1.2 -o /dev/null -w '%{url_effective}' "$REPO/releases/latest")" ||
      fail "cannot reach $REPO"
    version="${latest##*/}"
  fi
  echo "$version" | grep -Eq '^v[0-9]+\.[0-9]+\.[0-9]+$' || fail "'$version' is not a release like v1.2.3"

  name="quietpipe-$version"
  data="${XDG_DATA_HOME:-$HOME/.local/share}/quietpipe"
  bin="${QUIETPIPE_BIN_DIR:-$HOME/.local/bin}"
  if [ -e "$bin/quietpipe" ] && [ ! -L "$bin/quietpipe" ]; then
    fail "$bin/quietpipe exists and is not a link made by this script. Move it away first"
  fi

  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  echo "Downloading $name"
  fetch "$REPO/releases/download/$version/$name.tar.gz" "$tmp/$name.tar.gz"
  fetch "$REPO/releases/download/$version/SHA256SUMS" "$tmp/SHA256SUMS"
  want="$(awk -v file="$name.tar.gz" '$2 == file { print $1 }' "$tmp/SHA256SUMS")"
  [ -n "$want" ] || fail "SHA256SUMS does not list $name.tar.gz"
  verify "$tmp/$name.tar.gz" "$want"

  mkdir -p "$data" "$bin"
  [ -x "$data/node/bin/node" ] || node_is_recent || fetch_node
  tar -xzf "$tmp/$name.tar.gz" -C "$tmp"
  rm -rf "${data:?}/$name"
  mv "$tmp/$name" "$data/$name"
  ln -sf "$data/$name/bin/quietpipe" "$bin/quietpipe"

  echo "Installed Quietpipe $("$bin/quietpipe" --version) to $bin/quietpipe"
  case ":$PATH:" in
    *":$bin:"*) echo "Start it: quietpipe proxy bsc" ;;
    *)
      echo "Start it: $bin/quietpipe proxy bsc"
      echo "To type just 'quietpipe', add this to your shell profile: export PATH=\"$bin:\$PATH\""
      ;;
  esac
}

main
