# fb-project3

## Content Randomization

Each time the "Start over" button is clicked, a random lorem ipsum paragraph is shown as the text to type. The paragraphs are kept in an array in `script.js`. `loadRandomParagraph()` leaves out the paragraph already on screen, so you always get a different one. It then picks one of the rest at random and puts it in the `#origin-text p` element. The typing check reads the paragraph from the page each time it runs, so it always compares against the text being shown.

```js
// Lorem ipsum source text, split into sections. One is picked at random each reset.
const LOREM_PARAGRAPHS = [
    "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
    "Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.",
    "Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo.",
    "Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit, sed quia consequuntur magni dolores eos qui ratione voluptatem sequi nesciunt. Neque porro quisquam est, qui dolorem ipsum quia dolor sit amet.",
    "Ut enim ad minima veniam, quis nostrum exercitationem ullam corporis suscipit laboriosam, nisi ut aliquid ex ea commodi consequatur. Quis autem vel eum iure reprehenderit qui in ea voluptate velit esse quam nihil molestiae consequatur.",
    "At vero eos et accusamus et iusto odio dignissimos ducimus qui blanditiis praesentium voluptatum deleniti atque corrupti quos dolores et quas molestias excepturi sint occaecati cupiditate non provident.",
];

// Pick a random paragraph, never the one currently on screen, and put it on the page.
function loadRandomParagraph() {
    const current = getOriginText();
    const choices = LOREM_PARAGRAPHS.filter((paragraph) => paragraph !== current);
    const index = Math.floor(Math.random() * choices.length);
    originElement.textContent = choices[index];
}

// Inside reset(): swap in a new random paragraph to type.
loadRandomParagraph();
```

## Data Persistence: Top Three Fastest Scores (localStorage)

The page shows a **Top 3 Fastest** list under the timer. The list is saved with the browser's `localStorage` API, so it is still there after a refresh or after closing and reopening the browser.

### What localStorage is

`localStorage` is a small key/value store that the browser keeps separately for each site. It has three methods that matter here:

| Method | What it does |
|---|---|
| `localStorage.setItem(key, value)` | Saves `value` under `key`, replacing anything already there. |
| `localStorage.getItem(key)` | Returns the saved value, or `null` if nothing is saved under `key`. |
| `localStorage.removeItem(key)` | Deletes the saved value. |

Values are always stored as **strings**. To store a list of scores, the array is turned into text with `JSON.stringify()` before saving and back into an array with `JSON.parse()` after loading.

### How the scores are stored

All scores are kept under one key, `typingTest.topScores`, as a JSON array of up to three objects:

```json
[
  { "time": 41230, "wpm": 52, "errors": 3 },
  { "time": 47810, "wpm": 45, "errors": 1 },
  { "time": 55020, "wpm": 39, "errors": 6 }
]
```

| Field | Meaning |
|---|---|
| `time` | How long the run took, in milliseconds. The list is sorted by this, smallest (fastest) first. |
| `wpm` | Words per minute for the run: `(characters / 5) / (seconds / 60)`. |
| `errors` | How many mismatching characters were typed during the run. |

Time is saved as a plain number of milliseconds instead of the `MM:SS:hh` text, so scores can be sorted by subtracting one time from another. It is turned into `MM:SS:hh` only when shown on the page.

### When a score is saved

1. The user types the paragraph and the text box matches it exactly.
2. `spellCheck()` stops the clock and calls `runTimer()` one last time to get the exact final time.
3. `saveScore()` loads the saved list, adds the new run, sorts by time, keeps the fastest three, and saves them again.
4. `renderScores()` redraws the list on the page.

A run is only scored if the timer was started by a keystroke in the text box. Pasting the whole paragraph with the mouse never starts the timer, so it can't post a time.

On page load, `renderScores(loadScores())` shows any scores from earlier visits. "Start over" does **not** clear the scores. Only the current run is reset.

### Handling problems

- **Nothing saved yet:** `getItem` returns `null`, which `loadScores()` treats as an empty list, and the page shows "No scores yet."
- **Damaged or hand-edited data:** if `JSON.parse` fails or the value isn't an array, `loadScores()` returns an empty list instead of crashing. Entries without a numeric `time` are dropped.
- **Storage blocked or full** (for example in some private-browsing modes): `setItem` throws an error, which is caught. The scores still show for the current visit but won't survive a refresh.

### The code

```js
const SCORES_KEY = "typingTest.topScores";
const MAX_SCORES = 3;

// Read the saved scores. Always returns an array.
function loadScores() {
    try {
        const saved = JSON.parse(localStorage.getItem(SCORES_KEY));
        if (!Array.isArray(saved)) return [];
        return saved.filter((score) => score && typeof score.time === "number");
    } catch (err) {
        return [];
    }
}

// Add a finished run, keep only the three fastest, save them, and return that list.
function saveScore(newScore) {
    const scores = loadScores();
    scores.push(newScore);
    scores.sort((a, b) => a.time - b.time); // fastest first

    const topScores = scores.slice(0, MAX_SCORES);

    try {
        localStorage.setItem(SCORES_KEY, JSON.stringify(topScores));
    } catch (err) {
        // Storage is full or blocked: scores show for this visit only.
    }

    return topScores;
}

// Show the scores in the #top-scores list on the page.
function renderScores(scores) {
    scoresList.innerHTML = "";

    if (scores.length === 0) {
        const empty = document.createElement("li");
        empty.textContent = "No scores yet. Finish a test to set one.";
        scoresList.appendChild(empty);
        return;
    }

    scores.forEach((score) => {
        const item = document.createElement("li");
        item.textContent =
            formatTime(score.time) + " - " + score.wpm + " WPM, " + score.errors + " errors";
        scoresList.appendChild(item);
    });
}
```

Inside `spellCheck()`, when the text matches exactly:

```js
if (timerRunning) {
    const finalMs = runTimer(); // one last update so the final time and WPM are exact
    const scores = saveScore({
        time: finalMs,
        wpm: calculateWpm(textEntered.length, finalMs),
        errors: errorCount,
    });
    renderScores(scores);
}
```

And at the end of the script, to show saved scores when the page opens:

```js
renderScores(loadScores());
```

### Supporting changes

To share code between the live timer and the score list, two small helpers were split out of existing functions:

- `formatTime(ms)` turns milliseconds into `MM:SS:hh`. `runTimer()` uses it for the clock, and `renderScores()` uses it for each saved time. `runTimer()` now also returns the elapsed milliseconds, so the final time can be saved.
- `calculateWpm(characters, ms)` holds the WPM formula. `updateWpm()` uses it for the live display, and `spellCheck()` uses it for the saved score.

### Clearing the scores

To wipe the saved scores, open the browser's developer console on the page and run:

```js
localStorage.removeItem("typingTest.topScores");
```

Then refresh the page.
