# fb-project3

## AI Usage disclaimer:
AI was used to generate simple exposition in the README and also LOREM Ipsum. 

## Content Randomization

Each time the "Start over" button is clicked, a random lorem ipsum paragraph is shown as the text to type. The paragraphs are kept in an array in `script.js`. `loadRandomParagraph()` leaves out the paragraph already on screen, so you always get a different one. It then picks one of the rest at random and puts it in the `#origin-text p` element. The typing check reads the paragraph from the page each time it runs, so it always compares against the text being shown.

```js
// Lorem ipsum source text, split into sections. One is picked at random each reset.
const LOREM_PARAGRAPHS = [
    "Lorem ipsum...",
    "Duis aute...",
    "Sed ut...",
    "Nemo enim...",
    "Ut enim...",
    "At vero...",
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

### How the local storage works:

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
