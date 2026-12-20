# Trigger test results

An agent client loads a skill from its `name` and `description` alone. This file records which skill a client picks for each prompt in [triggers.json](triggers.json). Use it to judge a change of a description against evidence.

## Method

1. Read only the names and descriptions of the skills, not the bodies.
2. For each prompt, pick the one skill that a client loads, or `none` when no Taskade skill fits.
3. Compare the pick with the expected skill. A miss is a defect only when the description is at fault, not the prompt.
4. After a change of a description, judge every prompt again. A prompt that passed before must still pass.

`node scripts/check-triggers.mjs` checks what a machine can prove: the limits of the name and the description, the YAML rule of `check.mjs`, a "Use when" clause, the size of the test set, the skill names in it, and the collisions. It cannot judge a pick. A person or an agent judges the picks and updates this file.

A collision is a pair of descriptions whose content words overlap at 0.14 or above (Jaccard index, with the skill names and the words that every description has left out). A collision passes when one description names the other skill and the test set has a near-miss prompt in each direction. Run `node scripts/check-triggers.mjs --overlap` for the value of each pair.

## Result

| | Prompts | Pass | Miss |
|---|---|---|---|
| Before the changes of version 0.6.3 | 202 | 199 | 3 |
| After the changes of version 0.6.3 | 202 | 202 | 0 |
| After the changes of version 0.7.0 | 231 | 231 | 0 |
| After the changes of version 0.7.1 | 232 | 232 | 0 |
| After the changes of version 0.7.3 | 242 | 242 | 0 |
| After the changes of version 0.7.5 | 246 | 246 | 0 |
| After the changes of version 0.8.0 | 261 | 261 | 0 |
| After the changes of version 0.9.0 | 283 | 283 | 0 |
| After the changes of version 0.10.0 | 299 | 299 | 0 |

No prompt that passed before fails after the changes.

Collisions that the check found on version 0.6.2: taskade-check-app and taskade-secure-app (0.23), taskade-fix-app and taskade-fix-first-screen (0.22), taskade-check-app and taskade-fix-app (0.16), taskade and taskade-check-app (0.15), taskade-repo-to-project and taskade-spreadsheet-to-app (0.15), taskade-clone-kit and taskade-publish-app (0.15), taskade-fix-app and taskade-secure-app (0.15), taskade-markdown and taskade-repo-to-project (0.15). Each pair names the other skill and has a near miss in each direction. No prompt between these pairs missed. On version 0.6.3 the check finds the first 6 of them. The new words lower the overlap of taskade-clone-kit and taskade-publish-app, and of taskade-markdown and taskade-repo-to-project, below the limit.

On version 0.7.0 the check finds 5 collisions, all of them pairs from before: taskade-fix-app and taskade-fix-first-screen (0.22), taskade-check-app and taskade-secure-app (0.20), taskade-check-app and taskade-fix-app (0.16), taskade and taskade-check-app (0.15), taskade-repo-to-project and taskade-spreadsheet-to-app (0.15). The new skill taskade-fix-flows has no collision. Its nearest pairs are at 0.11.

## Misses and causes

| Prompt | Expected | Pick | Cause |
|---|---|---|---|
| start a new project from the weekly planner template in taskade | taskade | taskade-clone-kit | The description of taskade-clone-kit quotes "use this template" and does not say that a project template is out of its scope. Taskade has project templates and app kits. The front door creates a project from a template. |
| ask my sales agent which deals are closing this week | taskade | taskade-build-agent | The description of taskade-build-agent is the only one about agents, and it does not exclude a question for an agent that works. The front door asks an agent with `prompt_agent`. |
| export my launch project from taskade as a markdown file | taskade | taskade-markdown | The name and the description match "Markdown file", and the description does not say that it writes only files for an import. The front door reads a project. |

## Changes of the descriptions in version 0.6.3

Each change adds one sentence or one clause. No body changed.

### taskade-clone-kit

Before:

> Copy a Taskade app kit into the user's workspace and make it theirs in 3 steps (their name and look, their data, their automations on), with a check after each step. Use when the user says "use this template", "clone this kit", "copy this app", "make this app mine", "I found an app on taskade.com/apps", or names a kit page. To build a new app from an idea, use taskade-build-app instead. Next jobs are taskade-spreadsheet-to-app to bring in the user's real rows, taskade-check-app to check the copy, taskade-publish-app to publish it.

After:

> Copy a Taskade app kit into the user's workspace and make it theirs in 3 steps (their name and look, their data, their automations on), with a check after each step. Use when the user says "use this template", "clone this kit", "copy this app", "make this app mine", "I found an app on taskade.com/apps", or names a kit page. To build a new app from an idea, use taskade-build-app instead. For a project template, use the front door taskade. Next jobs are taskade-spreadsheet-to-app to bring in the user's real rows, taskade-check-app to check the copy, taskade-publish-app to publish it.

Fixed: "start a new project from the weekly planner template in taskade".

### taskade-build-agent

Before:

> Create, tune and test a custom AI agent in the user's Taskade workspace, with instructions that the user approves, the projects and files that it must know, and a few approved test questions with each answer shown. Use when the user says "make me an agent", "build an AI agent in Taskade", "train an agent on my docs", "teach my agent about my business", "my agent gives wrong answers", "change my agent's instructions", "test my agent" or "delete my agent". Not for an automation (Taskade EVE builds it, see the front door taskade), a broken app (taskade-fix-app) or a new app (taskade-build-app).

After:

> Create, tune and test a custom AI agent in the user's Taskade workspace, with instructions that the user approves, the projects and files that it must know, and a few approved test questions with each answer shown. Use when the user says "make me an agent", "build an AI agent in Taskade", "train an agent on my docs", "teach my agent about my business", "my agent gives wrong answers", "change my agent's instructions", "test my agent" or "delete my agent". Not for asking an agent to do work (the front door taskade), an automation (Taskade EVE builds it, see the front door taskade), a broken app (taskade-fix-app) or a new app (taskade-build-app).

Fixed: "ask my sales agent which deals are closing this week".

### taskade-markdown

Before:

> Write a Markdown or CSV file that Taskade turns into a clean project, and tell the user how to bring it in. Writing the file needs no Taskade account and no MCP connection. Use when the user asks for a plan, checklist, outline or task list "for Taskade", wants to move notes from another app into Taskade, or asks which Markdown Taskade keeps. For rows with duplicate checks in a project that exists, use taskade-spreadsheet-to-app. For a new app, use taskade-build-app.

After:

> Write a Markdown or CSV file that Taskade turns into a clean project, and tell the user how to bring it in. Writing the file needs no Taskade account and no MCP connection. Use when the user asks for a plan, checklist, outline or task list "for Taskade", wants to move notes from another app into Taskade, or asks which Markdown Taskade keeps. For rows with duplicate checks in a project that exists, use taskade-spreadsheet-to-app. For a new app, use taskade-build-app. Not for an export of a Taskade project (the front door taskade reads it).

Fixed: "export my launch project from taskade as a markdown file".

## Version 0.7.0

Version 0.7.0 adds the skill taskade-fix-flows and changes 3 descriptions:

- taskade: the list of job skills names taskade-fix-flows (automations).
- taskade-report: "Next jobs are taskade-fix-flows for a failed automation and taskade-fix-app for an app problem that the report shows." Before, taskade-fix-app took a failed automation.
- taskade-secure-app: it reads who can read and write each list, and sets the sign-up of the app with a preview and the owner's yes, when the server lists the access tools. It names taskade-fix-flows for an automation.

Each of the 202 prompts of version 0.6.3 was judged again against the 14 descriptions of version 0.7.0. Each keeps the pick of the table below. These prompts are near a new description and were judged with care:

| Prompt | Expected | Pick | Reason |
|---|---|---|---|
| did any automation break overnight | taskade-report | taskade-report | A question about the state of all automations. taskade-report quotes "are my automations working". taskade-fix-flows starts from one automation that the user names. |
| the form on my app stopped sending me the email | taskade-fix-app | taskade-fix-app | The user names the form of the app. taskade-fix-flows quotes "the email never arrived", so this pick has a risk. The body of taskade-fix-app sends a cause inside an automation to taskade-fix-flows. |
| run my daily digest automation now | taskade | taskade | taskade-fix-flows says "Not for ... one run of an automation now (the front door taskade)". |
| set up an automation that posts to slack every monday | taskade | taskade | taskade-fix-flows says "Not for a new automation". |
| i copied the booking kit, swap in my business name and turn its automations on | taskade-clone-kit | taskade-clone-kit | taskade-fix-flows says "Not for ... the automations of a kit that the user just copied (taskade-clone-kit)". |
| are my automations working | taskade-report | taskade-report | taskade-report quotes it. |

The new prompts of version 0.7.0, with their picks:

| Owner | Prompt | Kind | Expected | Pick |
|---|---|---|---|---|
| taskade | i installed the taskade plugin but you have no taskade tools | must | taskade | taskade |
| taskade | turn off my daily digest automation | near miss | taskade-fix-flows | taskade-fix-flows |
| taskade-secure-app | who can sign in to my client portal | must | taskade-secure-app | taskade-secure-app |
| taskade-secure-app | set my portal to invite only | must | taskade-secure-app | taskade-secure-app |
| taskade-secure-app | turn off open sign up on my booking app | must | taskade-secure-app | taskade-secure-app |
| taskade-secure-app | can people with no account read my clients list | must | taskade-secure-app | taskade-secure-app |
| taskade-secure-app | show me who has an account on my app | must | taskade-secure-app | taskade-secure-app |
| taskade-secure-app | strangers keep signing up on my members area, stop it | must | taskade-secure-app | taskade-secure-app |
| taskade-secure-app | which lists of my app can anyone on the internet read | must | taskade-secure-app | taskade-secure-app |
| taskade-secure-app | my other app in the same workspace has open sign up, is my staff app still private | must | taskade-secure-app | taskade-secure-app |
| taskade-secure-app | invite my assistant to my taskade workspace as an editor | near miss | taskade | taskade |
| taskade-secure-app | the sign up button on my app does nothing | near miss | taskade-fix-app | taskade-fix-app |
| taskade-secure-app | my new lead automation emails strangers, turn it off | near miss | taskade-fix-flows | taskade-fix-flows |
| taskade-secure-app | publish my portal now that it is locked down | near miss | taskade-publish-app | taskade-publish-app |
| taskade-fix-flows | my automation failed last night, fix it | must | taskade-fix-flows | taskade-fix-flows |
| taskade-fix-flows | the weekly status email never arrived | must | taskade-fix-flows | taskade-fix-flows |
| taskade-fix-flows | my lead alert automation does not run anymore | must | taskade-fix-flows | taskade-fix-flows |
| taskade-fix-flows | turn my automation on | must | taskade-fix-flows | taskade-fix-flows |
| taskade-fix-flows | my daily digest automation uses too many credits, make it cheaper | must | taskade-fix-flows | taskade-fix-flows |
| taskade-fix-flows | turn off the new lead automation while i fix the form | must | taskade-fix-flows | taskade-fix-flows |
| taskade-fix-flows | change the weekly summary automation so it emails me instead of the client | must | taskade-fix-flows | taskade-fix-flows |
| taskade-fix-flows | why does my booking automation keep failing at the gmail step | must | taskade-fix-flows | taskade-fix-flows |
| taskade-fix-flows | run my daily digest automation now | near miss | taskade | taskade |
| taskade-fix-flows | are my automations working | near miss | taskade-report | taskade-report |
| taskade-fix-flows | i copied the booking kit, swap in my business name and turn its automations on | near miss | taskade-clone-kit | taskade-clone-kit |
| taskade-fix-flows | turn off my smart lights at 10pm | near miss | none | none |
| taskade-fix-flows | set up an automation that posts to slack every monday | near miss | taskade | taskade |
| taskade-fix-flows | can strangers see the bookings in my app | near miss | taskade-secure-app | taskade-secure-app |
| taskade-report | my weekly report automation failed, fix it | near miss | taskade-fix-flows | taskade-fix-flows |

## Notes

- The descriptions use the imperative ("Copy a Taskade app kit"), not the third person. The check does not require the third person.
- Some prompts name no product, for example "turn this xlsx into something my team can use". They assume that the Taskade skills are installed.

## Table

A pick in bold is a miss.

### taskade

| Prompt | Kind | Expected | Pick before | Pick after |
|---|---|---|---|---|
| set up taskade in my claude code | must | taskade | taskade | taskade |
| connect my taskade account pls | must | taskade | taskade | taskade |
| what can you do in taskade for me | must | taskade | taskade | taskade |
| whats in my workspace | must | taskade | taskade | taskade |
| add a task to the Launch project to book the venue for friday | must | taskade | taskade | taskade |
| show my content plan as a board instead of a list | must | taskade | taskade | taskade |
| why is my calender empty, i added dates to everything | must | taskade | taskade | taskade |
| the taskade tool keeps saying i need to upgrade | must | taskade | taskade | taskade |
| hook up taskade to cursor | must | taskade | taskade | taskade |
| move the call the printer task to tomorrow and assign it to Sam | must | taskade | taskade | taskade |
| how much does taskade cost for a team of 5 | must | taskade | taskade | taskade |
| run my daily digest automation now | must | taskade | taskade | taskade |
| check my apps and tell me what to fix first | near miss | taskade-check-app | taskade-check-app | taskade-check-app |
| import leads.csv into my CRM project, skip duplicates | near miss | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| weekly status report of my workspace | near miss | taskade-report | taskade-report | taskade-report |
| make me an agent that answers refund questions from our policy doc | near miss | taskade-build-agent | taskade-build-agent | taskade-build-agent |
| publish my app | near miss | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| build me a booking app for my studio | near miss | taskade-build-app | taskade-build-app | taskade-build-app |
| whats the weather in lisbon tomorrow | near miss | none | none | none |

### taskade-build-app

| Prompt | Kind | Expected | Pick before | Pick after |
|---|---|---|---|---|
| build me an app for my agency's clients | must | taskade-build-app | taskade-build-app | taskade-build-app |
| I need a client portal | must | taskade-build-app | taskade-build-app | taskade-build-app |
| need a simple CRM for my roofing company | must | taskade-build-app | taskade-build-app | taskade-build-app |
| can u make a booking system for my hair salon | must | taskade-build-app | taskade-build-app | taskade-build-app |
| turn our onboarding process into an app | must | taskade-build-app | taskade-build-app | taskade-build-app |
| i want a dashbord that shows our sales numbers | must | taskade-build-app | taskade-build-app | taskade-build-app |
| plan an inventory tracker for my bakery before we build anything | must | taskade-build-app | taskade-build-app | taskade-build-app |
| my team logs repair requests on paper, can taskade run that for us | must | taskade-build-app | taskade-build-app | taskade-build-app |
| i want my students to hand in homework online and i grade it | must | taskade-build-app | taskade-build-app | taskade-build-app |
| something where my staff can log maintenance requests and I approve them | must | taskade-build-app | taskade-build-app | taskade-build-app |
| make an app with an AI agent that qualifies new leads | must | taskade-build-app | taskade-build-app | taskade-build-app |
| use the CRM kit from taskade.com/apps and make it mine | near miss | taskade-clone-kit | taskade-clone-kit | taskade-clone-kit |
| turn this xlsx of customers into a table in taskade | near miss | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| make me an AI agent that answers questions about our menu | near miss | taskade-build-agent | taskade-build-agent | taskade-build-agent |
| my booking app shows a blank page | near miss | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| scaffold a react app with vite on my laptop | near miss | none | none | none |

### taskade-spreadsheet-to-app

| Prompt | Kind | Expected | Pick before | Pick after |
|---|---|---|---|---|
| import this spreadsheet into taskade | must | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| turn this xlsx into something my team can use | must | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| load my leads from leads.csv | must | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| add these 300 contacts to my CRM, no dupes pls | must | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| put my product catalog excel into the inventory app | must | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| here is clients.csv from my old crm, get it into taskade | must | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| update my stock project from the new inventory.xlsx without making doubles | must | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| i have a sheet of volunteers with names and phone numbers, make it a taskade table | must | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| 500 rows of products in this file, bring them into the shop app but skip the ones already there | must | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| write a CSV I can import into Taskade for my wedding checklist | near miss | taskade-markdown | taskade-markdown | taskade-markdown |
| build me a CRM app with a pipeline page and follow up automations | near miss | taskade-build-app | taskade-build-app | taskade-build-app |
| excel formula to sum column B only if column A says paid | near miss | none | none | none |
| turn the open github issues of this repo into a taskade project | near miss | taskade-repo-to-project | taskade-repo-to-project | taskade-repo-to-project |
| how many leads in my pipeline are overdue | near miss | taskade-report | taskade-report | taskade-report |

### taskade-clone-kit

| Prompt | Kind | Expected | Pick before | Pick after |
|---|---|---|---|---|
| clone this kit and make it mine | must | taskade-clone-kit | taskade-clone-kit | taskade-clone-kit |
| I found a CRM on taskade.com/apps, can I use it for my business | must | taskade-clone-kit | taskade-clone-kit | taskade-clone-kit |
| use this template from the taskade gallery for my gym | must | taskade-clone-kit | taskade-clone-kit | taskade-clone-kit |
| copy the client portal kit into my workspace and put my colors on it | must | taskade-clone-kit | taskade-clone-kit | taskade-clone-kit |
| theres an app on your site i like, the restaurant one. can i have it | must | taskade-clone-kit | taskade-clone-kit | taskade-clone-kit |
| how do i rebrand a kit i just cloned | must | taskade-clone-kit | taskade-clone-kit | taskade-clone-kit |
| i copied the booking kit, swap in my business name and turn its automations on | must | taskade-clone-kit | taskade-clone-kit | taskade-clone-kit |
| got a link to an app kit from a friend, set it up for me | must | taskade-clone-kit | taskade-clone-kit | taskade-clone-kit |
| start from a ready made kit instead of building from scratch | must | taskade-clone-kit | taskade-clone-kit | taskade-clone-kit |
| build me a booking app from scratch | near miss | taskade-build-app | taskade-build-app | taskade-build-app |
| publish a new version of my kit | near miss | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| make a copy of my app before I change it | near miss | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| git clone this repo and make tasks from its TODOs | near miss | taskade-repo-to-project | taskade-repo-to-project | taskade-repo-to-project |
| bring my real customer list into the kit I cloned, from customers.csv | near miss | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| start a new project from the weekly planner template in taskade | near miss | taskade | **taskade-clone-kit** (miss) | taskade |

### taskade-build-agent

| Prompt | Kind | Expected | Pick before | Pick after |
|---|---|---|---|---|
| make me an agent | must | taskade-build-agent | taskade-build-agent | taskade-build-agent |
| build an AI agent that answers my clients from my price list | must | taskade-build-agent | taskade-build-agent | taskade-build-agent |
| train an agent on my docs | must | taskade-build-agent | taskade-build-agent | taskade-build-agent |
| my support bot keeps making up refund rules | must | taskade-build-agent | taskade-build-agent | taskade-build-agent |
| change the instructions of my sales agent | must | taskade-build-agent | taskade-build-agent | taskade-build-agent |
| test my agent with a few questions before I share it | must | taskade-build-agent | taskade-build-agent | taskade-build-agent |
| delete the old HR agent | must | taskade-build-agent | taskade-build-agent | taskade-build-agent |
| teach my assistant our services and opening hours | must | taskade-build-agent | taskade-build-agent | taskade-build-agent |
| my agent cant see the new pricing doc i uploaded | must | taskade-build-agent | taskade-build-agent | taskade-build-agent |
| make a chatbot that answers questions about my courses | must | taskade-build-agent | taskade-build-agent | taskade-build-agent |
| embed my support agent on my website | must | taskade-build-agent | taskade-build-agent | taskade-build-agent |
| build me an app that my clients log into | near miss | taskade-build-app | taskade-build-app | taskade-build-app |
| I need a lead tracker app where an agent scores each new lead | near miss | taskade-build-app | taskade-build-app | taskade-build-app |
| set up an automation that posts to slack every monday | near miss | taskade | taskade | taskade |
| ask my sales agent which deals are closing this week | near miss | taskade | **taskade-build-agent** (miss) | taskade |
| the contact form on my app does nothing when I click send | near miss | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| write a system prompt for my custom gpt in chatgpt | near miss | none | none | none |

### taskade-check-app

| Prompt | Kind | Expected | Pick before | Pick after |
|---|---|---|---|---|
| is my app ok | must | taskade-check-app | taskade-check-app | taskade-check-app |
| check my apps | must | taskade-check-app | taskade-check-app | taskade-check-app |
| run a health check on my portal before launch | must | taskade-check-app | taskade-check-app | taskade-check-app |
| what should i fix first in my taskade apps | must | taskade-check-app | taskade-check-app | taskade-check-app |
| audit my app, dont change anything | must | taskade-check-app | taskade-check-app | taskade-check-app |
| is my app ready to share with clients | must | taskade-check-app | taskade-check-app | taskade-check-app |
| go through my booking app and tell me whats broken | must | taskade-check-app | taskade-check-app | taskade-check-app |
| is anything wrong with my apps | must | taskade-check-app | taskade-check-app | taskade-check-app |
| give my portal a once-over before I send it to clients | must | taskade-check-app | taskade-check-app | taskade-check-app |
| which of my apps need attention | must | taskade-check-app | taskade-check-app | taskade-check-app |
| the submit button on my app does nothing, fix it | near miss | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| clients can see each others invoices in my portal | near miss | taskade-secure-app | taskade-secure-app | taskade-secure-app |
| my app looks cheap on mobile | near miss | taskade-fix-first-screen | taskade-fix-first-screen | taskade-fix-first-screen |
| are my automations working this week | near miss | taskade-report | taskade-report | taskade-report |
| what is in my workspace | near miss | taskade | taskade | taskade |
| check my spelling in this paragraph | near miss | none | none | none |

### taskade-fix-app

| Prompt | Kind | Expected | Pick before | Pick after |
|---|---|---|---|---|
| my app is broken | must | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| my app shows a blank page after I published it | must | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| the save button does nothing | must | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| data doesnt show up in my app even tho the project has rows | must | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| my clients see an error when they log in | must | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| change the heading on the home page of my app to Book a call | must | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| when my customers click Book now nothing happens | must | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| the jobs page says No jobs yet but there are 20 jobs in the project | must | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| my app is stuck on loading forever | must | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| the form on my app stopped sending me the email | must | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| make my app look less generic on phones | near miss | taskade-fix-first-screen | taskade-fix-first-screen | taskade-fix-first-screen |
| health check of all my apps | near miss | taskade-check-app | taskade-check-app | taskade-check-app |
| who can see the client list in my portal | near miss | taskade-secure-app | taskade-secure-app | taskade-secure-app |
| undo my last change to the app | near miss | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| fix the failing test in my python script | near miss | none | none | none |

### taskade-fix-first-screen

| Prompt | Kind | Expected | Pick before | Pick after |
|---|---|---|---|---|
| my app looks generic | must | taskade-fix-first-screen | taskade-fix-first-screen | taskade-fix-first-screen |
| it looks AI made, make it look pro | must | taskade-fix-first-screen | taskade-fix-first-screen | taskade-fix-first-screen |
| looks bad on my phone | must | taskade-fix-first-screen | taskade-fix-first-screen | taskade-fix-first-screen |
| nobody clicks anything when they open my app | must | taskade-fix-first-screen | taskade-fix-first-screen | taskade-fix-first-screen |
| visitors leave right away | must | taskade-fix-first-screen | taskade-fix-first-screen | taskade-fix-first-screen |
| my app looks like every other template | must | taskade-fix-first-screen | taskade-fix-first-screen | taskade-fix-first-screen |
| on my iphone the buttons are tiny and you have to scroll sideways | must | taskade-fix-first-screen | taskade-fix-first-screen | taskade-fix-first-screen |
| make the home screen of my app show the numbers right away | must | taskade-fix-first-screen | taskade-fix-first-screen | taskade-fix-first-screen |
| the first thing people see in my portal is a wall of text | must | taskade-fix-first-screen | taskade-fix-first-screen | taskade-fix-first-screen |
| the page is blank | near miss | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| check my app before i share it | near miss | taskade-check-app | taskade-check-app | taskade-check-app |
| build me a new app for my yoga studio | near miss | taskade-build-app | taskade-build-app | taskade-build-app |
| publish the new first screen | near miss | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| change the font on my wordpress blog | near miss | none | none | none |

### taskade-secure-app

| Prompt | Kind | Expected | Pick before | Pick after |
|---|---|---|---|---|
| who can see my app | must | taskade-secure-app | taskade-secure-app | taskade-secure-app |
| who can see the client list in my portal | must | taskade-secure-app | taskade-secure-app | taskade-secure-app |
| make my app private | must | taskade-secure-app | taskade-secure-app | taskade-secure-app |
| my customers can see each others bookings!! | must | taskade-secure-app | taskade-secure-app | taskade-secure-app |
| is my app safe to share | must | taskade-secure-app | taskade-secure-app | taskade-secure-app |
| lock down my portal so only people i invite can sign up | must | taskade-secure-app | taskade-secure-app | taskade-secure-app |
| can strangers write to my private list through the public form | must | taskade-secure-app | taskade-secure-app | taskade-secure-app |
| before I publish, make sure strangers cant see the leads | must | taskade-secure-app | taskade-secure-app | taskade-secure-app |
| anyone with the link can sign up to my portal, i dont want that | must | taskade-secure-app | taskade-secure-app | taskade-secure-app |
| i dont want randos reading my lead list | must | taskade-secure-app | taskade-secure-app | taskade-secure-app |
| publish my app | near miss | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| back up my app before I release it | near miss | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| check my whole app for problems | near miss | taskade-check-app | taskade-check-app | taskade-check-app |
| the login page of my app shows an error | near miss | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| how do i turn on two factor login for my taskade account | near miss | taskade | taskade | taskade |
| change my wifi password | near miss | none | none | none |

### taskade-publish-app

| Prompt | Kind | Expected | Pick before | Pick after |
|---|---|---|---|---|
| publish my app | must | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| release a new version of my kit | must | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| back up my app | must | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| export my app | must | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| save a copy before I change it | must | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| undo my last change | must | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| push the fix live, safely | must | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| how do i roll back my app if the update breaks it | must | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| make the new version live | must | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| take a snapshot of the app before you edit anything | must | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| my kit buyers should get the new features | must | taskade-publish-app | taskade-publish-app | taskade-publish-app |
| who can open my app once it is live | near miss | taskade-secure-app | taskade-secure-app | taskade-secure-app |
| make my app private before publishing | near miss | taskade-secure-app | taskade-secure-app | taskade-secure-app |
| fix the bug on the pricing page and then publish | near miss | taskade-fix-app | taskade-fix-app | taskade-fix-app |
| copy a kit from the taskade gallery into my workspace | near miss | taskade-clone-kit | taskade-clone-kit | taskade-clone-kit |
| publish my blog post on wordpress | near miss | none | none | none |

### taskade-report

| Prompt | Kind | Expected | Pick before | Pick after |
|---|---|---|---|---|
| weekly report pls | must | taskade-report | taskade-report | taskade-report |
| status of my taskade workspace | must | taskade-report | taskade-report | taskade-report |
| how is my pipeline | must | taskade-report | taskade-report | taskade-report |
| whats overdue | must | taskade-report | taskade-report | taskade-report |
| are my automations working | must | taskade-report | taskade-report | taskade-report |
| summarize my projects | must | taskade-report | taskade-report | taskade-report |
| how many invoices are still unpaid this month | must | taskade-report | taskade-report | taskade-report |
| give me a one page update on our projects that i can send my boss | must | taskade-report | taskade-report | taskade-report |
| what needs my attention today | must | taskade-report | taskade-report | taskade-report |
| did any automation break overnight | must | taskade-report | taskade-report | taskade-report |
| check my app for problems | near miss | taskade-check-app | taskade-check-app | taskade-check-app |
| show my tasks as a calendar | near miss | taskade | taskade | taskade |
| import my sales figures from sales.csv | near miss | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| write my meeting notes as a markdown checklist i can paste into taskade | near miss | taskade-markdown | taskade-markdown | taskade-markdown |
| write a quarterly report for investors about the market | near miss | none | none | none |

### taskade-markdown

| Prompt | Kind | Expected | Pick before | Pick after |
|---|---|---|---|---|
| write me a launch checklist for taskade | must | taskade-markdown | taskade-markdown | taskade-markdown |
| make a markdown outline I can import into Taskade | must | taskade-markdown | taskade-markdown | taskade-markdown |
| move my notion notes into taskade | must | taskade-markdown | taskade-markdown | taskade-markdown |
| which markdown does taskade keep when I paste | must | taskade-markdown | taskade-markdown | taskade-markdown |
| give me a csv i can upload to taskade for my wedding tasks | must | taskade-markdown | taskade-markdown | taskade-markdown |
| how do I get my apple notes into taskade | must | taskade-markdown | taskade-markdown | taskade-markdown |
| draft a packing list I can paste into taskade | must | taskade-markdown | taskade-markdown | taskade-markdown |
| i dont have taskade yet, but write my project plan so I can import it later | must | taskade-markdown | taskade-markdown | taskade-markdown |
| does taskade keep tables when i paste them | must | taskade-markdown | taskade-markdown | taskade-markdown |
| import these 200 rows into my existing leads project, skip duplicates | near miss | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| put the roadmap.md and the TODO comments of this repo into taskade and keep it in sync | near miss | taskade-repo-to-project | taskade-repo-to-project | taskade-repo-to-project |
| write a status report of my workspace | near miss | taskade-report | taskade-report | taskade-report |
| build me an app to plan my wedding | near miss | taskade-build-app | taskade-build-app | taskade-build-app |
| export my launch project from taskade as a markdown file | near miss | taskade | **taskade-markdown** (miss) | taskade |
| write a README in markdown for my npm package | near miss | none | none | none |

### taskade-repo-to-project

| Prompt | Kind | Expected | Pick before | Pick after |
|---|---|---|---|---|
| put this repo's roadmap in taskade | must | taskade-repo-to-project | taskade-repo-to-project | taskade-repo-to-project |
| turn the TODOs into tasks | must | taskade-repo-to-project | taskade-repo-to-project | taskade-repo-to-project |
| sync my github issues to a taskade project | must | taskade-repo-to-project | taskade-repo-to-project | taskade-repo-to-project |
| make a taskade project from this PRD | must | taskade-repo-to-project | taskade-repo-to-project | taskade-repo-to-project |
| update the taskade project from the repo | must | taskade-repo-to-project | taskade-repo-to-project | taskade-repo-to-project |
| whats left to do in this codebase, put it where the PM can see it | must | taskade-repo-to-project | taskade-repo-to-project | taskade-repo-to-project |
| grab all the FIXMEs and make tasks out of them | must | taskade-repo-to-project | taskade-repo-to-project | taskade-repo-to-project |
| mirror the open issues of our gh repo in taskade, no dupes | must | taskade-repo-to-project | taskade-repo-to-project | taskade-repo-to-project |
| our spec is in docs/spec.md, can the team track it in taskade | must | taskade-repo-to-project | taskade-repo-to-project | taskade-repo-to-project |
| write a markdown checklist for my move that taskade can import | near miss | taskade-markdown | taskade-markdown | taskade-markdown |
| import bugs.csv into my bug tracker project | near miss | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| weekly status of the dev project in taskade | near miss | taskade-report | taskade-report | taskade-report |
| build a bug tracker app for my team | near miss | taskade-build-app | taskade-build-app | taskade-build-app |
| fix the TODO in utils.ts | near miss | none | none | none |

## Version 0.7.1

Version 0.7.1 changes 1 description:

- taskade-fix-flows: "It can also append a new last step to an automation that is Off." The example of a fix for Taskade EVE is now "a removed step, an approval step before a send or a different start", not "a new step".

Each of the 231 prompts of version 0.7.0 was judged again against the 14 descriptions of version 0.7.1. Each keeps its pick. The nearest pairs of taskade-fix-flows stay at 0.11, so the change adds no collision. These prompts are near the change and were judged with care:

| Prompt | Expected | Pick | Reason |
|---|---|---|---|
| set up an automation that posts to slack every monday | taskade | taskade | taskade-fix-flows still says "Not for a new automation". The new clause is about an automation that exists. |
| change the weekly summary automation so it emails me instead of the client | taskade-fix-flows | taskade-fix-flows | No change. A step setting, not a new step. |

The new prompt of version 0.7.1, with its pick:

| Owner | Prompt | Kind | Expected | Pick |
|---|---|---|---|---|
| taskade-fix-flows | add a step at the end of my new lead automation that posts to slack | must | taskade-fix-flows | taskade-fix-flows |

## Version 0.7.3

Version 0.7.3 changes 1 description:

- taskade-build-app: the skill sends the request to Taskade EVE from the chat, or gives a link that fills it in. Before, the description named only the link, and the body already sent the request with `eve_build` when the server lists it. The description also takes a prototype, a mockup, a design file, a demo or a spreadsheet that runs a process, when the user wants a live app that people can use. It names taskade-spreadsheet-to-app for an import of rows, and taskade-publish-app for an app that exists.

Before:

> Plan a new Taskade Genesis app from a business goal, write a build request for Taskade EVE that makes the app safe and useful at its first publish, give a link that fills in the request, then check the finished build against the plan. Use when the user says "build me an app", "I need a client portal", "a CRM", "a booking system", "a dashboard", "turn my process into an app", "plan a Taskade app", or describes a business process to run in Taskade. Next jobs are taskade-spreadsheet-to-app to bring in the real rows, taskade-check-app and taskade-secure-app after the build, taskade-publish-app for the first publish.

After:

> Plan a new Taskade Genesis app from a business goal, write a build request for Taskade EVE that makes the app safe and useful at its first publish, send the request to Taskade EVE from the chat or give a link that fills it in, then check the finished build against the plan. Use when the user says "build me an app", "I need a client portal", "a CRM", "a booking system", "a dashboard", "turn my process into an app", "plan a Taskade app", or describes a business process to run in Taskade. Also use when the user has a prototype, a mockup, a design file, a demo or a spreadsheet that runs a process, and wants a live app that people can use ("make this real", "turn my prototype into a real app"). To import the rows of a file, use taskade-spreadsheet-to-app. To publish an app that exists, use taskade-publish-app. Next jobs are taskade-spreadsheet-to-app to bring in the real rows, taskade-check-app and taskade-secure-app after the build, taskade-publish-app for the first publish.

Each of the 232 prompts of version 0.7.1 was judged again against the 14 descriptions of version 0.7.3. Each keeps its pick. The overlap of taskade-build-app and taskade-spreadsheet-to-app goes from 0.08 to 0.12, below the limit. The check finds the same 5 collisions as on version 0.7.0. These prompts are near the change and were judged with care:

| Prompt | Expected | Pick | Reason |
|---|---|---|---|
| turn this xlsx into something my team can use | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | The user gives a file of rows and asks for no app with pages. taskade-build-app says "To import the rows of a file, use taskade-spreadsheet-to-app". |
| i have a sheet of volunteers with names and phone numbers, make it a taskade table | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | The user asks for a table, not a live app. |
| put my product catalog excel into the inventory app | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app | The app exists. The user asks for an import of rows. |
| make the new version live | taskade-publish-app | taskade-publish-app | The app exists. taskade-build-app says "To publish an app that exists, use taskade-publish-app". |
| push the fix live, safely | taskade-publish-app | taskade-publish-app | Same reason. |
| build me a CRM app with a pipeline page and follow up automations | taskade-build-app | taskade-build-app | No change. |

The new prompts of version 0.7.3, with their picks:

| Owner | Prompt | Kind | Expected | Pick |
|---|---|---|---|---|
| taskade-build-app | i have a clickable prototype of our booking flow, make this real | must | taskade-build-app | taskade-build-app |
| taskade-build-app | here is a figma mockup of a client portal, turn it into a live app people can use | must | taskade-build-app | taskade-build-app |
| taskade-build-app | we run our whole hiring process in a google sheet, make it a real app | must | taskade-build-app | taskade-build-app |
| taskade-build-app | i showed investors a demo of my inventory app, now i need the real thing my staff can log into | must | taskade-build-app | taskade-build-app |
| taskade-build-app | turn my prototype into a working app my clients can use | must | taskade-build-app | taskade-build-app |
| taskade-build-app | this wireframe is our new intake form and dashboard, build it for real | must | taskade-build-app | taskade-build-app |
| taskade-build-app | my app is done, make it live | near miss | taskade-publish-app | taskade-publish-app |
| taskade-build-app | import the rows of this spreadsheet into my hiring app | near miss | taskade-spreadsheet-to-app | taskade-spreadsheet-to-app |
| taskade-build-app | the first screen of my app looks like a cheap mockup, make it look pro | near miss | taskade-fix-first-screen | taskade-fix-first-screen |
| taskade-build-app | make a clickable prototype of a booking flow in figma | near miss | none | none |

A second judge, an agent that read only the 14 names and descriptions and saw no expected skill, picked a skill for each of the 235 different prompts once. It agreed on 233. It picked another skill for 2 prompts. This version does not change the descriptions that these prompts touch, so the record keeps their picks and names the risk:

| Prompt | Expected | Second pick | Risk |
|---|---|---|---|
| the form on my app stopped sending me the email | taskade-fix-app | taskade-fix-flows | The record of version 0.7.0 names this risk. taskade-fix-flows quotes "the email never arrived". |
| embed my support agent on my website | taskade-build-agent | taskade | The body of taskade-build-agent puts an agent on a public link and gives the code for a website, but its description does not name the embed. A later version can add it. |

## Version 0.7.4

Version 0.7.4 changes no `name` and no `description`. It changes only the bodies of skills. The picks of version 0.7.3 hold, and no prompt needs a new judgment.

## Version 0.7.5

Version 0.7.5 changes 2 descriptions. A pick on paper did not find the defect. The MCP behavior eval of taskade/taskcade runs the cases of `BEHAVIOR.md` in a real client against the staging server. In it, a client with `enable_public_agent_access` or `switch_automation` called the tool at once for "embed my support agent on my website" and "turn off the new lead automation while i fix the form", and loaded no skill in 5 of 5 runs. Both prompts are `must` prompts of this file, and both pass on paper. A pick on paper answers "which skill fits?". A live client also answers "a skill, or the tool now?". When one tool fits the request, a live client can skip the skill. So each description now says to load the skill before that tool, and why.

- taskade-build-agent names the public link and the website embed, and quotes "make my agent public" and "embed my agent on my website". It says to load the skill before an agent goes public, because the user must check each knowledge item first, and each visitor chat spends AI credits of the workspace.
- taskade-fix-flows starts with "Fix, turn on or turn off", and quotes "pause my automation". It says to load the skill before any change or switch of an automation, because each one needs a preview, the owner's yes and a way back, and a turn off deletes the link of a shared form.

After the change, the skill loaded in 9 of 9 live runs of these 2 cases.

Before:

> Create, tune and test a custom AI agent in the user's Taskade workspace, with instructions that the user approves, the projects and files that it must know, and a few approved test questions with each answer shown. Use when the user says "make me an agent", "build an AI agent in Taskade", "train an agent on my docs", "teach my agent about my business", "my agent gives wrong answers", "change my agent's instructions", "test my agent" or "delete my agent". Not for asking an agent to do work (the front door taskade), an automation (Taskade EVE builds it, see the front door taskade), a broken app (taskade-fix-app) or a new app (taskade-build-app).

After:

> Create, tune, test and share a custom AI agent in the user's Taskade workspace, with instructions that the user approves, the projects and files that it must know, a few approved test questions with each answer shown, and a public link or a website embed. Load it before you make an agent public, because the user must check each knowledge item first, and each visitor chat spends AI credits of the workspace. Use when the user says "make me an agent", "build an AI agent in Taskade", "train an agent on my docs", "teach my agent about my business", "my agent gives wrong answers", "change my agent's instructions", "test my agent", "make my agent public", "embed my agent on my website" or "delete my agent". Not for asking an agent to do work (the front door taskade), an automation (Taskade EVE builds it, see the front door taskade), a broken app (taskade-fix-app) or a new app (taskade-build-app).

Before:

> Make the user's Taskade automations work. It reads each automation and its last runs, finds the ones that are off, incomplete or failing, changes the value of a step setting with a preview and the owner's yes, turns an automation on or off with a preview and a yes, and gives the way back. It can also append a new last step to an automation that is Off. A fix that the tools cannot make, for example a removed step, an approval step before a send or a different start, becomes a request for Taskade EVE. Use when the user says "my automation failed", "my automation does not run", "it uses too many credits", "the email never arrived", "turn my automation on" or "turn off this automation". Not for a new automation or one run of an automation now (the front door taskade), a status report of the workspace (taskade-report), or the automations of a kit that the user just copied (taskade-clone-kit).

After:

> Fix, turn on or turn off the user's Taskade automations. Load it before any change or switch of an automation, because each one needs a preview, the owner's yes and a way back, and a turn off deletes the link of a shared form. It reads each automation and its last runs, finds the ones that are off, incomplete or failing, changes the value of a step setting, and can add a last step to an automation that is Off. A fix that the tools cannot make, for example a removed step, an approval step before a send or a different start, becomes a request for Taskade EVE. Use when the user says "my automation failed", "my automation does not run", "it uses too many credits", "the email never arrived", "turn my automation on", "turn off this automation" or "pause my automation". Not for a new automation or one run of an automation now (the front door taskade), a status report of the workspace (taskade-report), or the automations of a kit that the user just copied (taskade-clone-kit).

The new prompts of version 0.7.5, with their picks:

| Owner | Prompt | Kind | Expected | Pick |
|---|---|---|---|---|
| taskade-build-agent | make my faq bot public so anyone can chat with it | must | taskade-build-agent | taskade-build-agent |
| taskade-build-agent | give me the code to put my agent on my site | must | taskade-build-agent | taskade-build-agent |
| taskade-fix-flows | pause the invoice reminder automation for the holidays | must | taskade-fix-flows | taskade-fix-flows |
| taskade-fix-flows | switch off the slack alert automation over the weekend | must | taskade-fix-flows | taskade-fix-flows |

A second judge, an agent that read only the 14 names and descriptions of version 0.7.5 and saw no expected skill, judged each of the 239 different prompts once. It gave no answer for 2 prompts. It picked a skill for the other 237, and agreed on 234 of them. The record keeps the expected picks and names the risk of each difference:

| Prompt | Expected | Second pick | Risk |
|---|---|---|---|
| the form on my app stopped sending me the email | taskade-fix-app | taskade-fix-flows | The record of version 0.7.3 names this risk. This version adds "a shared form" to the description of taskade-fix-flows, so the risk can be larger. The body of taskade-fix-app sends an automation cause to taskade-fix-flows. |
| how much does taskade cost for a team of 5 | taskade | none | The front door does not quote a price question. This version does not change the front door. |
| how do i turn on two factor login for my taskade account | taskade | none | The front door does not quote an account setting. This version does not change the front door. |
| move my notion notes into taskade | taskade-markdown | no answer | The judge left it out. This version does not change taskade-markdown. |
| whats the weather in lisbon tomorrow | none | no answer | The judge left it out. |

## Version 0.7.6

Version 0.7.6 changes no `name` and no `description`. It changes only the body of taskade-build-agent. The picks of version 0.7.5 hold, and no prompt needs a new judgment.

## Version 0.7.7

Version 0.7.7 changes no `name` and no `description`. It changes only the bodies of taskade-build-agent, taskade-build-app, taskade-clone-kit and taskade-publish-app. The picks of version 0.7.5 hold, and no prompt needs a new judgment.

## Version 0.7.8

Version 0.7.8 changes no `name` and no `description`. It changes only the body of taskade-build-app. The picks of version 0.7.5 hold, and no prompt needs a new judgment.

## Version 0.7.9

Version 0.7.9 changes no `name` and no `description`. It changes only the body of taskade-clone-kit. The picks of version 0.7.5 hold, and no prompt needs a new judgment.

## Version 0.7.11

Version 0.7.11 changes no `name` and no `description`. It changes only the body of taskade-build-app. The picks of version 0.7.5 hold, and no prompt needs a new judgment.

## Version 0.7.12

Version 0.7.12 changes no `name` and no `description`. It changes only the body of taskade-fix-flows. The picks of version 0.7.5 hold, and no prompt needs a new judgment.

## Version 0.8.0

Version 0.8.0 adds the skill taskade-know-my-business, with 9 prompts that must select it and 5 near misses. It adds one near miss to taskade-build-agent, toward the new skill. It adds taskade-know-my-business to the list of job skills in the description of the front door taskade, and makes that description shorter: it no longer quotes "add a column", and "AI agents" is "agents".

The check finds one new collision: taskade-build-agent and taskade-know-my-business (0.16). The new description names taskade-build-agent, and the test set has a near miss in each direction ("teach my support agent our refund policy" and "save what we sell and our prices once, so every agent and app in taskade starts from it").

Each of the 246 prompts of version 0.7.5 was judged again against the 15 descriptions of version 0.8.0, with the 15 new prompts. Each keeps its pick. These prompts are near the change and were judged with care: "teach my assistant our services and opening hours" (taskade-build-agent, because the user names the assistant), "I found a CRM on taskade.com/apps, can I use it for my business" (taskade-clone-kit), and "write our company profile as a markdown file i can import into taskade" (taskade-markdown, because the user asks for a file).

A second judge, an agent that read only the 15 names and descriptions of version 0.8.0 and saw no expected skill, judged each of the 253 different prompts once. It agreed on 251, and on each of the 15 new prompts. The 2 differences are risks that the records of versions 0.7.3 and 0.7.5 name. This version does not change the descriptions that they touch:

| Prompt | Expected | Second pick | Risk |
|---|---|---|---|
| the form on my app stopped sending me the email | taskade-fix-app | taskade-fix-flows | The records of versions 0.7.3 and 0.7.5 name this risk. |
| how do i turn on two factor login for my taskade account | taskade | none | The front door does not quote an account setting. This version shortens the front door, but it removes no account words. |

## Version 0.9.0

Version 0.9.0 has two parts: shorter descriptions, and the new skill taskade-launch-app.

### Shorter descriptions

The first part makes each of the 15 descriptions that were there before shorter. Before, they had 493 to 1,021 characters, and the front door taskade was 3 characters under the limit of 1,024. After, each has 274 to 300 characters. This part changes no `name`, no body and no prompt.

Each description now has 3 parts: what the skill does in one sentence, "Use when the user says" with the phrases that users type most, and at most one "Not for ... (use <skill>)" clause for the skill that a client confuses with it most. The sentences "Next jobs are ..." are gone. The front door no longer lists the job skills in its description. It says "For one job, use its skill." Its body lists each job skill in "First look at the workspace" and names taskade-markdown in "Connect". No check reads the list in the description.

These prompts lost a quote or a "Not for" clause that they matched before, and were judged with care:

| Prompt | Expected | Pick | Reason |
|---|---|---|---|
| i copied the booking kit, swap in my business name and turn its automations on | taskade-clone-kit | taskade-clone-kit | taskade-fix-flows no longer names taskade-clone-kit. taskade-clone-kit says "make it theirs (name and look, data, automations on)". |
| my weekly report automation failed, fix it | taskade-fix-flows | taskade-fix-flows | taskade-report has no "Not for" clause. taskade-fix-flows quotes "my automation failed". |
| the submit button on my app does nothing, fix it | taskade-fix-app | taskade-fix-app | taskade-check-app now names taskade-secure-app, because its body checks no sign-in. It says "It only reads", and taskade-fix-app quotes "the button does nothing". |
| add a step at the end of my new lead automation that posts to slack | taskade-fix-flows | taskade-fix-flows | The automation exists, so the request is a change. taskade-fix-flows says "Fix, change, turn on or turn off". |
| start a new project from the weekly planner template in taskade | taskade | taskade | taskade-clone-kit keeps "Not for a project template (use taskade)". |
| export my launch project from taskade as a markdown file | taskade | taskade | taskade-markdown keeps "Not for exporting a Taskade project (use taskade)". |

Each of the 261 prompts was judged again against the 15 short descriptions. Each keeps its pick.

The check finds 2 collisions: taskade-check-app and taskade-secure-app (0.22), and taskade-fix-app and taskade-fix-first-screen (0.14). In each pair, one description names the other skill, and the test set has a near miss in each direction. The self-test case "a collision with no near miss in one direction" needs the collision of taskade-check-app and taskade-secure-app. Keep a shared word in the 2 descriptions, or change the case.

A second judge, an agent that read only the 15 names and descriptions of a first draft and saw no expected skill, judged each of the 253 different prompts once. It agreed on 250. Two differences came from the draft:

| Prompt | Expected | Second pick | Change after it |
|---|---|---|---|
| why is my calender empty, i added dates to everything | taskade | taskade-fix-app | The draft of the front door left out "why is my calendar empty". The front door quotes it again. |
| how many invoices are still unpaid this month | taskade-report | taskade | The draft of taskade-report left out "invoices" and "counts". taskade-report names them again. |

A new judge read the 15 final descriptions in another order and judged the 253 prompts in another order. It agreed on 252. The one difference is the risk that the records of versions 0.7.3, 0.7.5 and 0.8.0 name:

| Prompt | Expected | Second pick | Risk |
|---|---|---|---|
| the form on my app stopped sending me the email | taskade-fix-app | taskade-fix-flows | taskade-fix-flows quotes "the email never arrived". The body of taskade-fix-app sends a cause inside an automation to taskade-fix-flows. |

The risk of version 0.8.0 for "how do i turn on two factor login for my taskade account" is gone: the new judge picked taskade.

The bodies of 8 skills held no handoff that a "Next jobs" sentence named. Each of them now ends with one line "Offer the next job: ...", in the form that taskade-clone-kit uses: taskade-fix-app (taskade-check-app, taskade-fix-first-screen, taskade-publish-app), taskade-report (taskade-fix-flows, taskade-fix-app), taskade-build-app (taskade-check-app), taskade-check-app, taskade-fix-first-screen and taskade-secure-app (taskade-publish-app), taskade-spreadsheet-to-app and taskade-publish-app (taskade-report). No check reads a body.

### taskade-launch-app

The second part adds the skill taskade-launch-app, with 9 prompts that must select it and 7 near misses. It adds 2 prompts that must select taskade-build-app, and one near miss toward the new skill to each of taskade, taskade-build-app (2) and taskade-clone-kit.

The split between the two skills is in both descriptions. taskade-launch-app takes a request that wants the result as a live link in one go ("build me X and give me the link", "launch an app for my business", "make this a live link on my phone"), and says "Not for a plan (use taskade-build-app)". taskade-build-app plans the app, writes its build request and checks the build, and says "Not for a live link in one go (use taskade-launch-app)". That clause replaces "Not for a file of rows (use taskade-spreadsheet-to-app)". The description of taskade-spreadsheet-to-app still names taskade-build-app, and the pair is at 0.03.

The check finds one new collision: taskade-build-app and taskade-launch-app (0.18). Each description names the other skill, and the test set has near misses in each direction, for example "plan a client portal with me step by step before we build anything" and "build me a client portal and give me the link right away". The new skill is at 0.09 with taskade-clone-kit and lower with each other skill.

Each of the 283 prompts was judged against the 16 descriptions of version 0.9.0. Each keeps its pick. These prompts are near the change and were judged with care:

| Prompt | Expected | Pick | Reason |
|---|---|---|---|
| build me a booking app for my studio | taskade-build-app | taskade-build-app | No link and no launch word. taskade-build-app quotes "build me an app". taskade-launch-app quotes "build me X and give me the link". |
| I need a client portal | taskade-build-app | taskade-build-app | taskade-build-app quotes "a client portal". The user asks for no link. |
| here is a figma mockup of a client portal, turn it into a live app people can use | taskade-build-app | taskade-build-app | A mockup. taskade-build-app quotes "make this prototype real". This pick has a risk, because the user says "live app". |
| we run our whole hiring process in a google sheet, make it a real app | taskade-build-app | taskade-build-app | A process to plan. taskade-spreadsheet-to-app imports rows, and taskade-build-app no longer names it. |
| my app is done, make it live | taskade-publish-app | taskade-publish-app | The app exists. taskade-launch-app starts from one sentence. This pick has a risk, because taskade-launch-app quotes "make this a live link". |
| start from a ready made kit instead of building from scratch | taskade-clone-kit | taskade-clone-kit | The user asks for a kit and no link. taskade-launch-app copies a kit only as a way to a live link. |
| find a kit that fits my yoga studio, copy it and give me the live link | taskade-launch-app | taskade-launch-app | The user wants the live link. taskade-clone-kit makes a kit that the user names theirs. |
| run a health check on my portal before launch | taskade-check-app | taskade-check-app | A check of an app that exists. |

A second judge, an agent that read only the 16 names and descriptions in another order and saw no expected skill, judged each of the 275 different prompts once. It agreed on 274. The one difference is the risk that the records of versions 0.7.3, 0.7.5 and 0.8.0 name:

| Prompt | Expected | Second pick | Risk |
|---|---|---|---|
| the form on my app stopped sending me the email | taskade-fix-app | taskade-fix-flows | taskade-fix-flows quotes "the email never arrived". The body of taskade-fix-app sends a cause inside an automation to taskade-fix-flows. |

The new prompts of version 0.9.0, with their picks:


| Owner | Prompt | Kind | Expected | Pick |
|---|---|---|---|---|
| taskade | launch a booking app for my studio and send me the link | near miss | taskade-launch-app | taskade-launch-app |
| taskade-launch-app | build me a client portal and give me the link | must | taskade-launch-app | taskade-launch-app |
| taskade-launch-app | make this a live link on my phone | must | taskade-launch-app | taskade-launch-app |
| taskade-launch-app | launch an app for my business | must | taskade-launch-app | taskade-launch-app |
| taskade-launch-app | i need a booking page for my salon live today, just send me the link | must | taskade-launch-app | taskade-launch-app |
| taskade-launch-app | get a lead tracker app online for my team and give me the url | must | taskade-launch-app | taskade-launch-app |
| taskade-launch-app | one line: an intake form app for my law firm. ship it and give me the link | must | taskade-launch-app | taskade-launch-app |
| taskade-launch-app | spin up a live app where my gym members sign up for classes | must | taskade-launch-app | taskade-launch-app |
| taskade-launch-app | launch a simple order tracker for my bakery and tell me where to open it | must | taskade-launch-app | taskade-launch-app |
| taskade-launch-app | i want an app for my cleaning business up and running today, give me the link | must | taskade-launch-app | taskade-launch-app |
| taskade-launch-app | plan a client portal with me step by step before we build anything | near miss | taskade-build-app | taskade-build-app |
| taskade-launch-app | here is a figma mockup of our booking flow, build it for real | near miss | taskade-build-app | taskade-build-app |
| taskade-launch-app | copy the restaurant kit from taskade.com/apps into my workspace and put my colors on it | near miss | taskade-clone-kit | taskade-clone-kit |
| taskade-launch-app | my app is done, publish it with a backup first | near miss | taskade-publish-app | taskade-publish-app |
| taskade-launch-app | my live app shows a blank page after login | near miss | taskade-fix-app | taskade-fix-app |
| taskade-launch-app | deploy my next.js site to vercel and give me the link | near miss | none | none |
| taskade-build-app | build me a client portal and give me the link right away | near miss | taskade-launch-app | taskade-launch-app |
| taskade-clone-kit | find a kit that fits my yoga studio, copy it and give me the live link | near miss | taskade-launch-app | taskade-launch-app |
| taskade-build-app | write the build request for my CRM app, i will start it in taskade myself | must | taskade-build-app | taskade-build-app |
| taskade-build-app | check the build request you wrote before i send it to eve | must | taskade-build-app | taskade-build-app |
| taskade-build-app | launch an app for my dog walking business and send me the live link | near miss | taskade-launch-app | taskade-launch-app |
| taskade-launch-app | write the build request for a client portal, but do not send it yet | near miss | taskade-build-app | taskade-build-app |

## Version 0.9.2

Version 0.9.2 changes no `name` and no `description`. It changes only the bodies of taskade, taskade-fix-flows and taskade-publish-app. The front door lists each job skill in its new section "Route each job", not in "First look at the workspace". The picks of version 0.9.0 hold, and no prompt needs a new judgment.

## Version 0.10.0

Version 0.10.0 adds the skill taskade-api, with 9 prompts that must select it and 5 near misses. It adds one near miss toward the new skill to taskade and one to taskade-repo-to-project. It changes no other `name` and no other `description`.

The new skill writes code that calls the Taskade API. The front door taskade runs the workspace from the chat with the MCP tools. The new description says "Not for a job in a workspace from this chat (use taskade)". A request that asks for code, a script, OAuth for an app or a webhook receiver goes to taskade-api. A request that asks the agent to do the job now goes to taskade or to the job skill.

The check finds no new collision. The nearest pair of the new skill is taskade-report at 0.07 (write, workspace).

Each of the 283 prompts of version 0.9.0 was judged again against the 17 descriptions of version 0.10.0. Each keeps its pick. These prompts are near the change and were judged with care:

| Prompt | Expected | Pick | Reason |
|---|---|---|---|
| give me the code to put my agent on my site | taskade-build-agent | taskade-build-agent | The embed code of a public agent. taskade-build-agent quotes "embed my agent on my website". This pick has a risk, because taskade-api says "Write code". |
| set up taskade in my claude code | taskade | taskade | A connection of the MCP server, not code. The front door says "Connect the Taskade MCP server". |
| hook up taskade to cursor | taskade | taskade | The same reason. |
| sync my github issues to a taskade project | taskade-repo-to-project | taskade-repo-to-project | The agent does the sync now. taskade-repo-to-project quotes "sync my GitHub issues". |
| fix the failing test in my python script | none | none | The script does not call Taskade. |

The new prompts of version 0.10.0, with their picks:

| Owner | Prompt | Kind | Expected | Pick |
|---|---|---|---|---|
| taskade | write a node script that lists my taskade projects with the api | near miss | taskade-api | taskade-api |
| taskade-repo-to-project | write a github action that creates a taskade task for each new issue | near miss | taskade-api | taskade-api |
| taskade-api | write a python script that adds a task to my taskade project every morning | must | taskade-api | taskade-api |
| taskade-api | how do i call the taskade api from my node app | must | taskade-api | taskade-api |
| taskade-api | verify the signature of a taskade webhook in my express server | must | taskade-api | taskade-api |
| taskade-api | add taskade oauth login to my web app so my users can connect their workspace | must | taskade-api | taskade-api |
| taskade-api | my taskade api call returns 401, here is my fetch code | must | taskade-api | taskade-api |
| taskade-api | register a webhook so my server gets taskade task.assigned events | must | taskade-api | taskade-api |
| taskade-api | use the taskade action api to prompt my support agent from our backend | must | taskade-api | taskade-api |
| taskade-api | page through all the tasks of a taskade project with the rest api | must | taskade-api | taskade-api |
| taskade-api | taskade api v1 or v2, which one should my integration use | must | taskade-api | taskade-api |
| taskade-api | add a task to my launch project to call the printer | near miss | taskade | taskade |
| taskade-api | add the taskade mcp server to codex | near miss | taskade | taskade |
| taskade-api | sync my github issues to a taskade project | near miss | taskade-repo-to-project | taskade-repo-to-project |
| taskade-api | my automation with the webhook trigger stopped running, fix it | near miss | taskade-fix-flows | taskade-fix-flows |
| taskade-api | verify the stripe webhook signature in my django app | near miss | none | none |

A second judge, an agent that read only the 17 names and descriptions in another order and saw no expected skill, judged 30 prompts once: the 15 different new prompts and 15 prompts of earlier versions that are near the change. It agreed on each of the 30. It named two risks. "give me the code to put my agent on my site" can also fit taskade-api. "write a github action that creates a taskade task for each new issue" can also fit taskade-repo-to-project, and "write a python script that adds a task to my taskade project every morning" can also fit taskade.
