#!/bin/sh
# Installs release/ into an empty home folder, with curl replaced by a copy from
# that folder, then checks that a changed archive is refused. Run `pnpm release`.
set -eu

DIST="$(cd "$(dirname "$0")/../release" && pwd)"
export DIST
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
# No Node.js of the machine's own on this PATH.
export HOME="$work/home dir" PATH="$work/fake:/usr/bin:/bin:/usr/sbin:/sbin"
unset XDG_DATA_HOME QUIETPIPE_BIN_DIR QUIETPIPE_VERSION
cd "$work/empty"

sh < "$DIST/install.sh"
sh < "$DIST/install.sh" >/dev/null # installing again replaces the first one
"$HOME/.local/bin/quietpipe" --help | head -1

cp -R "$DIST" "$work/bad"
export DIST="$work/bad"
for archive in "$DIST"/*.tar.gz; do echo changed >> "$archive"; done
if sh < "$DIST/install.sh" 2>"$work/err"; then
  echo "a changed archive was installed" >&2
  exit 1
fi
grep "checksum mismatch" "$work/err"
"$HOME/.local/bin/quietpipe" --version >/dev/null # the earlier install still works
[ "$(ls "$HOME/.local/share")" = quietpipe ] || { echo "the installer left files behind" >&2; exit 1; }
