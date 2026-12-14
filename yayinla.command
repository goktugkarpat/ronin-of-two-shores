#!/bin/bash
# Run manually to publish the samurai edition. No background uploads.
set -eu
cd "$(dirname "$0")"
repo="goktugkarpat/ronin-of-two-shores"
remote="https://github.com/$repo.git"
printf '%s\n' "Ronin of Two Shores ve kaynak kodu $repo deposunda herkese açık olacak." "Kedili klasik oyun bu gönderime dahil değil."
read -r -p "Yayımlamak için YAYINLA yazın  " answer
[ "$answer" = YAYINLA ] || exit 0
command -v gh >/dev/null || { echo "GitHub CLI kurulu değil."; exit 1; }
gh auth status >/dev/null
[ -d .git ] || git init -q -b main
[ "$(git branch --show-current)" = main ] || { echo "Yalnızca main dalı yayımlanabilir."; exit 1; }
if git remote get-url origin >/dev/null 2>&1; then
  [ "$(git remote get-url --push origin)" = "$remote" ] || { echo "Hedef depo bu oyuna ait değil."; exit 1; }
fi
git config user.name goktugkarpat
git config user.email goktugkarpat@users.noreply.github.com
git add -- .gitignore README.md THREE-LICENSE.txt build.cjs index.html manifest.webmanifest sw.js rain tests yayinla.command
git diff --cached --quiet || git commit -qm "Rain District update $(date '+%Y-%m-%d %H:%M')"
if ! git remote get-url origin >/dev/null 2>&1; then
  gh repo create "$repo" --public --source . --remote origin
fi
git push -u origin main
if ! gh api "repos/$repo/pages" >/dev/null 2>&1; then
  gh api -X POST "repos/$repo/pages" -f 'source[branch]=main' -f 'source[path]=/' >/dev/null
fi
echo "Gönderildi. https://goktugkarpat.github.io/ronin-of-two-shores/"
