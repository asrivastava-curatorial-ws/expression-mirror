#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
repo=asrivastava-curatorial-ws/expression-mirror
tag="v$(cat VERSION)"
gh auth status --hostname github.com >/dev/null 2>&1 || gh auth login --hostname github.com --git-protocol https --web --scopes workflow
gh auth setup-git
test -d .git || git init -b main
git config user.name "$(gh api user --jq '.name // .login')"
git config user.email "$(gh api user --jq '(.id|tostring) + "+" + .login + "@users.noreply.github.com"')"
git add -- .github .gitignore BROWSER.txt LICENSE MODEL-SHA256SUMS.txt README.md VERSION go.mod camera_profile.go main.go notify_linux.go notify_windows.go packaging tools web
if ! git diff --cached --quiet; then git commit -m "Release Expression Mirror $tag"; fi
if ! gh repo view "$repo" >/dev/null 2>&1; then
  gh repo create "$repo" --public --description "Offline facial expression mirror for a museum kiosk"
fi
if ! git remote get-url origin >/dev/null 2>&1; then git remote add origin "https://github.com/$repo.git"; fi
case "$(git remote get-url origin)" in
 "https://github.com/$repo"| "https://github.com/$repo.git"| "git@github.com:$repo.git") ;;
 *) echo 'The origin URL points to a different repository.' >&2; exit 1;;
esac
if git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then
  test "$(git rev-list -n1 "$tag")" = "$(git rev-parse HEAD)"
else
  git tag -a "$tag" -m "Expression Mirror $tag"
fi
if ! git push --atomic origin HEAD:refs/heads/main "refs/tags/$tag"; then
  echo 'If GitHub reports a missing workflow scope, run gh auth refresh -h github.com -s workflow and rerun this script.' >&2
  exit 1
fi
for i in $(seq 1 40); do
  id="$(gh api "repos/$repo/actions/workflows/release.yml/runs?event=push&head_sha=$(git rev-parse HEAD)" --jq '.workflow_runs[0].id // empty' 2>/dev/null || true)"
  if [[ -n "$id" ]]; then
    gh run watch "$id" --repo "$repo" --exit-status || { gh run view "$id" --repo "$repo" --log-failed; exit 1; }
    gh release view "$tag" --repo "$repo" --json assets --jq '.assets[].url'
    exit 0
  fi
  sleep 5
done
echo "Check https://github.com/$repo/actions for build status." >&2
exit 1
