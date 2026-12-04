const testWrapper = document.querySelector(".test-wrapper");
const testArea = document.querySelector("#test-area");
const originElement = document.querySelector("#origin-text p");
const resetButton = document.querySelector("#reset");
const theTimer = document.querySelector(".timer");
const wpmDisplay = document.querySelector("#wpm .metric-value");
const errorDisplay = document.querySelector("#errors .metric-value");
const scoresList = document.querySelector("#top-scores");

// Border colours for each state of the test.
const BORDER_COLORS = {
    idle: "grey",
    typing: "#429EEA",   // blue: everything typed so far matches
    error: "#E95D0F",    // orange/red: a typo has been made
    complete: "#429890", // green: the text matches exactly
};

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


// Timer state:
let timerInterval = null; // ID returned by setInterval; null when the timer isn't running
let timerRunning = false;
let startTime = 0;        // Timestamp (ms) when the timer started

// Performance state:
let errorCount = 0;       // Mismatching characters typed this session
let previousLength = 0;   // Length of the text box contents at the last check


// Add leading zero to numbers 9 or below (purely for aesthetics):
function leadingZero(time) {
    return time <= 9 ? "0" + time : String(time);
}


// Turn a number of milliseconds into the clock format MM:SS:hh.
// Used by the live timer and by the saved high scores.
function formatTime(ms) {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    const hundredths = Math.floor((ms % 1000) / 10);

    return leadingZero(minutes) + ":" + leadingZero(seconds) + ":" + leadingZero(hundredths);
}


// Run a standard minute/second/hundredths timer.
// Returns the elapsed time in ms so the finished run can be scored.
function runTimer() {
    // Work from the real elapsed time rather than counting ticks,
    // because setInterval isn't guaranteed to fire exactly every 10ms.
    const elapsedMs = Date.now() - startTime;

    theTimer.innerHTML = formatTime(elapsedMs);
    updateWpm(elapsedMs);

    return elapsedMs;
}


// Words per minute: (Total Characters / 5) / (Total Seconds / 60), rounded.
function calculateWpm(characters, elapsedMs) {
    const totalSeconds = elapsedMs / 1000;
    if (totalSeconds <= 0) return 0; // avoid dividing by zero on the very first tick

    return Math.round((characters / 5) / (totalSeconds / 60));
}


function updateWpm(elapsedMs) {
    wpmDisplay.textContent = calculateWpm(testArea.value.length, elapsedMs);
}


// Count every newly typed character that doesn't match the paragraph at that position.
// Only text being added is checked, so deleting a typo with Backspace isn't an error.
function countErrors(textEntered, originText) {
    for (let i = previousLength; i < textEntered.length; i++) {
        if (textEntered[i] !== originText[i]) errorCount++;
    }
    previousLength = textEntered.length;
    errorDisplay.textContent = errorCount;
}


// Read the text to match from the page each time it's needed, rather than once at
// load, so the paragraph can be swapped out (e.g. randomised on reset) at any point.
// textContent gives the plain text, so characters like "&" aren't seen as "&amp;".
function getOriginText() {
    return originElement.textContent.trim();
}


// Match the text entered with the provided text on the page:
function spellCheck() {
    const textEntered = testArea.value;
    const originText = getOriginText();
    const originTextMatch = originText.substring(0, textEntered.length);

    countErrors(textEntered, originText);

    if (textEntered === originText) {
        // Finished: stop the clock. timerRunning stays true on purpose so further
        // keystrokes can't start a new run until "Start over" is clicked.
        clearInterval(timerInterval);

        // Only runs started by a keystroke get scored (timerRunning is set by the
        // first keystroke), so pasting the whole text with the mouse can't post a time.
        if (timerRunning) {
            const finalMs = runTimer(); // one last update so the final time and WPM are exact
            const scores = saveScore({
                time: finalMs,
                wpm: calculateWpm(textEntered.length, finalMs),
                errors: errorCount,
            });
            renderScores(scores);
        }

        timerInterval = null;
        testWrapper.style.borderColor = BORDER_COLORS.complete;
        testArea.readOnly = true;
    } else if (textEntered === originTextMatch) {
        // Correct so far (an empty box counts as correct so far).
        testWrapper.style.borderColor = textEntered.length ? BORDER_COLORS.typing : BORDER_COLORS.idle;
    } else {
        testWrapper.style.borderColor = BORDER_COLORS.error;
    }
}


/* ----------------------------------------------------------------------------
 * Top three fastest scores, saved with the localStorage API
 * ----------------------------------------------------------------------------
 * localStorage is a small key/value store the browser keeps for this site.
 * Whatever is saved there is still there after a refresh or after closing the
 * browser, which is what lets the high scores persist.
 *
 * localStorage can only store strings. So the scores are kept as one array of
 * objects, turned into text with JSON.stringify() when saving and turned back
 * into an array with JSON.parse() when loading. Everything lives under one key:
 *
 *   "typingTest.topScores" -> '[{"time":41230,"wpm":52,"errors":3}, ...]'
 *
 * Each score object holds:
 *   time   - how long the run took, in milliseconds (what "fastest" sorts by)
 *   wpm    - words per minute for that run
 *   errors - how many mismatching characters were typed during that run
 * ------------------------------------------------------------------------- */
const SCORES_KEY = "typingTest.topScores";
const MAX_SCORES = 3;


// Read the saved scores. Always returns an array, even if nothing has been saved
// yet, the saved text is damaged, or the browser blocks storage (some private modes).
function loadScores() {
    try {
        const saved = JSON.parse(localStorage.getItem(SCORES_KEY)); // getItem gives null if the key is missing
        if (!Array.isArray(saved)) return [];

        // Drop anything that isn't a valid score, in case the stored data was edited by hand.
        return saved.filter((score) => score && typeof score.time === "number");
    } catch (err) {
        return [];
    }
}


// Add a finished run, keep only the three fastest, save them, and return that list.
function saveScore(newScore) {
    const scores = loadScores();
    scores.push(newScore);
    scores.sort((a, b) => a.time - b.time); // fastest (smallest time) first

    const topScores = scores.slice(0, MAX_SCORES);

    try {
        localStorage.setItem(SCORES_KEY, JSON.stringify(topScores));
    } catch (err) {
        // Storage is full or blocked. The scores still show for this visit,
        // they just won't survive a refresh.
    }

    return topScores;
}


// Show the scores in the #top-scores list on the page.
function renderScores(scores) {
    scoresList.innerHTML = ""; // clear the old list before rebuilding it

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


// Keys that don't type anything into the text box, so they shouldn't start the clock.
// Tab and Escape matter most: pressing them inside the box moves focus *out* of it.
const NON_TYPING_KEYS = ["Tab", "Escape", "Shift", "Control", "Alt", "Meta", "CapsLock"];


// Start the timer (only on the first keystroke typed inside the text box):
function startTimer(e) {
    // Only count keystrokes aimed at the text box while it has focus.
    if (e.target !== testArea || document.activeElement !== testArea) return;

    // Ignore keys that don't type into the box.
    if (NON_TYPING_KEYS.includes(e.key)) return;

    // Don't restart a timer that's already running (repeat presses / held keys).
    if (timerRunning) return;

    timerRunning = true;
    startTime = Date.now();
    timerInterval = setInterval(runTimer, 10);
}


// Reset everything:
function reset() {
    // Stop the running interval so it can't keep updating the display.
    clearInterval(timerInterval);
    timerInterval = null;

    // Clear the timer state so the next keystroke starts a fresh run.
    timerRunning = false;
    startTime = 0;

    // Reset the display, the text area and any visual state changes.
    theTimer.innerHTML = "00:00:00";
    testArea.value = "";
    testArea.readOnly = false;
    testWrapper.style.borderColor = BORDER_COLORS.idle;

    // Clear the performance metrics.
    errorCount = 0;
    previousLength = 0;
    wpmDisplay.textContent = "0";
    errorDisplay.textContent = "0";

    // Swap in a new random paragraph to type.
    loadRandomParagraph();

    // Put the cursor back in the text area so the user can go again straight away.
    testArea.focus();
}


// Event listeners for keyboard input and the reset button:
testArea.addEventListener("keydown", startTimer);
testArea.addEventListener("input", spellCheck);
resetButton.addEventListener("click", reset);


// Show any scores saved from earlier visits as soon as the page loads.
renderScores(loadScores());
