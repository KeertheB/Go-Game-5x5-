 Overview :

* Browser-based 5×5 Go game with Human vs AI gameplay.
* Built using HTML5, CSS3, and vanilla JavaScript (ES6+).
* No installation or build tools required — open `index.html` to play.
* Interactive Go board with hover previews and animated stone placement.
* Mentor-style move commentary to help beginners learn strategy.
* AI opponent using heuristic evaluation and minimax search.
* Includes captures, ko rule, passing, territory scoring, and komi support.
* Split-screen interface with score tracking, move history, and live game analysis.
* Modular project structure separating game logic, AI, mentor system, and UI.
* Fully playable offline in any modern browser.

---

 Detailed Technical Section

 Technologies Used

* HTML5
* CSS3
* Vanilla JavaScript (ES6+)
* Browser DOM APIs
* Optional Google Fonts

 Technologies Not Used

* React / Vue / jQuery
* TypeScript
* npm packages or build tools
* Backend server or database
* Canvas/WebGL

The entire project runs directly in the browser without compilation or installation.

---

 File Structure

 `index.html` : Main layout, setup screen, and game panels
 `styles.css` : Split-screen layout, board styling, 3D stones, animations 
 `game.js`    : Core Go rules and game engine
 `ai.js`      : AI opponent logic
 `mentor.js`  : Educational move commentary
 `app.js`     : UI handling, turns, interactions, and winner display

Scripts load in sequence so shared engine functions can be reused across modules.

---

 Game Engine (`game.js`)

* Uses a 5×5 array to represent the board state.
* Implements:

  * captures
  * liberties
  * suicide prevention
  * ko rule
  * passing system
  * territory scoring
* Uses flood-fill/group detection for connected stones.
* Ends the game after two consecutive passes.
* Applies 2.5 komi compensation for White.

---

 AI System (`ai.js`)

* Evaluates legal moves using heuristics such as:

  * captures
  * liberties
  * territory influence
  * corner control
  * attacks and defense
* Uses minimax search with alpha–beta pruning.
* Searches depth 2–3 on the strongest candidate moves.
* Simulates moves safely using cloned board states.

---

 Mentor System (`mentor.js`)

* Provides educational move commentary after each turn.
* Uses predefined strategic phrases instead of external AI APIs.
* Compares player moves with stronger heuristic alternatives.
* Generates feedback such as:

  * strong move
  * risky play
  * weak defense
  * territorial advantage

---

 Interface (`app.js` + `styles.css`)

* Builds the interactive board directly in the DOM.
* Displays ghost stones on all legal intersections during the player’s turn.
* Handles:

  * human turns
  * AI turns
  * score updates
  * move history
  * winner banner
* Includes:

  * smooth placement animations
  * capture effects
  * 3D-style stones
  * wooden board styling

---

 Project Design Principles

* Game logic is separated from UI logic.
* `game.js` never directly modifies the webpage.
* Single shared game state managed through `app.js`.
* Board cloning prevents AI simulations from affecting live gameplay.
* Modular architecture keeps AI, mentor, engine, and interface independent.

---

 Fonts

* Cormorant Garamond → titles and mentor text
* Source Sans 3 → buttons and interface text

Fonts load from Google Fonts when online, with fallback system fonts available offline.
