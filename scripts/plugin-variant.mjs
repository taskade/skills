#!/usr/bin/env node
// Writes the plugin variant of the front door and of the plugin README into a copy of the
// plugin. No dependencies, and no import of another script, because scripts/sync-mcp.sh runs
// this file from a copy of the commit.
//
//   node scripts/plugin-variant.mjs <folder> [skill ...]
//
// The Claude directory reads the plugin in plugins/taskade/ of taskade/mcp. That plugin holds
// the Taskade MCP server and each skill, so its front door needs no setup command. The policy
// check of the directory refuses a skill that installs its own pack or runs a package with no
// pinned version. So the sync writes a variant of these files into plugins/taskade/ of
// taskade/mcp. Each other copy keeps the setup commands: https://www.taskade.com/SKILL.md,
// `npx skills add taskade/skills`, and skills/ of taskade/mcp.
//
// The script changes each file of PLUGIN_VARIANTS in <folder> in place. With skill names, it
// changes only the files of those skills. Each removal and each replacement must match the file
// exactly once, and the result must hold no text of `setupText`. Else the script stops, names
// the text, and writes no file. Thus a later edit of the front door cannot leave a setup command
// in the plugin copy without a failure.

import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Text of a setup step: a package run, an install command, a probe or a token.
export const SETUP_TEXT = [
  'npx ',
  'claude mcp add',
  'codex mcp add',
  'plugin install',
  'marketplace add',
  'skills add',
  'curl ',
  'Bearer',
  'add the Taskade MCP server',
];

// The front door in the plugin copy. The plugin holds the server and each skill.
const FRONT_DOOR = {
  path: 'plugins/taskade/skills/taskade/SKILL.md',
  skill: 'taskade',
  replacements: [
    {
      find: [
        ' With no Taskade server, the setup is your work:',
        '',
        "- MCP server: `https://www.taskade.com/mcp` (Streamable HTTP, OAuth 2.0 with PKCE, automatic client registration). Use the setup command of your client's MCP documentation when it has one, not a config file that you write by hand.",
        '- Claude Code: `claude mcp add --transport http taskade https://www.taskade.com/mcp`, then `/mcp` and sign in.',
        '- Codex: `codex mcp add taskade --url https://www.taskade.com/mcp`, then `codex mcp login taskade`.',
        '- Full plugin (this file and the job skills): `claude plugin marketplace add taskade/skills`, then `claude plugin install taskade@taskade-skills`.',
        "- A chat app (Claude, Grok Build (formerly Cursor) or ChatGPT) cannot add the server. Give the user these steps as links, and do not fetch them. Each step ends with the user's sign-in to Taskade. When the user says that it is connected, call `list_spaces`. If no Taskade tools show, ask the user to turn the Taskade connector on for this chat, or to send the request again in a new chat.",
        '  - Claude: open [the Taskade listing in the Claude directory](https://claude.ai/directory/taskade-ai) and press Connect. If it does not open: Settings, Connectors, "Add custom connector", and paste `https://www.taskade.com/mcp`.',
        '  - Grok Build: open [the Grok Build install link](https://cursor.com/install-mcp?name=taskade&config=eyJ1cmwiOiJodHRwczovL3d3dy50YXNrYWRlLmNvbS9tY3AifQ%3D%3D) in the Grok Build desktop app.',
        '  - ChatGPT: add `https://www.taskade.com/mcp` as a custom MCP server, app or connector. The ChatGPT plan of the user decides if custom connectors are available.',
        '- Other agents: add the URL as a remote MCP server or connector. OAuth metadata: `https://www.taskade.com/.well-known/oauth-protected-resource/mcp`.',
        '- No OAuth, or a failed sign-in (401): the user creates a personal access token at `https://www.taskade.com/settings/api` and puts it in the client configuration as `Authorization: Bearer <token>`. Never write a token into a file that is committed.',
        '',
      ].join('\n'),
      replace: [
        '',
        '',
        'This plugin holds the Taskade MCP server `https://www.taskade.com/mcp` (Streamable HTTP, OAuth 2.0 with PKCE). Add no other server and install nothing.',
        '',
      ].join('\n'),
    },
  ],
  removals: [
    ' With only this link and a client that can add a server, say in one line that you will add the Taskade MCP server, then add it.',
    ' For the full steps, give the user this command to run: `npx skills add taskade/skills`.',
    '- A `HEAD` or `curl -I` probe sends no token and gets `401`. That is expected: keep the URL.\n',
    '- No tools after the sign-in, and you can run a shell command: run `npx @taskade/cli doctor`. It checks the Taskade server in the config files of Claude Code, Grok Build (its output says "Cursor"), Codex and VS Code, and changes nothing. It does not check the plan or read the server of a plugin: with the plugin installed, do not add the server that it offers.\n',
  ],
  setupText: SETUP_TEXT,
};

// The README of the plugin copy. Its Install section keeps the plugin install commands for a
// person, and the policy check of the directory accepts them there. The front door does not
// run `npx` in the plugin, so the README does not say that it does.
const README = {
  path: 'plugins/taskade/README.md',
  skill: null,
  replacements: [],
  removals: [
    ' When the Taskade tools do not show after the sign-in, the front door `taskade` can run `npx @taskade/cli doctor`. It downloads the Taskade CLI from npm, checks the setup and changes nothing.',
  ],
  setupText: SETUP_TEXT.filter((text) => text !== 'plugin install' && text !== 'marketplace add'),
};

export const PLUGIN_VARIANTS = [FRONT_DOOR, README];

const count = (text, part) => text.split(part).length - 1;

// The first line of `part` that `text` does not hold, else the first line of `part`.
function lineToFix(text, part) {
  const lines = part.split('\n').filter((line) => line.trim() !== '');
  return lines.find((line) => !text.includes(line)) ?? lines[0] ?? '';
}

// Returns the plugin variant of `text`, the content of `variant.path`. Throws an error that names
// the text when a removal or a replacement does not match exactly once.
export function applyVariant(variant, text) {
  const edits = [
    ...variant.replacements.map((edit, index) => ({ ...edit, name: `replacement ${index + 1}` })),
    ...variant.removals.map((find, index) => ({ find, replace: '', name: `removal ${index + 1}` })),
  ];
  let result = text;
  for (const edit of edits) {
    // The source counts first, so that an earlier edit cannot hide a second match.
    const found = Math.max(count(text, edit.find), count(result, edit.find));
    if (found !== 1) {
      throw new Error(
        `${variant.path} holds the text of ${edit.name} of the plugin variant ${found} times, and the variant needs it exactly once. Check this line: "${lineToFix(result, edit.find)}". Update PLUGIN_VARIANTS in scripts/plugin-variant.mjs to match the file.`,
      );
    }
    result = result.replace(edit.find, () => edit.replace);
  }
  return result;
}

// Returns each text of `variant.setupText` that `text` holds.
export function setupTextIn(variant, text) {
  return variant.setupText.filter((part) => text.includes(part));
}

// Changes each variant file in `folder`. With skill names, only the files of those skills.
// Reads and checks each file before the first write, so that a failure writes no file.
export function writeVariants(folder, skills = []) {
  const variants = PLUGIN_VARIANTS.filter(
    (variant) => skills.length === 0 || (variant.skill != null && skills.includes(variant.skill)),
  );
  const results = variants.map((variant) => {
    const file = join(folder, variant.path);
    const text = applyVariant(variant, readFileSync(file, 'utf8'));
    const left = setupTextIn(variant, text);
    if (left.length > 0) {
      throw new Error(
        `The plugin variant of ${variant.path} holds setup text: ${left.map((part) => `"${part}"`).join(', ')}. Add a removal or a replacement in PLUGIN_VARIANTS of scripts/plugin-variant.mjs, or change the source file.`,
      );
    }
    return { file, text };
  });
  for (const { file, text } of results) {
    writeFileSync(file, text);
  }
  return variants.map((variant) => variant.path);
}

// Runs only when this file is the command, not when another script imports it.
if (process.argv[1] != null && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [folder, ...skills] = process.argv.slice(2);
  if (folder == null || folder.startsWith('-')) {
    console.error('Usage: node scripts/plugin-variant.mjs <folder> [skill ...]');
    process.exit(1);
  }
  try {
    for (const path of writeVariants(folder, skills)) {
      console.log(`Wrote the plugin variant of ${path}.`);
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
