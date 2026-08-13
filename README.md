# Sq1 Notation for csTimer

A Chrome extension that displays csTimer Square-1 scrambles in five notations: **Native csTimer**, **Clean**, **Abid's Notation**, **Karn**, and **CS-Karn**. Pick a mode from the extension popup; it applies instantly. The original WCA scramble is kept in the scramble's tooltip.

## Install from a release

1. Download `sq1-notation-chrome-extension.zip` from the [Releases](../../releases) page.
2. Unzip it to a folder on your computer (and keep that folder).
3. Open `chrome://extensions` and enable **Developer mode** (top-right).
4. Click **Load unpacked** and select the unzipped folder.
5. Open [csTimer](https://cstimer.net/), choose **Square-1**, then click the extension icon to pick a notation.

To update: unzip the new release over the old folder and click **Refresh** on the extension's card in `chrome://extensions`.

## Build from source

Requires `node`, `npm`, and `zip`:

```sh
./build.sh
```

Outputs `dist/build/` (load this for local testing) and `dist/sq1-notation-chrome-extension.zip` (the release file).
