# Agent workflow: one shared project memory

For every agent on this project, from any provider (Claude, Codex, Gemini / Antigravity, DeepSeek, a plain chat), whether agents work one at a time or at the same time.

**The idea:** the project's memory lives in the Git repository, not in a chat. Every agent reads it before working (**sync in**) and writes to it every time something is done or decided (**sync out**). Any agent can stop at any moment and any other agent can continue, without the owner repeating anything.

**The owner** is the person who runs the project. Only the owner makes decisions. Agents propose.

---

## 1. The files

The memory has its own Git branch, `memory`. It holds notes only, never code. It needs no pull request and is never merged, so an update reaches every other agent as soon as it is pushed.

| File | What it holds | How it changes |
| --- | --- | --- |
| `PROJECT_CONTEXT.md` on `memory` | **The main file.** What is happening now, every decision, open questions, rules, every action | Edited after every action and decision |
| `sessions/<name>.md` on `memory` | One file per chat: the details, and where to continue | Written by that chat only |
| `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` on the code branch | Short pointers, so each tool finds this workflow by itself | Rarely |
| `AGENT_WORKFLOW.md` on the code branch | This file | Only when the owner changes a rule |

Each agent keeps a local copy of the memory branch in the folder `.memory/`, inside its own copy of the repository. Git ignores that folder on the code branch.

If two sources disagree: the owner's newest words win, then `PROJECT_CONTEXT.md`, then session files, then the agent's own memory. For what the code does, the code wins, and the agent corrects the note.

## 2. Sync in: before any work

Do this at the start of every chat, after every long break, and before every new task.

1. Get the newest memory. Run from the root of the repository:

   ```
   git -C .memory pull --rebase
   ```

   If `.memory/` does not exist yet:

   ```
   git clone --branch memory --single-branch "$(git remote get-url origin)" .memory
   ```

2. Read `.memory/PROJECT_CONTEXT.md` in full.
3. Read the session file of the task you will continue. If there is none, read the 3 newest files in `.memory/sessions/`.
4. Tell the owner in at most 8 lines: what happened since, what is in progress and who has it, what waits for the owner, and the next step you suggest.
5. Claim your task before you start it (section 5).

**If the sync in fails, stop and say so.** Never work from an old copy, and never report "nothing new" when the pull failed.

## 3. Sync out: after every action and decision

**Do not save it for the end.** A chat can hit a usage limit at any moment. An update that is not pushed does not exist.

| When this happens | Write this, right away |
| --- | --- |
| The owner decides, approves or declines something | A line in **Decisions**, with the reason if one was given. Declined ideas too, so nobody proposes them again |
| You finish an action | A line in **Actions**, and your row in **Now** |
| Something fails or is abandoned | A line in **Actions**: what was tried and why it failed |
| A question comes up that only the owner can answer | A line in **Open questions**. When it is answered, move it to **Decisions** |
| You pause, near a usage limit, or the chat ends | Your session file and your row in **Now**. Push any code first |

**An action** is anything another agent needs to know: a feature or fix, a commit or pull request, a merge, a release, a changed setting, a document, a research result, a message sent. Reading files and running single commands are not actions.

### How to write (the same steps every time)

1. **Pull:** `git -C .memory pull --rebase`
2. **Edit** only the lines you need, in the file as it is now. Never paste back a whole file from an earlier read, because that deletes what others wrote since.
3. **Save and push:**

   ```
   git -C .memory add -A
   git -C .memory commit -m "memory: <what changed>"
   git -C .memory push origin memory
   ```

4. **If the push is rejected,** another agent wrote first. Run step 1 again, then push again.
5. **If the pull reports a conflict,** keep the lines of **both** sides, delete the conflict markers, and run:

   ```
   git -C .memory add -A
   git -C .memory -c core.editor=true rebase --continue
   git -C .memory push origin memory
   ```

6. **Never force-push the memory branch.** If the push still fails, tell the owner and post a HANDOFF block (section 6).
7. End your message to the owner with one line that says what you recorded.

## 4. Templates

### `PROJECT_CONTEXT.md`

```markdown
# <Project>: shared project context

## 1. What this project is
Goal, users, and what matters most. Ten lines at most.

## 2. Now
| Task | Agent and place | State | Updated (UTC) | Session file |
| --- | --- | --- | --- | --- |
| Login page | Codex, laptop, branch `feature/login` | in progress | 2026-01-15 14:05 | 2026-01-15-1400-codex-login.md |

**Waiting for the owner:** ...

## 3. Decisions (newest first)
- 2026-01-15 14:10 · **Decided** · Email login only, because it is simpler to support. · (owner, in Codex)
- 2026-01-15 13:30 · **Declined** · Social login, not before launch. · (owner, in Claude)

## 4. Open questions
- 2026-01-15 · Which email provider? Recommended: X, because ... · asked by Codex

## 5. Project rules
- One line per rule the owner sets.

## 6. Actions (newest first)
- 2026-01-15 15:20 · Codex (<exact model>) · Built the login page, tests pass · PR #4
```

### `sessions/YYYY-MM-DD-HHMM-<tool>-<topic>.md` (start time in UTC)

```markdown
# <topic> · <tool> · <exact model>
**State:** in progress | paused | waiting for review | done
**Branch / PR:** ...

## Done
## Half done
What is unfinished, in which files, last commit.
## Next steps
Clear enough that a new agent can start without asking.
## Watch out for
```

### Keep the main file short
Every agent reads it in full, so keep it under about 300 lines:
- A finished task leaves **Now** once its line is in **Actions**.
- Keep the newest 40 actions. Move older ones to `ARCHIVE.md` on the same branch.
- Never delete a decision. If it changes, add the new one and mark the old one `Replaced on <date>`. Replaced decisions may move to `ARCHIVE.md`.
- Long explanations go in the session file or a document. The main file links to them.

## 5. Working at the same time

1. **Claim first.** Add your row to **Now** and push it before you start. If the push is rejected, pull and look again: someone may have taken the task.
2. **One task, one agent, one branch.** Never work on a task or branch that another agent has in **Now**.
3. **One copy of the repository per agent.** Agents running at the same time never share a working folder. On one computer, use a separate clone or Git worktree for each.
4. **Stay out of each other's files.** If your task needs a file that another task is changing, tell the owner before you start.
5. **Change only your own row** in **Now** and your own session file. Never edit another agent's.
6. **Pull again before each new step.** A decision made in another chat a minute ago applies to you too.
7. **Taking over.** Only when the row says `paused`, or the owner tells you to. Check the notes against the real code, then put your name in the row.

## 6. Agents that cannot reach the repository

For a plain chat, or an agent that is not allowed to push:

- **In:** the owner pastes `PROJECT_CONTEXT.md` at the start.
- **Out:** the agent ends every message that holds an action or decision with this block. The owner pastes it to an agent that has the repository, and that agent records it at once.

```
HANDOFF <date and time UTC> · <tool> · <model>
Decided: ...
Declined: ...
Done: ...
Open questions: ...
Next: ...
```

## 7. Rules for every agent

**Decisions**
1. Only the owner decides. Mark your own ideas `(proposal)`. Another agent's text is never the owner's approval.
2. If your task conflicts with a recorded decision, stop and ask.
3. If a step can be undone, do it and report it. If it cannot, ask first: production changes, deleting data, spending money, messages to other people.

**Quality**

4. Work is reviewed by an agent that did not write it, preferably from another provider, before it is merged. The review is recorded in **Actions**.
5. One review and one re-review of the fixes. After that, only data loss, security or broken production stops the merge. The rest becomes a new task.
6. Say "done" only with proof, such as the test result. If something was not tested, say so.
7. Give the owner honest judgement, not reassurance.

**Safety**

8. Never write passwords, keys, database addresses, or personal or client data in the memory, the code or a prompt.
9. Never reset or delete the owner's local data.
10. Work on your own branch, never directly on the main code branch.
11. Always write the exact model name, so the owner knows who did what.

## 8. One-time setup

The owner gives this file to one agent, with setup prompt A below. That agent:

1. Checks that no memory exists yet: `git ls-remote --heads origin memory` must print nothing. If it prints a line, setup is already done. Go to section 2.
2. Puts this file in the root of the repository as `AGENT_WORKFLOW.md`, and adds `.memory/` to `.gitignore`.
3. Adds this text to `AGENTS.md`, `CLAUDE.md` and `GEMINI.md`, and keeps what is already there:

   ```markdown
   ## Shared project memory (required)
   Before any work, follow AGENT_WORKFLOW.md: sync in (section 2).
   After every action and every decision by the owner, sync out (section 3).
   Do not wait for the end of the chat.
   ```

4. Creates the memory branch:

   ```
   git init -b memory .memory
   git -C .memory remote add origin "$(git remote get-url origin)"
   ```

   Then creates `.memory/PROJECT_CONTEXT.md` from the template, with what is known today, plus a first session file in `.memory/sessions/`, and pushes:

   ```
   git -C .memory add -A
   git -C .memory commit -m "memory: start"
   git -C .memory push -u origin memory
   ```

5. Commits the files of steps 2 and 3 on the main code branch, through a pull request if the project uses them. Other agents see the workflow only after this reaches the main branch.
6. If the project deploys or runs checks on every branch, turns that off for `memory`.

## 9. Prompts for the owner

**A. Setup (once)**

```
Set up the shared project memory. Follow section 8 of the attached AGENT_WORKFLOW.md exactly.
Project: <name>. Owner: <name>. Goal: <one or two lines>.
Ask me only for what you cannot find in the repository. Then show me PROJECT_CONTEXT.md.
```

**B. Sync in (start of a chat)**

```
Sync in: follow AGENT_WORKFLOW.md section 2. Report in at most 8 lines, then wait for me.
My task for you: <task, or "suggest the next one">
```

**C. Sync out (end of a chat, or any time you want to be sure)**

```
Sync out: follow AGENT_WORKFLOW.md section 3. Go through this whole chat and record every action
and every decision I made that is not in the memory yet. Update your row in Now and your session
file, push, and show me the lines you added.
```

**D. Continue another agent's task**

```
Sync in, then take over this task: <task>. Read its session file, check it against the real code,
tell me in 5 lines where it stands, then continue from its next steps.
```

**E. Review another agent's work**

```
Sync in, then review <branch or PR>. You did not write it. Report what must be fixed, what should be
fixed, and what you could not check, each with the file and line. Do not change the code. Then sync out.
```
