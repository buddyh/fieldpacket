#!/usr/bin/env bash
# install.sh — wire Fieldpacket into your coding agent and create the library.
#
# Idempotent: safe to re-run after pulling updates (symlinks stay current).
#
#   ./install.sh                 install for Claude Code + create ~/fieldpacket
#   FIELDPACKET_ROOT=~/research ./install.sh    use a different library root
#   ./install.sh --no-library    skip creating the library root
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="${FIELDPACKET_ROOT:-$HOME/fieldpacket}"
MAKE_LIBRARY=1
for a in "$@"; do
  case "$a" in
    --no-library) MAKE_LIBRARY=0 ;;
    -h|--help) sed -n '2,9p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "unknown option: $a" >&2; exit 2 ;;
  esac
done

link() {
  local src="$1" dest="$2"
  mkdir -p "$(dirname "$dest")"
  if [ -L "$dest" ]; then
    rm -f "$dest"
  elif [ -e "$dest" ]; then
    echo "  skip  $dest (exists and is not a symlink)"
    return 0
  fi
  ln -s "$src" "$dest"
  echo "  link  $dest"
}

# Fieldpacket runs TypeScript directly; Node 24+ is required.
if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: Node.js 24+ is required but 'node' was not found." >&2
  exit 1
fi
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 24 ]; then
  echo "ERROR: Fieldpacket requires Node.js 24+ (found v$(node -p 'process.versions.node'))." >&2
  exit 1
fi

echo "Fieldpacket install"
echo "  toolkit: $HERE"
echo "  library: $ROOT"
echo

# The house template is read from the checkout: the CLI resolves templates/
# relative to its own source, and the installed workflows are symlinks back
# here, so nothing is copied. Fail early if the checkout is incomplete.
for f in packet.html packet.css packet.js; do
  if [ ! -f "$HERE/templates/$f" ]; then
    echo "ERROR: missing house template file: $HERE/templates/$f" >&2
    exit 1
  fi
done
echo "house template: $HERE/templates"
echo

# --- skills -----------------------------------------------------------------
echo "skills -> ~/.claude/skills"
for d in "$HERE"/skills/*/; do
  [ -d "$d" ] || continue
  name="$(basename "$d")"
  link "$d" "$HOME/.claude/skills/$name"
done

# --- workflows --------------------------------------------------------------
echo "workflows -> ~/.claude/workflows"
for f in "$HERE"/workflows/*.js; do
  [ -f "$f" ] || continue
  link "$f" "$HOME/.claude/workflows/$(basename "$f")"
done

# --- library ----------------------------------------------------------------
if [ "$MAKE_LIBRARY" = "1" ]; then
  echo
  echo "library"
  FIELDPACKET_ROOT="$ROOT" "$HERE/bin/fieldpacket" init | sed 's/^/  /'
fi

# --- PATH hint --------------------------------------------------------------
echo
if command -v fieldpacket >/dev/null 2>&1; then
  echo "CLI: $(command -v fieldpacket)"
else
  echo "CLI: add it to your PATH, e.g."
  echo "  echo 'export PATH=\"$HERE/bin:\$PATH\"' >> ~/.zshrc && exec zsh"
fi

if [ "$ROOT" != "$HOME/fieldpacket" ]; then
  echo
  echo "Non-default library root — persist it so the CLI and agents agree:"
  echo "  echo 'export FIELDPACKET_ROOT=\"$ROOT\"' >> ~/.zshrc"
fi

cat <<'EOF'

Done. In a Claude Code session:

  /deep-dive espresso machines under $1500     research -> markdown
  then ask to publish it                       markdown -> field packet

Or drive the workflow directly:

  Workflow({ name: 'publish-report', args: { srcMd: '/path/report.md', slug: 'my-report' } })

Then browse it:

  fieldpacket serve

Using Codex or another agent? Point it at AGENTS.md in this repo.
EOF
