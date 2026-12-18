# Glasshouse Community Catalog

Community screen savers, custom launchers, No Signal screens, and add-ons for [Glasshouse](https://github.com/rorygallagher2024/glasshouse).

Third-party add-ons in this catalog are created and maintained by their authors, not by Glasshouse. Each listing shows its author, licence, version, and source repository, and every downloadable package is verified by SHA-256 at install time.

## Submitting your repository

Contributors keep their add-on in their own GitHub repository with tagged releases and register it here via a pull request adding an entry to `registry.json`. You can test an unlisted repository on your TV first using **Install from a GitHub link or .zip URL** under **Community screen savers** or **Home -> Custom -> Community launchers**.

### Screen saver requirements

See [Writing a screen saver](https://rorygallagher2024.github.io/glasshouse/development/WRITING-SCREENSAVERS/) and [Screen saver design principles](https://rorygallagher2024.github.io/glasshouse/development/SCREENSAVER-DESIGN/) for the full guide.

- Keep all files at the root of the archive (or inside one top-level folder) with a valid `saver.json` (`"manifest": 1`, `"name"`, `"description"`, `"version"`, `"author"`, `"license"`).
- QML screen savers must use `QtQuick 2.4` and `Eos.Window 0.1` so they run cleanly on webOS 4 through 10 (max 200 files, 5 MB total, no symlinks).
- A preview picture is required: `preview.png` in an in-repo package's folder, or an `https://` `previewUrl` in the registry entry. Glasshouse shows it on the screen saver's card. Use 16:9, at least 640×360; a 1920×1080 capture of the TV is ideal.
- No server-side Node code is executed. Community screen savers cannot declare `"stats"`, `"art"`, or `"news"` in `uses` (those carry dashboard credentials).

### Custom launcher requirements

See [Writing a launcher](https://rorygallagher2024.github.io/glasshouse/development/WRITING-LAUNCHERS/) for the `window.Glasshouse` API and webOS compatibility notes.

- Package your web app as a `.zip` (with `index.html` at root or inside one wrapper directory; max 5,000 files, 50 MB download / 100 MB unpacked) or an `.ipk` containing a web app.
- Pure HTML/JS/CSS only; avoid native services or binaries.

Under **Home → Home customisation → Launcher settings**, switch **Live TV** and **IPTV** on or off independently in Prism 3D, Solstice and Meridian. Meridian also lets you hide the **Glasshouse logo** while keeping the date, weather and clock. Each launcher remembers its own choices. All switches start on.

Prism 3D, Solstice and Meridian show **IPTV** beside **Live TV** when Glasshouse provides an IPTV lineup. Open **IPTV Guide** or select a playable channel in lineup order. Glasshouse handles playback and asks for the PIN on locked channels. Older Glasshouse versions skip the tab.

<details>
<summary>IPTV in the three launchers</summary>

![Meridian showing the IPTV guide and channel list](docs/meridian-iptv.jpg)
![Prism 3D with an IPTV channel selected](docs/prism-3d-iptv.jpg)
![Solstice with an IPTV channel selected](docs/solstice-iptv.jpg)
![Meridian with the Glasshouse logo and Live TV hidden, leaving IPTV available](docs/meridian-settings.jpg)

</details>

Prism 3D and Solstice support **Launcher wallpaper** under **Home → Home customisation** on versions of Glasshouse with that setting. Choose a picture or solid colour for each launcher. **Restore original** brings back its bundled artwork.

![Solstice with Prism 3D’s wallpaper on an LG OLED65B8SLC](docs/solstice-wallpaper.jpg)

To offer this setting in a launcher, add `"wallpaper": "background.jpg"` to the root `launcher.json` and use that bundled JPEG as the background. Glasshouse serves the chosen picture at the same path. See [Writing a launcher](https://rorygallagher2024.github.io/glasshouse/development/WRITING-LAUNCHERS/#wallpaper).

#### Meridian

[Meridian](packages/launchers/meridian) turns a globe of Earth at night as you move through the list. The marker lands on one of 22 cities. The cities follow the selection and use no location data. The globe stops at rest. TVs without WebGL show a still view over Paris.

Use up and down to move through a list and left and right to switch between Apps, Inputs, Live TV and Home. Set the wheel direction to **Vertical** to scroll through items or **Horizontal** to change sections. Press OK to open an item or hold OK on an adjustable light for its controls. Back closes the controls or returns to the first item.

Meridian uses white by default. On versions of Glasshouse with launcher accent support, choose another shade under **Home → Home customisation → Colours**. Very dark accents appear lighter on text and focus rings.

![Meridian with the optional ice blue accent showing the Apps list and Paris on an LG OLED65B8SLC](packages/launchers/meridian/preview.png)

The bundled globe uses recoloured [NASA Earth Observatory Black Marble imagery from 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/). The cloud patterns are illustrative.

#### Prism 3D

[Prism 3D](packages/launchers/prism-3d) arranges apps, inputs, live TV channels and Home Assistant devices in a curved WebGL gallery. Live TV appears when the TV has tuned channels. Press OK to tune to the selected station. Use left and right to move along the gallery and up and down to change rows. The Magic Remote wheel follows the direction selected on the Home tab with launcher kit 4. With the pointer, click a side tile to centre it, then click the centre tile to open it.

![Prism 3D showing live TV channels on an LG OLED65B8SLC](docs/prism-tv.jpg)

In Home, press OK to toggle a light or switch, read a sensor, view a camera or adjust a thermostat with a single target temperature. Hold OK on a light and use up and down to switch between brightness, colour temperature and colour where available. The palette offers ten colours and up to six white presets from 2200 K to 6500 K, depending on the light. Select a white preset and switch to Colour temperature to fine-tune it in 100 K steps. Use left and right or the wheel to change the value. OK applies the changes and Back cancels them.

![Prism 3D light controls on an LG OLED65B8SLC with an example lamp](docs/prism-light.jpg)

![Prism 3D colour picker with Warm white (2700 K) selected for an example lamp on an LG OLED65B8SLC](docs/prism-colour.jpg)

#### Solstice

[Solstice](packages/launchers/solstice) renders just the dock in WebGL 1 and falls back to a 2D canvas. Left and right move between tiles. Up and down switch between Apps, Inputs, Live TV and Home Assistant, remembering the last tile in each. OK opens the selection. Back returns to the first tile. The wheel follows the direction set on the Home tab with launcher kit 4. Earlier kits use horizontal browser wheel events when available.

In the Home row, press OK to toggle a light or switch, view a sensor, open a camera or adjust a thermostat with a single target temperature. Hold OK on a light and use up and down to switch between brightness, colour temperature and colour where available. The palette offers ten colours and up to six white presets from 2200 K to 6500 K, depending on the light. Select a white preset and switch to Colour temperature to fine-tune it in 100 K steps. Use left and right or the wheel to change a value, then OK to apply or Back to cancel.

![Solstice light controls on an LG OLED65B8SLC with an example lamp](docs/solstice-light.jpg)

![Solstice colour picker with Neutral white (4000 K) selected for an example lamp on an LG OLED65B8SLC](docs/solstice-colour.jpg)

To compare scrolling on a TV, hide the pointer and use the same app and input lists for both launchers. Send 160 wheel notches at 65 ms intervals, reversing every four notches horizontally or every two vertically. In a test copy, sample browser animation callbacks from the first notch until 300 ms after the last. Count gaps over 33.4 ms. A callback measures the browser's opportunity to draw a frame, not what reached the panel.

### No Signal screen requirements

See [Writing a No Signal screen](https://rorygallagher2024.github.io/glasshouse/development/WRITING-NOSIGNAL/) for the QML API (`hidesLg`, `headingText`, relative assets) and packaging rules.

- Keep all files at the root of the archive (or inside one top-level folder) with a valid `nosignal.json` (`"manifest": 1`, `"name"`, `"description"`, `"version"`, `"author"`, `"license"`).
- Use `import QtQuick 2.4` (max 200 files, 5 MB total, no symlinks).
- A preview picture is required, as for screen savers: `preview.png` in an in-repo package's folder, or an `https://` `previewUrl`. Glasshouse shows it on the screen's card on the Inputs tab.

### Add-on requirements

See [Writing an add-on](https://rorygallagher2024.github.io/glasshouse/development/WRITING-ADDONS/) for `addon.json`, the add-on API, and how to try an add-on on a TV with `tvwebctl install-addon`. Add-ons are listed in this catalog only, after a review of their source, and cannot be installed from a link.

- Package the add-on as one `.ipk` (max 30 MB download / 100 MB unpacked) attached to a tagged release. It cannot be kept in this repository, so the entry has no `path`.
- The `.ipk` holds exactly one web app. The package and the app are both named `com.tvweb.addon.<id>`, where `<id>` is the entry's `id`.
- The app's `appinfo.json` names an `icon`. webOS installs an app without one but never lists or opens it.
- An `addon.json` beside `appinfo.json` gives the add-on API level as a whole number in `"api"`. Glasshouse serves level 1, so `"api": 1` for now.
- No background services, no native code (no ELF file anywhere in the package), and no links.
- The entry needs a `sourceUrl` pointing at the tagged source, which is what is reviewed. It is not taken from `repo` as it is for other kinds.
- `requires` is optional and can hold:
  - `"glasshouse"`: the oldest Glasshouse version it works with, as a string such as `"1.2.0"`;
  - `"api"`: its add-on API level, which must match `addon.json`;
  - `"webos"`: the oldest webOS version, as a whole number.

```json
{
  "kind": "addon",
  "id": "glance",
  "repo": "yourname/glasshouse-glance",
  "tag": "v1.0.0",
  "downloadUrl": "https://github.com/yourname/glasshouse-glance/releases/download/v1.0.0/com.tvweb.addon.glance_1.0.0_all.ipk",
  "sha256": "<64-hex-sha256-of-ipk>",
  "sourceUrl": "https://github.com/yourname/glasshouse-glance/tree/v1.0.0",
  "author": "Your Name",
  "license": "MIT",
  "version": "1.0.0",
  "name": { "en": "TV at a Glance" },
  "description": { "en": "The TV's name, input, volume and uptime at a glance." },
  "requires": { "api": 1, "webos": 4 }
}
```

Each new version is reviewed the same way. An add-on found doing something it should not is revoked: add `{ "kind": "addon", "id": "<id>", "reason": "<why>" }` to `"revoked"`, and Glasshouse stops offering and opening it and asks owners to remove it.

### Entry format in `registry.json`

Compute the SHA-256 checksum of your release archive (`shasum -a 256 <archive>` or `sha256sum <archive>`), then add an object to `"items"`:

```json
{
  "kind": "screensaver",
  "id": "my-saver",
  "repo": "yourname/glasshouse-my-saver",
  "tag": "v1.0.0",
  "downloadUrl": "https://github.com/yourname/glasshouse-my-saver/releases/download/v1.0.0/my-saver.zip",
  "sha256": "<64-hex-sha256-of-archive>",
  "author": "Your Name",
  "license": "MIT",
  "version": "1.0.0",
  "name": { "en": "My Saver" },
  "description": { "en": "Short description shown on the Screensaver tab." },
  "previewUrl": "https://raw.githubusercontent.com/yourname/glasshouse-my-saver/v1.0.0/preview.png"
}
```

Open a pull request against `main`. CI tests its own checks, validates the schema, verifies the SHA-256 checksum, inspects the archive contents and capabilities, and posts a review summary on the pull request before merge. After merge, `catalog.json` rebuilds automatically on GitHub Pages.
