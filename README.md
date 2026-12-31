# Habit tracker

Cross off habits each day, keep streaks, see weekly charts, pick your own colours. Next.js on Vercel, with usernames and passwords, and a Postgres database.

## Who can see what

Each person can only reach their own habits. Whoever can open the Vercel project or its database could technically see everyone's habits, so tell the people you invite. Passwords and recovery codes are stored only as hashes.

## First-time setup

1. **Import.** Import this GitHub repository at [vercel.com/new](https://vercel.com/new). Until step 4 is done it shows "Sign-in isn't set up yet".
2. **Database.** In the Vercel project, open **Storage**, create a **Neon** Postgres database on the free plan, and connect it to the project for **Production**. Vercel adds `DATABASE_URL` itself. The app creates its own tables.
3. **Invite code.** Under **Settings > Environment Variables**, add `INVITE_CODE` for **Production**: a long random phrase that new people must enter to join. Don't commit it to this repository, which is public.
4. **Redeploy**, create your own account, then share the address and the invite code with family and friends.

Changing `INVITE_CODE` and redeploying stops new sign-ups with the old one. Existing accounts keep working.

## Forgotten passwords

Everyone gets a recovery code when they join, and can use it under **Forgot password**. If someone has lost both, first make sure it's really them. Then put the live `DATABASE_URL` in `.env.local` and run:

```sh
npm run recovery-code -- their-username
```

Give them the new code privately, and take the live `DATABASE_URL` out of `.env.local` again.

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
| `lib/db.ts`, `lib/schema.ts` | Database connection and tables |
| `lib/auth.ts`, `lib/mode.ts` | Accounts, passwords and sessions; live or demo mode |
| `app/api/habits/route.ts` | Reads and saves habits |
| `app/api/export/route.ts`, `lib/csv.ts` | The spreadsheet file people can download of their own data |
| `app/api/account/route.ts` | Joining, signing in and out, passwords, deleting an account |
| `components/` | The page itself |
