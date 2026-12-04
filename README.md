# Expression Mirror

A visitor starts the camera, faces the mirror and tries different facial expressions. The exhibit draws a box around one face and displays a visible-expression label. Once the label settles, the number underneath is the model's smoothed pattern-match score. It is not a probability that the visitor feels that emotion. The visitor screen uses plain English.

## Install on a kiosk

Use a webcam and a recent installed Chromium, Firefox, Chrome or Edge browser. A browser is the rendering engine for every edition. The native launchers include the complete website and both models and start a dedicated browser profile in kiosk mode. The launchers bind only to 127.0.0.1:47653. The camera is requested after the visitor taps Start mirror. Grant camera permission on the kiosk and run a dry session before opening. The gallery may disconnect the network once the software and a browser are installed.

- **Ubuntu/Debian x86-64** — run `sudo apt install ./ExpressionMirror-1.0.1-linux-x86_64.deb`, then `expression-mirror`. For automatic launch at login, add `/usr/bin/expression-mirror` to the kiosk user's Startup Applications.
- **Fedora x86-64** — run `sudo dnf install ./ExpressionMirror-1.0.1-linux-x86_64.rpm`, then launch Expression Mirror from the Education menu.
- **Linux AppImage** — run `chmod +x ExpressionMirror-1.0.1-linux-x86_64.AppImage` followed by `./ExpressionMirror-1.0.1-linux-x86_64.AppImage`. If FUSE mounting is unavailable, use `./ExpressionMirror-1.0.1-linux-x86_64.AppImage --appimage-extract-and-run`.
- **Windows 11 x64** — double-click the unsigned portable EXE. The launcher finds the usual Edge, Firefox, Chromium and Chrome installations. Allow camera access for desktop apps in Windows privacy settings and for the local page when prompted. Put a shortcut to the EXE in the gallery account's Startup folder for launch at sign-in.
- **Offline browser ZIP** — extract all files and open index.html locally, including on macOS in Firefox or Chrome. If local file permissions are restricted by browser policy, use the loopback-server command in START-HERE.txt.
- To choose a specific installed browser, set `MIRROR_BROWSER` to its executable path. On Linux use a normal graphical login. Staff may close the kiosk browser with Alt+F4. End session only switches off the camera and returns to the welcome screen.

## Operation and interpretation

A session ends after 90 seconds, after 15 seconds without a detected face, on End session, or when the tab is hidden. End session stops all media tracks. The app takes no audio, uses no analytics and writes no visitor images or scores to disk. Models, fonts supplied by the OS and processing are local. It uses the CPU backend, so timing depends on the kiosk computer.

The seven model classes are neutral, happy, sad, angry, surprised, fearful and disgusted. The visitor display describes the expression (for example, Smiling). The system asks visitors to take turns when it detects multiple faces. It withholds a label when scores are mixed. Two consistent classifications, a smoothed top score of at least 0.45, and a gap of at least 0.12 to the runner-up are required. Changes in position and missed detections reset smoothing. The box tracks location without creating identity embeddings.

The same detector, thresholds and model apply to every visitor. The system does not infer or record ethnicity, nationality, age, identity or gender. Equal detection or classification accuracy across Indian, Chinese, Western or other populations has not been established. People also express feelings differently. Use soft, even front lighting, place the lens near visitors' eye level and try the installed exhibit with willing participants across varied appearances, glasses and heights. Distinguish a missed face from an incorrect expression label during commissioning.

## Source and release

All inference assets ship in web/vendor/. The application needs no model download, API key, npm packages or Python runtime to play. Runtime and model sources, revisions and licence notices are listed in web/licenses/SOURCES.txt. The operator may verify the vendored assets with `sha256sum -c MODEL-SHA256SUMS.txt`. Optional `python3 tools/fetch-models.py` reconstructs those files from the pinned upstream commit. No training images are distributed.

On Ubuntu, install git and the GitHub CLI and unpack the source ZIP. From the ExpressionMirror folder run:

```bash
sudo apt-get install -y git gh
bash tools/publish.sh
```

The script creates the public repository asrivastava-curatorial-ws/expression-mirror, commits the source, pushes main and v1.0.1, watches GitHub Actions and prints release download URLs. It uses the signed-in GitHub account. If an existing remote branch has unrelated history, git stops the push. The script never force-pushes. To make a later release, edit VERSION, commit the intended changes and run the script from the same clone. Use new semantic version tags.

GitHub Actions builds x64 DEB, RPM, AppImage, Windows portable EXE, browser ZIP and source ZIP. Linux checks package metadata and the model served by the extracted AppImage. A Windows runner starts the EXE in server mode and checks the embedded page before publication. Tagged runs publish the files and SHA256SUMS.txt. Manual runs produce downloadable workflow artifacts.

For a local build on Ubuntu x86-64, install Go 1.23 or later, Python 3, curl, tar and squashfs-tools. Run `bash tools/build-release.sh`. Checksummed packaging tools download on the first build. Results are written to dist/. To build with a locally unpacked Go toolchain, set GO_BIN to the absolute path of its go binary.

Version 1.0.1 aligns the face using a 68-point landmark model before scoring expressions. Ambiguous results display the two closest patterns. Desktop launches preconfigure camera access only for the local exhibit in its dedicated browser profile. Visitors still tap Start mirror. Browser ZIPs follow ordinary browser permission settings. System or administrator camera restrictions still apply.
