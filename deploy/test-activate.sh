#!/usr/bin/env bash
# Exercise release switching with a stand-in for the remote Docker CLI.
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp deploy/activate.sh "$work"
cd "$work"
printf 'DB_PASSWORD=fixture\n' > .env
cat > docker <<'STUB'
#!/usr/bin/env bash
set -eu
test "$SECURE_COOKIE" = true
echo "$IMAGE_TAG $3" >> calls
test "$IMAGE_TAG" != "$FAIL_TAG"
STUB
chmod +x docker
export PATH="$work:$PATH"
old=$(printf 'a%.0s' {1..40})
export FAIL_TAG=$(printf 'b%.0s' {1..40})
echo first > compose.yaml
bash activate.sh "$old"
echo second > compose.yaml
if bash activate.sh "$FAIL_TAG"; then exit 1; fi
test "$(cat current.sha)" = "$old"
test "$(cat current.yaml)" = first
test "$(tail -1 calls)" = "$old current.yaml"
test "$(wc -l < calls)" -eq 3
echo "Rollback test passed"
