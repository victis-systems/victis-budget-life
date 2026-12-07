# Building Budget Life for Android

The Android app lives in `android-app/`. It wraps the web app (`index.html` in the repo root) with [Capacitor](https://capacitorjs.com) 8. The web app itself is not changed: each build copies it into the Android project.

| | |
| --- | --- |
| App ID (package name) | `systems.victis.budgetlife` (permanent once the app is on Play) |
| Target and compile SDK | Android 16 (API 36) |
| Minimum Android version | 7.0 (API 24) |
| Permissions | Internet only, to send a bug report the person writes |

## What you need

- Node.js 22 or newer
- JDK 21
- Android Studio, or the Android SDK command-line tools with API 36 installed

## Build a debug APK

```
cd android-app
npm ci
npm run sync
cd android
./gradlew assembleDebug
```

On Windows, type `gradlew.bat` instead of `./gradlew` (here and below).

The APK is at `android-app/android/app/build/outputs/apk/debug/app-debug.apk`. Install it with `adb install -r app-debug.apk`, or open `android-app/android` in Android Studio and press Run.

Run `npm run sync` again whenever `index.html` changes, so the app gets the new version.

GitHub also checks every pull request (the "Android debug build" check). It builds a debug APK and an unsigned release bundle, checks the app asks for no permissions beyond internet (listed in `android-app/allowed-permissions.txt`; internet is only for Report a bug), then opens the APK on an emulator to check the page loads and that Back sends the app to the background. The APK, a screenshot and the log are attached to that run under Artifacts.

## Store screenshots

`.github/workflows/store-screenshots.yml` opens the debug app on a phone-size emulator (1080x1920), loads the made-up sample data from `store/screenshot-plan.cjs`, takes each shot listed there and commits the PNGs to `store/screenshots/` on the same branch. It runs when the latest commit changes that plan or the scripts in `.github/scripts/store-screenshots.*`, or by hand from the Actions tab. A commit that only swaps PNGs doesn't start a run, so a shot you put back by hand stays. GitHub lists the checks for the bot's own commit as waiting for approval; they can be ignored. Nothing in `store/` ships in the app.

## F-Droid listing

F-Droid reads the app's listing from `fastlane/metadata/android/en-US/`: `title.txt`, `short_description.txt`, `full_description.txt`, `changelogs/<versionCode>.txt`, and `images/` (the 512x512 icon, the 1024x500 feature graphic and `phoneScreenshots/`). The text matches the Google Play listing. The screenshots there are copies of `store/screenshots/`, so copy them over again when those change. Each new release needs a `changelogs/<versionCode>.txt` and a git tag such as `v1.0.1`, because F-Droid builds from the tag. Nothing in `fastlane/` ships in the app.

F-Droid builds only from readable source. The app's own code is the `<script type="text/x-victis-app">` block in `index.html`, kept as readable JavaScript: edit it there, and don't squeeze it back onto one line.

## Device checks

`.github/workflows/device-checks.yml` installs the debug app on an emulator with the same made-up sample data and prints its findings to the job log: tap targets smaller than 48dp and buttons TalkBack has no name for, the layout at 200% font size, whether data survives rotating the phone and switching dark mode, whether unsaved typing survives Android closing the app in the background, and whether data survives installing over the existing install. It runs when those checks or `android-app/web-extra/` change, or by hand from the Actions tab. It commits nothing.

## Build a signed release for Google Play

Signing is yours to do, on your own PC. Never commit the keystore or its passwords: `*.jks`, `*.keystore` and `keystore.properties` are already ignored by git, and the keystore is best kept outside the repo folder altogether.

Use Play App Signing (Play's default for new apps): Google holds the real app signing key, and the key you make here is only the upload key. It proves an upload came from you, and Google can reset it if it's ever lost or leaked. The same upload key can sign all three Life apps.

1. Make the upload key once, in a folder outside the repo:
   ```
   keytool -genkeypair -v -keystore victis-upload.jks -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10000
   ```
   Use one password for both the keystore and the key. A PKCS12 keystore only keeps one, so a different key password won't work.
2. In the same folder, make `keystore.properties` with these four lines:
   ```
   storeFile=victis-upload.jks
   storePassword=...
   keyAlias=upload
   keyPassword=...
   ```
   `storeFile` can be a full path or a name next to `keystore.properties`. On Windows, write a full path with forward slashes, for example `C:/Users/you/Keys/victis-upload.jks`.
3. Tell the build where it is by setting `VICTIS_KEYSTORE_PROPERTIES` to the full path of that `keystore.properties`. (Or put `keystore.properties` in `android-app/android/`, which git ignores.) The build stops with a plain message if the file, a line in it, or the keystore is missing.
4. Build the bundle: run `npm ci` and `npm run sync` in `android-app`, then `./gradlew bundleRelease` (Windows: `gradlew.bat bundleRelease`) in `android-app/android`. Check it with `jarsigner -verify -verbose -certs app/build/outputs/bundle/release/app-release.aab`: it should say "jar verified" and show your key's name, not "Android Debug".
5. Upload `android-app/android/app/build/outputs/bundle/release/app-release.aab` to the Play Console.

Back up `victis-upload.jks` and `keystore.properties` together, somewhere off the PC (an encrypted USB stick, for example). Losing them isn't fatal with Play App Signing, but resetting the upload key takes a request to Google and a few days.

If no keystore settings are found, `bundleRelease` still builds, but unsigned, and Gradle prints a warning. Play won't take an unsigned bundle.

Before each new upload, raise `versionCode` (by 1) and `versionName` in `android-app/android/app/build.gradle`. Play rejects a bundle whose `versionCode` it has already seen.

GitHub's "Android debug build" check also signs the release bundle with a throwaway key it makes and deletes on the spot, and checks the signature, so a break in the signing setup shows up there before you build. It never sees your key.

## How the Android app differs from the website

- **The internet permission is optional and is only ever used to send a bug report you write. Nothing else in the app goes online, and your data stays on your phone.** Report a bug sends your words, the app version and the Android version to the Victis bug intake (bugs.victis.systems), only when you tap Send. The page loads nothing from outside: backups are a JSON file and the bills export is a CSV file, both made on the phone. If `index.html` ever loads a library from cdnjs, `npm run sync` stops and says so.
- **Saving files.** Backups and exports open Android's "Save to" screen, so people choose where the file goes. Importing a backup uses Android's file picker.
- **Links** (videos, the donation page) open in the phone's browser.
- **Data** is kept in the app's private storage on the phone. Google cloud backup is turned off for the app, so nothing leaves the phone. A direct phone-to-phone transfer when setting up a new phone still carries it over. Data from the website does not move into the app on its own: use the app's backup export and import.
- **Back button.** It first asks the page's own `window.budgetLifeBack()` to close the top sheet or screen. If nothing is open, it goes back if there is somewhere to go back to, and otherwise sends the app to the background.
- **Unsaved typing.** Android may close the app while it is in the background. Whatever the person had typed and not saved yet is kept on the phone when the app goes to the background and put back into the same box when the app opens again (password and PIN boxes excepted; a draft is dropped after six hours).
- **TalkBack.** Buttons that show only a symbol (the gear, the bin, a cross, a plus, the microphone) get a spoken name such as "Settings", "Delete", "Close", "Add" or "Voice entry". Proper labels in `index.html` would be better; this covers the gap.
- The website's service worker (`sw.js`) is not used in the app.

## For the Play Console

- **Data safety:** the app collects no data on its own. The internet permission is optional and is only ever used to send a bug report you write. Nothing else in the app goes online, and your data stays on your phone. Report a bug sends your words, the app version and the Android version to the Victis bug intake (bugs.victis.systems), only when you tap Send. The report holds no name, email or device ID.
- **Permissions:** internet (`INTERNET`), only for Report a bug. (An APK tool lists `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, which is AndroidX's internal check that only this app can hold; it gives no access to anything.)
- **Ads:** none.
- **Target API:** 36, which meets Play's current requirement.

## Don't change these later

- The app ID.
- `server.hostname` (`localhost`) and `server.androidScheme` (`https`) in `android-app/capacitor.config.json`. The app's saved data belongs to that address, so changing either one makes existing data look gone.

## Files

- `android-app/capacitor.config.json`: app ID, name and Capacitor settings.
- `android-app/scripts/copy-web.mjs`: copies the web app into `android-app/www/` and adds `web-extra/victis-android.js`.
- `android-app/web-extra/victis-android.js`: the small Android-only script described above.
- `.github/workflows/device-checks.yml` and `.github/scripts/device-checks.*`: the device checks above.
- `android-app/android/`: the Android Studio project. The approved icons are in `app/src/main/res/`.
- `.github/workflows/android-debug.yml`: the debug build check.
- `.github/workflows/store-screenshots.yml` and `store/screenshot-plan.cjs`: the Play Store screenshots.
