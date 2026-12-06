#!/usr/bin/env python3
import glob
import os
import re
import shutil
import subprocess
import sys

errors = []
skip_dirs = {"node_modules", "vendor", "worker", ".git", "dist", "build"}


def report(name, ok, detail=""):
    if ok:
        print("OK   " + name)
    else:
        print("FAIL " + name + (" :: " + detail if detail else ""))
        errors.append(name)


def under_skipped_dir(path):
    return any(part in skip_dirs for part in path.split(os.sep))


def compose_without_subnet(path):
    text = open(path, encoding="utf-8").read()
    if re.search(r"^\s*(?:-\s*)?subnet\s*:", text, re.M):
        return False
    top = re.search(r"^networks\s*:[^\n]*\n?([\s\S]*?)(?=^\S|\Z)", text, re.M)
    if top and re.search(r"^ {2}[\w.-]+\s*:", top.group(1), re.M):
        return True
    service = "".join(m.group(1) for m in re.finditer(r"^ {4}networks\s*:\s*\n((?: {6,}[^\n]*\n?)*)", text, re.M))
    return bool(re.search(r"^ {6}[\w.-]+\s*:", service, re.M))


def image_tags(path):
    text = open(path, encoding="utf-8").read()
    service_blocks = re.split(r"^  [\w.-]+:\s*\n", text, flags=re.M)[1:]
    for block in service_blocks:
        if re.search(r"^    build\s*:", block, re.M):
            continue
        for m in re.finditer(r"^    image:\s*(\S+)", block, re.M):
            yield m.group(1).strip().strip("\"'")


def unpinned_actions(path):
    text = open(path, encoding="utf-8").read()
    return [m.group(1) for m in re.finditer(r"^\s*-?\s*uses:\s*(\S+?)@(?![0-9a-f]{40})\S+", text, re.M)]


compose_files = sorted(set(glob.glob("**/compose.y*ml", recursive=True) + glob.glob("**/docker-compose.y*ml", recursive=True)))
compose_files = [f for f in compose_files if not under_skipped_dir(f)]

for f in compose_files:
    report(f + " :: network has subnet (#64)", not compose_without_subnet(f), "networks: 段定义了自定义网络但没有 subnet")
    for img in image_tags(f):
        report(f + " :: image pinned (" + img + ")", ":" in img and not img.endswith(":latest"), "不要用 latest 或无 tag 镜像")

shellcheck = shutil.which("shellcheck")
shellcheck_ignore = os.environ.get("OPS_GATE_SHELLCHECK_IGNORE", "SC2174").split(",")
for f in sorted(glob.glob("**/*.sh", recursive=True)):
    if under_skipped_dir(f):
        continue
    if not shellcheck:
        report(f + " :: shellcheck", False, "shellcheck not installed")
        continue
    s = subprocess.run([shellcheck, "-S", "warning", "-f", "gcc", f], capture_output=True, text=True)
    findings = [line for line in s.stdout.splitlines() if "SC" in line and not any(code in line for code in shellcheck_ignore)]
    report(f + " :: shellcheck", not findings, " | ".join(findings)[:400])

for f in sorted(glob.glob(".github/workflows/*.y*ml")):
    bad = unpinned_actions(f)
    report(f + " :: actions pinned to SHA", not bad, "未钉到 commit SHA: " + ", ".join(bad[:5]))


print()
if errors:
    print("ops-gate: " + str(len(errors)) + " FAIL")
    sys.exit(1)
print("ops-gate: all OK")
