<img src="docs/readme/banner_en.jpg" width="100%" alt="ai-hide-and-seek — a 3D web game where AI learns to hide and chase. Solo personal project, Dec 2026, built with an AI coding tool (Claude). Share caught from 7% to 84% (same rabbits, 400 games each), four games (AI trained for each one), no server (learning runs in the browser). On the right, rabbits spotted by goblins between walls">

<div align="center">

![JavaScript](https://img.shields.io/badge/JavaScript-learning_code_included-F7DF1E?logo=javascript&logoColor=black) ![C](https://img.shields.io/badge/C-WebAssembly_SIMD-654FF0?logo=webassembly&logoColor=white) ![three.js](https://img.shields.io/badge/three.js-r128-000000?logo=threedotjs&logoColor=white) ![Node.js](https://img.shields.io/badge/Node.js-automated_tests-339933?logo=nodedotjs&logoColor=white) ![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-deployed-222222?logo=github&logoColor=white) ![License](https://img.shields.io/badge/code-MIT-blue)

**Play now → [moriochoradio.github.io/ai-hide-and-seek](https://moriochoradio.github.io/ai-hide-and-seek/)**

[한국어](README.md) | **English**

</div>

> [!IMPORTANT]
> A web game where two goblin AIs and three rabbit AIs learn hide-and-seek in a 3D yard. It is a solo personal project made with an AI coding tool (Claude); what I did and what AI did are listed [below](#work-split-with-ai). The scoring rules and the practice setup were fixed in advance as a frame, so the help the AI got is written down too.

## At a glance

<table>
<tr><th width="130" align="left">Intent</th><td>Make a game where you can watch AI learn, and jump in and play among them</td></tr>
<tr><th align="left">Period · Team</th><td>Dec 30 – 31, 2026 · solo (17 commits before this documentation update, all on Dec 30)</td></tr>
<tr><th align="left">Stack</th><td>JavaScript · C (WebAssembly SIMD) · web workers · three.js r128 · Node.js built-in test runner · GitHub Pages</td></tr>
<tr><th align="left">My role</th><td><b>Picked the game from candidates AI proposed, set the order in which the game modes were added, played as a rabbit and decided to keep the "unseen goblins", public repository and GitHub Pages deployment</b></td></tr>
<tr><th align="left">Key results</th><td>Against the same rabbits, the share the goblins caught rose from <b>7%</b> at game 0 to <b>84%</b> at game 71,639 (400 games per stage)<br>In the fort game, rabbits hidden in a room sealed with boxes rose from <b>4% to 58%</b> (300 games between equal stages, with help during practice)<br>Of 34 automated tests, the <b>17 for rules and networks pass</b> (run on 2026-12-31). The 17 page tests need an install and were not run for this update</td></tr>
</table>

<p align="center">
<a href="#1-why-i-built-it">Why I built it</a> ·
<a href="#2-what-it-does">What it does</a> ·
<a href="#3-how-i-built-it">How I built it</a> ·
<a href="#4-results-and-limits">Results and limits</a> ·
<a href="#5-review">Review</a> ·
<a href="#code-and-running-it">Code and running it</a>
</p>

## 1. Why I built it

We often hear that AI learns, but rarely get to see the learning in progress. I made this to show, as a game, how a newborn AI that bumps into walls comes to chase and hide.

| Problem | Today | This project |
|---|---|---|
| **The&nbsp;learning&nbsp;itself** | If only the finished result is shown, it is hard to tell what changed | Seven stages of AI per game to pick from. You can also raise a newborn AI in your own browser |
| **What&nbsp;it&nbsp;thinks** | The screen alone does not say why the AI moved that way | Click a character to see what it knows, the odds of its next move and the information it used |
| **Trying&nbsp;it** | If it needs an install or an account, people will not casually try it | Just open the link. No server, no login; even the learning runs in the browser |

## 2. What it does

Two goblins count for 5 seconds (7 in the fort game), then win if they catch all three rabbits within 30 seconds. There are four games: hide-and-seek, fort, sound and trick.

<img src="docs/readme/screens_en.jpg" width="100%" alt="Six game pictures. 1 Fort game: a room the rabbits blocked with boxes. 2 Sound game: running footsteps spread as ripples. 3 Trick game: a smoke cloud and a decoy rabbit marked with a yellow ring. 4 Night mode: a goblin in the flashlight. 5 The live page: the flat view in a browser that cannot show 3D, with the game buttons. 6 Mind view: bars for next-move odds and the information used">

<p align="center"><sub>1 – 4 are scenes posed and shot with the game's own 3D drawing code; 5 (the live page, 2026-12-31) and 6 are the flat view of a browser without WebGL. The game's text is in Korean.</sub></p>

| User | What they can do |
|---|---|
| **Someone playing** | Be a rabbit or a goblin against the AI. Pick the opponent's stage, or try night mode (eye level, flashlight only) and the yard of the day, which changes daily |
| **Someone watching** | Watch AI of each stage and read its thoughts in the mind view |
| **Someone raising AI** | Let your own computer teach a newborn AI. Move a wall or change the scoring and it relearns on the spot |

<details>
<summary>Controls</summary>

| | Computer | Phone |
|---|---|---|
| Move | Arrow keys or WASD | Drag the yard toward where you want to go |
| Grab a box (fort game) | Hold Space | "상자 잡기" button |
| Sneak (sound game) | Hold Shift | "살금살금" button |
| Decoy, smoke (trick game) | Q, E | "가짜 토끼" and "연막" buttons |

In night mode, left and right turn, up goes forward and down turns around. While watching, drag the yard to rotate the view and zoom with the wheel or two fingers.
</details>

## 3. How I built it

Each side shares one small neural network (hidden layers 64, 64). It looks at values such as the distance to walls in 16 directions, where an opponent was last seen, where teammates are and the time left, and picks the next move. The two sides play each other and adjust their networks toward higher scores (PPO reinforcement learning), with some games against past opponents. No machine-learning library or outside AI service is used.

```mermaid
flowchart LR
    R[Game and mode order set<br/>picked from candidates] --> S[Rules<br/>walls · sight · sound · boxes]
    S --> O[Observe<br/>distances · last seen · time left]
    O --> N[Network 64, 64<br/>one per side]
    N --> A[Pick a move<br/>8 times a second]
    A --> S
    A --> L[PPO learning<br/>adjust network by score]
    L --> N
    L --> B[Staged AI<br/>seven per game]
    B --> V[Screen<br/>three.js · flat view]
    V --> P[Play and decide · deploy<br/>GitHub Pages]
    classDef mine fill:#FFFFFF,stroke:#C8322B,stroke-width:3px,color:#C8322B
    classDef plain fill:#FFFFFF,stroke:#9AA0A8,stroke-width:1px,color:#2B3038
    class R,P mine
    class S,O,N,A,L,B,V plain
```

<p align="center"><sub>Thick red border = steps I decided and did · gray = parts made with the AI coding tool (Claude)</sub></p>

There is no command such as "block the door" or "walk quietly" in the code. The **scoring, however, is a frame fixed in advance**. Goblins gain a lot for a catch and a little for seeing or getting closer to a rabbit. Rabbits gain for lasting and lose for being seen or caught. Some games got extra help. In the fort game half of the practice games started with boxes near the doors, and in the trick game goblins lose points when fooled by a decoy. The full list is in the [measurement notes](docs/results.md).

### Work split with AI

| | Work |
|---|---|
| **AI&nbsp;coding&nbsp;tools** | Proposed the candidate games and extra modes, rule design, code, AI training, measurement, pictures, docs and this README update. All 17 commits carry a Claude co-author line |
| **Me** | Picked this game from the candidates AI proposed. Took its suggestions for playing in person, mind view, fort, night mode, sound, trick, habit memory and the yard of the day, and set their order. Played as a rabbit and decided to keep the goblins unseen. Created the public repository and deployed it to GitHub Pages |

<table>
<tr><th width="90" align="left">Situation</th><td>After 13 million steps of training in the fort game, rabbits still did not block the doors with boxes.</td></tr>
<tr><th align="left">Action</th><td>Added a brace rule so that one goblin alone cannot push a box a rabbit has set down, started half of the practice games with boxes near the doors, and counted rewards further into the future (commit <code>64cb8fa</code>).</td></tr>
<tr><th align="left">Result</th><td>Measured from the start layout without the practice help, "rabbits hidden in a sealed room" reached <b>58%</b> (game 110,000, 300 games). AI trained for 107,000 games without the practice help reached 11%. Two more training runs with other seeds gave 57% and 42%.</td></tr>
</table>

## 4. Results and limits

| Item | Result |
|---|---|
| Hide-and-seek | Against the same rabbits (game 33,880), the share the goblins caught went from **7% to 84%** (game 0 and game 71,639, 400 games each). About 65% when the last stages face each other |
| Fort&nbsp;game | Rabbits hidden in a sealed room: **4% to 58%** (300 games between equal stages). 0% if the boxes cannot be moved |
| Sound&nbsp;game | Erasing only the sound input of the fully trained goblins drops their catch share from **65% to 40%** (400 games each) |
| Trick&nbsp;game | Share fooled by decoys: 91% at game 1,753, **42%** at game 48,405 (same rabbits, 400 games each). Still fooled four times in ten at the end |
| Habit&nbsp;memory | Time to find a bot that usually hides in the same place: 7.3 s down to 3.9 s (64 bots, 20 games each). The network learns nothing new; it counts and remembers hiding spots |
| Re-check&nbsp;·&nbsp;tests | Re-measuring the four games above (not habit memory) with the packed AI and two seeds gave the same numbers within 3 percentage points. `npm test`: **17 pass** (Node 22, 2026-12-31) |

> [!WARNING]
> **Limits** — This is learning inside scores and practice settings fixed in advance, and retraining from scratch as a check was done only twice for fort and once each for sound and trick. In hide-and-seek there is a stretch between 8,000 and 16,000 games with almost no progress. The scripts behind the fort table and the bot experiments are not in the repository. The browser used for this update has no WebGL, so how smooth the 3D is was not seen, and sound and real phones were not checked either.

## 5. Review

Over one day, December 30, it grew from plain hide-and-seek to fort, night mode, sound and trick. Some games did not produce the behavior we hoped for without help, and the rules and penalties added then are kept in the measurement notes.

**If I did it again**, I would also put the scripts for the fort table and the bot experiments in the repository, so that anyone can produce the same tables.

## Code and running it

| Location | Contents |
|---|---|
| [`src/`](src) | Rules (`sim.js`), networks and learning (`net.js`, `kernel.c`), screen (`render.js`, `flat.js`), controls (`play.js`, `app.js`) and more |
| [`data/`](data) | Pre-trained AI and its scores, seven stages per game |
| [`tools/`](tools) | Training, scoring, WebAssembly build |
| [`tests/`](tests) | 17 rule and network tests, 17 page tests |

```bash
git clone https://github.com/MoriochoRadio/ai-hide-and-seek.git
cd ai-hide-and-seek
start index.html     # Windows. Use open on macOS, xdg-open on Linux
npm test             # 17 rule and network tests. No install needed
npm install && npm run test:page   # 17 page tests. Needs Linux and xvfb
```

The game needs only a browser; nothing to install, build or configure. Records and the AI you raise stay in your own browser.

## More

| Document | Contents |
|---|---|
| [Measurement&nbsp;notes](docs/results.md) | Stage tables per game, the help given, what did not work (in Korean) |
| [Development&nbsp;guide](docs/development.md) | File by file, tests, retraining (in Korean) |
| [Project&nbsp;notes](docs/프로젝트_기록.md) | The entire previous README (in Korean) |

<sub>No external data · 3D drawing by three.js r128 (MIT) · the fonts Jua and IBM Plex Sans KR (OFL) are only loaded from Google Fonts · code [MIT License](LICENSE) · third-party items [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES.md)</sub>
