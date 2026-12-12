#!/usr/bin/env node
// Writes the notes of the GitHub Release of a plugin version from its entry in CHANGELOG.md.
// The workflow .github/workflows/release.yml runs it for each tag taskade--v<version>.
// No dependencies.
//
//   node scripts/release-notes.mjs <version>     print the notes of the entry "## <version>"
//   node scripts/release-notes.mjs --self-test   give the reader bad entries, one for each case
//
// The notes are public. The script refuses an entry that cites an issue or a pull request of
// another repository, or names a test host, a local address, a co-author or an email address.
// Then the workflow creates no release. A number such as #28 cites this repository.

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CHANGELOG = 'CHANGELOG.md';
export const INSTALL = 'npx skills add taskade/skills';
export const CHANGELOG_URL = 'https://github.com/taskade/skills/blob/main/CHANGELOG.md';

const VERSION = /^\d+\.\d+\.\d+$/;
// The fence of a code block: 3 or more backticks or tildes, after at most 3 spaces. The fence
// that closes the block has the same character, at least the same length, and no other text.
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;

// Text that must not go into public release notes, with the name of each kind.
const NOT_PUBLIC = [
  // owner/repo#12, and a link to an issue, a pull request or a discussion of GitHub. A citation
  // of this repository passes.
  {
    pattern: /(?<![\w./-])(?!taskade\/skills#)[\w.-]+\/[\w.-]+#\d+/,
    name: 'an issue of another repository',
  },
  {
    pattern: /github\.com\/(?!taskade\/skills\/)[\w.-]+\/[\w.-]+\/(?:issues|pull|discussions)\/\d+/i,
    name: 'an issue of another repository',
  },
  { pattern: /staging/i, name: 'a test host' },
  { pattern: /localhost|127\.0\.0\.1/i, name: 'a local address' },
  { pattern: /co-authored-by/i, name: 'a co-author' },
  // Any email address. A version pin such as @taskade/cli@0.2.0 is not an address.
  { pattern: /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/i, name: 'an email address' },
];

// Returns the text of the entry "## <version>": the lines after the heading, up to the next
// "## " heading outside a code block, or the end of the file. Throws when the version has the
// wrong form, or when the entry is missing or empty.
export function entryOf(changelog, version) {
  if (!VERSION.test(version)) {
    throw new Error(`"${version}" is not a version such as 0.8.3.`);
  }
  const lines = changelog.replace(/\r\n/g, '\n').split('\n');
  // A "## " line in a code block is not a heading. It does not start or end an entry.
  let start = -1;
  let end = lines.length;
  let fence = null;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const match = FENCE.exec(line);
    if (fence == null && match != null) {
      fence = match[1];
    } else if (fence != null) {
      const closes =
        match != null &&
        match[1][0] === fence[0] &&
        match[1].length >= fence.length &&
        match[2].trim() === '';
      if (closes) {
        fence = null;
      }
    } else if (line.startsWith('## ')) {
      if (start !== -1) {
        end = index;
        break;
      }
      if (line.trimEnd() === `## ${version}`) {
        start = index;
      }
    }
  }
  if (start === -1) {
    throw new Error(`${CHANGELOG} has no entry "## ${version}".`);
  }
  const text = lines.slice(start + 1, end).join('\n').trim();
  if (text === '') {
    throw new Error(`The entry "## ${version}" of ${CHANGELOG} is empty.`);
  }
  return text;
}

// Returns the release notes: the entry, the install command and the link to the changelog.
// Throws when the entry holds text that must not go into public notes.
export function notesOf(changelog, version) {
  const text = entryOf(changelog, version);
  const found = [
    ...new Set(NOT_PUBLIC.filter((rule) => rule.pattern.test(text)).map((rule) => rule.name)),
  ];
  if (found.length > 0) {
    throw new Error(
      `The entry "## ${version}" of ${CHANGELOG} names ${found.join(', ')}. Release notes are public. Correct the entry on main and run the workflow again, or write the notes by hand.`,
    );
  }
  return [
    text,
    '',
    '## Install or update',
    '',
    '```sh',
    INSTALL,
    '```',
    '',
    `Full changelog: ${CHANGELOG_URL}`,
    '',
  ].join('\n');
}

const SAMPLE = [
  '# Changelog',
  '',
  '## 1.2.10',
  '',
  'Pull request #12.',
  '',
  '````md',
  '```',
  '## 4.0.0',
  '```',
  '````',
  '',
  '- The newest entry.',
  '',
  '## 1.2.1',
  '',
  'Pull request #11.',
  '',
  '```md',
  '## 3.0.0',
  '```',
  '',
  '- An entry with a code block.',
  '',
  '## 1.2.0',
  '',
  '## 1.1.0',
  '',
  'Issue example/private#1.',
  '',
  '## 1.0.0',
  '',
  '- The last entry.',
  '',
].join('\n');

// Each case gives the reader a bad entry and names the text of the error.
const SELF_TEST = [
  { name: 'a version with two parts', version: '1.2', expect: 'is not a version' },
  { name: 'a tag in place of a version', version: 'taskade--v1.2.0', expect: 'is not a version' },
  { name: 'a missing entry', version: '9.9.9', expect: 'has no entry "## 9.9.9"' },
  { name: 'an empty entry', version: '1.2.0', expect: 'is empty' },
  { name: 'a heading in a code block', version: '3.0.0', expect: 'has no entry "## 3.0.0"' },
  {
    name: 'a heading after a shorter fence in a longer code block',
    version: '4.0.0',
    expect: 'has no entry "## 4.0.0"',
  },
  {
    name: 'an issue of another repository',
    version: '1.1.0',
    expect: 'names an issue of another repository',
  },
  {
    name: 'a link to an issue of another repository',
    version: '2.0.0',
    changelog: '## 2.0.0\n\n- See https://github.com/other/project/issues/42.\n',
    expect: 'names an issue of another repository.',
  },
  {
    name: 'a link to a pull request of another repository',
    version: '2.0.0',
    changelog: '## 2.0.0\n\n- See github.com/other/project/pull/42.\n',
    expect: 'names an issue of another repository.',
  },
  {
    name: 'a test host and a co-author',
    version: '2.0.0',
    changelog: '## 2.0.0\n\n- See staging.example.com.\n\nCo-authored-by: A <a@example.com>\n',
    expect: 'names a test host, a co-author, an email address',
  },
  {
    name: 'an email address',
    version: '2.0.0',
    changelog: '## 2.0.0\n\n- Write to someone@example.com.\n',
    expect: 'names an email address',
  },
  {
    name: 'a local address',
    version: '2.0.0',
    changelog: '## 2.0.0\n\n- Open http://localhost:3000.\n',
    expect: 'names a local address',
  },
];

function selfTest() {
  const failures = SELF_TEST.flatMap((testCase) => {
    try {
      notesOf(testCase.changelog ?? SAMPLE, testCase.version);
      return [`${testCase.name}: no error`];
    } catch (error) {
      return error.message.includes(testCase.expect) ? [] : [`${testCase.name}: ${error.message}`];
    }
  });
  // Good entries: "## 1.2.1" does not take "## 1.2.10", a "## " line in a code block does not
  // end an entry, and the last entry ends at the end of the file.
  const goods = [
    { version: '1.2.10', starts: 'Pull request #12.', ends: '- The newest entry.' },
    { version: '1.2.1', starts: 'Pull request #11.', ends: '- An entry with a code block.' },
    { version: '1.0.0', starts: '- The last entry.', ends: '- The last entry.' },
  ];
  for (const good of goods) {
    let notes = '';
    try {
      notes = notesOf(SAMPLE, good.version);
    } catch (error) {
      failures.push(`the entry ${good.version}: ${error.message}`);
      continue;
    }
    const text = notes.split('\n\n## Install or update\n\n')[0];
    if (!text.startsWith(good.starts) || !text.endsWith(good.ends)) {
      failures.push(`the entry ${good.version}: got ${JSON.stringify(text)}`);
    }
    if (!notes.includes(`\n${INSTALL}\n`) || !notes.endsWith(`Full changelog: ${CHANGELOG_URL}\n`)) {
      failures.push(`the entry ${good.version}: no install command or no changelog link`);
    }
  }
  // A citation of this repository passes, in each form.
  const own =
    '## 2.0.0\n\n- Pull request #28, taskade/skills#28 and https://github.com/taskade/skills/pull/28. Run `npx @taskade/cli@0.2.0`.\n';
  try {
    notesOf(own, '2.0.0');
  } catch (error) {
    failures.push(`a citation of this repository: ${error.message}`);
  }
  if (failures.length > 0) {
    console.error(`Self-test failed:\n${failures.join('\n')}`);
    process.exit(1);
  }
  console.log(`Self-test passed: ${SELF_TEST.length + goods.length + 1} cases.`);
}

// Runs only when this file is the command, not when another script imports it.
if (process.argv[1] != null && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--self-test') {
    selfTest();
  } else if (args.length === 1) {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    try {
      process.stdout.write(notesOf(readFileSync(join(root, CHANGELOG), 'utf8'), args[0]));
    } catch (error) {
      console.error(error.message);
      process.exit(1);
    }
  } else {
    console.error('Usage: node scripts/release-notes.mjs <version> | --self-test');
    process.exit(1);
  }
}
