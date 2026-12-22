#!/usr/bin/env node
// Checks the plugin folder, the skills and the manifests. No dependencies.
//
//   node scripts/check.mjs                    all rules
//   node scripts/check.mjs --base origin/main also the version rule against that ref
//   node scripts/check.mjs --mcp ../mcp       report the difference from a taskade/mcp checkout
//   node scripts/check.mjs --self-test        break a copy in one way for each case
//
// Without --mcp and --self-test, the check also runs scripts/check-triggers.mjs.

import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { formatSnapshot, HOSTED_TOOLS, readSnapshot, toSnapshot } from './hosted-tools.mjs';
import {
  applyVariant,
  LEFT_OUT_SKILLS,
  leftOutProblems,
  PLUGIN_VARIANTS,
  setupTextIn,
} from './plugin-variant.mjs';

export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PLUGIN = 'plugins/taskade';

// Each file that carries the plugin version.
const VERSION_FILES = [
  `${PLUGIN}/plugin.json`,
  `${PLUGIN}/.claude-plugin/plugin.json`,
  `${PLUGIN}/.cursor-plugin/plugin.json`,
  '.claude-plugin/marketplace.json',
];

// Each marketplace file, and the plugin source that it must name.
const MARKETPLACE_FILES = [
  '.claude-plugin/marketplace.json',
  '.cursor-plugin/marketplace.json',
  '.agents/plugins/marketplace.json',
];

// The Claude directory reads the listing icon only from one of these paths of the plugin folder.
const CLAUDE_ICON_FILES = ['.claude-plugin/icon.png', '.claude-plugin/icon.jpg'];

// Each manifest field that names an image in the plugin folder. The Codex manifest keeps its
// images in extensions["com.openai"].interface.
const MANIFEST_IMAGES = [
  { file: `${PLUGIN}/.claude-plugin/plugin.json`, field: 'icon', get: (json) => json.icon },
  { file: `${PLUGIN}/.cursor-plugin/plugin.json`, field: 'logo', get: (json) => json.logo },
  {
    file: `${PLUGIN}/plugin.json`,
    field: 'logo',
    get: (json) => json.extensions?.['com.openai']?.interface?.logo,
  },
  {
    file: `${PLUGIN}/plugin.json`,
    field: 'composerIcon',
    get: (json) => json.extensions?.['com.openai']?.interface?.composerIcon,
  },
];

// The behavior cases, and the parts that each case holds (see checkBehaviorCases).
const BEHAVIOR_FILE = 'tests/BEHAVIOR.md';
const BEHAVIOR_PARTS = ['**Request.**', '**Correct run.**', '**Wrong run.**'];

// A plugin directory accepts only these file types in a plugin folder, and a file named LICENSE.
const ALLOWED_EXTENSIONS = new Set([
  '.md',
  '.txt',
  '.json',
  '.yaml',
  '.yml',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
]);
const TEXT_EXTENSIONS = new Set(['.md', '.txt', '.json', '.yaml', '.yml']);
const REFUSED_FILE_NAMES = new Set([
  'package.json',
  'package-lock.json',
  'npm-shrinkwrap.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  '.yarnrc.yml',
]);

const NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const NAME_LIMIT = 64;
export const DESCRIPTION_LIMIT = 1024;

// Antigravity loads only the first 24,000 bytes of a SKILL.md, and each byte costs context in
// every client. https://www.taskade.com/SKILL.md serves the front door to agents that read only
// that file, so it has a lower limit, and its core sections end in the first FRONT_DOOR_CORE_BYTES
// bytes: the rules, the connection with the sign-in and the plan, and the routing of each job.
export const SKILL_BYTE_LIMIT = 24000;
const FRONT_DOOR = 'taskade';
const FRONT_DOOR_BYTE_LIMIT = 23000;
const FRONT_DOOR_CORE_BYTES = 12000;
const FRONT_DOOR_CORE = ['## Rules', '## Connect', '## Route each job'];

// Text that must not be in a public file.
const TEXT_RULES = [{ pattern: /—/, message: 'em dash (use a period or a comma)' }];

// The "Before you start" block. Each job skill that calls a Taskade tool holds it once, byte for
// byte, so that a skill installed alone can connect. Change it here and in each skill.
export const START_BLOCK = [
  '## Before you start',
  '',
  '- If Taskade workspace tools such as `list_spaces` are in your tool list, skip this section. A sign-in tool of your client is not a Taskade tool. If your client loads tools on demand, search the list first.',
  '- If the Taskade plugin is installed or your client has a Taskade server, and no Taskade tools show, ask the user to sign in to that server. In Claude Code the user runs `/mcp`, picks taskade and signs in. In another client the user signs in from the connector or server settings of the client. Do not add a second server. Only with no Taskade server at all, connect `https://www.taskade.com/mcp` before the first step that calls a Taskade tool. Use "Connect" in the taskade skill when it is installed. If it is not installed, add the server with the command of your client for a remote MCP server, or give the user the setup link `https://www.taskade.com/mcp` to open.',
  '- MCP access is part of every Taskade plan, Free included. Each person has a daily number of MCP calls, set by the plan of the workspace. If `list_spaces` returns `hiddenForPlan` and a `hint`, show the hint to the user. The hint holds the link to the plans.',
  '- If a later call is refused with `error.class` `plan` or `limit`, do not send it again. Tell the user what the refusal says, and offer the options of its `paywall` (`actions`), links included. Without `paywall`, link `https://www.taskade.com/pricing`. If the user cannot connect, do only the steps that need no Taskade tool, and name the steps that are left.',
  '',
].join('\n');
// The front door holds the full setup. taskade-markdown works with no connection. taskade-api
// writes code that calls the HTTP APIs, and calls no Taskade tool.
const START_BLOCK_EXEMPT = new Set(['taskade', 'taskade-api', 'taskade-markdown']);

// A skill cites a tool of the hosted server as a snake_case word in backticks, for example
// `list_spaces`. These snake_case words in backticks are not tool names: the `str_replace`
// command of `write_file`, the codes of a refusal, and the states of a Taskade EVE build that
// `eve_build` and `eve_build_status` return. Add a word here only when it is not a tool.
const NOT_TOOL_NAMES = new Set([
  'field_not_editable',
  'plan_required',
  'str_diff_patch',
  'str_replace',
  'switch_refused',
  'trigger_input_enabled',
  'updated_at_required',
  'waiting_for_answer',
  'waiting_for_consent',
  'waiting_for_page',
]);
// Old tool name -> new tool name. The hosted server keeps an old name as an alias after a
// rename, so a skill can cite the old name while the snapshot holds the old name or the new
// name. A new name passes only when the snapshot holds it. Add a pair here when the server
// announces a rename, and remove it when no skill cites the old name.
const RENAMED_TOOLS = new Map([
  ['eve_build', 'build_app'],
  ['eve_build_status', 'get_build'],
]);
const TOOL_CITATION = /`([a-z][a-z0-9]*(?:_[a-z0-9]+)+)`/g;

// macOS writes .DS_Store files. The .gitignore keeps them out of git, so the walk leaves them out.
function walk(dir, prefix = '') {
  return readdirSync(dir)
    .filter((name) => name !== '.DS_Store')
    .sort()
    .flatMap((name) => {
      const path = prefix === '' ? name : `${prefix}/${name}`;
      const stat = lstatSync(join(dir, name));
      const entry = { path, isSymlink: stat.isSymbolicLink(), isDirectory: stat.isDirectory() };
      return entry.isDirectory ? [entry, ...walk(join(dir, name), path)] : [entry];
    });
}

function readJson(root, file) {
  return JSON.parse(readFileSync(join(root, file), 'utf8'));
}

function versionOf(file, json) {
  return file.endsWith('marketplace.json') ? json.plugins?.[0]?.version : json.version;
}

// Reads the `name` and `description` of a SKILL.md. Each value must be on one line.
// `hasContinuation` is true when an indented line continues a value.
export function frontmatterOf(text) {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text.replace(/\r\n/g, '\n'));
  if (match == null) {
    return null;
  }
  const fields = {};
  const lines = match[1].split('\n');
  for (const line of lines) {
    const field = /^([A-Za-z-]+):\s*(.*)$/.exec(line);
    if (field != null) {
      fields[field[1]] = field[2].trim().replace(/^(["'])(.*)\1$/, '$2');
    }
  }
  return { ...fields, hasContinuation: lines.some((line) => /^\s+\S/.test(line)) };
}

// Removes fenced code blocks (also indented ones) and inline code, so that a Markdown example is
// not read as a link.
function withoutCode(text) {
  return withoutFences(text).replace(/(`+)[^\n]*?\1/g, '');
}

// Removes fenced code blocks (also indented ones) and keeps inline code.
function withoutFences(text) {
  return text.replace(/^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?\n[ \t]*\1[^\n]*$/gm, '');
}

// The heading of the start block, as a line of its own.
const START_HEADING = /^## Before you start[ \t]*$/gm;

// Returns each URL that carries a prompt parameter and is not /create.
// The URL is the text from the first `https://`, or else from the first `/`, up to the parameter.
// Text with no URL before the parameter (for example `?prompt=` alone) names the parameter and passes.
function promptUrlProblems(text) {
  return [...text.matchAll(/(\S*?)((?:\?|&(?:amp;)*)prompt=)/gi)]
    .map((match) => {
      const found = /https?:\/\/\S*$/i.exec(match[1]) ?? /\/\S*$/.exec(match[1]);
      return { url: found == null ? '' : found[0], param: match[2] };
    })
    .filter(
      ({ url }) =>
        !['', 'https://www.taskade.com/create', '/create'].includes(
          url.replace(/\?.*$/, '').toLowerCase(),
        ),
    )
    .map(({ url, param }) => `${url}${param}`);
}

// A YAML parser reads ": " or " #" in a value with no quotes as a new key or a comment, and
// then skips the skill. Some installers use such a parser. `text` is the whole SKILL.md.
export function hasYamlBreak(text) {
  const rawDescription = /^description:[ \t]*(.*)$/m.exec(text.replace(/\r\n/g, '\n'))?.[1] ?? '';
  return !/^["']/.test(rawDescription) && /: | #|:$/.test(rawDescription);
}

function checkPluginFiles(root) {
  return walk(join(root, PLUGIN)).flatMap((entry) => {
    const name = basename(entry.path);
    const label = `${PLUGIN}/${entry.path}`;
    if (entry.isSymlink) {
      return [`${label}: symbolic link (commit a regular file)`];
    }
    if (entry.isDirectory) {
      const nested = entry.path !== '.claude-plugin' && name === '.claude-plugin';
      return nested || name === '.claude' ? [`${label}: folder is not allowed`] : [];
    }
    if (
      entry.path.startsWith('.claude-plugin/') &&
      entry.path !== '.claude-plugin/plugin.json' &&
      !CLAUDE_ICON_FILES.includes(entry.path)
    ) {
      return [`${label}: .claude-plugin/ can hold only plugin.json and the icon`];
    }
    if (REFUSED_FILE_NAMES.has(name)) {
      return [`${label}: package manager file is not allowed`];
    }
    const extension = extname(name).toLowerCase();
    if (extension === '' ? name !== 'LICENSE' : !ALLOWED_EXTENSIONS.has(extension)) {
      return [`${label}: file type is not allowed in the plugin folder`];
    }
    return [];
  });
}

export function skillNames(root) {
  const skillsDir = join(root, PLUGIN, 'skills');
  return readdirSync(skillsDir)
    .sort()
    .filter((name) => lstatSync(join(skillsDir, name)).isDirectory());
}

function checkSkills(root) {
  const skillsDir = join(root, PLUGIN, 'skills');
  const names = skillNames(root);
  const problems = names.length === 0 ? [`${PLUGIN}/skills: no skill found`] : [];

  for (const name of names) {
    const label = `${PLUGIN}/skills/${name}/SKILL.md`;
    const file = join(skillsDir, name, 'SKILL.md');
    if (!existsSync(file)) {
      problems.push(`${label}: file is missing`);
      continue;
    }
    const text = readFileSync(file, 'utf8');
    const fields = frontmatterOf(text);
    if (fields == null) {
      problems.push(`${label}: no frontmatter block at the top`);
      continue;
    }
    if (fields.name !== name) {
      problems.push(`${label}: name "${fields.name}" is not equal to the folder name "${name}"`);
    }
    if (!NAME_PATTERN.test(name) || name.length > NAME_LIMIT) {
      problems.push(`${label}: use lower case letters, digits and hyphens, ${NAME_LIMIT} at most`);
    }
    const description = fields.description ?? '';
    if (/^[>|][-+]?$/.test(description) || fields.hasContinuation) {
      problems.push(`${label}: write each frontmatter value on one line, not as a block`);
    }
    if (description === '') {
      problems.push(`${label}: description is empty`);
    }
    if (hasYamlBreak(text)) {
      problems.push(
        `${label}: the description has ": " or " #", which a YAML parser cannot read (reword it)`,
      );
    }
    if (description.length > DESCRIPTION_LIMIT) {
      problems.push(
        `${label}: description has ${description.length} characters, the limit is ${DESCRIPTION_LIMIT}`,
      );
    }
    // The block and its heading count only outside code fences.
    const prose = withoutFences(text.replace(/\r\n/g, '\n'));
    const copies = prose.split(START_BLOCK).length - 1;
    const headings = [...prose.matchAll(START_HEADING)].length;
    if (!START_BLOCK_EXEMPT.has(name) && (copies !== 1 || headings !== 1)) {
      problems.push(
        `${label}: the "Before you start" block must be in the skill once, equal to START_BLOCK in scripts/check.mjs, with one "## Before you start" heading outside code (found ${copies} blocks and ${headings} headings)`,
      );
    }
    const folder = resolve(skillsDir, name);
    for (const match of text.matchAll(/`(?![a-z]+:\/\/)([^`\s]*references\/[^`\s]+)`/g)) {
      const target = resolve(folder, match[1]);
      if (!target.startsWith(folder + sep) || !existsSync(target)) {
        problems.push(`${label}: ${match[1]} is not in the folder of this skill`);
      }
    }
    // A path that names the folder of another skill, in any form, outside a URL.
    const withoutUrls = text.replace(/https?:\/\/\S+/g, '');
    for (const match of withoutUrls.matchAll(/(?<![\w.-])([a-z0-9-]+)\/(?:references|SKILL\.md)/g)) {
      if (match[1] !== name && names.includes(match[1])) {
        problems.push(`${label}: ${match[0]} names a file in the folder of another skill`);
      }
    }
    const linkTargets = [
      ...[...withoutCode(text).matchAll(/\]\((?!https?:|#|mailto:)([^)\s]+)\)/g)].map((m) => m[1]),
      ...[...withoutFences(text).matchAll(/^[ \t]{0,3}\[[^\]\n]+\]:[ \t]*<?([^\s>]+)>?/gm)]
        .map((m) => m[1])
        .filter((target) => !/^(?:https?:|#|mailto:)/.test(target)),
    ];
    for (const linkTarget of linkTargets) {
      const match = [null, linkTarget];
      const target = resolve(skillsDir, name, match[1].replace(/#.*$/, ''));
      if (!target.startsWith(resolve(skillsDir, name) + sep)) {
        problems.push(`${label}: link target ${match[1]} is outside the folder of this skill`);
      } else if (!existsSync(target)) {
        problems.push(`${label}: link target ${match[1]} does not exist`);
      }
    }
  }
  return problems;
}

// Each SKILL.md stays under the load limit of Antigravity. The front door has a lower limit, and
// each heading of FRONT_DOOR_CORE, with the section of the last one, ends in its first bytes.
function checkSizes(root) {
  const problems = [];
  for (const name of skillNames(root)) {
    const label = `${PLUGIN}/skills/${name}/SKILL.md`;
    const file = join(root, PLUGIN, 'skills', name, 'SKILL.md');
    if (!existsSync(file)) {
      continue; // checkSkills reports a missing file.
    }
    const bytes = readFileSync(file);
    if (bytes.length > SKILL_BYTE_LIMIT) {
      problems.push(
        `${label}: ${bytes.length} bytes, the limit is ${SKILL_BYTE_LIMIT} (Antigravity loads only the first ${SKILL_BYTE_LIMIT})`,
      );
    }
    if (name !== FRONT_DOOR) {
      continue;
    }
    if (bytes.length > FRONT_DOOR_BYTE_LIMIT) {
      problems.push(
        `${label}: ${bytes.length} bytes, the limit of the front door is ${FRONT_DOOR_BYTE_LIMIT}`,
      );
    }
    // The offsets come from the file as it is, so a Windows line end counts as 2 bytes.
    const text = bytes.toString('utf8');
    const byteAt = (index) => Buffer.byteLength(text.slice(0, index));
    const starts = FRONT_DOOR_CORE.map((heading) => {
      const match = new RegExp(`^${heading}[ \\t]*\\r?$`, 'm').exec(text);
      if (match == null) {
        problems.push(`${label}: no "${heading}" heading, which the core of the front door needs`);
      }
      return match?.index;
    });
    if (starts.every((start) => start != null)) {
      const last = starts.at(-1);
      const next = /^## /m.exec(text.slice(last + 1));
      const end = byteAt(next == null ? text.length : last + 1 + next.index);
      const inOrder = starts.every((start, index) => index === 0 || starts[index - 1] < start);
      if (end > FRONT_DOOR_CORE_BYTES || !inOrder) {
        problems.push(
          `${label}: the core (${FRONT_DOOR_CORE.join(', ')}, in this order) ends at byte ${end}. Keep it in this order in the first ${FRONT_DOOR_CORE_BYTES} bytes, and move other text below it.`,
        );
      }
    }
  }
  return problems;
}

// Copies of one reference file in two or more skills must stay equal byte for byte.
function checkReferenceCopies(root) {
  const skillsDir = join(root, PLUGIN, 'skills');
  const byFile = new Map();
  for (const name of skillNames(root)) {
    const dir = join(skillsDir, name, 'references');
    if (!existsSync(dir)) {
      continue;
    }
    for (const file of readdirSync(dir).filter((item) => item !== '.DS_Store')) {
      byFile.set(file, [...(byFile.get(file) ?? []), name]);
    }
  }
  return [...byFile].flatMap(([file, names]) => {
    const read = (name) => readFileSync(join(skillsDir, name, 'references', file));
    const differ = names.slice(1).filter((name) => !read(name).equals(read(names[0])));
    return differ.length === 0
      ? []
      : [
          `${PLUGIN}/skills/*/references/${file}: the copy in ${differ.join(', ')} is not equal to the copy in ${names[0]}`,
        ];
  });
}

// Each tool that a skill cites must be in hosted-tools.json. An old name of RENAMED_TOOLS passes
// when the snapshot holds its new name.
function checkToolNames(root) {
  let snapshot;
  try {
    snapshot = readSnapshot(root);
  } catch (error) {
    return [`${HOSTED_TOOLS}: ${error.message}`];
  }
  const tools = new Set(snapshot.tools.map((tool) => tool.name));
  return walk(join(root, PLUGIN, 'skills'))
    .filter((entry) => !entry.isDirectory && extname(entry.path).toLowerCase() === '.md')
    .flatMap((entry) => {
      const text = readFileSync(join(root, PLUGIN, 'skills', entry.path), 'utf8');
      const names = new Set([...text.matchAll(TOOL_CITATION)].map((match) => match[1]));
      return [...names]
        .filter(
          (name) =>
            !tools.has(name) && !tools.has(RENAMED_TOOLS.get(name)) && !NOT_TOOL_NAMES.has(name),
        )
        .map(
          (name) =>
            `${PLUGIN}/skills/${entry.path}: \`${name}\` is not a tool in ${HOSTED_TOOLS}. Correct the name, or add it to NOT_TOOL_NAMES in scripts/check.mjs when it is not a tool.`,
        );
    });
}

function checkManifests(root) {
  const problems = [];
  const versions = VERSION_FILES.map((file) => {
    if (!existsSync(join(root, file))) {
      problems.push(`${file}: file is missing`);
      return undefined;
    }
    return versionOf(file, readJson(root, file));
  });
  if (new Set(versions).size !== 1 || !/^\d+\.\d+\.\d+$/.test(versions[0] ?? '')) {
    problems.push(
      `The plugin version is not the same in each manifest: ${VERSION_FILES.map(
        (file, index) => `${file} = ${versions[index]}`,
      ).join(', ')}. Run ./scripts/bump.sh.`,
    );
  }
  for (const file of MARKETPLACE_FILES) {
    if (!existsSync(join(root, file))) {
      problems.push(`${file}: file is missing`);
      continue;
    }
    const source = readJson(root, file).plugins?.[0]?.source;
    const path = typeof source === 'string' ? source : source?.path;
    if (path !== `./${PLUGIN}`) {
      problems.push(`${file}: the plugin source must be ./${PLUGIN}`);
    }
  }
  return problems;
}

// The Claude directory reads the icon from .claude-plugin/ only (ICON_PLACED_ELSEWHERE). Each
// image path of a manifest is relative to the plugin folder, starts with ./ and names a file there.
function checkManifestImages(root) {
  const problems = [];
  const pluginDir = resolve(root, PLUGIN);
  for (const { file, field, get } of MANIFEST_IMAGES) {
    if (!existsSync(join(root, file))) {
      continue; // checkManifests reports a missing manifest.
    }
    const value = get(readJson(root, file));
    if (typeof value !== 'string') {
      problems.push(`${file}: the field ${field} is missing`);
      continue;
    }
    const target = resolve(pluginDir, value);
    if (!value.startsWith('./') || !target.startsWith(`${pluginDir}${sep}`)) {
      problems.push(
        `${file}: ${field} ${value} is outside the plugin folder or does not start with ./`,
      );
    } else if (!existsSync(target) || !lstatSync(target).isFile()) {
      problems.push(`${file}: ${field} names ${value}, and the file does not exist`);
    }
  }
  const icon = MANIFEST_IMAGES[0];
  const iconValue = existsSync(join(root, icon.file)) ? icon.get(readJson(root, icon.file)) : null;
  const iconPaths = CLAUDE_ICON_FILES.map((path) => `./${path}`);
  if (typeof iconValue === 'string' && !iconPaths.includes(iconValue)) {
    problems.push(
      `${icon.file}: icon must be ${iconPaths.join(' or ')}, the path that the Claude directory reads. It is ${iconValue}.`,
    );
  }
  return problems;
}

function publicTextFiles(root) {
  const pluginFiles = walk(join(root, PLUGIN))
    .filter((entry) => !entry.isDirectory && !entry.isSymlink)
    .map((entry) => `${PLUGIN}/${entry.path}`)
    .filter((file) => TEXT_EXTENSIONS.has(extname(file).toLowerCase()));
  return [
    ...pluginFiles,
    ...MARKETPLACE_FILES,
    'README.md',
    'CONTRIBUTING.md',
    'AGENTS.md',
    'SECURITY.md',
    'CODE_OF_CONDUCT.md',
    'CHANGELOG.md',
    BEHAVIOR_FILE,
    '.github/pull_request_template.md',
    '.github/ISSUE_TEMPLATE/skill-problem.yml',
    '.github/ISSUE_TEMPLATE/new-skill.yml',
    '.github/ISSUE_TEMPLATE/config.yml',
  ].filter((file) =>
    existsSync(join(root, file)),
  );
}

function checkText(root) {
  return publicTextFiles(root).flatMap((file) => {
    const text = readFileSync(join(root, file), 'utf8');
    return [
      ...TEXT_RULES.filter((rule) => rule.pattern.test(text)).map(
        (rule) => `${file}: ${rule.message}`,
      ),
      ...promptUrlProblems(text).map(
        (url) => `${file}: ${url} (only https://www.taskade.com/create can carry a prompt)`,
      ),
    ];
  });
}

function checkReadme(root) {
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  return skillNames(root)
    .filter((name) => !readme.includes(`(${PLUGIN}/skills/${name})`))
    .map((name) => `README.md: the skill table has no row for ${name}`);
}

// A person judges the behavior cases. The check reads only their format: a "## " heading that
// starts with "taskade" names a skill that exists, and each "### " case is under such a heading
// and holds each part of BEHAVIOR_PARTS.
function checkBehaviorCases(root) {
  const file = join(root, BEHAVIOR_FILE);
  if (!existsSync(file) || !lstatSync(file).isFile()) {
    return [`${BEHAVIOR_FILE}: file is missing`];
  }
  const names = skillNames(root);
  const problems = [];
  let skill = null;
  let current = null;
  const cases = [];
  for (const line of withoutFences(readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).split('\n')) {
    const section = /^## (.+?)[ \t]*$/.exec(line);
    const heading = /^### (.+?)[ \t]*$/.exec(line);
    if (section != null) {
      skill = section[1].startsWith('taskade') ? section[1] : null;
      if (skill != null && !names.includes(skill)) {
        problems.push(`${BEHAVIOR_FILE}: "## ${skill}" is not a skill in ${PLUGIN}/skills`);
      }
      current = null;
    } else if (heading != null) {
      current = { title: heading[1], skill, lines: [] };
      cases.push(current);
    } else if (current != null) {
      current.lines.push(line);
    }
  }
  for (const item of cases) {
    if (item.skill == null) {
      problems.push(`${BEHAVIOR_FILE}: the case "${item.title}" is not under the heading of a skill`);
    }
    for (const part of BEHAVIOR_PARTS) {
      if (!item.lines.some((line) => line.startsWith(part))) {
        problems.push(`${BEHAVIOR_FILE}: the case "${item.title}" has no ${part} line`);
      }
    }
  }
  return problems;
}

// scripts/sync-mcp.sh writes the plugin variant of these files into plugins/taskade/ of
// taskade/mcp. Each removal and replacement of the variant must match the source here, and the
// variant must hold no setup text. The sync leaves each skill of LEFT_OUT_SKILLS out of that copy,
// so the skill must exist here, and no other skill can name it.
function checkPluginVariants(root) {
  const problems = PLUGIN_VARIANTS.flatMap((variant) => {
    const file = join(root, variant.path);
    if (!existsSync(file)) {
      return [`${variant.path}: file is missing`];
    }
    let text;
    try {
      text = applyVariant(variant, readFileSync(file, 'utf8'));
    } catch (error) {
      return [error.message];
    }
    return setupTextIn(variant, text).map(
      (part) =>
        `${variant.path}: the plugin variant for taskade/mcp holds the setup text "${part}". Add a removal or a replacement in PLUGIN_VARIANTS of scripts/plugin-variant.mjs, or change the source file.`,
    );
  });
  return [...problems, ...leftOutProblems(root)];
}

function checkAll(root) {
  return [
    ...checkPluginFiles(root),
    ...checkSkills(root),
    ...checkSizes(root),
    ...checkReferenceCopies(root),
    ...checkToolNames(root),
    ...checkManifests(root),
    ...checkManifestImages(root),
    ...checkPluginVariants(root),
    ...checkText(root),
    ...checkReadme(root),
    ...checkBehaviorCases(root),
  ];
}

// A change to the plugin folder needs a version above the version of the base.
function checkVersionAgainst(root, base) {
  const git = (...args) =>
    execFileSync('git', ['-C', root, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  const works = (...args) => {
    try {
      git(...args);
      return true;
    } catch {
      return false;
    }
  };
  if (!works('rev-parse', '--verify', '--quiet', `${base}^{commit}`)) {
    return [`--base: git cannot read the ref "${base}". Fetch it, or correct the name.`];
  }
  if (!works('cat-file', '-e', `${base}:${PLUGIN}/plugin.json`)) {
    return []; // The base has no plugin folder yet.
  }
  const baseVersion = JSON.parse(git('show', `${base}:${PLUGIN}/plugin.json`)).version;
  const changed = git('diff', '--name-only', `${base}...HEAD`, '--', PLUGIN).trim();
  const version = readJson(root, `${PLUGIN}/plugin.json`).version;
  return changed !== '' && !isAbove(version, baseVersion)
    ? [
        `These plugin files changed and the version ${version} is not above ${baseVersion}, the version of ${base}. Run ./scripts/bump.sh.\n${changed}`,
      ]
    : [];
}

function isAbove(version, baseVersion) {
  const [a, b] = [version, baseVersion].map((value) => String(value).split('.').map(Number));
  const index = [0, 1, 2].find((position) => a[position] !== b[position]);
  return index != null && a[index] > b[index];
}

// Compares the skills with a taskade/mcp checkout. This is a report, not a rule.
// plugins/taskade/skills/ of taskade/mcp holds the plugin variant of each file of
// PLUGIN_VARIANTS, so the report compares that file with its variant. It holds no skill of
// LEFT_OUT_SKILLS, so the report names a file of such a skill only when taskade/mcp has it.
function reportMcp(root, mcpDir) {
  const here = join(root, PLUGIN, 'skills');
  const filesIn = (dir) =>
    existsSync(dir)
      ? walk(dir)
          .filter((entry) => !entry.isDirectory)
          .map((entry) => entry.path)
      : [];
  const variants = new Map(
    PLUGIN_VARIANTS.filter((variant) => variant.path.startsWith(`${PLUGIN}/skills/`)).map(
      (variant) => [variant.path.slice(`${PLUGIN}/skills/`.length), variant],
    ),
  );
  // The bytes that taskade/mcp must hold for a file, or a string that says why there are none.
  const expected = (target, file) => {
    const bytes = readFileSync(join(here, file));
    const variant = target === `${PLUGIN}/skills` ? variants.get(file) : undefined;
    if (variant == null) {
      return bytes;
    }
    try {
      return Buffer.from(applyVariant(variant, bytes.toString('utf8')));
    } catch {
      return 'the plugin variant does not apply (run node scripts/check.mjs)';
    }
  };
  const isLeftOut = (target, file) =>
    target === `${PLUGIN}/skills` && LEFT_OUT_SKILLS.includes(file.split('/')[0]);
  const lines = [];
  for (const target of ['skills', `${PLUGIN}/skills`]) {
    const there = join(mcpDir, target);
    const all = [...new Set([...filesIn(here), ...filesIn(there)])].sort();
    const rows = all.flatMap((file) => {
      const b = existsSync(join(there, file)) ? readFileSync(join(there, file)) : null;
      if (isLeftOut(target, file)) {
        return b == null ? [] : [`| \`${file}\` | left out of this folder at the next sync |`];
      }
      const a = existsSync(join(here, file)) ? expected(target, file) : null;
      if (Buffer.isBuffer(a) && b != null && a.equals(b)) {
        return [];
      }
      const state =
        a == null
          ? 'only in taskade/mcp'
          : typeof a === 'string'
            ? a
            : b == null
              ? 'only here'
              : 'different';
      return [`| \`${file}\` | ${state} |`];
    });
    const note =
      target === `${PLUGIN}/skills`
        ? [
            `This folder holds the plugin variant of ${[...variants.keys()].map((file) => `\`${file}\``).join(', ')} (scripts/plugin-variant.mjs). The report compares each such file with its variant. The sync leaves ${LEFT_OUT_SKILLS.map((skill) => `\`${skill}\``).join(', ')} out of this folder.`,
            '',
          ]
        : [];
    lines.push(
      `### ${target} in taskade/mcp`,
      '',
      ...note,
      rows.length === 0
        ? 'Same as this repository.'
        : ['| File | State |', '|---|---|', ...rows].join('\n'),
      '',
    );
  }
  const mcpVersion = existsSync(join(mcpDir, 'plugin.json'))
    ? readJson(mcpDir, 'plugin.json').version
    : 'unknown';
  lines.push(
    `Plugin version here: ${readJson(root, `${PLUGIN}/plugin.json`).version}. In taskade/mcp: ${mcpVersion}.`,
  );
  return lines.join('\n');
}

// Each case changes a copy of the repository and names the text that the check must print.
const SELF_TEST = [
  {
    name: 'a clean copy passes',
    change: () => {},
    expect: null,
  },
  {
    name: 'a script in the plugin folder',
    change: (root) => writeFileSync(join(root, PLUGIN, 'run.sh'), 'echo\n'),
    expect: 'file type is not allowed',
  },
  {
    name: 'a package.json in the plugin folder',
    change: (root) => writeFileSync(join(root, PLUGIN, 'package.json'), '{}\n'),
    expect: 'package manager file',
  },
  {
    name: 'a symbolic link in the plugin folder',
    change: (root) => symlinkSync('README.md', join(root, PLUGIN, 'LINK.md')),
    expect: 'symbolic link',
  },
  {
    name: 'a skill name that is not the folder name',
    change: (root) =>
      edit(root, `${PLUGIN}/skills/taskade/SKILL.md`, /^name: taskade$/m, 'name: other'),
    expect: 'is not equal to the folder name',
  },
  {
    name: 'a skill with no frontmatter',
    change: (root) => writeFileSync(join(root, PLUGIN, 'skills/taskade/SKILL.md'), '# Taskade\n'),
    expect: 'no frontmatter block',
  },
  {
    name: 'a description over the limit',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade/SKILL.md`,
        /^description: .*$/m,
        `description: ${'a'.repeat(DESCRIPTION_LIMIT + 1)}`,
      ),
    expect: 'the limit is',
  },
  {
    name: 'a reference file that does not exist',
    change: (root) =>
      edit(root, `${PLUGIN}/skills/taskade/SKILL.md`, /$/, '\nRead `references/none.md`.\n'),
    expect: 'is not in the folder of this skill',
  },
  {
    name: 'a link target that does not exist',
    change: (root) =>
      edit(root, `${PLUGIN}/skills/taskade/SKILL.md`, /$/, '\nRead [the guide](guide.md).\n'),
    expect: 'link target guide.md does not exist',
  },
  {
    name: 'a link example inside code passes',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade-report/SKILL.md`,
        /$/,
        '\nWrite `[text](url)` or `![alt](url)`.\n\n```markdown\n[text](other.md)\n```\n',
      ),
    expect: null,
  },
  {
    name: 'a link target outside the plugin folder',
    change: (root) =>
      edit(root, `${PLUGIN}/skills/taskade/SKILL.md`, /$/, '\nRead [it](../../../../README.md).\n'),
    expect: 'is outside the folder of this skill',
  },
  {
    name: 'a description with a colon and a space',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade/SKILL.md`,
        /^description: .*$/m,
        'description: Use Taskade. Next jobs: taskade-report.',
      ),
    expect: 'which a YAML parser cannot read',
  },
  {
    name: 'a description written as a block',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade/SKILL.md`,
        /^description: .*$/m,
        'description: >-\n  Use Taskade.',
      ),
    expect: 'on one line',
  },
  {
    name: 'a description that continues on a second line',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade/SKILL.md`,
        /^description: .*$/m,
        `description: Use Taskade.\n  ${'a'.repeat(DESCRIPTION_LIMIT + 1)}`,
      ),
    expect: 'on one line',
  },
  {
    name: 'a block description with a space after the marker',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade/SKILL.md`,
        /^description: .*$/m,
        'description: >- \n  Use Taskade.',
      ),
    expect: 'on one line',
  },
  {
    name: 'a skill with Windows line ends passes',
    change: (root) => edit(root, `${PLUGIN}/skills/taskade-report/SKILL.md`, /\n/g, '\r\n'),
    expect: null,
  },
  {
    name: 'a link example inside an indented code fence passes',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade-report/SKILL.md`,
        /$/,
        '\n- An item\n\n  ```md\n  See [x](nowhere.md)\n  ```\n',
      ),
    expect: null,
  },
  {
    name: 'a front door over its byte limit',
    change: (root) =>
      edit(root, `${PLUGIN}/skills/taskade/SKILL.md`, /$/, `\n${'Padding line.\n'.repeat(2000)}`),
    expect: 'the limit of the front door is 23000',
  },
  {
    name: 'a job skill over the byte limit of Antigravity',
    change: (root) =>
      edit(root, `${PLUGIN}/skills/taskade-report/SKILL.md`, /$/, `\n${'Padding line.\n'.repeat(2000)}`),
    expect: `bytes, the limit is ${SKILL_BYTE_LIMIT} (Antigravity`,
  },
  {
    name: 'a front door core that ends after byte 12,000',
    change: (root) => {
      const file = `${PLUGIN}/skills/taskade/SKILL.md`;
      edit(root, file, /^## Rules\n/m, `## Rules\n\n${'Padding line.\n'.repeat(80)}`);
      edit(root, file, /\n## Project views\n[\s\S]*?(?=\n## Links\n)/, '');
    },
    expect: 'in this order in the first 12000 bytes',
  },
  {
    name: 'a front door with the Connect heading before the Rules heading',
    change: (root) => {
      const file = `${PLUGIN}/skills/taskade/SKILL.md`;
      edit(root, file, /^## Rules$/m, '## Swap');
      edit(root, file, /^## Connect$/m, '## Rules');
      edit(root, file, /^## Swap$/m, '## Connect');
    },
    expect: 'Keep it in this order',
  },
  {
    name: 'a front door core that ends after byte 12,000 only with Windows line ends',
    change: (root) => {
      // With Unix line ends, pad the core to 10 bytes under the limit. Then each line end gets
      // one more byte, and the core goes past the limit.
      const file = `${PLUGIN}/skills/taskade/SKILL.md`;
      const text = readFileSync(join(root, file), 'utf8');
      const route = text.search(/^## Route each job$/m);
      const core = text.slice(0, route + 1 + text.slice(route + 1).search(/^## /m));
      const room = FRONT_DOOR_CORE_BYTES - Buffer.byteLength(core);
      if (room < 12) {
        throw new Error(`self-test: the core has only ${room} bytes left`);
      }
      edit(root, file, /^## Rules\n/m, `## Rules\n${'a'.repeat(room - 11)}\n`);
      edit(root, file, /\n/g, '\r\n');
    },
    expect: 'in this order in the first 12000 bytes',
  },
  {
    name: 'a front door with no routing heading',
    change: (root) =>
      edit(root, `${PLUGIN}/skills/taskade/SKILL.md`, /^## Route each job$/m, '## Jobs'),
    expect: 'no "## Route each job" heading',
  },
  {
    name: 'a front door edit that a removal of the plugin variant does not match',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade/SKILL.md`,
        'run `npx @taskade/cli doctor`',
        'run `npx @taskade/cli@latest doctor`',
      ),
    expect: 'holds the text of removal 3 of the plugin variant 0 times',
  },
  {
    name: 'a removal of the plugin variant that matches the front door two times',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade/SKILL.md`,
        /$/,
        '\n- A `HEAD` or `curl -I` probe sends no token and gets `401`. That is expected: keep the URL.\n',
      ),
    expect: 'holds the text of removal 2 of the plugin variant 2 times',
  },
  {
    name: 'a setup command in the front door that the plugin variant does not remove',
    change: (root) =>
      edit(root, `${PLUGIN}/skills/taskade/SKILL.md`, /$/, '\nTo update, run `npx skills update`.\n'),
    expect: 'the plugin variant for taskade/mcp holds the setup text "npx "',
  },
  {
    name: 'an unpinned run in the plugin README that the plugin variant does not remove',
    change: (root) =>
      edit(root, `${PLUGIN}/README.md`, /$/, '\nTo check the setup, run `npx @taskade/cli doctor`.\n'),
    expect: 'README.md: the plugin variant for taskade/mcp holds the setup text "npx "',
  },
  {
    name: 'a skill of LEFT_OUT_SKILLS that does not exist',
    change: (root) => rmSync(join(root, PLUGIN, 'skills/taskade-api'), { recursive: true }),
    expect: 'skills/taskade-api: LEFT_OUT_SKILLS of scripts/plugin-variant.mjs names this skill',
  },
  {
    name: 'a skill that names a skill of LEFT_OUT_SKILLS',
    change: (root) =>
      edit(root, `${PLUGIN}/skills/taskade-report/SKILL.md`, /$/, '\nFor code, use taskade-api.\n'),
    expect: 'skills/taskade-report/SKILL.md: names the skill "taskade-api"',
  },
  {
    name: 'a front door that names a skill of LEFT_OUT_SKILLS',
    change: (root) =>
      edit(root, `${PLUGIN}/skills/taskade/SKILL.md`, /$/, '\nFor code, use taskade-api.\n'),
    expect: 'taskade/SKILL.md: the plugin variant for taskade/mcp holds the setup text "taskade-api"',
  },
  {
    name: 'a new sentence of the plugin README that names a skill of LEFT_OUT_SKILLS',
    change: (root) => edit(root, `${PLUGIN}/README.md`, /$/, '\nFor code, use taskade-api.\n'),
    expect: 'README.md: the plugin variant for taskade/mcp holds the setup text "taskade-api"',
  },
  {
    name: 'a manifest description that a replacement of the plugin variant does not match',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/.claude-plugin/plugin.json`,
        'and write code against the Taskade API.',
        'and write code for the Taskade API.',
      ),
    expect: 'plugin.json holds the text of replacement 1 of the plugin variant 0 times',
  },
  {
    name: 'a pnpm lock file in the plugin folder',
    change: (root) => writeFileSync(join(root, PLUGIN, 'pnpm-lock.yaml'), 'lockfileVersion: 9\n'),
    expect: 'package manager file',
  },
  {
    name: 'a prompt link with a placeholder in its path',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade/SKILL.md`,
        /$/,
        '\nOpen `https://www.taskade.com/spaces/<spaceId>?prompt=<text>`\n',
      ),
    expect: 'can carry a prompt',
  },
  {
    name: 'a /create link with another parameter first passes',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade-report/SKILL.md`,
        /$/,
        '\nOpen `https://www.taskade.com/create?ref=nav&prompt=<text>`. The parameter is `?prompt=`.\n',
      ),
    expect: null,
  },
  {
    name: 'an em dash in a text file with an upper case extension',
    change: (root) =>
      writeFileSync(join(root, PLUGIN, 'skills/taskade/NOTES.TXT'), 'One — two.\n'),
    expect: 'em dash',
  },
  {
    name: 'a version that differs in one manifest',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/.cursor-plugin/plugin.json`,
        /"version": "[^"]+"/,
        '"version": "9.9.9"',
      ),
    expect: 'not the same in each manifest',
  },
  {
    name: 'another file in .claude-plugin',
    change: (root) => writeFileSync(join(root, PLUGIN, '.claude-plugin/notes.md'), 'Notes.\n'),
    expect: '.claude-plugin/ can hold only plugin.json and the icon',
  },
  {
    name: 'a Claude icon at the old path',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/.claude-plugin/plugin.json`,
        '"icon": "./.claude-plugin/icon.png"',
        '"icon": "./assets/logo.png"',
      ),
    expect: 'icon must be ./.claude-plugin/icon.png',
  },
  {
    name: 'a Claude icon file that does not exist',
    change: (root) => rmSync(join(root, PLUGIN, '.claude-plugin/icon.png')),
    expect: 'icon names ./.claude-plugin/icon.png, and the file does not exist',
  },
  {
    name: 'a Codex logo outside the plugin folder',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/plugin.json`,
        '"logo": "./assets/logo.png"',
        '"logo": "../../assets/banner.png"',
      ),
    expect: 'logo ../../assets/banner.png is outside the plugin folder',
  },
  {
    name: 'a marketplace that points at the repository root',
    change: (root) => edit(root, '.claude-plugin/marketplace.json', `"./${PLUGIN}"`, '"./"'),
    expect: 'the plugin source must be',
  },
  {
    name: 'a prompt link that is not /create',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade/SKILL.md`,
        /$/,
        '\nOpen https://www.taskade.com/spaces/x?prompt=hello\n',
      ),
    expect: 'can carry a prompt',
  },
  {
    name: 'an em dash',
    change: (root) => edit(root, 'README.md', /$/, '\nOne — two.\n'),
    expect: 'em dash',
  },
  {
    name: 'a job skill with no start block',
    change: (root) => edit(root, `${PLUGIN}/skills/taskade-report/SKILL.md`, START_BLOCK, ''),
    expect: '"Before you start" block',
  },
  {
    name: 'a changed start block',
    change: (root) =>
      edit(root, `${PLUGIN}/skills/taskade-report/SKILL.md`, 'skip this section', 'skip it'),
    expect: '"Before you start" block',
  },
  {
    name: 'a start block that is in a job skill two times',
    change: (root) => edit(root, `${PLUGIN}/skills/taskade-report/SKILL.md`, /$/, `\n${START_BLOCK}`),
    expect: 'found 2 blocks',
  },
  {
    name: 'a new job skill with no start block',
    change: (root) => {
      cpSync(join(root, PLUGIN, 'skills/taskade-report'), join(root, PLUGIN, 'skills/new-skill'), {
        recursive: true,
      });
      edit(root, `${PLUGIN}/skills/new-skill/SKILL.md`, /^name: taskade-report$/m, 'name: new-skill');
      edit(root, `${PLUGIN}/skills/new-skill/SKILL.md`, START_BLOCK, '');
    },
    expect: 'new-skill/SKILL.md: the "Before you start" block',
  },
  {
    name: 'a reference file in another skill',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade-report/SKILL.md`,
        /$/,
        '\nRead `references/sample-rows.md`.\n',
      ),
    expect: 'is not in the folder of this skill',
  },
  {
    name: 'a link into another skill folder',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade-report/SKILL.md`,
        /$/,
        '\nRead [rows](../taskade-build-app/references/sample-rows.md).\n',
      ),
    expect: 'outside the folder of this skill',
  },
  {
    name: 'a backticked path into another skill folder',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade-report/SKILL.md`,
        /$/,
        '\nRead `../taskade-build-app/references/sample-rows.md`.\n',
      ),
    expect: '../taskade-build-app/references/sample-rows.md is not in the folder of this skill',
  },
  {
    name: 'a reference-style link into another skill folder',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade-report/SKILL.md`,
        /$/,
        '\nRead [the rows][r].\n\n[r]: ../taskade-build-app/references/sample-rows.md\n',
      ),
    expect: 'link target ../taskade-build-app/references/sample-rows.md is outside the folder of this skill',
  },
  {
    name: 'a plain-text path into another skill folder',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade-report/SKILL.md`,
        /$/,
        '\nRead taskade-build-app/references/sample-rows.md for the rows.\n',
      ),
    expect: 'names a file in the folder of another skill',
  },
  {
    name: 'a second start block heading with other text',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade-report/SKILL.md`,
        /$/,
        '\n## Before you start\n\n- Connect any server.\n',
      ),
    expect: 'found 1 blocks and 2 headings',
  },
  {
    name: 'a start block only inside a code fence',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade-report/SKILL.md`,
        START_BLOCK,
        `\`\`\`markdown\n${START_BLOCK}\`\`\`\n`,
      ),
    expect: 'found 0 blocks and 0 headings',
  },
  {
    name: 'two copies of a reference file that differ',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade-clone-kit/references/sample-rows.md`,
        /$/,
        '\nOne more line.\n',
      ),
    expect: 'is not equal to the copy in',
  },
  {
    name: 'a skill that cites a tool that the hosted server does not have',
    change: (root) =>
      edit(root, `${PLUGIN}/skills/taskade-report/SKILL.md`, /$/, '\nCall `list_everything`.\n'),
    expect: 'taskade-report/SKILL.md: `list_everything` is not a tool in hosted-tools.json',
  },
  {
    name: 'a reference file that cites a tool that the hosted server does not have',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade-clone-kit/references/sample-rows.md`,
        /$/,
        '\nThen call `delete_space`.\n',
      ),
    expect: 'references/sample-rows.md: `delete_space` is not a tool',
  },
  {
    name: 'a snapshot that is not sorted',
    change: (root) => {
      const snapshot = JSON.parse(readFileSync(join(root, HOSTED_TOOLS), 'utf8'));
      snapshot.tools.reverse();
      writeFileSync(join(root, HOSTED_TOOLS), `${JSON.stringify(snapshot, null, 2)}\n`);
    },
    expect: 'sorted by name',
  },
  {
    name: 'the state of a build in backticks passes',
    change: (root) =>
      edit(
        root,
        `${PLUGIN}/skills/taskade-report/SKILL.md`,
        /$/,
        '\nAt `waiting_for_answer` or `waiting_for_page`, wait.\n',
      ),
    expect: null,
  },
  {
    name: 'an old tool name passes while the snapshot holds only the new name',
    change: (root) => {
      const names = JSON.parse(readFileSync(join(root, HOSTED_TOOLS), 'utf8')).tools.map(
        (tool) => tool.name,
      );
      if ([...RENAMED_TOOLS.keys()].some((name) => names.includes(name))) {
        throw new Error('self-test: the snapshot still holds an old tool name');
      }
      edit(
        root,
        `${PLUGIN}/skills/taskade-report/SKILL.md`,
        /$/,
        '\nCall `eve_build`, then `eve_build_status`.\n',
      );
    },
    expect: null,
  },
  {
    name: 'a new tool name fails while the snapshot holds only the old name',
    change: (root) => {
      const oldNames = new Map([...RENAMED_TOOLS].map(([oldName, newName]) => [newName, oldName]));
      const snapshot = JSON.parse(readFileSync(join(root, HOSTED_TOOLS), 'utf8'));
      const tools = snapshot.tools.map((tool) =>
        oldNames.has(tool.name) ? { ...tool, name: oldNames.get(tool.name) } : tool,
      );
      writeFileSync(join(root, HOSTED_TOOLS), formatSnapshot(toSnapshot({ ...snapshot, tools })));
    },
    expect: '`build_app` is not a tool in hosted-tools.json',
  },
  {
    name: 'a skill that the README does not list',
    change: (root) => {
      cpSync(join(root, PLUGIN, 'skills/taskade-report'), join(root, PLUGIN, 'skills/new-skill'), {
        recursive: true,
      });
      edit(root, `${PLUGIN}/skills/new-skill/SKILL.md`, /^name: taskade-report$/m, 'name: new-skill');
    },
    expect: 'no row for new-skill',
  },
  {
    name: 'no behavior case file',
    change: (root) => rmSync(join(root, BEHAVIOR_FILE)),
    expect: `${BEHAVIOR_FILE}: file is missing`,
  },
  {
    name: 'a behavior case under a skill that does not exist',
    change: (root) =>
      edit(root, BEHAVIOR_FILE, /^## taskade-build-app$/m, '## taskade-build-apps'),
    expect: '"## taskade-build-apps" is not a skill',
  },
  {
    name: 'a behavior case with no wrong run',
    change: (root) => edit(root, BEHAVIOR_FILE, '**Wrong run.**', 'Wrong run.'),
    expect: 'has no **Wrong run.** line',
  },
  {
    name: 'a behavior case outside a skill section',
    change: (root) => edit(root, BEHAVIOR_FILE, /^## Method$/m, '## Method\n\n### A loose case'),
    expect: 'the case "A loose case" is not under the heading of a skill',
  },
];

function edit(root, file, pattern, replacement) {
  const before = readFileSync(join(root, file), 'utf8');
  const after = before.replace(pattern, replacement);
  if (after === before) {
    throw new Error(`self-test: the pattern did not match in ${file}`);
  }
  writeFileSync(join(root, file), after);
}

function selfTest() {
  const failures = [];
  for (const testCase of SELF_TEST) {
    const root = mkdtempSync(join(tmpdir(), 'skills-check-'));
    try {
      for (const item of [
        'plugins',
        'tests',
        '.claude-plugin',
        '.cursor-plugin',
        '.agents',
        'README.md',
        'CONTRIBUTING.md',
        HOSTED_TOOLS,
      ]) {
        cpSync(join(REPO_ROOT, item), join(root, item), { recursive: true });
      }
      testCase.change(root);
      const problems = checkAll(root);
      const passed =
        testCase.expect == null
          ? problems.length === 0
          : problems.some((problem) => problem.includes(testCase.expect));
      if (!passed) {
        failures.push(`${testCase.name}: got ${JSON.stringify(problems)}`);
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
  return failures;
}

// The version rule reads git history, so its cases run in a temporary repository.
function selfTestVersionRule() {
  const root = mkdtempSync(join(tmpdir(), 'skills-check-git-'));
  const git = (...args) =>
    execFileSync(
      'git',
      [
        '-C',
        root,
        '-c',
        'user.name=check',
        '-c',
        'user.email=check@example.com',
        // The settings of the person who runs the test must not sign or hook these commits.
        '-c',
        'commit.gpgsign=false',
        '-c',
        'tag.gpgsign=false',
        '-c',
        'core.hooksPath=/dev/null',
        ...args,
      ],
      { stdio: 'ignore' },
    );
  const setVersion = (version) => {
    for (const file of VERSION_FILES) {
      edit(root, file, /"version": "[^"]+"/, `"version": "${version}"`);
    }
  };
  const failures = [];
  const expectProblem = (name, base, text) => {
    const problems = checkVersionAgainst(root, base);
    const passed =
      text == null ? problems.length === 0 : problems.some((problem) => problem.includes(text));
    if (!passed) {
      failures.push(`${name}: got ${JSON.stringify(problems)}`);
    }
  };
  try {
    for (const item of ['plugins', '.claude-plugin', '.cursor-plugin', '.agents']) {
      cpSync(join(REPO_ROOT, item), join(root, item), { recursive: true });
    }
    setVersion('1.0.0');
    git('init', '--quiet');
    git('add', '--all');
    git('commit', '--quiet', '--message', 'base');
    git('tag', 'base');
    expectProblem('no change passes', 'base', null);
    expectProblem('a ref that git cannot read', 'no-such-ref', 'git cannot read the ref');

    edit(root, `${PLUGIN}/skills/taskade/SKILL.md`, /$/, '\nOne more line.\n');
    git('commit', '--quiet', '--all', '--message', 'change a skill');
    expectProblem('a change with the same version', 'base', 'is not above 1.0.0');

    setVersion('0.9.9');
    git('commit', '--quiet', '--all', '--message', 'lower the version');
    expectProblem('a change with a lower version', 'base', 'is not above 1.0.0');

    setVersion('1.0.1');
    git('commit', '--quiet', '--all', '--message', 'raise the version');
    expectProblem('a change with a higher version passes', 'base', null);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  return failures;
}

const VALUE_FLAGS = { '--base': 'origin/main', '--mcp': '../mcp' };

// Reads the arguments. Accepts `--flag value` and `--flag=value`.
// Returns `{ error }` for an argument that the script does not know and for a flag with no value,
// so that a wrong flag cannot skip a rule.
function parseArgs(argv) {
  const args = argv.flatMap((arg) => {
    const pair = /^(--[a-z-]+)=(.*)$/.exec(arg);
    return pair == null ? [arg] : [pair[1], pair[2]];
  });
  const result = { selfTest: false };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--self-test') {
      result.selfTest = true;
    } else if (arg in VALUE_FLAGS) {
      const value = args[index + 1];
      if (value == null || value === '' || value.startsWith('--')) {
        return { error: `${arg} needs a value, for example ${arg} ${VALUE_FLAGS[arg]}` };
      }
      result[arg === '--base' ? 'base' : 'mcpDir'] = value;
      index += 1;
    } else {
      return { error: `Unknown argument ${arg}. Use --base <ref>, --mcp <dir> or --self-test.` };
    }
  }
  return result;
}

const ARG_CASES = [
  { argv: [], expect: { selfTest: false } },
  { argv: ['--base', 'origin/main'], expect: { selfTest: false, base: 'origin/main' } },
  { argv: ['--base=HEAD~1'], expect: { selfTest: false, base: 'HEAD~1' } },
  { argv: ['--mcp=../mcp'], expect: { selfTest: false, mcpDir: '../mcp' } },
  { argv: ['--self-test'], expect: { selfTest: true } },
  { argv: ['--base'], expect: 'needs a value' },
  { argv: ['--base='], expect: 'needs a value' },
  { argv: ['--mcp', '--base', 'main'], expect: 'needs a value' },
  { argv: ['--bse', 'HEAD~1'], expect: 'Unknown argument --bse' },
  { argv: ['HEAD~1'], expect: 'Unknown argument HEAD~1' },
];

function selfTestArgs() {
  return ARG_CASES.flatMap(({ argv, expect }) => {
    const result = parseArgs(argv);
    const passed =
      typeof expect === 'string'
        ? (result.error ?? '').includes(expect)
        : JSON.stringify(result) === JSON.stringify(expect);
    return passed ? [] : [`arguments ${JSON.stringify(argv)}: got ${JSON.stringify(result)}`];
  });
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.error != null) {
    console.error(options.error);
    process.exit(1);
  }

  if (options.selfTest) {
    const failures = [...selfTest(), ...selfTestVersionRule(), ...selfTestArgs()];
    if (failures.length > 0) {
      console.error(`Self-test failed:\n${failures.join('\n')}`);
      process.exit(1);
    }
    console.log(
      `Self-test passed: ${SELF_TEST.length} cases, 5 cases of the version rule and ${ARG_CASES.length} cases of the arguments.`,
    );
    return;
  }

  if (options.mcpDir != null) {
    console.log(reportMcp(REPO_ROOT, options.mcpDir));
    return;
  }

  const base = options.base;
  // Imported here, after this module has run, because check-triggers.mjs imports this module.
  const { checkTriggers } = await import('./check-triggers.mjs');
  const problems = [
    ...checkAll(REPO_ROOT),
    ...(base != null ? checkVersionAgainst(REPO_ROOT, base) : []),
    ...checkTriggers(REPO_ROOT).problems,
  ];
  if (problems.length > 0) {
    console.error(
      `${problems.length} problem(s):\n${problems.map((problem) => `- ${problem}`).join('\n')}`,
    );
    process.exit(1);
  }
  console.log(
    `Check passed: ${skillNames(REPO_ROOT).length} skills, version ${readJson(REPO_ROOT, `${PLUGIN}/plugin.json`).version}.`,
  );
}

// Runs only when this file is the command, not when another script imports it.
if (process.argv[1] != null && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // No top-level await: main() imports check-triggers.mjs, which imports this module.
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
