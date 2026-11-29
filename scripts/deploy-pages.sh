#!/usr/bin/env bash
# 构建前端并把产物发布到 gh-pages 分支（GitHub Pages：https://wm144.github.io/MindTrace-Agent/）
set -euo pipefail
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REMOTE="$(git -C "$REPO_ROOT" remote get-url origin)"
SOURCE_COMMIT="$(git -C "$REPO_ROOT" rev-parse --short HEAD)"

npm --prefix "$REPO_ROOT/frontend" run test
npm --prefix "$REPO_ROOT/frontend" run build

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT
cp -r "$REPO_ROOT/frontend/dist/." "$TMP_DIR/"
touch "$TMP_DIR/.nojekyll"

git -C "$TMP_DIR" init -q
git -C "$TMP_DIR" checkout -q -b gh-pages
git -C "$TMP_DIR" add -A
git -C "$TMP_DIR" -c user.name="wm144" -c user.email="wm144@users.noreply.github.com" \
  commit -q -m "deploy: 静态演示站（源提交 $SOURCE_COMMIT）"
git -C "$TMP_DIR" remote add origin "$REMOTE"
git -C "$TMP_DIR" push -f -q origin gh-pages
echo "已发布 gh-pages：https://wm144.github.io/MindTrace-Agent/"
