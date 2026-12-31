# Habit tracker

Cross off habits each day, keep streaks, see weekly charts, pick your own colours. Next.js on Vercel, with usernames and passwords, and a Postgres database.

## Who can see what

Each person can only reach their own habits. Whoever can open the Vercel project or its database could technically see everyone's habits, so tell the people you invite. Passwords and recovery codes are stored only as hashes.

## First-time setup

1. **Import.** Import this GitHub repository at [vercel.com/new](https://vercel.com/new). Until step 5 is done it shows "Sign-in isn't set up yet".
2. **Database.** In the Vercel project, open **Storage**, create a **Neon** Postgres database on the free plan, and connect it to the project for **Production**. Vercel adds `DATABASE_URL` itself. The app creates its own tables.
3. **Invite code.** Under **Settings > Environment Variables**, add `INVITE_CODE` for **Production**: a long random phrase that new people must enter to join. Don't commit it to this repository, which is public.
4. **Backups.** Follow [Backups](#backups) below.
5. **Redeploy**, create your own account, then share the address and the invite code with family and friends.

Changing `INVITE_CODE` and redeploying stops new sign-ups with the old one. Existing accounts keep working.

## Forgotten passwords

Everyone gets a recovery code when they join, and can use it under **Forgot password**. If someone has lost both, first make sure it's really them. Then put the live `DATABASE_URL` in `.env.local` and run:

```sh
npm run recovery-code -- their-username
```

Give them the new code privately, and take the live `DATABASE_URL` out of `.env.local` again.

## Backups

The app backs up every account, habit, category and crossed-off day at about 03:00 UTC each day. Each backup is read back and checked, then kept for 30 days. The 7 newest are always kept.

Neon's free plan is only a short safety net: it can rewind the last 6 hours and holds 1 manual snapshot. Check [Neon's current limits](https://neon.com/docs/postgres/backup-restore/backups), as they may change.

**Backups contain everyone's habits and scrambled passwords.** They live in a private Vercel Blob store. Never add one to this repository, which is public, and delete any copy you download once you've finished with it.

### Turn backups on

1. In the Vercel project, open **Storage**, create a **Blob** store, set its access to **Private**, and connect it to this project for **Production**. A store can't be changed from public to private later.
2. Under **Environment Variables**, add `CRON_SECRET` for **Production**: a random password of at least 16 letters and numbers. Only Vercel uses it, so you don't need to remember it.
3. Redeploy.
4. Open **Observability > Schedules > daily-backup** and click **Run Schedule**. A file should appear in the Blob store's `backups` folder.

Look at that folder about once a month and check that the newest file is from today or yesterday. If not, the schedule's execution history shows what failed.

### Restore a backup

A restore always goes into a **new, empty database**. The script refuses to touch one that already has accounts in it, so the live data can't be overwritten.

For something that went wrong in the last 6 hours, try Neon's own **Backup & Restore** page first.

1. In Vercel, open the Blob store and download the newest good file from `backups`.
2. Create a new Neon database, but don't connect it to the project yet. Copy its connection string.
3. On your computer, in a copy of this repository, put the string in `.env.local` as `RESTORE_DATABASE_URL`, then run:

```sh
npm install
npm run restore -- path/to/backup.json
```

4. It should say "everything matches". If it says "Not restored", nothing was changed.
5. To go live with it, disconnect the old database from the Vercel project, connect the new one for **Production**, and redeploy. Keep the old database until you're sure.
6. Delete the downloaded file and remove the string from `.env.local`.

Everyone signs in again with their usual password. Anything crossed off after the backup was made is lost.

**Practise this twice a year** by doing steps 1 to 4 and 6, then deleting the practice database.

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
| `app/manifest.ts`, `app/icon.svg` | The name and icon on a phone's home screen. The PNG icons are drawn from `icon.svg` |
| `components/HomeScreen.tsx` | Helps people on a phone add the app to their home screen |
| `components/Reorder.tsx` | Moving habits and categories up and down |
| `components/FillInDialog.tsx` | Filling in the two weeks before someone joined |
| `components/useAutoUpdate.ts` | Loads the newest version when someone comes back to the app |
| `components/PauseDialog.tsx` | Pausing a habit. The streak rules are in `lib/stats.ts` |
| `lib/stats.ts` | Streaks and weekly counts |
| `lib/medicines.ts` | Spots habit habit and category names that look like medication, for the note before they're saved |
| `lib/milestones.ts` | The streak milestones, their messages, and when to show them |
| `lib/db.ts`, `lib/schema.ts`, `lib/tables.mjs` | Database connection and tables |
| `lib/backup.ts`, `lib/backup-file.mjs`, `app/api/backup/route.ts` | The daily backup |
| `vercel.json` | When the backup runs |
| `scripts/restore.mjs` | Restores a backup into an empty database |
| `lib/auth.ts`, `lib/mode.ts` | Accounts, passwords and sessions; live or demo mode |
| `app/api/habits/route.ts` | Reads and saves habits |
| `app/api/export/route.ts`, `lib/csv.ts` | The spreadsheet file people can download of their own data |
| `app/api/account/route.ts` | Joining, signing in and out, passwords, deleting an account |
| `components/` | The page itself |
