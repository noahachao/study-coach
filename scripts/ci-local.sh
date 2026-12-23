#!/bin/sh
# 本地门禁：与 .github/workflows 的 Static analysis + CI 跑同一组命令，在 push 之前拦住会打红的提交。
# 由 .githooks/pre-push 调用；也可手动 `sh scripts/ci-local.sh`。
# 工具缺失时跳过对应步骤并打印提示（不假装通过）；CI_SKIP_LOCAL=1 时整体跳过。
set -u
cd "$(git rev-parse --show-toplevel)" || exit 1

if [ "${CI_SKIP_LOCAL:-0}" = "1" ]; then
  echo "ci-local: 已按 CI_SKIP_LOCAL=1 跳过"
  exit 0
fi

FAIL=0
step() {
  printf '\n==> %s\n' "$1"
  shift
  "$@"
  rc=$?
  if [ "$rc" -ne 0 ]; then
    echo "    ✗ 失败 (exit $rc)"
    FAIL=1
  fi
}
has() { command -v "$1" >/dev/null 2>&1 || [ -x "$HOME/go/bin/$1" ]; }
run_tool() {
  if command -v "$1" >/dev/null 2>&1; then "$@"; else "$HOME/go/bin/$1" "$@"; fi
}

# ---- workflow 静态检查（所有库相同）----
if ls .github/workflows/*.yml >/dev/null 2>&1; then
  if has actionlint; then
    step "actionlint" run_tool actionlint .github/workflows/*.yml
  else
    echo "==> actionlint 未安装，跳过（brew install actionlint）"
  fi
  if has uvx; then
    step "zizmor (uvx)" uvx zizmor==1.33.1 --min-severity high .github/workflows
  elif has zizmor; then
    step "zizmor" zizmor --min-severity high .github/workflows
  else
    echo "==> zizmor 未安装，跳过（uv tool install zizmor）"
  fi
fi

# ---- Node：按 package-lock.json 的位置逐个安装/检查 ----
for lock in package-lock.json server/package-lock.json web/package-lock.json; do
  [ -f "$lock" ] || continue
  dir=$(dirname "$lock")
  [ "$dir" = "." ] && dir=""
  pkg="${dir:+$dir/}package.json"
  has_script() { grep -q "\"$1\"" "$pkg" 2>/dev/null; }
  echo
  echo "==> Node${dir:+ ($dir)}: npm ci"
  (cd "$dir" && npm ci --ignore-scripts --registry=https://registry.npmjs.org) || { echo "    ✗ npm ci 失败"; FAIL=1; continue; }
  if grep -q '"node_modules/better-sqlite3"' "$lock" 2>/dev/null; then
    (cd "$dir" && npm rebuild better-sqlite3) || { echo "    ✗ better-sqlite3 原生模块编译失败"; FAIL=1; continue; }
  fi
  if [ -f prisma/schema.prisma ]; then
    (cd "$dir" && [ -x node_modules/.bin/prisma ] && node_modules/.bin/prisma generate >/dev/null 2>&1)
  fi
  if [ "$dir" != "server" ] && [ "$dir" != "web" ]; then
    if [ -f "$dir/tsconfig.json" ]; then
      if grep -q '"references"' "$dir/tsconfig.json"; then
        if [ -x "$dir/node_modules/.bin/vue-tsc" ]; then
          step "vue-tsc -b" sh -c 'cd "$1" && node_modules/.bin/vue-tsc -b' sh "$dir"
        else
          step "tsc -b" sh -c 'cd "$1" && node_modules/.bin/tsc -b' sh "$dir"
        fi
      elif [ -x "$dir/node_modules/.bin/tsc" ]; then
        step "tsc --noEmit" sh -c 'cd "$1" && node_modules/.bin/tsc --noEmit' sh "$dir"
      fi
    fi
    if [ -x "$dir/node_modules/.bin/eslint" ]; then
      if has_script lint; then
        step "npm run lint" sh -c 'cd "$1" && npm run lint' sh "$dir"
      else
        step "eslint ." sh -c 'cd "$1" && node_modules/.bin/eslint .' sh "$dir"
      fi
    fi
    if has_script test; then
      if (cd "$dir" && npm test); then :; else
        echo "    ↻ npm test 失败，重跑一次（排除本机偶发端口冲突）"
        step "npm test (retry)" sh -c 'cd "$1" && npm test' sh "$dir"
      fi
    fi
    if has_script build; then
      step "npm run build" sh -c 'cd "$1" && npm run build' sh "$dir"
    fi
  elif [ "$dir" = "server" ]; then
    if grep -q '"test"' server/package.json 2>/dev/null; then
      step "server npm test" sh -c "cd server && npm test"
    fi
  elif [ "$dir" = "web" ]; then
    if grep -q '"build"' web/package.json 2>/dev/null; then
      step "web npm run build" sh -c "cd web && npm run build"
    fi
  fi
done

# ---- Python ----
if [ -f pyproject.toml ] || [ -f requirements.txt ]; then
  if has uv; then
    step "uv sync --frozen" uv sync --frozen
    if [ -f uv.lock ]; then
      grep -q '^name = "ruff"' uv.lock 2>/dev/null && RUFF="uv run --frozen ruff" || RUFF="uv run --frozen --with ruff==0.17.6 ruff"
      step "ruff check" sh -c "$RUFF check ."
      step "mypy" uv run --frozen mypy --ignore-missing-imports .
      step "pytest" uv run --frozen pytest -q
    fi
  else
    echo "==> uv 未安装，跳过 Python 检查"
  fi
fi

# ---- Go ----
# shellcheck disable=SC2044  # go.mod 路径不含空白；仓库受控
for mod in $(find . -name go.mod -not -path '*/node_modules/*' -not -path './.git/*' 2>/dev/null); do
  d=$(dirname "$mod")
  step "go vet ($d)" sh -c "cd '$d' && go vet ./..."
  if has golangci-lint; then
    step "golangci-lint ($d)" sh -c 'cd "$1" && "$HOME/go/bin/golangci-lint" run --timeout=5m ./...' sh "$d"
  else
    echo "==> golangci-lint 未安装，跳过"
  fi
done

echo
if [ "$FAIL" -ne 0 ]; then
  echo "ci-local: ✗ 有步骤失败，push 已阻止。修复后重试，或 CI_SKIP_LOCAL=1 git push 强推。"
  exit 1
fi
echo "ci-local: ✓ 全部通过"
