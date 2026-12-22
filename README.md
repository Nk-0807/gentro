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

Create a `.env` file in the project folder with your Hevy OAuth values:

```env
HEVY_CLIENT_ID=your_client_id
HEVY_CLIENT_SECRET=your_client_secret
HEVY_REDIRECT_URI=http://localhost:3000/api/auth/callback
```

The redirect URI must match the callback URL registered with Hevy. You can get OAuth credentials from Hevy. Do not commit `.env`.

## Run

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000).

- Click **Try Demo Mode** to load fake sample workouts. No account is needed.
- Click **Connect with Hevy** to sign in through Hevy OAuth. The app then loads your recent workouts.

## Demo Mode

Demo Mode uses `src/demoWorkouts.js`, a small set of fake Hevy-style workouts. It runs the same calculator as real data. It never calls Hevy and never needs `.env`.

## Hevy OAuth

- Authorize URL: `https://hevy.com/oauth/authorize`
- Token URL: `https://hevy.com/api/token`
- Workouts URL: `https://api.hevyapp.com/v1/workouts?page=1&pageSize=10`

Login and token exchange run only on the server. The browser never receives the client secret or access tokens. Sessions and tokens stay in server memory, so a restart signs you out. There is no token refresh flow yet. If the session expires, click **Connect with Hevy** again. Only the first page of 10 workouts is used for stats.

## What the app shows

- **Gym Personality card**: rarity badge, milestone badge when earned, nickname, subtitle, and a Reroll Title button. Rerolls use a pool built from your actual workout traits.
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
