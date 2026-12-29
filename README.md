# Habit tracker

Cross off habits each day, keep streaks, see weekly charts, pick your own colours.
Next.js on Vercel, with Google sign-in and no database.

## Where habits are stored

Each person's habits are saved in a hidden app folder in **their own Google Drive** (`drive.appdata`).
The app can't see their other files, and nobody else who uses the app can see their habits.

## First-time setup

**1. Vercel.** Import this GitHub repository at vercel.com/new. Note the production address, e.g. `https://your-app.vercel.app`.
Until step 3 is done it shows "Sign-in isn't set up yet".

**2. Google Cloud** (console.cloud.google.com)

1. Create a project and enable the **Google Drive API**.
2. Under **Google Auth Platform**, set the app name, support email and audience **External**. Set the home page to your address and the privacy policy to `https://your-app.vercel.app/privacy`.
3. Under **Data access**, add the scopes `openid`, `email`, `profile` and `https://www.googleapis.com/auth/drive.appdata`.
4. Under **Clients**, create a **Web application** client with these authorised redirect URIs:
   - `https://your-app.vercel.app/api/auth/callback/google`
   - `http://localhost:3000/api/auth/callback/google`
5. Under **Audience**, choose **Publish app**. While it is in "Testing", only listed test users can sign in and they are signed out every 7 days.

**3. Vercel environment variables**, for **Production** only. Then redeploy.

| Name | Value |
|---|---|
| `GOOGLE_CLIENT_ID` | from step 2 |
| `GOOGLE_CLIENT_SECRET` | from step 2 |
| `NEXTAUTH_SECRET` | output of `openssl rand -base64 32` |

Never commit these to the repository.

## Making changes together

1. Create a branch, make the change and open a pull request.
2. GitHub runs the tests, and Vercel builds a preview link to try it. Previews run in **demo mode**: no sign-in, and habits stay in that browser.
3. The other person reviews it. Merging to `main` puts it live.

In GitHub, protect `main` (Settings, Rules) so that changes need a pull request and passing checks.

```sh
npm install
npm run dev        # http://localhost:3000, demo mode unless .env.local has the keys
npm test
npm run typecheck
```

## Versions and rolling back

Mark each release so it is easy to return to:

```sh
git tag -a v1.1.0 -m "Weekly reminders" && git push origin v1.1.0
```

**Undo one change:** open its pull request on GitHub and choose **Revert**.

**Go back to any version** (works on every Vercel plan, and keeps the full history):

```sh
git switch main && git pull && git switch -c restore-v1.0.0
git read-tree -u --reset v1.0.0
git commit -m "Restore v1.0.0"
git push -u origin restore-v1.0.0    # then open a pull request and merge it
```

**In an emergency:** use **Instant Rollback** in the Vercel dashboard. The free plan goes back one deployment, and Pro goes back to any.

Rolling back changes the app, not anyone's habits. To keep that safe, only ever *add optional fields* to the data in `lib/habits.ts`. Never rename or remove them.

## Code map

| Path | What it does |
|---|---|
| `lib/habits.ts` | Data model, and every change that can be made to it |
| `lib/stats.ts` | Streaks and weekly counts |
| `lib/drive.ts` | Reads and writes the person's Google Drive |
| `lib/auth.ts`, `lib/mode.ts` | Google sign-in; live or demo mode |
| `app/api/habits/route.ts` | The one API the page talks to |
| `components/` | The page itself |
