---
description: Skill routing for video, image generation, Remotion, captions, HTML to MP4, watching or analyzing an existing video (YouTube, URL, local file, transcript)
---

## Video & image

| Intent | Skill |
|---|---|
| General video production | `video` |
| Image generation & editing | `anthropic-skills:image-prompt-compiler` (prompt), then Magnific |
| HTML → MP4, captions, edit, short-form, cut silences, beats, website → video (Hyperframes) | open `~/hyperframes-student-kit` (Node 22+, ffmpeg; project-scoped skills make-a-video, edit-video, short-form-edit, cut-silences, video-storytelling, style-library) |
| Motion-graphics film: product launch video, promo, brand sting | `motionmaxxing` |
| Watch / analyze an existing video (URL, YouTube, local file): timestamped frames + transcript, summarize, "what happens at 1:23" | `watch:watch` (`/watch`; plugin `watch@claude-video`; needs ffmpeg + yt-dlp, optional `GEMINI_API_KEY` in `~/.config/watch/.env`; Claude Code only, not Chat/Cowork) |
| Marketing images: blog heroes, social graphics, product mockups, brand assets | `image` |
