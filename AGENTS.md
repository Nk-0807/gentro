# Project: gentro

## Goal
A fun web app called **gentro** that connects to a user's Hevy account via OAuth and turns their workouts into:
1. A "What Did You Actually Lift?" comparison (Honda Civics, golden retrievers, bananas).
2. A funny "Gym Personality" trading card (Leg Day Evader, Bicep Enthusiast, etc.).

## Hevy API Details
- Base URL: `https://api.hevyapp.com`
- Auth Header: `Authorization: Bearer ACCESS_TOKEN`
- Endpoints:
  - `GET /v1/workouts?page=1&pageSize=10`
  - `GET /v1/workouts/count`
  - `GET /v1/user/info`
- Demo Mode: Always support a "Try Demo Mode" button with fake sample workout JSON.

## Strict Safety Rules
- Never expose `HEVY_CLIENT_SECRET` or access tokens in frontend code.
- Only install `express` and `dotenv` unless I explicitly approve another package.
- Never read, print, or modify files outside this folder (`gentro`).
- Show your plan before editing files.
