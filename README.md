# gentro

Turn your Hevy workouts into two things:

1. **What did you actually lift?** Your total weight in Honda Civics, golden retrievers, bananas, and more.
2. **Gym Personality card.** A trading card title based on your real training traits, with a reroll button.

## Requirements

- Node.js 18 or newer
- A Hevy account (for real data) or Demo Mode (no account needed)

## Setup

```bash
npm install
```

Create a Hevy OAuth app and .env values:

1. Go to [Hevy Developers](https://developers.hevy.com/apps) and create an OAuth app.
2. Add the redirect URI for this app. For local use, use `http://localhost:3000/api/auth/callback`.
3. Enable the `read-workout` scope. The app needs it to read workouts.
4. Copy the client ID and client secret into `.env`.

   ```env
   HEVY_CLIENT_ID=your_client_id
   HEVY_CLIENT_SECRET=your_client_secret
   HEVY_REDIRECT_URI=http://localhost:3000/api/auth/callback
   ```

New Hevy OAuth apps can connect up to 10 accounts before Hevy reviews the app. The `HEVY_REDIRECT_URI` value must match a redirect URI in the Hevy app exactly. For a hosted copy, set it to the public callback URL, for example `https://your-app.example/api/auth/callback`, and add that URL in Hevy too. Do not commit `.env`.

## Run

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000).

The server always uses port `3000` (`const PORT = 3000` in `server.js`). It ignores a `PORT` environment variable. If your host assigns a port through `PORT`, edit `server.js` and set `HEVY_REDIRECT_URI` to match the public URL.

- Click **Try Demo Mode** to load fake sample workouts. No account is needed.
- Click **Connect with Hevy** to sign in through Hevy OAuth. The app then loads your recent workouts.

## Demo Mode

Demo Mode uses `src/demoWorkouts.js`, a small set of fake Hevy-style workouts spread across October, November, and December 2026. It runs the same calculator as real data, so the Monthly and Per-Exercise month filters have more than one month to show. It never calls Hevy and never needs `.env`.

## Hevy OAuth

- Authorize URL: `https://hevy.com/oauth/authorize`
- Token URL: `https://hevy.com/api/token`
- Workouts URL: `https://api.hevyapp.com/v1/workouts?page=1&pageSize=10`

Login and token exchange run only on the server. The browser never receives the client secret or access tokens. Sessions and tokens stay in server memory, so a restart signs you out. There is no token refresh flow yet. If the session expires, click **Connect with Hevy** again. Only the first page of 10 workouts is used for stats.

## What the app shows

- **Gym Personality card**: rarity badge, milestone badge when earned, and a strict three-word title built from the top exercise, top muscle group, and a lighthearted training-habit word. The subtitle cites the real sets, muscle share, and habit numbers. Reroll Title cycles through all real titles before repeating.
- **Overall tab**: weight comparisons with a "Show all" toggle.
- **Monthly tab**: totals per month. Workouts with no valid start date show as `Unknown`.
- **Per-Exercise tab**: All Time and This Month filters. "This Month" means the newest valid month in the loaded data. Expand a row for total volume, top weight, sets, reps, a month-by-month breakdown, and its comparers.

## Project layout

```
server.js             Express server and API routes
src/calculator.js     Workout stats, comparers, nickname pool
src/hevyAuth.js       Hevy OAuth, session handling, stats route (server only)
src/demoWorkouts.js   Fake sample workouts for Demo Mode
public/index.html     Page structure
public/app.js         Frontend rendering and interactions
public/styles.css     Dark high-contrast styles
```

## Safety notes

- `HEVY_CLIENT_SECRET` and access tokens stay on the server.
- `.env` is ignored by git. Never commit it.
- Demo data is fake.
- Only `express` and `dotenv` are installed.
