# Budget Life

Budget Life is an Android-only app from Victis. It is completely free, has no tracking of any kind, and keeps all data on the device.

It is built from Victis Life's code and shows only the Budget tab (`window.VICTIS_LIFE_TAB=17` in `index.html`). Code that only Life's other tabs used has been removed, so the file holds just what this tab needs.

## Rules

- **Android only.** Do not add iOS, desktop, or other platform targets.
- **Web version.** The same files are also hosted at https://budget-life.victis.systems/ so Derek can open and install the app from his phone's browser: "I use the apps through website of PWA." `wrangler.toml`, `scripts/build-site.mjs` and `.github/workflows/deploy-web.yml` put it live from main. It's the same app, not another platform target, and hosting it adds no network call to the app.
- **No analytics, ads SDKs, or tracking libraries** without the owner's explicit approval.
- **All data stays on the device.** Do not add accounts, cloud sync, remote storage, or any feature that sends user data off the device.
- **Secrets never go in the repo.** That includes signing keystores (`.jks`, `.keystore`), key passwords, `local.properties`, `.env` files, and API keys. Check staged files before every commit.
- **Built for F-Droid.** Every Victis app follows the F-Droid standard in `.github/fdroid/F-DROID.md` (master copy in the victis-systems repo). The "F-Droid check" on every pull request enforces it: keep it green.

## Existing network calls

None. Backups are a plain JSON file and the bills export is a CSV file, both made on the phone, so Budget Life loads no libraries from `cdnjs.cloudflare.com` and contacts no outside service. Do not add a network call without the owner's explicit approval.

## Removed code

Firebase sign-in, cloud sync, cloud account delete, Remote Config, the coach's Firebase server call, and the mailing-list signup were removed from `index.html`. Do not add them back. Some coach labels and settings remain, but nothing calls a coach server.
