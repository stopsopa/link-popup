# Removes from the repository what must not be published on GitHub Pages, right before the artifact is packed
# (.github/workflows/pages.yml, step "clean before artifact"). The whole repository is the site:
# index.html + demo/ + skills/link-popup/link-popup.js (the demo page loads the skill from there).
#
# It deletes files: on your machine run it only in a throw-away copy, then "pnpm install" brings node_modules back.
#   /bin/bash .github/clean_before_artifact.sh

set -e

_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd -P )"

cd "${_DIR}/.."

if [ ! -f "skills/link-popup/link-popup.js" ]; then
  echo "${0}: error: skills/link-popup/link-popup.js doesn't exist, transpile first (xx transpile)" >&2
  exit 1
fi

set -x
rm -rf node_modules __linked .vscode
find . -name ".DS_Store" -type f -print -delete
set +x

echo "${0}: what is left in $(pwd):"
find . -path ./.git -prune -o -type f -print | sort
