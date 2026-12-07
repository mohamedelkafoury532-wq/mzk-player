# 🖥️ Mzk Player (Windows app for the recordings)

The app is a protected window around the Mzk website:

- **Can't be screen-recorded:** screen recorders, screenshots and Zoom/Meet screen sharing don't see the window (Windows content protection). The website's name watermark also stays on the video.
- **Logs in once:** the app stays logged in until you log the student out of it (admin ▸ Manage ▸ **Log out of the app**). It has its own device slot, so it doesn't log the student out of the website on the phone.
- **Same recordings:** you keep uploading on the website (admin ▸ Recordings). They appear in the app straight away.
- **Admin ▸ Students:** each student shows the exact phone or computer used on the website, plus the computer that has the app. Tick 🖥️ **App only** to make that student's recordings play in the app only; leave it unticked to let them watch on the website too. The buttons above the table switch everyone on the list in one go. **Reset app computer** frees the app slot for a new laptop.
- **Opening from the website:** the Recordings tab has **Open in Mzk Player**. If the app is installed it opens on that recording; if it isn't, the installer downloads.
- **Updates itself** from GitHub releases.

## Publish a new version
1. Change `"version"` in `package.json` (e.g. 1.0.1).
2. Push with GitHub Desktop.
3. GitHub ▸ mzk-player ▸ **Actions** ▸ **Release Mzk Player** ▸ **Run workflow**.

The installer goes to this repo's Releases. Installed apps update themselves, and the website's download button always serves the newest version.

## Custom domain later
Put the new domain in `config.js` (`SITE`, or add it to `EXTRA_HOSTS`), then publish a new version.
