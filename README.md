# FocusGhar

## Publish it free (GitHub Pages)
1. Unzip the folder.
2. Create a free account at github.com, then a new **public** repository named `focusghar`.
3. Choose **Add file > Upload files**, drag in everything inside the folder, including the `fonts` folder (not the outer folder itself), and Commit.
4. Go to **Settings > Pages**, set Source to **Deploy from a branch**, branch **main**, folder **/ (root)**, and Save.
5. After a minute or two, open `https://YOUR-USERNAME.github.io/focusghar/`.

## Install it
- Android (Chrome): menu > **Add to Home screen / Install app**
- iPhone (Safari): Share > **Add to Home Screen**
- Laptop (Chrome or Edge): install icon in the address bar

Open it once while online; after that it works offline (YouTube needs internet).

## YouTube search key (free)
1. Open console.cloud.google.com and create a project.
2. Enable **YouTube Data API v3**.
3. **Credentials > Create credentials > API key**.
4. Restrict the key: Websites = `https://YOUR-USERNAME.github.io/*`, API = YouTube Data API v3.
5. Paste it into **Settings** inside FocusGhar. Never put it in the code or on GitHub.

The free daily search limit is small (about 100 searches). Pasting a link does not use it.

## Good to know
- Data stays in that one browser. Export a backup weekly (Settings). Phone and laptop do not sync; move data with export/import.
- The timer can only ring while the app is open. Phones may delay the sound when the screen is locked.
- The YouTube player can still show its own related videos when paused, and creators' end cards in the last seconds.
- BS dates cover 2075-2085. 2084 onward is provisional: check against the official patro.
- After editing any file, change VERSION in `sw.js` so installed apps update.
- Keyboard: `/` searches, `n` quick-adds.
