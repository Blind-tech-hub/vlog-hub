# Vlog hub

The page at the root of this repository is the vlog hub. Video files live in `videos/`.

## Adding an episode

1. Put the mp4 in `videos/` (name it after the title, lower case, hyphens: `hide-my-phone.mp4`).
2. Add one object to `episodes.json`.
3. Run `node build.mjs` and commit `index.html` with the video.

Episodes are listed newest first (by `date`, then `number`). `seconds` drives the spoken length, `bytes` the file size.
