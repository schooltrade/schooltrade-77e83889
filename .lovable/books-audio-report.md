# Books and chat audio update

## Available now

- The existing Books tab now opens a premium discovery library, not the old plain-text editor.
- The catalog includes contemporary middle-grade series, international titles, classic public-domain sources, five original Schooltrade stories and existing public student books. Copyrighted series are explicitly catalog-only; their full text is not copied or offered.
- Covers are visible before opening a book. Cards include author, description, genre, language, suggested age and reading estimates where available. Some covers are designed typography rather than official cover art; external covers may fail or vary by edition.
- Search covers title, author, series, description and genre. Filters cover genre, age, language, availability and length. Rows include originals, series, short books, genres and ages. Personalized rows require actual reading history and are not fabricated.
- The reader loads full content only when requested. Chapter navigation, numbered page jumps, keyboard arrows, swipe/edge navigation, paper-style page flips, reduced-motion support, five reading themes, font/size/line spacing/width controls, fullscreen and in-book search are implemented.
- The chapter studio provides title, pen name, description, genre/language/age selection, designed covers, add/rename/reorder/duplicate/remove chapters, preview, bold/italic/underline/strike, headings, alignment, lists, quotes, indentation, links, fonts, selection colors/markers, paragraph/line spacing and page breaks. Text is held only while the Books screen stays open; no cloud autosave is claimed.
- Chat players claim shared playback focus, pause competing players, suppress optional UI/notification tones while playing and hold an active media source stable across updates. Mute state follows actual media events. This addresses plausible focus competition, not a physically reproduced iPhone defect.

## Held by the unchanged sign-in decision

The user explicitly chose unchanged code sign-in and to hold private notes/cross-device drafts. A supplied code is not verified account ownership. The library service therefore requires a verified account ID for personal reads/writes, publishing, uploads and translations. Current code-only accounts cannot use those actions. Existing private books remain stored, but private access is not offered without ownership verification.

Bookmarks, notes, personal collections, reading achievements and translation controls exist in supporting modules but are not connected for current accounts. Publishing/upload controls are disabled. Whole-book translation uses the AI Gateway, chapter/segment caching and retry structure, but is not available through current sign-in. Cross-device draft saves, notes and reading progress are NOT complete. Ratings/reviews and social sharing are not exposed as working community features. Do not call this the complete requested update.

## Checks actually exercised

- 69 regression tests passed across 14 files (sanitization, chapter/page structure, shelf rules, legacy draft conversion, media focus, existing chat and crypto rules).
- Running-app Chromium desktop 1280×1800 and mobile viewport 428×900: catalog-only distinction, original book content, reading theme controls, page turn, multi-chapter writing, bold selection, preview, chapter jump, return to editor, no horizontal overflow and no page errors.
- Isolated real HTML audio fixture in the existing MessengerPanels: advancing playback through an incoming message, same audio element/source, mute/unmute, optional sound suppression, competing player pause and conversation switch/return. No page errors. This is a presentation fixture, not a two-account live backend audio test.
- Live library service: public metadata and three original chapters load; private/read-write/upload/translation actions reject code-only callers.
- Latest build reported OK. Temporary library accounts and their test records were removed.

## Not verified / content and service limits

Physical iPhone Safari and Android audio were not tested. Audible dropouts cannot be proved absent by headless Chromium timing alone. Network buffering, signed URL expiry, long playback to completion and live two-account recording were not re-exercised for this request. Fullscreen, swipe gestures, every font/color/list/link/spacing control, review moderation, translations through a verified owner and cross-device state were not all tested.

Five original short stories and their metadata were authored for this update. Age/reading estimates are editorial guidance, not certifications. Project Gutenberg rights vary by jurisdiction; local rights need confirmation before distribution. No licensed contemporary full-text editions were supplied. Gateway credentials are available, but ownership verification is still needed before exposing billed translation to account users.
