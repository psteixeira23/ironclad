#!/usr/bin/env bash
#
# Integration test for the pre-push version-bump hook. Creates throwaway
# git repositories, crafts commits, runs the hook, and asserts the
# resulting VERSION. The hook exits 1 when it bumps (by design, to stop
# the push), so this test checks VERSION, not the exit code. No -e for
# that reason.

set -uo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HOOK="$REPO_ROOT/.githooks/pre-push"

fail() { echo "FAIL: $1"; exit 1; }

# VERSION is text; remove checkout CRLF before comparing its semantic value.
read_version() { tr -d '\r\n' < VERSION; }

setup_repo() {
  local start_version="$1" dir
  dir="$(mktemp -d)"
  cd "$dir" || exit 1
  git init -q
  git config user.email t@example.com
  git config user.name tester
  git config commit.gpgsign false
  mkdir -p .githooks
  cp "$HOOK" .githooks/pre-push
  echo "$start_version" > VERSION
  git add VERSION .githooks
  git commit -q -m "chore: init"
  echo "$dir"
}

run_hook() {
  local remote_ref="${1:-refs/heads/main}" local_ref="${2:-refs/heads/test}"
  local local_sha="$(git rev-parse HEAD)"
  printf '%s %s %s %s\n' "$local_ref" "$local_sha" "$remote_ref" \
    '0000000000000000000000000000000000000000' | bash .githooks/pre-push >/dev/null 2>&1
}

# A `feat` pushed to any feature branch must not change files or create a commit,
# even when the local ref is named main.
d="$(setup_repo 1.0.0)"; cd "$d"
git commit -q --allow-empty -m "feat: feature branch change"
feature_head="$(git rev-parse HEAD)"
run_hook refs/heads/feat/ironclad-v4 refs/heads/main
[ "$(read_version)" = "1.0.0" ] || fail "feature push must not bump VERSION, got $(read_version)"
[ "$(git rev-parse HEAD)" = "$feature_head" ] || fail "feature push must not create a release commit"

# A `feat` pushed to main must still bump minor, even when the local ref is a
# feature branch.
d="$(setup_repo 1.0.0)"; cd "$d"
git commit -q --allow-empty -m "feat: add a thing"
run_hook refs/heads/main refs/heads/feat/ironclad-v4
[ "$(read_version)" = "1.1.0" ] || fail "main feat 1.0.0 -> 1.1.0, got $(read_version)"
[ "$(git log -1 --format=%s)" = "chore(release): 1.1.0" ] || fail "main feat push must create a release commit"

# fix -> patch (main)
d="$(setup_repo 1.0.0)"; cd "$d"
git commit -q --allow-empty -m "fix: a bug"
run_hook
[ "$(read_version)" = "1.0.1" ] || fail "fix 1.0.0 -> 1.0.1, got $(read_version)"

# feat -> minor (main)
d="$(setup_repo 1.0.0)"; cd "$d"
git commit -q --allow-empty -m "feat: add a thing"
run_hook
[ "$(read_version)" = "1.1.0" ] || fail "feat 1.0.0 -> 1.1.0, got $(read_version)"

# breaking -> major
d="$(setup_repo 1.2.3)"; cd "$d"
git commit -q --allow-empty -m "feat!: breaking change"
run_hook
[ "$(read_version)" = "2.0.0" ] || fail "feat! 1.2.3 -> 2.0.0, got $(read_version)"

# highest severity wins across the range
d="$(setup_repo 1.0.0)"; cd "$d"
git commit -q --allow-empty -m "fix: small"
git commit -q --allow-empty -m "feat: feature"
run_hook
[ "$(read_version)" = "1.1.0" ] || fail "mixed fix+feat should bump minor, got $(read_version)"

# no conventional type -> no bump
d="$(setup_repo 1.0.0)"; cd "$d"
git commit -q --allow-empty -m "docs: update readme"
run_hook
[ "$(read_version)" = "1.0.0" ] || fail "docs should not bump, got $(read_version)"

# idempotent: a second run after a release bump does not re-bump
d="$(setup_repo 1.0.0)"; cd "$d"
git commit -q --allow-empty -m "feat: x"
run_hook
run_hook
[ "$(read_version)" = "1.1.0" ] || fail "second run should not re-bump, got $(read_version)"

echo "hook test passed: main-only version bumps for fix, feat, breaking, none, idempotent"

# Keep the plugin-sync repository synthetic too: only the baseline release
# and the commit under test exist after setup, so the real branch history
# cannot affect which bump the hook chooses.
setup_plugin_repo() {
  local start_version="$1" dir
  dir="$(mktemp -d)"
  mkdir -p "$dir/.githooks" "$dir/scripts" "$dir/installer" "$dir/bin" \
    "$dir/adapters/claude" "$dir/plugins/ironclad/.claude-plugin"
  cp "$HOOK" "$dir/.githooks/pre-push"
  cp "$REPO_ROOT/scripts/build-plugin.js" "$dir/scripts/"
  cp "$REPO_ROOT/installer/install.js" "$dir/installer/"
  cp "$REPO_ROOT/bin/ironclad" "$dir/bin/"
  cp -R "$REPO_ROOT/content" "$dir/"
  cp "$REPO_ROOT/adapters/claude/SKILL.md.template" "$dir/adapters/claude/"
  cp "$REPO_ROOT/LICENSE" "$REPO_ROOT/ADDITIONAL-PERMISSIONS.md" "$dir/"
  cp "$REPO_ROOT/plugins/ironclad/.claude-plugin/plugin.json" \
    "$dir/plugins/ironclad/.claude-plugin/"
  echo "$start_version" > "$dir/VERSION"

  git -C "$dir" init -q
  git -C "$dir" config user.email t@example.com
  git -C "$dir" config user.name tester
  git -C "$dir" config commit.gpgsign false
  git -C "$dir" add -A
  git -C "$dir" commit -q -m "chore(release): fixture start $start_version"
  echo "$dir"
}

test_plugin_sync_bump() {
  local start_version="$1" subject="$2" expected_version="$3"
  local fixture_dir fake_home plugin_version
  fixture_dir="$(setup_plugin_repo "$start_version")"
  fake_home="$(mktemp -d)"
  cd "$fixture_dir" || exit 1
  git commit -q --allow-empty -m "$subject"
  HOME="$fake_home" USERPROFILE="$fake_home" run_hook refs/heads/main refs/heads/feature-test
  plugin_version="$(node -e "console.log(require('./plugins/ironclad/.claude-plugin/plugin.json').version)")"
  [ "$(read_version)" = "$expected_version" ] || \
    fail "plugin-sync $subject: expected VERSION $expected_version, got $(read_version)"
  [ "$plugin_version" = "$expected_version" ] || \
    fail "plugin-sync $subject: plugin.json expected $expected_version, got $plugin_version"
  rm -rf "$fixture_dir" "$fake_home"
}

# A feature push must leave both release files and Git history untouched.
fixture_dir="$(setup_plugin_repo 9.9.0)"; cd "$fixture_dir"
git commit -q --allow-empty -m "feat: feature branch change"
feature_head="$(git rev-parse HEAD)"
plugin_path="plugins/ironclad/.claude-plugin/plugin.json"
plugin_before="$(cat "$plugin_path")"
fake_home="$(mktemp -d)"
HOME="$fake_home" USERPROFILE="$fake_home" run_hook refs/heads/feat/ironclad-v4 refs/heads/main
[ "$(read_version)" = "9.9.0" ] || fail "feature push must not change VERSION"
[ "$(cat "$plugin_path")" = "$plugin_before" ] || fail "feature push must not change plugin.json"
[ "$(git rev-parse HEAD)" = "$feature_head" ] || fail "feature push must not create a release commit"
rm -rf "$fixture_dir" "$fake_home"

test_plugin_sync_bump 9.9.0 "fix: a bug" 9.9.1
test_plugin_sync_bump 9.9.0 "feat: add a capability" 9.10.0
test_plugin_sync_bump 9.9.0 "feat!: breaking change" 10.0.0

echo "hook test passed: plugin version tracks patch, minor, and major bumps in isolated histories"
