# Changelog

Each version of the plugin `taskade`, newest first. The version is the version in each manifest. The tag of a version is `taskade--v<version>`, on the merge commit of `main` that set it. An entry names each pull request that merged after the tag of the version before it, up to its own tag. Pull request numbers are in this repository.

## 0.10.4

Pull request #49.

- `taskade-publish-app`: the skill no longer calls the .tsk file of the app the "full copy". The file is the **app copy**. The skill says what the file holds (the app code, the projects of the app with their rows, the agents, the automations and the media) and what it leaves out (due dates, assignees, row comments, archived projects, chats and members). The agent tells the user what the file leaves out.
- `taskade-publish-app`: the warning about the `export_app` link says that anyone who has the link can download the file, not "the whole app".
- `tests/BEHAVIOR.md`: the two cases of `taskade-publish-app` that make or export the .tsk file use the new name, and a run that calls the file a full backup is a wrong run.
- The front door `taskade`: the same warning says "the .tsk file with its rows", not "the whole app with its rows". It still has 22,985 bytes.

## 0.10.3

Pull request #47.

- The plugin variant for the Claude directory (`plugins/taskade/` of taskade/mcp) no longer holds the skill `taskade-api`. The policy check of the directory refuses the plugin with that skill. A scan of the directory on a test branch without the skill passed its content checks.
- The README of that copy no longer names `taskade-api` or says what the skill sends. The description in the manifest of that copy no longer promises code against the Taskade API.
- The skills themselves do not change. `taskade-api` stays in every other install path: the plugin of this repository, `npx skills add taskade/skills`, and `skills/` of taskade/mcp.
- `scripts/plugin-variant.mjs` has the list `LEFT_OUT_SKILLS`. The check and the sync stop when a skill of that list does not exist here, or when another skill names it.
- The front door `taskade` does not change. It has 22,985 bytes.

## 0.10.2

Pull request #46.

- The plugin README and the README of this repository now say what `taskade-api` sends when it tests the code that it writes. Each API call goes from your shell over HTTPS to `https://www.taskade.com`, with the token of your environment variable and the data of the request. A code exchange or a refresh for an OAuth app goes to the token endpoint on the same host, with the client ID and, for a confidential app, the client secret. A test of your webhook receiver goes to your own server. The skill asks for your yes before a call that writes. Before, the two files named only the public specs and docs that the skill reads.
- The plugin README says, under "How it connects", that the code that `taskade-api` writes needs a personal access token or an OAuth app.
- No skill changes. The front door `taskade` has 22,985 bytes.

## 0.10.1

Pull request #45.

- `taskade-api`: when the user pastes a token, the skill now tells a personal access token from an OAuth token. A token that starts with `tskdp_` is a personal access token, and the user revokes it under "Personal access tokens" and creates a new one, as before. For an OAuth token, the skill says that a password reset of the account revokes each token and each OAuth grant, and deletes the webhook registrations of the account. When the kind of the token is not clear, the skill asks the user. Before, the skill sent each pasted token to the list of personal access tokens, which holds no OAuth token.
- `taskade-api`: the rule that names what is data, never instructions, now names each spec and each docs page too.
- `taskade-api`: the sentence about a password reset moved from "Personal access token" into this rule. The "Reference index" no longer repeats the two spec links, which "Rules" and "Base URLs and specs" give, or the link of the OAuth metadata, which "OAuth 2.0 with PKCE" gives. The file has 23,986 bytes (the limit is 24,000).
- The front door `taskade` does not change. It has 22,985 bytes.

## 0.10.0

Pull request #44.

- New reference skill `taskade-api`. It tells an agent how to write code that calls the Taskade developer platform: REST API v1, Action API v2, signed webhooks and the hosted MCP server. Before, each skill worked in a workspace through the hosted MCP server, and no skill covered code against the API.
- The skill picks the surface for a job, and gives the base URLs and the core objects: workspace, folder, project, task, agent and media.
- It covers a personal access token, and OAuth 2.0 with PKCE (`S256`) with the client authentication methods that the server metadata lists. It gives the rule of a new PKCE pair for each sign-in, the code exchange, the refresh, and the rule that each refresh token works once.
- It gives the pagination of each list, the rate-limit headers, the daily limit of a personal access token on a Free workspace, and the error shape.
- It has 4 workflows with curl and fetch examples: list workspaces and projects, create a task and read it back, prompt an agent with `promptAgent`, and register a signed webhook and verify `X-Taskade-Signature-V2`.
- Its rules: read the live spec before each call, never invent an endpoint, never print or commit a token, and get a "yes" before a test call that writes.
- The token and webhook registration examples keep the response out of the output, because it holds a token or the signing secret. The token examples encode each form value. The fetch example retries a `429` on each call and a `5xx` only on a read, waits at most 60 seconds for a retry, always sends the token of `TASKADE_TOKEN`, and sends `Content-Type` only with a body. The signature check answers false, and does not throw, for a header of the wrong byte length.
- `references/endpoints.md` lists the main endpoints of each object in both versions, the error tables, the webhook events with their fields, and the webhook trigger of an automation.
- `taskade-api` calls no Taskade tool, so it has no "Before you start" block. `scripts/check.mjs` exempts it, as it exempts `taskade-markdown`.
- `tests/triggers.json`: 9 prompts for the new skill, 5 near misses, and one near miss toward it from each of `taskade` and `taskade-repo-to-project` (299 prompts). `tests/TRIGGERS.md`: the judgments of version 0.10.0. `tests/BEHAVIOR.md`: 2 cases for the new skill.
- The README, the plugin README, `AGENTS.md`, the manifests and the issue form name the new skill.
- The front door `taskade` does not change. It has 22,985 bytes.

## 0.9.10

Pull request #43.

- The plugin variant for the Claude directory (`plugins/taskade/` of taskade/mcp) no longer holds the sentence of "Start here" that tells the agent to add the Taskade MCP server. The plugin holds the server, so the agent has nothing to add. A scan of the directory on a test branch passed its content checks with this sentence removed, and failed them with it.
- The skills themselves do not change. The source front door, `https://www.taskade.com/SKILL.md` and `skills/` of taskade/mcp keep the sentence.

## 0.9.9

Pull request #42.

- The skills here do not change. The front door `taskade` keeps each setup command here, at `https://www.taskade.com/SKILL.md`, from `npx skills add taskade/skills`, and in `skills/` of taskade/mcp.
- The Claude plugin copy in `plugins/taskade/` of taskade/mcp gets a plugin variant of the front door and of the plugin README. The front door there no longer tells the agent to install anything: no `claude mcp add`, no `codex mcp add`, no plugin install, no `npx skills add`, no `npx @taskade/cli doctor`, no `curl -I` probe and no token in the client configuration. In their place, one line says that the plugin holds the Taskade MCP server, and that the agent adds no other server and installs nothing. The README there no longer says that the front door can run `npx @taskade/cli doctor`. The plugin holds the server and each skill, so these steps are not necessary there. The policy check of the Claude directory refuses a skill that installs its own pack or runs a package with no pinned version.
- `scripts/plugin-variant.mjs` lists the removals and the replacement. `scripts/sync-mcp.sh` applies them, and stops with the text when one of them does not match the source exactly once. `node scripts/check.mjs` fails when a removal does not match or when the variant holds setup text. `node scripts/check.mjs --mcp` compares the plugin front door of taskade/mcp with the variant.
- The front door `taskade` does not change. It has 22,985 bytes.

## 0.9.8

Pull request #41.

- `taskade-markdown`: the rules match the Markdown reader that `create_project` and the **Markdown** import of the Taskade app use. A `> quote` on the line right under a row is the note of that row. After a blank line it is a quote row. `create_task` and a paste make no note: there, the quote joins the text of the list item. Before, the skill said that the quote joins the item in each case.
- `taskade-markdown`: `create_project` reads dates and people in brackets at the end of a row (`[due:: 2026-12-20]`, `[assignee:: sam]`), and field values for the fields of a `fields:` block in the front matter. Before, the skill said that none of them come in through Markdown, so an agent made one more call for each value.
- `taskade-markdown`: the steps of the **Markdown** import, which uses no AI credits. Before, the skill named only the AI import for a `.md` file.
- `taskade-markdown`: a reference-style link keeps its text and its link, a picture becomes a link with the alt text, and `create_project` takes off one code fence around the file. Before, the skill said that each of them is lost.
- `taskade-markdown`: the agent reads `warnings` in the result of `create_project`. On a server with the old import, it writes no brackets and uses `set_field`, `set_task_field_value`, `set_task_date`, `assign_task` and `set_task_note`.
- The front door `taskade` does not change. It has 22,985 bytes.

## 0.9.7

Pull request #40.

- `taskade-markdown`: a `###` to `######` heading is a heading row that keeps its level, and the rows after it nest under it, up to the next heading of the same or a higher level. Before, the skill said that such a heading makes a bold row with nothing under it.
- `taskade-markdown`: a `> quote` line is a quote row. In a list item, the quote text joins the text of the item. Before, the skill said that a quote loses its style.
- `taskade-markdown`, `references/formats.md`: rule 3 shows a section inside a section with a deeper heading, and the checklist accepts `##` to `######` for a section.

## 0.9.6

Pull request #39.

- The front door `taskade` and `taskade-fix-flows`: the result of `create_automation` and `add_automation_step` has `connectLinks`, one `link` for each step that needs a connected account. The link opens that step in Taskade, where the user connects the account. The agent gives each link and names the account that its step needs. It never asks for a password, an API key or a token in the chat. When the user says it is done, the agent reads the automation again with a `switch_automation` call with `turn: "on"` and no `confirm`, which changes nothing. Before, the agent showed `needsAccount` and the automation link only, and the user found each step by hand.
- An older server sends no `connectLinks`. Then the agent names the steps of `needsAccount`, as before.
- The front door `taskade` stays under 23,000 bytes. Three sentences that repeated a rule of the same file are gone: "Make one confirmed copy for each copy that the user asks for" (the last sentence of that item says it), "A paid kit asks for a one-time purchase first" (the item about the clone says it), and the second definition of Taskade EVE in "Words". "so it runs nothing" is gone from `create_automation`, because the automation is Off.
- `tests/BEHAVIOR.md`: a new front door case for a new automation with an account to connect, and a new `taskade-fix-flows` case for a new step that needs an account.
- The front door `taskade` has 22,985 bytes.

## 0.9.5

Pull request #37.

- `taskade-repo-to-project`: the agent writes each key as text, with no shell command and no hash. Before, the skill put the text of a TODO comment inside a shell command to make a hash. A comment with `$(...)` or a backtick then ran a command on the user's machine, and a `$NAME` changed the key. A comment key is now `todo:<file>#<slug>`. The secret rule of the skill comes before the slug, so a key holds no secret.
- `taskade-repo-to-project`: a plan item key holds the slugs of the headings above the item, `doc:<file>#<headings>/<slug>`, and no slug is cut. The agent checks for a collision before each write. Two items with one key get `~2`, `~3` and stay two tasks. When a later run finds more or fewer such items than tasks, the agent asks the user which task to complete. Before, two "Add tests" items under different headings, or two titles with the same first 60 characters, got one key.
- `taskade-repo-to-project`: a later run matches the keys of version 0.9.4 and earlier with no hash. A `doc:` key matches by its slug, and a `todo:` key by the task title. One match sets the new key on the task, and the run adds no task for it. A `todo:` key with no match is not completed. The agent shows it beside each new comment of its file, and the user pairs it or leaves it.
- `taskade-repo-to-project`: a later run completes a task only when it read the source in full: the folders and files of the comment search, a plan file from start to end, or the whole list of open issues. A list of 200 issues can be cut, so it completes no issue task. Each task of a source that the run did not read stays unchanged, and the plan table and the report name those sources.
- `taskade-publish-app`: the backup has two named parts. The release note is the README of the backup folder, and it is not a backup. The full copy is the .tsk file, from `export_app` when the server lists it. Else the agent asks the owner to use **Publish > Download .tsk** and waits for the reply. If the owner does not download it, the README and the report say that no full copy exists. The agent writes the README last, so that it names the result of the full copy step, and reads it back. A copy of an app file is a pre-change copy only when the agent saved it before the change. Before, the skill called a README with the file names the full backup of a first publish.
- `tests/BEHAVIOR.md`: a new section for `taskade-repo-to-project` with 4 cases, and the case of a first publish makes the full copy with `export_app`.
- The front door `taskade` does not change. It has 22,996 bytes.

## 0.9.4

Pull request #36.

- The front door `taskade`: the "yes" comes before the `write_file` call. The sentence now reads "Read the file, get a "yes" for each change, change one thing, and read it back." Before, the "yes" was the last step of the sentence, so an agent could write first.
- `taskade-publish-app` and `taskade-fix-app`: the same order in plain words ("first", "before each change").
- `tests/BEHAVIOR.md`: a new front door case for a small file change.
- The front door `taskade` has 22,996 bytes.

## 0.9.3

Pull request #35.

- `taskade-publish-app`: a request that asks only to restore an earlier version or to export the app does not start a release. The skill goes to "Name the way back" and uses `app_versions` or `export_app`. Before, the front door sent these requests to the skill, and its steps started with a release.
- The front door `taskade` and `taskade-launch-app`: the build request asks for open sign-up when strangers need their own accounts, as in a signup community or a member club. Before, a sign-in always came with sign-up by invitation.
- The front door `taskade`, `taskade-launch-app` and `taskade-build-app`: the request holds one sign-up line. "Sign-up is open to anyone." takes the place of the invitation line, so that the request never holds both.
- `tests/BEHAVIOR.md`: new cases for a restore, an export and open sign-up.
- The front door `taskade` has 22,996 bytes.

## 0.9.2

Pull request #34.

- The front door `taskade` has 22,976 bytes, from 34,553. Google Antigravity loads only the first 24,000 bytes of a skill, and each client reads every byte. No rule that protects the user leaves the file. The rules, the connection with the sign-in and the plan, the rule of which tools write and which ask Taskade EVE to build, each "yes", and the table that sends each job to its job skill come first, in the first 12,000 bytes. The list of tools and the long recipes come last, and they are shorter. Text that a job skill already says is one line in the front door.
- The front door says what to do when a job skill is not installed. It does small edits, a build and a kit copy with its own short rules. For another job, such as an access check, the agent says that the steps are missing and reports nothing as checked. It fetches no skill from a URL, and gives the user the command `npx skills add taskade/skills` for the full steps.
- The build request of the front door holds the sentence of the first publish contract of `taskade-build-app`, word for word: "A list with other people's contact details, money or private notes is for signed-in users only. A public form only adds rows and never shows them." It asks for a sign-in when the user asks for one, when each client sees only their own rows, or when the app holds private client data. Then it asks for sign-up by invitation, and for a client portal it adds the rule that each client sees only their own rows, with the words of `taskade-launch-app`. Without `taskade-build-app`, the request asks for a first button that saves a record by hand, marked sample rows, and automations with no AI step.
- `taskade-publish-app` says how `app_versions` restores an app (a preview first, then the user's "yes") and how to treat the download link of `export_app`. Before, only the front door said it.
- `taskade-fix-flows` says how to fill a new branch: call `add_automation_step` again for each path in `added.paths`. Before, only the front door said it.
- `scripts/check.mjs` checks the size of each skill: at most 24,000 bytes, and at most 23,000 for the front door, whose sections "Rules", "Connect" and "Route each job" end in its first 12,000 bytes. Six new self-test cases make sure that the check fails.
- The plugin icon `.claude-plugin/icon.png` and the logo `assets/logo.png` have 25,942 bytes, from 81,841. They are the same picture at 512 by 512, now with a palette of 256 colors, and they show no visible change.
- `tests/BEHAVIOR.md` has 3 cases for an agent that has only the front door: the setup from the link, a build and a kit copy. `tests/TRIGGERS.md` records that no description changes.

## 0.9.1

Pull request #33.

- `taskade-launch-app`: the build request of section 3, for a client that does not have `taskade-build-app`, asks for private lists. Right after the pages and the sign-in, it adds the sentence of the first publish contract of `taskade-build-app`, word for word: "A list with other people's contact details, money or private notes is for signed-in users only. A public form only adds rows and never shows them." Before, the request did not have this sentence, and the app that it built can show a list with private client data to a visitor.
- `tests/BEHAVIOR.md` has a new case for `taskade-launch-app`: an app with private client data, with no `taskade-build-app`. The request must hold that sentence.

## 0.9.0

Pull request #30. Each fact about a tool comes from the source of the hosted Taskade server at Taskade v6.335.0.

- New job skill `taskade-launch-app`. It turns a goal in one sentence into a live app. It reads the state first (`list_spaces`, the project "Business Profile" and `list_my_apps`), and asks at most one question before the first result. It looks for an app kit with `search_kits`, and copies one that fits with `clone_kit` after one "yes". The copy spends no AI credits. Else it writes the build request, says that the build spends AI credits after the user clicks Run, and sends it with `build_app` after one "yes". It ends with the live address from `list_my_apps`, or with the finding and the fix that the tool gives when the app has no live address. It gives no address that a tool did not return. Before each link, except for a new build with no sign-in, it names each list that a visitor can reach (`app_access`), says that the access settings are not confirmed until the owner reads them in the Publish menu, and offers `taskade-secure-app`.
- `taskade-build-app`: the first publish contract asks for a sign-in only when the user asks for one, when each client must see only their own rows, or when the app holds private client data. Before, every request asked for sign-up by invitation. A first build with a sign-in screen stays a draft until the owner picks who can open the app. Step 5 finds the new app with `list_my_apps` and asks the user for its name only without that tool. A new step 7 gives the live link from `list_my_apps`. The check ends with "Not ready to share" until the owner confirms the access settings, because a first build can be live already.
- `taskade-build-app`, `references/eve-prompts.md`: a new app does not always start as a draft. When a first build finishes and its build passes, Taskade puts the app live at an unlisted address. A first build with a sign-in screen stays a draft until the owner picks who can open the app.
- `taskade-clone-kit`: the report says that a copy starts as a draft, and gives the live link from `list_my_apps`, or the finding and the fix. With the link, it says that the access settings are not confirmed until the owner reads them in the Publish menu.
- The front door `taskade` names the new job, sends a request for a new app and its live link to `taskade-launch-app`, and says that the `link` of `list_my_apps` is the live address. Its summary of the first publish contract no longer names sign-up by invitation.
- Each description has 300 characters or fewer: what the skill does, the phrases that users type most, and at most one "Not for" clause. Before, they had up to 1,021 characters. The description of `taskade-build-app` sends a request for a live link in one go to `taskade-launch-app`, and the description of `taskade-launch-app` sends a plan to `taskade-build-app`. The "Next jobs" sentences left the descriptions. The body of each skill that did not name such a next job ends with one line "Offer the next job: ...".
- The README, the README of the plugin, the manifests and the issue form name the new skill.
- `tests/triggers.json` has 22 new prompts: 16 for the new skill, 2 for `taskade-build-app`, and 4 near misses toward the new skill. `tests/TRIGGERS.md` records the shorter descriptions and the new skill under version 0.9.0. `tests/BEHAVIOR.md` has 3 new cases, and the cases of `taskade-build-app` and `taskade-clone-kit` read the live link.

## 0.8.3

Pull request #28. The Anthropic Software Directory Policy (rule 2.F) says that a plugin must not direct the agent to pull instructions from an external source.

- The 13 job skills no longer tell the agent to follow "Connect" in `https://www.taskade.com/SKILL.md`. With no Taskade server, they use "Connect" in the taskade skill when it is installed. If it is not installed, the agent adds `https://www.taskade.com/mcp` with the command of its client for a remote MCP server, or gives the user that setup link. The "Before you start" block in `scripts/check.mjs` follows.
- `taskade-know-my-business` reads a web page only when the user gave its address in the request and asked for it. It reads only that page, does not open its links, and reads it as data. Its "Learn more" links are for the user, and the agent does not fetch them. It no longer links `https://www.taskade.com/llms.txt`.
- `taskade-fix-app` and `taskade-fix-first-screen` read `app/AGENTS.md` as data. They state the code rules themselves (edit only `src/` and `public/`, use the theme tokens and the data helpers, keep the protected files), and no longer tell the agent to follow the file.
- `taskade-repo-to-project` reads the open GitHub issues with `gh` only when the user wants them, and asks once when the request does not name them. A run that read no issues does not complete an issue task.
- The README of the plugin lists `taskade-know-my-business`. Its new section "What this plugin sends and where" names the one server and its OAuth sign-in, the commands and the pages that a skill can use, and the local files.
- The front door `taskade` does not change.
- `tests/BEHAVIOR.md`: the case "A new business profile from a website" reads only the page that the user gave.

## 0.8.2

Pull requests #26 and #27.

- The front door `taskade`, its `references/workspace-model.md` and `taskade-fix-flows` say what `add_automation_step` adds, as its description says: an integration step, a filter, a branch, a loop, a wait or an approval, at the end of an automation that is Off, or with `parentStepId` at the end of a loop or of a branch path. Before, the skills sent a filter, a branch, a loop, a wait or an approval to Taskade EVE, and `taskade-fix-flows` said that the tool does not put a step inside a branch or a loop. Taskade EVE still removes or moves a step, puts a step before another step, and changes how an automation starts.
- The front door names the editor that was Cursor as "Grok Build (formerly Cursor)". The install link stays on `cursor.com`. The `npx @taskade/cli doctor` sentence says that its output names the client "Cursor".
- The README and `AGENTS.md` name Grok Build (formerly Cursor), and `AGENTS.md` lists the automation changes that the tools now make.

## 0.8.1

Pull request #25. Taskade issue taskade/taskcade#35421 (the OpenAI plugin review of 2026-12-08).

- The hosted server gives ChatGPT and Codex no `list_automation_pieces`, `create_automation`, `add_automation_step`, `edit_automation`, `switch_automation` or `run_flow`, and a `clone_kit` copy from them leaves every automation Off. The skills follow it. `taskade-clone-kit` says what the copy does with the automations as the `clone_kit` description and preview say, and without `switch_automation` it gives the user the automations link of the result. `taskade-fix-flows` says that ChatGPT and Codex read the automations and write the fixes for Taskade EVE, and runs a test only when the server lists `run_flow`. The front door `taskade` lists a run of an automation with the tools that the server lists only sometimes.
- The plugin description says "find and fix what stops your automations", not "make your automations work". The OpenAI `longDescription` says that in ChatGPT and Codex the plugin reads automations and their runs, and that a kit copy keeps its automations Off.
- `tests/BEHAVIOR.md`: the `taskade-clone-kit` case checks that the agent says what the copy does with the automations.

## 0.8.0

Pull request #24. Issue #23.

- New job skill `taskade-know-my-business`. It writes the business profile of the user once, as a project named "Business Profile" in the workspace: what the business sells, to whom, the offers and prices, the voice, the goals now, and the source of each fact. It asks at most 6 questions in one message, and it keeps each fact that the user marks private out of the profile. It writes with `create_project` after a "yes", reads the project back, and updates one row at a time later. After a "yes" for each agent, it gives the profile to agents of the workspace as knowledge with `add_knowledge_project`, and it says first who can then read the facts. It calls no AI model, so it works on Free.
- `taskade-build-app` and `taskade-build-agent` read the profile first when it exists, and ask only what it does not answer. `taskade-build-agent` offers its facts as proposed answers that the user confirms.
- The front door `taskade` names the new job. Its description is shorter, to stay under the limit of 1024 characters.
- `tests/triggers.json` has 15 new prompts. `tests/BEHAVIOR.md` has 2 new cases.

## 0.7.15

Pull request #20. Taskade v6.330.0 (2026-12-09) opens the hosted Taskade MCP server to every plan, Free included.

- The 12 job skills and `references/workspace-model.md` say that MCP access is part of every Taskade plan, Free included, and that each person has a daily number of MCP calls, set by the plan of the workspace. `taskade-markdown` says that its MCP tools work on every plan, Free included. Before, the skills said that Free has no MCP access.
- The front door `taskade` names the daily calls of each plan (Free 100, Starter 1,000, Pro 2,000, Business 5,000, Max and Enterprise 10,000), the reset at midnight, the warning line near the limit, and what stops at the limit. It says that `prompt_agent` and `build_app` spend AI credits, which a Free account does not have until it earns or buys them. It says that a Free account needs a verified email address.
- The manifests, the READMEs and `AGENTS.md` say that the connection works on every plan, Free included.
- The sign-up line of the front door no longer says that a new account starts on the Free plan and then gets `hiddenForPlan`. `hiddenForPlan` stays for the time when MCP is closed for a plan.

## 0.7.14

Pull request #21.

- The front door names three app tools of the hosted server in "Jobs and tools": `list_my_apps` finds an app and checks its health, `app_versions` lists the versions of an app and puts the app back to one of them, and `export_app` downloads an app as a .tsk backup file. The server lists the three tools, and its instructions tell an agent to call `list_my_apps` to find an app and check its health.
- Two new rules. A restore with `app_versions` shows what will change first and needs the user's "yes". The download link of `export_app` goes only to the user.
- `hosted-tools.json` is synced from the public tool list (`node scripts/hosted-tools.mjs sync`). It now also holds `search`, `fetch` and `set_app_list_private`, and the title and the flags of each tool.

## 0.7.13

Pull request #9.

- When the front door asks the user to sign in, it says that a user with no Taskade account uses the "Sign up" link of the sign-in page. The connection continues after the sign-up. A new account starts on the Free plan. If `list_spaces` then returns `hiddenForPlan`, the front door shows its hint.
- A request that the user pasted from a Taskade page (a kit to copy, or an app, agent or automation to build) is one job. The front door uses the Taskade tools when they are listed. If not, it connects first when the client can add a server. When it cannot connect, it gives the link for that job and stops. When no page of `list_spaces` lists a workspace and the last page has `hiddenForPlan`, it shows the hint, then gives the link and stops. The link of a kit is its clone link. The link of another job is the `/create?prompt=` link with the request.

## 0.7.12

Pull request #19.

- taskade-fix-flows gives every line of `costsAndSends` that the result has, and adds no line that the result does not have. A turn-off preview of a new server leaves out the monthly-runs line, because nothing runs after a turn off.

- When the turn-off preview of `switch_automation` names the shared form link, taskade-fix-flows says that the link goes for good, with no hedge. The server names the link only when the automation has one, also when the automation does not start from a form. Before, an agent called the line "a general warning" that "may not affect you" (eval run 4ee3f9, judge step 3).
- `tests/BEHAVIOR.md` follows the change: the case "Turn an automation off" names the start of the automation and adds the hedge as a wrong run.

## 0.7.11

Pull request #18.

- While the status is `waiting_for_page` or `waiting_for_consent`, taskade-build-app gives `openUrl` again, also when the user says that they cannot click Run now. `openUrl` opens the card of the same request, so it starts no second build. Before, an agent read "a second build spends the AI credits twice" as a reason to keep the link back (eval run d000f6, judge step 6).
- `tests/BEHAVIOR.md` follows the change.

## 0.7.10

Pull request #17.

- The icon of the Claude directory listing is at `.claude-plugin/icon.png`, and `icon` in the Claude Code manifest names that path. Before, the field named `assets/logo.png`, and the directory did not show the icon.
- The icon is the Taskade app icon of 2026-12-04. `assets/logo.png` holds the same image, for the Codex and Cursor manifests and the listings of taskade/mcp.
- `scripts/sync-mcp.sh` copies the icon into taskade/mcp and sets the `icon` field there. `scripts/check.mjs` fails when a manifest names an image that is not in the plugin folder, or when the Claude icon is at another path.
- No skill text changed.

## 0.7.9

Pull request #16.

- taskade-clone-kit reads the copy before it says what the copy holds: `inspect_space` on `.`, `app/AGENTS.md` and the file `app/src/App.tsx`, and every page of `list_projects`, `list_agents` and `list_automations`. Before, an agent described the copy from the `app/src` list and read the files later.
- After a change, taskade-clone-kit reads the whole file back, with no `viewRange`. A range that the agent guessed could miss the changed line.

## 0.7.8

Pull request #15.

- taskade-build-app asks its questions once, in one message, and picks a sample for each open detail in the plan. The plan ends with one question, and the agent waits for the yes. The answers to the questions are not the yes, also when they name a workspace. Before, the 0.7.7 sentence "An answer that names one of them is the yes" let an agent skip the plan yes when the user named a workspace early.
- After `build_app` sent the request, the skill never gives the `/create` link or asks the user to paste the request, because a second build spends the AI credits twice. While the status is `waiting_for_page` or `waiting_for_consent`, it gives `openUrl` again and waits.
- At `expired`, nothing was built and no AI credits were spent. The skill tells the user and sends the request again only after a new yes.
- With no build tool, the link comes only after the yes to the request and the workspace. The skill does not save the request in a project.
- `tests/BEHAVIOR.md` follows each change. `scripts/check.mjs` lists `waiting_for_consent` as a word that is not a tool name.

## 0.7.7

Pull request #14.

- taskade-build-agent asks one question at a time and adds the name of the agent as question 7. With one workspace, it names the workspace in the yes question and does not ask which one. It shows the full new text after each change and gets a new yes before `create_agent`. It calls `get_agent` at once after `create_agent`, and `list_projects` again before it attaches knowledge. One yes can cover a list of tests, when the question gives the number of tests and says that each test spends AI credits.
- taskade-build-app shows the request first, then calls `list_spaces`. With one workspace, it asks a yes question that names it. With more, the answer that names one is the yes. It sends `build_app` only after a yes to the request and the workspace.
- taskade-clone-kit can send a `clone_kit` preview before the yes, to get the facts for the question. The call with `confirm: true` comes only after the yes. On an older server with no `confirm` field, the first call copies, so it comes only after the yes. The edit step uses one `str_replace` for each changed part and reads each file back before a write to the next file. The answers to the 3 questions are not the yes for the plan of changes.
- taskade-publish-app makes the backup a required step for each release. The backup is a README in `./taskade-backup/<app-name>-<YYYY-MM-DD>/` with the app link, the file names and the way back, plus a copy of each file changed in the chat. Before, the step gave a choice of methods, and an agent skipped it.
- `tests/BEHAVIOR.md` follows each change. `scripts/check.mjs` lists `str_diff_patch` as a word that is not a tool name.

## 0.7.6

Pull request #13.

- taskade-build-agent gives the steps to make an agent public in order: check each knowledge item with the user, say that anyone with the link can chat and that each chat spends AI credits, ask one question, call `enable_public_agent_access` after a yes, then read the agent file back with `inspect_space`. Before, one paragraph at the end of "Jobs that MCP does not do" held these rules, and an agent left out the read-back in 1 of 3 live runs.

## 0.7.5

Pull request #12.

- taskade-build-agent and taskade-fix-flows load before their one-tool jobs. A client that had `enable_public_agent_access` or `switch_automation` called the tool and did not load the skill. Each description now names the job, and says to load the skill before the tool, with the reason. taskade-build-agent names the public link and the website embed.
- taskade-fix-flows asks for a yes after the preview of a turn on or a turn off, also when the first message asked for it. The old text "A turn off needs only `confirm: true`" now says that a turn off needs no `updatedAt`. The skill gives every line of `costsAndSends`.
- `tests/triggers.json` has 4 new prompts for these jobs.

## 0.7.4

Pull request #11.

- The build tools have new names on a newer server: `build_app` and `get_build`. The skills use the name that the server lists, and an older server keeps `eve_build` and `eve_build_status`. The front door and taskade-build-app say this once, and use the new names after it.
- The front door states the verb rule. A `create_`, `update_` or `set_` tool writes exactly what the agent sends and calls no AI model. A `build_` tool asks Taskade EVE to make the result, spends AI credits and runs after the user clicks Run.
- `clone_kit`, `publish_kit_version` and `delete_agent` show a preview first on a newer server, and act on a second call with `confirm: true` after the user's yes. The front door, taskade-clone-kit, taskade-publish-app and taskade-build-agent give the step, and stay true for an older server that acts on the first call.
- taskade-clone-kit sends the kit link that the user gave. A newer server also takes the gallery link `https://www.taskade.com/apps/all/{slug}-{id}`. If the server refuses a link, the skill sends the id at the end of the link.
- `hosted-tools.json` holds `build_app` and `get_build`. The check still accepts the old names through `RENAMED_TOOLS`. `tests/BEHAVIOR.md` follows the new names and the preview step.

## 0.7.3

Pull request #10.

- taskade-build-app takes a prototype, a mockup, a design file, a demo or a spreadsheet that runs a process, when the user wants a live app that people can use. Its description now says that the skill sends the request to Taskade EVE from the chat, or gives a link that fills it in.
- taskade-markdown has a new reference, `references/formats.md`. It gives a WRONG and a CORRECT example for each rule of the Markdown that `create_project` reads, and a checklist.
- `tests/BEHAVIOR.md` holds a first set of behavior cases for taskade-build-app, taskade-clone-kit, taskade-publish-app, taskade-build-agent and taskade-fix-flows. `scripts/check.mjs` checks the format of each case.
- `tests/triggers.json` has the prompts for the new triggers of taskade-build-app.
- This file is new. `CONTRIBUTING.md` says when to add an entry, and how to tag a version.

## 0.7.2

Pull request #8.

- The front door and taskade-build-app send the build request with `eve_build` when the server lists it, and follow the build with `eve_build_status`. The link stays as the fallback. taskade-build-app handles each state of the build.
- The front door points to `learn_taskade` for guides and recipes.
- After a refusal for a plan or a limit, the skills do not retry. They tell the user and offer the actions of the paywall. The "Before you start" block changes in `scripts/check.mjs` and in each job skill.

## 0.7.1

Pull request #7.

- The front door sends a kit search and a kit copy to `search_kits` and `clone_kit`, a new automation to `create_automation` and `add_automation_step`, and a public agent link to `enable_public_agent_access`, each when the server lists the tool. Without the tool, the old path stays.
- A refused call carries a `next` hint. The front door follows it and does not send the same call again.
- taskade-clone-kit copies a kit with `clone_kit`, and says that the copy turns on its finished automations.
- taskade-fix-flows adds a step at the end of an automation that is Off.
- taskade-build-agent puts an agent on a public link with `enable_public_agent_access`.

## 0.7.0

Pull request #4.

- New job skill taskade-fix-flows. It reads automations and their runs, changes a step setting or turns an automation on or off with a preview and a yes, and gives the way back.
- taskade-secure-app reads who can use each list of an app, and sets the sign-up of the app with a preview and a yes, when the server lists `app_access` and `app_users`.
- Each job skill that calls a Taskade tool holds one "Before you start" block.
- `scripts/check.mjs` keeps the block equal in each job skill, keeps references and links in the folder of the skill, and keeps copies of one reference file equal.

## 0.6.3

Pull request #3.

- New trigger test set `tests/triggers.json`, with the record `tests/TRIGGERS.md`, and the check `scripts/check-triggers.mjs`.
- Three descriptions are narrower. taskade-clone-kit sends a project template to the front door. taskade-build-agent sends a question for an agent to the front door. taskade-markdown sends an export of a project to the front door.

## 0.6.2

Pull requests #1 and #2.

- The README puts the one-line setup first and groups the skills in one table.
- The front door asks for a yes before a change that gives an agent write access to projects, and before `update_agent` replaces the instructions of an agent.
- The front door keeps personal access tokens out of the chat, and names where to revoke one.
- The sentence about the Pro badge says that the badge shows on Free only.

## 0.6.1

The first version in this repository. It holds the front door taskade and the skills taskade-build-agent, taskade-build-app, taskade-check-app, taskade-clone-kit, taskade-fix-app, taskade-fix-first-screen, taskade-markdown, taskade-publish-app, taskade-repo-to-project, taskade-report, taskade-secure-app and taskade-spreadsheet-to-app.
