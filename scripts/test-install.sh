#!/bin/sh
# Installs release/ into an empty home folder, with curl replaced by a copy from
# that folder, then checks that a changed archive is refused. Run `pnpm release`.
set -eu

DIST="$(cd "$(dirname "$0")/../release" && pwd)"
archive="$(basename "$DIST"/quietpipe-v*.tar.gz)"
version="${archive#quietpipe-}"
export DIST QUIETPIPE_VERSION="${version%.tar.gz}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

mkdir "$work/fake" "$work/home dir" "$work/empty"
cat > "$work/fake/curl" <<'SH'
#!/bin/sh
# install.sh calls: curl ... -o <file> <url>
while [ $# -gt 2 ]; do shift; done
cp "$DIST/${2##*/}" "$1"
SH
chmod +x "$work/fake/curl"
export HOME="$work/home dir" PATH="$work/fake:$PATH"
unset XDG_DATA_HOME QUIETPIPE_BIN_DIR
cd "$work/empty"

sh < "$DIST/install.sh"
sh < "$DIST/install.sh" >/dev/null # installing again replaces the first one
"$HOME/.local/bin/quietpipe" --help | head -1

cp -R "$DIST" "$work/bad"
export DIST="$work/bad"
echo changed >> "$DIST/$archive"
if sh < "$DIST/install.sh" 2>"$work/err"; then
  echo "a changed archive was installed" >&2
  exit 1
fi
grep "checksum mismatch" "$work/err"
