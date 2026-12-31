# Books fixes verification

The existing Books tab, reader, studio and stored records are preserved.

## Checked
- All five original cover records now reference original title-and-author illustrations. Browser checked every cover and reloaded a cover successfully.
- Existing private Schooltrade sessions authorize personal Books operations. Browser delivers the token in the request body because the standard cross-origin headers do not permit a custom session header.
- Three robot-book chapters were genuinely translated to Hebrew through the existing GPT-6 Astra model, saved, loaded through translation status and displayed in the real reader. Three saved segments confirmed by a Cloud query.
- Original/translated switching works in the actual reader.
- Simulated translation connection failure leaves the book readable; Retry loads genuine saved chapters. No simulated translation output was used.
- Anonymous personal/translation requests return 401; unavailable catalog content returns 404; unauthorized catalog translation returns 403; unsupported translation language returns 400.
- Progress and bookmark reopen after a page refresh in the actual app. One test bookmark confirmed in Cloud before cleanup.
- Real Alice in Wonderland chapters load inside the reader without changing the app URL.
- RTL button and LTR keyboard turns, instant-turn preference, wide desktop spread, mobile-sized layout and no overflow were exercised.
- Mid-turn screenshot with a paused browser clock showed a curved sheet revealing the next page, without hands. Continuous turns complete and release controls.
- 69 regression tests passed. New translation tests reject omitted formatting, missing content and changed illustrations.
- Independent review found the cross-origin custom-header mismatch; the client was corrected to send the existing token in the body. Browser checks subsequently passed.
- Latest build entry after the reader/lighting changes reported build OK.

## Limits
- Physical iPhone Safari and Android browsers have not been tested. Mobile checks used Chromium at phone dimensions, not those devices.
- EPUB import/conversion has not been added; awaiting authorized EPUB files. Current legally available third-party books use the existing Gutenberg text integration. Gutenberg illustrations/EPUB conversion are not claimed as verified.
- Whole-book translation was exercised for one complete original book in Hebrew, not every supported language or every book.
- Covers are original generated illustrations; no existing correct cover was replaced.

## Data
The five original books and all 88 existing accounts are preserved. Only the isolated test account and its private test records are removed; genuine shared translation results remain available.
