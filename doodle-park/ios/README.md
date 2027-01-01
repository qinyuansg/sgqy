# The iPhone app

The same game as in the browser, inside a small Swift app. Everything is in the app: no network, no accounts, no other company's code. iPhone and iPad with iOS 16.4 or newer.

What the app adds to the page:

- the progress is kept in a file of the app (it is part of the phone's backup and goes when the app is deleted);
- voices are also heard with the switch at the side on silent;
- a call, the control centre or another app in front of the game pauses the ride, and the sound comes back by itself;
- a soft tick under the finger for a star, a stronger one for a bump;
- the first swipe over an edge of the screen stays in the game, only a second one leaves it;
- the screen stays bright until three minutes after the last touch.

| File | What it does |
| --- | --- |
| `DoodlePark/` | the app: one web view, the files of the game, the progress |
| `phone.js` | the only place where the page and the app talk to each other |
| `copy-game.sh` | build phase: copies the game into the app |
| `DoodleParkUITests/`, `check.sh` | plays the app with real touches in a simulator |
| `Probe.swift`, `probe.js` | tells the tests what is on the screen; only in test builds |
| `crash.py` | says in a few lines why a program ended, when one did |
| `inspect.sh` | looks at an archive before it goes to Apple |
| `testflight.sh` | signs an archive and sends it to TestFlight |
| `pack.py` | packs all that Xcode needs into one zip |

## On your iPhone with TestFlight

Needed once: a membership in the [Apple Developer Program](https://developer.apple.com/programs/enroll/).

### With a Mac

1. Install Xcode 26 or newer from the App Store, with its iOS component (Xcode asks at the first start; later: Xcode > Settings > Components > Get). Xcode > Settings > Accounts: add your Apple Account.
2. Open `DoodlePark.xcodeproj`. Click the blue DoodlePark at the top left, then the target DoodlePark > Signing & Capabilities, and choose your Team. If Xcode says that the bundle identifier is taken, change its last word.
3. Connect the iPhone by cable, choose it at the top and press ▶. The iPhone asks for Settings > Privacy & Security > Developer Mode. This registers the phone; a new account [cannot archive without one](https://developer.apple.com/forums/thread/842473).
4. Choose "Any iOS Device (arm64)" at the top, then Product > Archive.
5. In the window that opens: Distribute App > "TestFlight Internal Only" > Distribute. If Apple does not know the app yet, Xcode asks for its name and makes the entry.
6. [App Store Connect](https://appstoreconnect.apple.com/apps) > the app > TestFlight > the + next to Internal Testing: make a group, switch on automatic distribution, invite yourself.
7. On the iPhone: install TestFlight from the App Store, accept the invitation, install.

For every later build repeat steps 4 and 5. If Apple says that the build number was used before, raise it in General > Identity > Build.

### Without a Mac

`.github/workflows/doodle-park-testflight.yml` signs the app on a Mac of GitHub and sends it. Before the first run:

1. [Identifiers](https://developer.apple.com/account/resources/identifiers/list) > + > App IDs > App: register the bundle ID `com.huahuaxingla.doodlepark`, or one of your own.
2. [App Store Connect](https://appstoreconnect.apple.com/apps) > + > New App, with that bundle ID.
3. Users and Access > Integrations > App Store Connect API > Team Keys > +: a key with the role Admin. The `.p8` file can be downloaded once only.
4. In the GitHub repository, Settings > Secrets and variables > Actions. Secrets: `APPSTORE_KEY_P8` (the whole text of the file), `APPSTORE_KEY_ID`, `APPSTORE_ISSUER_ID`. Variables: `APPLE_TEAM_ID`, and `DOODLE_BUNDLE_ID` if you chose your own.
5. Push a tag `doodle-ios-1`, or Actions > Doodle Park TestFlight > Run workflow once the file is on the default branch. Then steps 6 and 7 from above.

Keys never belong into the repository or into a chat.

## A family's own voices

A folder `ios/family`, which git ignores, makes a private version: `family/voice/*.mp3` with the same file names as `assets/voice` (every one of them), and `family/name.txt` with the name of the little painter. A public repository is the wrong place for it, and so is a build made by one.

## Tests

`sh ios/check.sh "iPhone 17 Pro Max" <new folder>` on a Mac, or Product > Test in Xcode. `.github/workflows/doodle-park-ios.yml` does the same on GitHub for every push. Simulators say nothing about frame rate, heat, vibration, the silent switch or the feel of a real thumb.
