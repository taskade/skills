#!/usr/bin/env bash
# Writes the plugin of this repository into a checkout of taskade/mcp.
# taskade/mcp holds a generated copy of the plugin. The Claude directory reads
# plugins/taskade/, and the other hosts read the root files of taskade/mcp.
#   ./scripts/sync-mcp.sh <path to a taskade/mcp checkout> [skill ...]
# With no skill name, the script writes these files in taskade/mcp:
#   - skills/ and plugins/taskade/skills/: equal to plugins/taskade/skills/ here. The script
#     copies each skill and removes each other file from the two folders. plugins/taskade/skills/
#     has two exceptions: the front door taskade/SKILL.md, and the skill taskade-api, which is
#     only in skills/ (see the plugin variant below).
#   - plugins/taskade/README.md: the plugin variant of the README here, with a note of the
#     version.
#   - .mcp.json, assets/logo.png and .claude-plugin/icon.png, at the root and in
#     plugins/taskade/.
#   - The plugin version in each manifest, and the description of the Claude Code, Cursor
#     and Codex manifests and of the Claude Code marketplace. The description in
#     plugins/taskade/ is the plugin variant. Each manifest keeps its other fields, because
#     the install commands and the listings of taskade/mcp read them.
#   - The icon field of each Claude Code manifest that has the field. The Claude directory
#     reads the listing icon from the path in that field.
# The plugin variant: the Claude directory reads plugins/taskade/, and its policy check refuses
# a skill that installs its own pack or runs a package with no pinned version. That plugin holds
# the server and each skill already. So scripts/plugin-variant.mjs removes the setup commands
# from the front door and the README in plugins/taskade/ only. skills/ keeps them. Each removal
# and each replacement must match the source exactly once, or the sync stops and names the text.
# The policy check also refuses taskade-api, which writes code that sends a token and can run it.
# So the sync leaves that skill out of plugins/taskade/, with the text of the README and of the
# manifest that names it. The sync stops when the source does not hold the skill.
# With skill names, the script copies only those skills into the two folders.
# The script refuses a version that is older than the version in taskade/mcp. It also
# refuses a checkout of taskade/mcp with changes that are not committed in a path that it
# writes, because the sync replaces those paths. It writes every file in a temporary folder
# first, and copies the files into taskade/mcp only after each check passed, so that a
# failed check changes nothing there.
#   ./scripts/sync-mcp.sh --self-test   runs the script against made-up taskade/mcp copies
# The workflow .github/workflows/sync-mcp.yml runs this script for each version tag.
set -euo pipefail

usage() {
  echo "Usage: $0 <path to a taskade/mcp checkout> [skill ...]" >&2
  echo "       $0 --self-test" >&2
  exit 1
}

# Each path that the sync writes in taskade/mcp.
outputs=(
  skills plugins/taskade/skills plugins/taskade/README.md
  .mcp.json plugins/taskade/.mcp.json assets/logo.png plugins/taskade/assets/logo.png
  .claude-plugin/icon.png plugins/taskade/.claude-plugin/icon.png
  plugin.json .claude-plugin/plugin.json plugins/taskade/.claude-plugin/plugin.json
  .cursor-plugin/plugin.json .claude-plugin/marketplace.json gemini-extension.json
  .antigravity-plugin/plugin.json
)

if [[ "${1:-}" == "--self-test" ]]; then
  script="$(cd -- "$(dirname -- "$0")" && pwd -P)/$(basename -- "$0")"
  source_repo="$(cd -- "$(dirname -- "$0")/.." && pwd -P)"
  work="$(mktemp -d)"
  trap 'rm -rf "${work:?}"' EXIT
  # A clone holds only committed files, so the check for files that are not committed
  # passes. The scripts under test are the ones of the working tree. The sync reads
  # plugin-variant.mjs from the commit, so the clone commits the copy of that script.
  git clone --quiet "$source_repo" "$work/skills"
  cp "$script" "$work/skills/scripts/sync-mcp.sh"
  # Commits each change in the clone of this repository.
  commit_skills() {
    git -C "$work/skills" add --all
    git -C "$work/skills" -c user.name=self-test -c user.email=self-test@example.com \
      -c commit.gpgsign=false -c core.hooksPath=/dev/null commit --quiet --allow-empty --message "$1"
  }
  cp "$source_repo/scripts/plugin-variant.mjs" "$source_repo/scripts/check.mjs" "$work/skills/scripts/"
  commit_skills "self-test: the scripts of the working tree"
  version="$(node -p 'require(process.argv[1]).version' "$work/skills/plugins/taskade/plugin.json")"

  # Writes a made-up taskade/mcp checkout with each manifest at the given version.
  make_mcp() {
    rm -rf "${1:?}"
    mkdir -p "$1/skills/old-skill" "$1/plugins/taskade/skills" "$1/plugins/taskade/.claude-plugin" "$1/.claude-plugin" "$1/.cursor-plugin" "$1/.antigravity-plugin"
    echo old > "$1/skills/old-skill/SKILL.md"
    node - "$1" "$2" <<'NODE'
const { writeFileSync } = require('node:fs');
const [dir, version] = process.argv.slice(2);
const manifest = { name: 'taskade', version, description: 'old' };
const write = (file, json) => writeFileSync(`${dir}/${file}`, `${JSON.stringify(json, null, 2)}\n`);
for (const file of ['plugin.json', '.claude-plugin/plugin.json', '.cursor-plugin/plugin.json']) {
  write(file, manifest);
}
write('plugins/taskade/.claude-plugin/plugin.json', { ...manifest, icon: './assets/logo.png' });
write('.claude-plugin/marketplace.json', { name: 'taskade', plugins: [{ name: 'taskade', description: 'old', version }] });
write('gemini-extension.json', { name: 'taskade', version });
write('.antigravity-plugin/plugin.json', { name: 'taskade', displayName: 'Taskade', version, description: 'old' });
NODE
    git -C "$1" init --quiet
    commit_mcp "$1"
  }
  # Commits each file of a made-up taskade/mcp checkout, as a maintainer does after a sync.
  commit_mcp() {
    git -C "$1" add --all
    git -C "$1" -c user.name=self-test -c user.email=self-test@example.com commit --quiet --message sync
  }
  # Prints one hash of every file in a folder, except the files of Git.
  tree_hash() {
    (cd -- "$1" && find . -path ./.git -prune -o -type f -print0 | LC_ALL=C sort -z | xargs -0 shasum | shasum)
  }
  fail() {
    echo "Self-test failed: $1" >&2
    exit 1
  }
  # Prints each file that is not equal in the two folders, or that only one folder holds.
  differing() {
    { (cd -- "$1" && find . -type f ! -name .DS_Store) && (cd -- "$2" && find . -type f ! -name .DS_Store); } |
      LC_ALL=C sort -u | while IFS= read -r file; do
        cmp -s "$1/$file" "$2/$file" || echo "${file#./}"
      done
  }
  mcp="$work/mcp"
  run() {
    "$work/skills/scripts/sync-mcp.sh" "$mcp" "$@" > "$work/out.txt" 2>&1
  }

  make_mcp "$mcp" 0.0.1
  run || fail "a sync into an older copy stopped: $(cat "$work/out.txt")"
  [[ -f "$mcp/skills/taskade/SKILL.md" && ! -e "$mcp/skills/old-skill" ]] || fail "the skill folder is not equal to the plugin"
  source_skills="$work/skills/plugins/taskade/skills"
  [[ -z "$(differing "$source_skills" "$mcp/skills")" ]] || fail "skills/ is not equal to the source: $(differing "$source_skills" "$mcp/skills")"
  [[ -f "$mcp/skills/taskade-api/SKILL.md" && ! -e "$mcp/plugins/taskade/skills/taskade-api" ]] || fail "the skill taskade-api must be in skills/ and not in plugins/taskade/skills/"
  differs="$(differing "$source_skills" "$mcp/plugins/taskade/skills" | grep -v '^taskade-api/' || true)"
  [[ "$differs" == "taskade/SKILL.md" ]] || fail "in plugins/taskade/skills/, the front door must be the only file that differs from the source: $differs"
  ! grep -rq "taskade-api" "$mcp/plugins/taskade" || fail "a file in plugins/taskade/ names taskade-api: $(grep -rl "taskade-api" "$mcp/plugins/taskade")"
  # check.mjs runs only under its real path, and the temporary folder of macOS is behind a link.
  report="$(node "$(cd -- "$work" && pwd -P)/skills/scripts/check.mjs" --mcp "$mcp")"
  [[ "$(grep -c '^Same as this repository\.$' <<< "$report")" == 2 ]] || fail "the report of check.mjs --mcp finds a difference after a sync: $report"
  # The front door, the README and the manifest description in plugins/taskade/ are the plugin
  # variant of the source, and hold no setup text.
  node --input-type=module - "$work/skills" "$mcp" <<'NODE' || fail "the plugin variant in plugins/taskade/ is not correct"
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [skills, mcp] = process.argv.slice(2);
const { PLUGIN_VARIANTS, applyVariant, setupTextIn } = await import(
  pathToFileURL(join(skills, 'scripts/plugin-variant.mjs')).href
);
for (const variant of PLUGIN_VARIANTS) {
  const want = applyVariant(variant, readFileSync(join(skills, variant.path), 'utf8'));
  const got = readFileSync(join(mcp, variant.path), 'utf8');
  // The README starts with a note of the version. The manifest keeps the other fields of taskade/mcp.
  const same = variant.path.endsWith('README.md')
    ? got.endsWith(`\n\n${want}`)
    : variant.path.endsWith('.json')
      ? JSON.parse(got).description === JSON.parse(want).description
      : got === want;
  if (!same || setupTextIn(variant, got).length > 0) {
    console.error(`${variant.path} is not the plugin variant of the source.`);
    process.exit(1);
  }
}
NODE
  [[ "$(node -p 'require(process.argv[1]).version' "$mcp/gemini-extension.json")" == "$version" ]] || fail "the version was not set"
  [[ "$(node -p 'require(process.argv[1]).version' "$mcp/.antigravity-plugin/plugin.json")" == "$version" ]] || fail "the version of the Antigravity manifest was not set"
  [[ "$(node -p 'require(process.argv[1]).description' "$mcp/.antigravity-plugin/plugin.json")" == "old" ]] || fail "the sync changed the description of the Antigravity manifest"
  icon_source="$work/skills/plugins/taskade/.claude-plugin/icon.png"
  for icon_copy in "$mcp/.claude-plugin/icon.png" "$mcp/plugins/taskade/.claude-plugin/icon.png"; do
    cmp -s "$icon_source" "$icon_copy" || fail "the sync did not copy the icon to $icon_copy"
  done
  icon_field="$(node -p 'require(process.argv[1]).icon' "$work/skills/plugins/taskade/.claude-plugin/plugin.json")"
  [[ "$(node -p 'require(process.argv[1]).icon' "$mcp/plugins/taskade/.claude-plugin/plugin.json")" == "$icon_field" ]] || fail "the icon field was not set"
  [[ "$(node -p 'require(process.argv[1]).icon' "$mcp/.claude-plugin/plugin.json")" == "undefined" ]] || fail "the sync added an icon field to a manifest that had none"

  commit_mcp "$mcp"
  before="$(tree_hash "$mcp")"
  run || fail "a second sync of the same version stopped: $(cat "$work/out.txt")"
  [[ "$(tree_hash "$mcp")" == "$before" ]] || fail "a second sync of the same version changed a file"
  run taskade || fail "a sync of the skill taskade alone stopped: $(cat "$work/out.txt")"
  [[ "$(tree_hash "$mcp")" == "$before" ]] || fail "a sync of the skill taskade alone changed a file"
  run taskade-report || fail "a sync of another skill alone stopped: $(cat "$work/out.txt")"
  [[ "$(tree_hash "$mcp")" == "$before" ]] || fail "a sync of another skill alone changed a file"
  run taskade-api || fail "a sync of the skill taskade-api alone stopped: $(cat "$work/out.txt")"
  [[ "$(tree_hash "$mcp")" == "$before" ]] || fail "a sync of the skill taskade-api alone changed a file"

  make_mcp "$mcp" 0.0.1
  echo note > "$mcp/skills/old-skill/NOTES.md"
  echo changed > "$mcp/skills/old-skill/SKILL.md"
  before="$(tree_hash "$mcp")"
  run && fail "a sync into a copy with changes that are not committed did not stop"
  grep -q "skills/old-skill/NOTES.md" "$work/out.txt" || fail "the refusal of a changed copy did not name the untracked file"
  grep -q "skills/old-skill/SKILL.md" "$work/out.txt" || fail "the refusal of a changed copy did not name the changed file"
  [[ "$(tree_hash "$mcp")" == "$before" ]] || fail "a refused changed copy changed a file"

  make_mcp "$mcp" 999.0.0
  before="$(tree_hash "$mcp")"
  run && fail "a sync into a newer copy did not stop"
  grep -q "is newer than" "$work/out.txt" || fail "the refusal of an older version gave no reason"
  [[ "$(tree_hash "$mcp")" == "$before" ]] || fail "a refused older version changed a file"

  make_mcp "$mcp" 0.0.1
  node -e 'const f=process.argv[1];const fs=require("node:fs");fs.writeFileSync(f,fs.readFileSync(f,"utf8").replace("0.0.1","999.0.0"))' "$mcp/.cursor-plugin/plugin.json"
  before="$(tree_hash "$mcp")"
  run && fail "a sync into a copy with one newer manifest did not stop"
  [[ "$(tree_hash "$mcp")" == "$before" ]] || fail "a refused older version changed a file"

  make_mcp "$mcp" 0.0.1
  node -e 'const f=process.argv[1];const fs=require("node:fs");fs.writeFileSync(f,fs.readFileSync(f,"utf8").replace(/\n}/,",\n  \"engines\": { \"version\": \"1.0.0\" }\n}"))' "$mcp/.cursor-plugin/plugin.json"
  before="$(tree_hash "$mcp")"
  run && fail "a manifest with two version fields did not stop the sync"
  [[ "$(tree_hash "$mcp")" == "$before" ]] || fail "a failed manifest check changed a file"

  # A later edit of the front door that a removal of the plugin variant does not match.
  make_mcp "$mcp" 0.0.1
  node -e 'const f=process.argv[1];const fs=require("node:fs");const t=fs.readFileSync(f,"utf8");const n=t.replace("run `npx @taskade/cli doctor`","run `npx @taskade/cli@latest doctor`");if(n===t)process.exit(1);fs.writeFileSync(f,n)' "$source_skills/taskade/SKILL.md" || fail "the self-test found no text to change in the front door"
  commit_skills "self-test: a front door that a removal does not match"
  before="$(tree_hash "$mcp")"
  run && fail "a sync with a front door that a removal of the plugin variant does not match did not stop"
  grep -q "removal 3 of the plugin variant 0 times" "$work/out.txt" || fail "the refusal of the plugin variant did not name the removal: $(cat "$work/out.txt")"
  grep -qF 'run `npx @taskade/cli doctor`' "$work/out.txt" || fail "the refusal of the plugin variant did not name the text"
  [[ "$(tree_hash "$mcp")" == "$before" ]] || fail "a refused plugin variant changed a file"

  # A source with no folder for a skill that the plugin copy leaves out, for example after a rename.
  git -C "$work/skills" reset --quiet --hard HEAD~1
  git -C "$work/skills" mv plugins/taskade/skills/taskade-api plugins/taskade/skills/taskade-api-code
  commit_skills "self-test: a skill to leave out that does not exist"
  make_mcp "$mcp" 0.0.1
  before="$(tree_hash "$mcp")"
  run && fail "a sync with no folder for a skill to leave out did not stop"
  grep -q "taskade-api: LEFT_OUT_SKILLS of scripts/plugin-variant.mjs names this skill" "$work/out.txt" || fail "the refusal did not name the skill to leave out: $(cat "$work/out.txt")"
  [[ "$(tree_hash "$mcp")" == "$before" ]] || fail "a refused skill to leave out changed a file"

  echo "Self-test passed: 11 cases (a sync with the plugin variant, the same version again, the skill taskade alone, another skill alone, the skill taskade-api alone, a target with changes that are not committed, an older version, one newer manifest, a manifest with two version fields, a front door that a removal of the plugin variant does not match, no folder for a skill to leave out)."
  exit 0
fi

if [[ $# -lt 1 ]]; then
  usage
fi
# The script has no option other than --self-test. A path that starts with a dash is
# refused here, so that no command reads it as an option.
if [[ "$1" == -* ]]; then
  echo "$1 is not an option of this script. For a folder with a name that starts with a dash, write ./$1." >&2
  usage
fi
if [[ ! -d "$1" ]]; then
  echo "No folder at $1." >&2
  usage
fi
# Resolve the path before the change of folder, so that a relative path works.
mcp_dir="$(cd -- "$1" && pwd -P)"
shift

cd -- "$(dirname -- "$0")/.."
repo_root="$(pwd -P)"
source_dir="plugins/taskade/skills"

# Only taskade/mcp holds these two files and these two skill folders. A checkout of this
# repository does not pass.
if [[ "$mcp_dir" == "$repo_root" || ! -f "$mcp_dir/gemini-extension.json" || ! -f "$mcp_dir/plugins/taskade/.claude-plugin/plugin.json" || ! -d "$mcp_dir/skills" || ! -d "$mcp_dir/plugins/taskade/skills" ]]; then
  echo "$mcp_dir is not a taskade/mcp checkout." >&2
  usage
fi

# The sync replaces each output path, and it removes each file in the two skill folders that
# the plugin does not hold. A change that is not committed in those paths goes away with no
# copy. So the folder must be the top of a Git checkout, and each output path must be clean.
# The --ignored flag also shows a file that a gitignore hides.
mcp_top="$(git -C "$mcp_dir" rev-parse --show-toplevel 2> /dev/null || true)"
if [[ -z "$mcp_top" || "$(cd -- "$mcp_top" && pwd -P)" != "$mcp_dir" ]]; then
  echo "$mcp_dir is not the top folder of a Git checkout. The script cannot find changes that are not committed." >&2
  usage
fi
dirty="$(git -C "$mcp_dir" status --porcelain --untracked-files=all --ignored -- "${outputs[@]}" | grep -v '\.DS_Store$' || true)"
if [[ -n "$dirty" ]]; then
  echo "$mcp_dir has changes that are not committed in paths that the sync writes:" >&2
  echo "$dirty" >&2
  echo "The sync replaces these paths. Commit or remove each file in this list, then run the script again." >&2
  echo "To discard each change of an interrupted sync, run 'git checkout -- . && git clean -fd' in $mcp_dir." >&2
  exit 1
fi

# Each file and folder that the sync reads. The script refuses a change in them that is not
# committed, and then reads them only from a copy of the commit. The --ignored flag also
# shows a file that a gitignore hides.
inputs=(plugins/taskade .claude-plugin/marketplace.json scripts/plugin-variant.mjs)
pending="$(git status --porcelain --ignored -- "${inputs[@]}" | grep -v '\.DS_Store$' || true)"
if [[ -n "$pending" ]]; then
  echo "Commit or remove these files first:" >&2
  echo "$pending" >&2
  exit 1
fi
tags="$(git tag --points-at HEAD)"
commit_dir="$(mktemp -d)"
out_dir="$(mktemp -d)"
trap 'rm -rf "${commit_dir:?}" "${out_dir:?}"' EXIT
git archive HEAD "${inputs[@]}" | tar -x -C "$commit_dir"
cd -- "$commit_dir"

# Check each name before the first write. A name is a folder name, not a path, so that an
# argument cannot point outside the two skill folders.
for skill in "$@"; do
  if [[ ! "$skill" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]]; then
    echo "$skill is not a skill name. Use lower case letters, digits and hyphens." >&2
    exit 1
  fi
  if [[ ! -f "$source_dir/$skill/SKILL.md" ]]; then
    echo "No skill named $skill in $source_dir." >&2
    exit 1
  fi
done

version="$(sed -nE 's/^[[:space:]]*"version": "([0-9]+\.[0-9]+\.[0-9]+)".*/\1/p' plugins/taskade/plugin.json | head -n 1)"
if [[ -z "$version" ]]; then
  echo "No version found in plugins/taskade/plugin.json." >&2
  exit 1
fi

# An older version over a newer one puts old skills back. Sync a newer tag instead. Each
# version field of each manifest of taskade/mcp counts.
newest="$(node - "$mcp_dir" "$version" <<'NODE'
const { existsSync, readFileSync } = require('node:fs');
const files = ['plugin.json', '.claude-plugin/plugin.json', 'plugins/taskade/.claude-plugin/plugin.json',
  '.cursor-plugin/plugin.json', '.claude-plugin/marketplace.json', 'gemini-extension.json',
  '.antigravity-plugin/plugin.json'];
const [dir, source] = process.argv.slice(2);
const parse = (v) => v.split('.').map(Number);
const newer = (a, b) => { const [x, y] = [parse(a), parse(b)]; return (x[0] - y[0] || x[1] - y[1] || x[2] - y[2]) > 0; };
let newest = '';
for (const file of files) {
  const path = `${dir}/${file}`;
  if (!existsSync(path)) continue;
  for (const [, v] of readFileSync(path, 'utf8').matchAll(/"version": "([0-9]+\.[0-9]+\.[0-9]+)"/g)) {
    if (newer(v, source) && (newest === '' || newer(v, newest))) newest = v;
  }
}
console.log(newest);
NODE
)"
if [[ -n "$newest" ]]; then
  echo "taskade/mcp holds version $newest, which is newer than $version. Sync the tag of $newest or a newer one." >&2
  exit 1
fi

# Start the temporary folder from the files of taskade/mcp, so that each write below
# changes only what a sync owns.
for path in "${outputs[@]}"; do
  if [[ -e "$mcp_dir/$path" ]]; then
    mkdir -p "$out_dir/$(dirname "$path")"
    cp -R "$mcp_dir/$path" "$out_dir/$path"
  fi
done

for target in "$out_dir/skills" "$out_dir/plugins/taskade/skills"; do
  if [[ $# -eq 0 ]]; then
    rsync -a --delete --exclude='.DS_Store' "$source_dir/" "$target/"
  else
    for skill in "$@"; do
      rsync -a --delete --exclude='.DS_Store' "$source_dir/$skill/" "$target/$skill/"
    done
  fi
done

if [[ $# -eq 0 ]]; then
  for target in "$out_dir" "$out_dir/plugins/taskade"; do
    cp plugins/taskade/.mcp.json "$target/.mcp.json"
    mkdir -p "$target/assets" "$target/.claude-plugin"
    cp plugins/taskade/assets/logo.png "$target/assets/logo.png"
    cp plugins/taskade/.claude-plugin/icon.png "$target/.claude-plugin/icon.png"
  done

  # The note is an HTML comment, so that the listing does not show it.
  {
    echo "<!-- Generated from taskade/skills version $version by scripts/sync-mcp.sh. Edit the plugin in taskade/skills, not here. -->"
    echo
    cat plugins/taskade/README.md
  } > "$out_dir/plugins/taskade/README.md"

  # Replace only the value of each field, so that the format of each file stays the same.
  node - "$out_dir" "$version" <<'NODE'
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const [mcpDir, version] = process.argv.slice(2);
// Each manifest of taskade/mcp, and the manifest here that gives its description.
const manifests = {
  'plugin.json': 'plugins/taskade/plugin.json',
  '.claude-plugin/plugin.json': 'plugins/taskade/.claude-plugin/plugin.json',
  'plugins/taskade/.claude-plugin/plugin.json': 'plugins/taskade/.claude-plugin/plugin.json',
  '.cursor-plugin/plugin.json': 'plugins/taskade/.cursor-plugin/plugin.json',
  '.claude-plugin/marketplace.json': '.claude-plugin/marketplace.json',
  'gemini-extension.json': null,
  '.antigravity-plugin/plugin.json': null,
};
const versionPattern = /"version": "[0-9]+\.[0-9]+\.[0-9]+"/g;
// A manifest holds its description at the top level. A marketplace file holds it in the
// plugin entry.
const descriptionOf = (json) => json.description ?? json.plugins[0].description;
const descriptionPattern = (file) =>
  file.endsWith('marketplace.json')
    ? /^      "description": "(?:[^"\\]|\\.)*"/m
    : /^  "description": "(?:[^"\\]|\\.)*"/m;
// The Claude directory reads the listing icon from the path in this field. The sync sets the
// value in each Claude Code manifest that has the field, and adds the field to none.
const iconSource = JSON.parse(readFileSync('plugins/taskade/.claude-plugin/plugin.json', 'utf8')).icon;
const iconPattern = /^  "icon": "(?:[^"\\]|\\.)*"/m;
const iconFiles = new Set(['.claude-plugin/plugin.json', 'plugins/taskade/.claude-plugin/plugin.json']);

for (const [file, source] of Object.entries(manifests)) {
  const path = join(mcpDir, file);
  let text = readFileSync(path, 'utf8');
  if ((text.match(versionPattern) ?? []).length !== 1) {
    throw new Error(`${file} in taskade/mcp must hold exactly one "version" field.`);
  }
  text = text.replace(versionPattern, () => `"version": "${version}"`);
  if (source != null) {
    const pattern = descriptionPattern(file);
    const match = pattern.exec(text);
    if (match == null) {
      throw new Error(`${file} in taskade/mcp has no "description" field at the expected place.`);
    }
    const indent = match[0].slice(0, match[0].indexOf('"'));
    const description = descriptionOf(JSON.parse(readFileSync(source, 'utf8')));
    text = text.replace(pattern, () => `${indent}"description": ${JSON.stringify(description)}`);
  }
  if (iconFiles.has(file) && typeof iconSource === 'string' && iconPattern.test(text)) {
    text = text.replace(iconPattern, () => `  "icon": ${JSON.stringify(iconSource)}`);
  }
  JSON.parse(text);
  writeFileSync(path, text);
}
NODE
fi

# The plugin variant of what this sync wrote in plugins/taskade/: the front door and the README
# with no setup commands, the manifest description, and no folder of taskade-api. With skill
# names, only the front door and the folder of taskade-api, and only when the names include that
# skill. The script stops when a removal does not match, or when there is no such folder.
node scripts/plugin-variant.mjs "$out_dir" "$@"

# Each check passed. Copy the result into taskade/mcp.
for path in "${outputs[@]}"; do
  if [[ -d "$out_dir/$path" ]]; then
    mkdir -p "$mcp_dir/$path"
    rsync -a --delete --exclude='.DS_Store' "$out_dir/$path/" "$mcp_dir/$path/"
  elif [[ -f "$out_dir/$path" ]]; then
    mkdir -p "$mcp_dir/$(dirname "$path")"
    cp "$out_dir/$path" "$mcp_dir/$path"
  fi
done

if [[ "$tags" != *"taskade--v$version"* ]]; then
  echo "Note: this commit has no tag taskade--v$version. Sync a tagged release to taskade/mcp." >&2
fi
if [[ $# -eq 0 ]]; then
  echo "Synced the plugin of version $version into $mcp_dir."
else
  echo "Synced the skills $* of version $version into $mcp_dir."
fi
echo "Next, in taskade/mcp: run yarn test, read the diff, and open a pull request."
# The sync writes only the version and the description of each manifest. A person writes
# these fields of plugin.json in taskade/mcp in the pull request.
echo "The sync does not write these fields of plugin.json in taskade/mcp. Update them in the pull request:"
echo "  - extensions[\"com.openai\"].publication.release_notes: the release notes of $version."
echo "  - extensions[\"com.openai\"].interface.longDescription, shortDescription and defaultPrompt: when the skills change what the plugin does."
