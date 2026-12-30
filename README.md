# Game Night: party games through one link

Five games for 3 to 30 people. Everyone plays in their phone browser (Android or iPhone). Nothing to install, no sign-up.

| Game | Players | What it is |
| --- | --- | --- |
| The Last Lantern | 6 to 30 | Like Mafia, but everyone has a power and the dead still get a vote |
| Bomb Swap | 6 to 30 | Two rooms, two teams, hostages swapped every round |
| Imposter | 3 to 30 | Everyone knows the secret word except the imposters |
| Clue Grid | 4 to 30 | Two teams race to find their words from one-word clues |
| Mafia | 4 to 30 | The classic |

## With or without a god

By default the app is the moderator and everyone plays. To have a person run the game, the host picks a player under "God" in the lobby. The god sits out, sees every role and choice, starts the timers, calls the votes, and learns what happened before anyone else's phone shows it. If the god leaves, the app takes over.

## Try it on your computer

1. Install Node.js 18 or newer from https://nodejs.org.
2. Open a terminal in this folder and run `node server.js`.
3. Open http://localhost:3000. Phones on the same Wi-Fi can use the other address it prints.

## Put it online

Any host that runs Node.js works. On Render:

1. Create a GitHub repository and upload everything in this folder.
2. At https://render.com choose New, then Web Service, and pick the repository.
3. Leave Build Command as `npm install`, set Start Command to `node server.js`, and choose an instance type.
4. Open the public address Render gives you, create a room and share the room link.

Run only one instance: rooms are kept in that server's memory. Restarting or redeploying ends any game in progress.

## Change things

- Words for Imposter and Clue Grid: `words.js`.
- Role names, rules and the guides behind the question mark: the top of each game's file, such as `mafia.js`. The god's guide is in `server.js`.
- Characters: `faces.js`. Each is one `add(...)` line.
- Colours: the first lines of `style.css`.
- A new game: add a file like the others and list it at the top of `server.js`. Add its icon to `icons.js`.

Icons are from https://game-icons.net, licensed CC BY 3.0. Keep that credit on the start screen. The fonts, Lilita One and Nunito, use the SIL Open Font License.
