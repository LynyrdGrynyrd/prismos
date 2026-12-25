#!/usr/bin/env bash
# Netlify's ignore command (netlify.toml, [build] ignore): exit 0 skips the build, any other exit builds.
# A production deploy costs Netlify credits, so a change to docs, markdown, tests or CI only skips it.
# It builds when there is no earlier build to compare with (without cache Netlify sets CACHED_COMMIT_REF
# to COMMIT_REF) and whenever git cannot compare the two commits.
set -u
cached="${CACHED_COMMIT_REF:-}"
current="${COMMIT_REF:-}"
if [ -z "$cached" ] || [ -z "$current" ] || [ "$cached" = "$current" ]; then exit 1; fi
changed=$(git diff --no-renames --name-only "$cached" "$current") || exit 1
while IFS= read -r file; do
  case "$file" in
    '' | docs/* | *.md | e2e/* | .github/* | playwright.*config.ts | __tests__/* | */__tests__/* | *.test.ts | *.test.tsx) ;;
    *) exit 1 ;;
  esac
done <<< "$changed"
exit 0
