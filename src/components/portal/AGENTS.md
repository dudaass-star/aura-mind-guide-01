# Portal components

- Official conversation styling is scoped to `.portal-conversation-refuge`, reusing the existing transcript, viewport, composer and audio actions; visual adoption must not replace history reconciliation or recording behavior. Its night palette and session variant omit decorative receipts/timestamps but preserve explicit send failures.

- Meditation artwork is mapped by stable track ID and shared by the library, featured track and player; this preserves each track’s visual identity across views.
- Meditation posters and playback reuse prayer presentation classes under scoped lavender tokens, with a separate playback state helper and unchanged audio sources; shared visual proportions stay aligned without inventing timed captions or changing prayer behavior.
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
- The Início and Explorar entry cards for Orações and Meditações use the fixed cinematic covers of "Por quem eu amo" and "Respiração 4-7-8" from the shared catalogs; this keeps the category doors on the approved poster look instead of the older painting artwork.

- Journey posters open read-only details; every active catalog episode links directly to reading. Only opening an episode updates the current journey via manage_portal_journey_internal, preserving all progress and reflections when switching topics.

- Journey catalog access is enforced by manage_portal_journey_internal with entitlement and active-content checks; completion requires every episode and counts each journey once, so cross-journey reading and rereads never erase or inflate progress.

- Today journey continuation uses the selected, unpaused journey and prioritizes last reading then the first pending episode; bulk season availability must not recommend an arbitrary newly created row.

- The legacy release_next_journey_episode RPC is a no-op; old periodic-content schedules must never resume release notifications for full-season access.

- Annual upgrade UI reuses ChangePlanDialog with an initial cycle and the existing native external-payment boundary; billing and manual cancellation stay independent from promotional state.
- Plan-change errors read the function response body before generic SDK text; approved PIX notices must reach the client unchanged.
