# Portal components

- Meditation artwork is mapped by stable track ID and shared by the library, featured track and player; this preserves each track’s visual identity across views.
- Prayers share one catalog/player; BRT daily highlights rotate morning/day/night on entry, preserving playback.
- Prayer captions balance readable units using cue duration and text length, reject dangling dependent words and incomplete one-word tails after punctuation, and preserve complete vocatives; whole blocks dissolve and hold through short gaps bounded by the next cue, keeping audio as the sole clock without accelerated karaoke.
- In-App Movement join is one tap using the profile name, with the role chosen by explicit button; the manual form remains only as fallback when no name exists, keeping consent explicit without friction.
- Movement gift prompts share one cadence helper (paid members only, stored per user on the device); this keeps post-session and post-prayer invites rare and consistent.
- Saved session takeaways are `user_milestones` rows with `source='user_saved'` and `session_id`, written only by manage-portal-session from the session's own closure, unique per user+session; prevents duplicates and client-forged text.
- The home primary card shows the moment chosen by `homeBarWithSaved(homeBarFromHero(selectTodayHero(...)))` (saved takeaway only within 48h when the selector leaves it empty), with the conversation card kept right below; with no moment it shows only the conversation card, so home and Hoje never disagree. "Rever" opens that exact Percurso item through a one-shot focus key.
- Portal dialogs render outside the App area, so pending/new ones use the shared `.portal-dialog` surface and `DayStrip` for dates; keeps windows in the App's look without touching already-approved ones.
- App help is a live chat via `portal-support-chat` (JWT subject only) with deterministic turn cap and human hand-off rules in `_shared/support-chat-rules.ts`; hand-offs become e-mail tickets with the transcript, keeping support out of the AURA chat.
- Standalone reactivation and PIX pages share a scoped light shell and local fonts; page styling stays separate from portal dialogs and billing behavior.
- Official home refinements stay scoped to `.portal-home-surface`; Figtree interface overrides must not replace Nunito message typography or change authenticated actions.

- Prayer posters give each track a distinct contemporary, intimate cinematic setting, scale and palette (neither generic lifestyle nor religious-film imagery) in clean 2:3 CDN artwork from the shared catalog for cards and full-screen playback, rendering titles as live Figtree overlays; the player opens with captions off, central controls and sharp full-screen artwork. Short caption segments derive from existing cue intervals; timed immersion only runs during unblocked playback and resets on interaction, preserving audio and keyboard access.
