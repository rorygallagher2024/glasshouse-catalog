# Glasshouse Community Catalog

Screen savers, launchers, No Signal screens and add-ons for
[Glasshouse](https://github.com/rorygallagher2024/glasshouse), made by the
community.

Everything listed here is made and maintained by its author, not by
Glasshouse. Each listing shows its author, licence, version and source, and
Glasshouse checks every download against its SHA-256 checksum before
installing it.

| Kind | Where owners find it | How to write one |
| --- | --- | --- |
| Screen saver | **Screensaver** tab → **Community screen savers** | [Writing a screen saver](https://rorygallagher2024.github.io/glasshouse/development/WRITING-SCREENSAVERS/) |
| Launcher | **Home** tab → **Community** | [Writing a launcher](https://rorygallagher2024.github.io/glasshouse/development/WRITING-LAUNCHERS/) |
| No Signal screen | **Inputs** tab → **Community** | [Writing a No Signal screen](https://rorygallagher2024.github.io/glasshouse/development/WRITING-NOSIGNAL/) |
| Add-on | **Apps** tab → **Add-ons** | [Writing an add-on](https://rorygallagher2024.github.io/glasshouse/development/WRITING-ADDONS/) |

## Submitting

1. **Try it on a TV.** Screen savers, launchers and No Signal screens install
   from **Install from a GitHub link or .zip URL** in the sections above.
   Add-ons cannot be installed from a link; try one with
   `tvwebctl install-addon`, as the add-on guide describes.
2. **Choose where the package lives.**
   - In your own GitHub repository, as an archive attached to a tagged
     release. The entry gives its `downloadUrl` and `sha256`
     ([entry format](#entry-format)). Add-ons must be submitted this way.
   - In this repository, as a folder under `packages/screensavers/`,
     `packages/launchers/` or `packages/nosignals/`. The entry is just
     `{ "kind": ..., "id": ..., "path": "packages/<kind>s/<id>" }`, and the
     catalog builds the archive from the folder.
3. **Open a pull request** against `main` that adds your entry to `"items"` in
   `registry.json`. CI checks the entry, verifies the checksum, inspects the
   package and posts a summary on the pull request. Once it is merged,
   `catalog.json` is rebuilt on GitHub Pages and Glasshouse lists it.

## Requirements

### Screen savers

- A `saver.json` with `"manifest": 1`, `"name"`, `"description"`,
  `"version"`, `"author"` and `"license"`, at the root of the archive or
  inside one top-level folder.
- QML screen savers use `QtQuick 2.4` and `Eos.Window 0.1`, so they run on
  webOS 4 through 10.
- At most 200 files and 5 MB, with no symlinks.
- A preview picture: `preview.png` in the package's folder here, or an
  `https://` `previewUrl` in the entry. Use 16:9, at least 640×360; a
  1920×1080 capture of the TV is ideal.
- No server-side code runs. `uses` cannot include `"stats"`, `"art"` or
  `"news"`, as those carry dashboard credentials.

[Screen saver design principles](https://rorygallagher2024.github.io/glasshouse/development/SCREENSAVER-DESIGN/)
has more on what makes a good one.

### Launchers

- A web app (HTML, JavaScript and CSS only, with no native services or
  binaries), packaged as a `.zip` with `index.html` at the root or inside one
  folder, or as an `.ipk`.
- At most 5,000 files, 50 MB to download and 100 MB unpacked.
- To let owners choose a **Launcher wallpaper**, add
  `"wallpaper": "background.jpg"` to `launcher.json` and use that bundled
  JPEG as the background. Glasshouse serves the chosen picture at the same
  path ([details](https://rorygallagher2024.github.io/glasshouse/development/WRITING-LAUNCHERS/#wallpaper)).

### No Signal screens

- A `nosignal.json` with `"manifest": 1`, `"name"`, `"description"`,
  `"version"`, `"author"` and `"license"`, at the root of the archive or
  inside one top-level folder.
- QML using `QtQuick 2.4`.
- At most 200 files and 5 MB, with no symlinks.
- A preview picture, as for screen savers. Glasshouse shows it on the
  screen's card on the **Inputs** tab.

### Add-ons

Add-ons are reviewed from their source before they are listed, and each new
version is reviewed again.

- One `.ipk` attached to a tagged release, at most 30 MB to download and
  100 MB unpacked. It cannot be kept in this repository, so the entry has no
  `path`.
- The `.ipk` holds exactly one web app. The package and the app are both
  named `com.tvweb.addon.<id>`, where `<id>` is the entry's `id`.
- Every file in the `.ipk` has a real date. webOS 5 refuses a package whose
  files are dated 1 January 1970, as some build tools do, or in the future.
- `appinfo.json` names an `icon`. webOS installs an app without one but never
  lists or opens it.
- An `addon.json` beside `appinfo.json` gives the add-on API level as a whole
  number in `"api"`, 1 to 4. Use the lowest level that has what the add-on
  uses, so that older versions of Glasshouse can offer it.
- No background services, no native code (no ELF file anywhere in the
  package) and no links.
- The entry needs a `sourceUrl` pointing at the tagged source, which is what
  is reviewed. Unlike other kinds, it is not taken from `repo`.
- `requires` is optional and can hold:
  - `"glasshouse"`: the oldest Glasshouse version it works with, as a string
    such as `"1.2.0"`;
  - `"api"`: its add-on API level, which must match `addon.json`;
  - `"webos"`: the oldest webOS version, as a whole number.

An add-on found doing something it should not is revoked: add
`{ "kind": "addon", "id": "<id>", "reason": "<why>" }` to `"revoked"`.
Glasshouse then stops offering and opening it, and asks owners to remove it.

## Entry format

For a package in your own repository, compute the SHA-256 checksum of the
release archive (`shasum -a 256 <archive>` or `sha256sum <archive>`) and add
an entry like this to `"items"`:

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

`kind` is `screensaver`, `launcher`, `nosignal` or `addon`. An add-on's entry
also needs `sourceUrl`:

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

An add-on that declares `permissions` in its `addon.json` lists the same ones
in its entry, such as `"permissions": ["screen"]`, so the card shows them
before installing. It also needs, in `requires`, the first version of
Glasshouse that has them and asks the owner to agree, or a later one:
`"glasshouse": "0.182.0"` for `screen` and `screenImage`, and `"0.189.0"` for
`messages`, which lets the owner's Home Assistant send the add-on messages
and needs `"api": 3`. For `sourceChanges`, which allows a background
launch when the app or input changes, use `"glasshouse": "0.192.0"` or later
and `"api": 4`. The checks compare the entry with the package.

## Screen savers kept in this repository

<details>
<summary>Analogue clock</summary>

Fifty watch dials in eleven groups, from dress watches and engraved dials to
divers, chronographs and the northern lights. Pick one under **Clock** once
the screen saver is chosen. Depending on the dial, it shows the date, the
weather, the moon phase or running seconds.

![Eight of the dials](docs/analog-clock-closeup.jpg)

The weather is the one set for Glasshouse Home; with none set, the rest of the
dial works as before. The date follows the TV's language and region. Names are
in 19 languages.

For OLED, the background is black and the clock never stops drifting.

In a Glasshouse with screen saver settings, the colors, parts, size and speed
can also be changed one by one, with a preview beside them.

![All fifty dials](docs/analog-clock-dials.jpg)

The dials are original drawings under the MIT licence. The fonts are subsets
of [Jost](https://github.com/indestructible-type/Jost) and
[Cormorant](https://github.com/CatharsisFonts/Cormorant), under the
[SIL Open Font License](packages/screensavers/analog-clock/OFL.txt).

</details>

## Launchers kept in this repository

[Meridian](packages/launchers/meridian), [Prism 3D](packages/launchers/prism-3d)
and [Solstice](packages/launchers/solstice) are kept here, beside an
[example](packages/launchers/example) to start from.

<details>
<summary>Settings the three share: Live TV, IPTV and wallpaper</summary>

Under **Home → Home customisation → Launcher settings**, **Live TV** and
**IPTV** can each be switched off in all three. Meridian can also hide the
**Glasshouse logo** while keeping the date, weather and clock. Each launcher
remembers its own choices, and all switches start on.

All three show **IPTV** beside **Live TV** when Glasshouse has an IPTV
lineup. Open **IPTV Guide**, or select a playable channel in lineup order.
Glasshouse handles playback and asks for the PIN on locked channels. Older
Glasshouse versions leave the tab out.

![Meridian showing the IPTV guide and channel list](docs/meridian-iptv.jpg)
![Prism 3D with an IPTV channel selected](docs/prism-3d-iptv.jpg)
![Solstice with an IPTV channel selected](docs/solstice-iptv.jpg)
![Meridian with the Glasshouse logo and Live TV hidden, leaving IPTV available](docs/meridian-settings.jpg)

Prism 3D and Solstice offer **Launcher wallpaper** under **Home → Home
customisation**, on Glasshouse versions with that setting. Choose a picture or
a solid colour for each launcher; **Restore original** brings back its own
artwork.

![Solstice with Prism 3D’s wallpaper on an LG OLED65B8SLC](docs/solstice-wallpaper.jpg)

</details>

<details>
<summary>Meridian</summary>

Meridian turns a globe of Earth at night as you move through the list. The
marker lands on one of 22 cities, which follow the selection and use no
location data. The globe stops at rest. TVs without WebGL show a still
globe with no marker.

Up and down move through a list, and left and right switch between Apps,
Inputs, Live TV and Home. Set the wheel direction to **Vertical** to scroll
through items or **Horizontal** to change sections. OK opens an item; hold OK
on an adjustable light for its controls. Back closes the controls or returns
to the first item.

Meridian is white by default. On Glasshouse versions with launcher accents,
choose another shade under **Home → Home customisation → Colours**. Very dark
accents appear lighter on text and focus rings.

![Meridian with the optional ice blue accent showing the Apps list and Paris on an LG OLED65B8SLC](packages/launchers/meridian/preview.png)

The globe uses recoloured
[NASA Earth Observatory Black Marble imagery from 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/).
The cloud patterns are illustrative.

</details>

<details>
<summary>Prism 3D</summary>

Prism 3D arranges apps, inputs, live TV channels and Home Assistant devices in
a curved WebGL gallery. Live TV appears when the TV has tuned channels; OK
tunes to the selected one. Left and right move along the gallery and up and
down change rows. The Magic Remote wheel follows the direction set on the Home
tab with launcher kit 4. With the pointer, click a side tile to centre it,
then click the centre tile to open it.

![Prism 3D showing live TV channels on an LG OLED65B8SLC](docs/prism-tv.jpg)

In Home, OK toggles a light or switch, reads a sensor, shows a camera or
adjusts a thermostat with a single target temperature. Hold OK on a light and
use up and down to switch between brightness, colour temperature and colour
where the light has them. The palette has ten colours and up to six white
presets from 2200 K to 6500 K, depending on the light. Select a white preset
and switch to Colour temperature to fine-tune it in 100 K steps. Left and
right or the wheel change the value; OK applies and Back cancels.

![Prism 3D light controls on an LG OLED65B8SLC with an example lamp](docs/prism-light.jpg)

![Prism 3D colour picker with Warm white (2700 K) selected for an example lamp on an LG OLED65B8SLC](docs/prism-colour.jpg)

</details>

<details>
<summary>Solstice</summary>

Solstice draws only the dock in WebGL 1, and falls back to a 2D canvas. Left
and right move between tiles. Up and down switch between Apps, Inputs, Live
TV and Home Assistant, remembering the last tile in each. OK opens the
selection and Back returns to the first tile. The wheel follows the direction
set on the Home tab with launcher kit 4; earlier kits use horizontal wheel
events where the browser sends them.

In the Home row, lights, switches, sensors, cameras and thermostats work as
in Prism 3D, with the same light controls, colours and white presets.

![Solstice light controls on an LG OLED65B8SLC with an example lamp](docs/solstice-light.jpg)

![Solstice colour picker with Neutral white (4000 K) selected for an example lamp on an LG OLED65B8SLC](docs/solstice-colour.jpg)

</details>

<details>
<summary>Comparing scrolling between launchers on a TV</summary>

Hide the pointer and give both launchers the same app and input lists. Send
160 wheel notches at 65 ms intervals, reversing every four notches
horizontally or every two vertically. In a test copy, sample browser
animation callbacks from the first notch until 300 ms after the last, and
count gaps over 33.4 ms. A callback measures the browser's chance to draw a
frame, not what reached the panel.

</details>
