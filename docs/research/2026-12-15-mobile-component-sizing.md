# Mobile component sizing: what the platforms say, and how we compare

Research note, 2026-12-15. The app ships only inside the iOS and Android Capacitor WebView, so platform touch guidance applies directly. Our current rule is [ADR 0004](../adr/0004-touch-sizing-lives-in-base-components.md).

**How the sources were read.** Apple HIG pages need JavaScript, so they were read through Apple's own JSON data endpoint for each page (for example [`accessibility.json`][hig-a11y-json]). m3.material.io also needs JavaScript and **could not be fetched**. Material 3 numbers here come from Google's own token sources instead: the [material-web token files][mw-tokens] and the [Jetpack Compose material3 tokens][compose-tokens]. Nothing below is cited from memory. Where a page couldn't be read, the note says so.

**Units.** With `width=device-width`, Android WebView converts CSS px to dp ([Android: web apps][android-webview]). On iOS, 1 CSS px is treated here as 1 pt. That is standard WKWebView behaviour, but no primary source was fetched for it.

---

## 1. Summary

| Source             | Minimum tap target                                                                                                                                                     | Notes                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Apple HIG          | **44×44 pt** default control size on iOS. **28×28 pt** minimum control size ([HIG Accessibility][hig-a11y])                                                            | "a button needs a hit region of at least 44x44 pt" ([HIG Buttons][hig-buttons])                 |
| Material / Android | **48×48 dp**, "separated by 8dp of space or more" ([Android Help][android-help-target]). "at least 48dp x 48dp. Larger is even better." ([Android a11y][android-a11y]) | Compose's `minimumInteractiveComponentSize` reserves 48.dp ([Compose source][compose-ics])      |
| WCAG 2.2           | **24×24** CSS px (2.5.8 AA, with a spacing exception) ([W3C 2.5.8][wcag-258]). **44×44** CSS px (2.5.5 AAA) ([W3C 2.5.5][wcag-255])                                    | 2.5.8 recommends "aiming for the stricter 2.5.5" for important controls ([W3C 2.5.8][wcag-258]) |

**Recommended rule for this app (unchanged from ADR 0004, with three changes):**

- Every tappable thing gets at least a **44×44 px tap area**. That meets iOS and WCAG AAA. It is 4px under Material's 48dp, a known and accepted gap (see §6).
- The visible size can be smaller, but **not below 28px**, which is HIG's minimum control size ([HIG Accessibility][hig-a11y]). Use `touch-hitbox` to bring the tap area up to 44px.
- Neighbouring small controls need at least **8px between them** ([Android Help][android-help-target]). Use **12px** where they have a visible edge (a bezel), as HIG suggests ([HIG Accessibility][hig-a11y]).
- **A `touch-hitbox` must not sit inside an `overflow-hidden` ancestor**, which clips it. This is new; see §5 #1.
- Text in any input stays **≥16px** ([WebKit source][webkit-zoom]).

---

## 2. Per-component table

Values: Apple pt, Material dp, CSS px for shadcn and the repo. "shadcn" is the `new-york-v4` registry at [commit c666d3c][shadcn-ui] (our `components.json` uses `new-york`). "—" means the source says nothing it was possible to verify.

| Component                   | Apple HIG                                                                                                                                             | Material 3                                                                                                                                  | shadcn default                                                                                             | Repo now                                                                                                                                                       | Verdict                                                    |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Tap target (any control)    | 44×44 default, 28×28 min ([a11y][hig-a11y])                                                                                                           | 48×48 ([Android][android-a11y])                                                                                                             | not addressed (no touch/target guidance found in changelog or registry)                                    | 44 via `h-touch`/`touch-hitbox` ([ADR 0004](../adr/0004-touch-sizing-lives-in-base-components.md))                                                             | OK                                                         |
| Button (default)            | hit region ≥44×44 ([Buttons][hig-buttons]). Prefer full-width primary buttons ([Buttons][hig-buttons])                                                | 40 container (Small) ([Compose][compose-btn-s]). XS 32, M 56 ([XS][compose-btn-xs], [M][compose-btn-m]). Icon 20 ([Compose][compose-btn-s]) | `h-9` 36 ([button.tsx][shadcn-button])                                                                     | `h-touch` 44, `lg` 48 ([button.tsx](../../components/ui/button.tsx))                                                                                           | OK                                                         |
| Button sm / icon-sm         | —                                                                                                                                                     | 40 visual + 48 target ([icon-button][mw-icon-button], [Android][android-a11y])                                                              | `h-8` / `size-8` 32 ([button.tsx][shadcn-button])                                                          | 36 + 44 hitbox                                                                                                                                                 | OK                                                         |
| Button xs / icon-xs         | 28×28 minimum control ([a11y][hig-a11y])                                                                                                              | XS 32 ([Compose][compose-btn-xs])                                                                                                           | 24 ([button.tsx][shadcn-button])                                                                           | 24 + 44 hitbox. Used only in `search-bar.tsx` `ActivePill`, where the hitbox is clipped (§5 #1)                                                                | **Change to ≥28 (`size-7`), or retire**                    |
| Icon (in button/nav)        | —                                                                                                                                                     | 24 icon in a 40 icon button ([icon-button][mw-icon-button]). 18 in buttons/chips ([filled-button][mw-filled-button])                        | `size-4` 16 ([button.tsx][shadcn-button])                                                                  | 16 in buttons. 24 in nav, FAB, back ([bottom-nav](../../components/bottom-nav.tsx), [top-nav](../../components/top-nav.tsx))                                   | OK                                                         |
| FAB                         | —                                                                                                                                                     | 56, icon 24 ([Compose FAB][compose-fab]). Small 40, large 96 ([mw small][mw-fab-small], [mw large][mw-fab-large])                           | none                                                                                                       | `icon-xl` 56 round, icon 24, 16px above nav (`bottom-nav-fab`)                                                                                                 | OK                                                         |
| Text field / Input          | sized to expected text; no height given ([Text fields][hig-textfields])                                                                               | min height 56, input text body-large 16 ([Compose TextFieldDefaults][compose-tf], [mw text field][mw-tf])                                   | `h-9` 36, `text-base md:text-sm` ([input.tsx][shadcn-input])                                               | `h-touch` 44, `text-base` at all widths ([input.tsx](../../components/ui/input.tsx))                                                                           | OK (44 fine; 56 is optional)                               |
| Textarea                    | —                                                                                                                                                     | as text field                                                                                                                               | `min-h-16`, `text-base md:text-sm` ([textarea.tsx][shadcn-textarea])                                       | `min-h-16`, `text-base`                                                                                                                                        | OK                                                         |
| Select trigger              | —                                                                                                                                                     | 56 as text field ([mw filled-select][mw-select])                                                                                            | `h-9`, **`text-sm` at all widths** ([select.tsx][shadcn-select]). Fix is open PR [#10889][shadcn-pr-10889] | `h-touch`, `text-base`                                                                                                                                         | OK                                                         |
| Native select               | —                                                                                                                                                     | —                                                                                                                                           | `h-9`, **`text-sm` at all widths** ([native-select.tsx][shadcn-native-select]), which iOS zooms (§3)       | `h-touch`, `text-base`                                                                                                                                         | OK (repo fixed shadcn's zoom bug)                          |
| Menu / select rows          | —                                                                                                                                                     | 48 rows ([Compose Menu.kt][compose-menu], [mw filled-select][mw-select])                                                                    | `py-1.5 text-sm` ≈32 ([dropdown-menu.tsx][shadcn-dropdown])                                                | `min-h-touch` 44, `text-base` ([dropdown-menu.tsx](../../components/ui/dropdown-menu.tsx), [select.tsx](../../components/ui/select.tsx))                       | OK                                                         |
| List rows                   | —                                                                                                                                                     | 1-line 56, 2-line 72, 3-line 88. Avatar 40, icon 24, 16 side padding ([mw list][mw-list])                                                   | n/a (`item.tsx` not in scope)                                                                              | `Item` `py-3` (not measured)                                                                                                                                   | Check tappable rows are ≥48                                |
| Toggle / chip               | —                                                                                                                                                     | chips 32, icon 18 ([filter-chip][mw-filter-chip])                                                                                           | toggle `h-9` 36 ([toggle.tsx][shadcn-toggle])                                                              | 44. `sm`/`chip` 36 + hitbox ([toggle.tsx](../../components/ui/toggle.tsx))                                                                                     | OK                                                         |
| Checkbox                    | —                                                                                                                                                     | 18 box, 40 state layer ([Compose][compose-checkbox]), 48 target ([Android][android-a11y])                                                   | `size-4` 16 ([checkbox.tsx][shadcn-checkbox])                                                              | `size-5` 20 + hitbox                                                                                                                                           | OK                                                         |
| Radio                       | —                                                                                                                                                     | 20 icon, 40 state layer ([mw radio][mw-radio])                                                                                              | `size-4` 16 ([radio-group.tsx][shadcn-radio])                                                              | `size-5` 20 + hitbox, `gap-3` between items                                                                                                                    | OK                                                         |
| Switch                      | — (iOS switch size not given; mini switch guidance is for macOS forms) ([Toggles][hig-toggles])                                                       | track 52×32, handle 16/24/28, state layer 40 ([Compose][compose-switch], [mw][mw-switch])                                                   | 32×18.4 (`h-[1.15rem] w-8`) ([switch.tsx][shadcn-switch])                                                  | 52×32, thumb 26, + hitbox. `sm` 40×24 (unused)                                                                                                                 | OK. Make `sm` ≥28 tall or drop it                          |
| Tabs (segmented)            | —                                                                                                                                                     | 48 container ([primary tab][mw-tab-primary], [secondary tab][mw-tab-secondary])                                                             | list `h-9` ([tabs.tsx][shadcn-tabs])                                                                       | list `h-12`. **Line variant trigger = 47**. **Default variant trigger = 48 − 2×3 padding − 1 = 41** (worked out from [tabs.tsx](../../components/ui/tabs.tsx)) | Line OK. **Default variant: change to ≥44** (§5 #2)        |
| Bottom nav / tab bar        | labels under icons, single words ([Tab bars][hig-tabbars]). Fewer tabs are easier ([Tab bars][hig-tabbars]). iOS bar height not stated (only tvOS 68) | bar 64 (new) / 80 (tall), icon 24, label-medium 12 ([Compose NavigationBarTokens][compose-navbar], [mw navigation-bar][mw-navbar])          | none                                                                                                       | bar 64 + `pb-safe`. Items `flex-1` × ~60, icon 24, label 12. Up to 6 tabs ([bottom-nav.tsx](../../components/bottom-nav.tsx))                                  | OK. 6 tabs ≈60px wide at 375px                             |
| Top app bar                 | navigation-bars page **could not be fetched**, so no verified iOS height                                                                              | small bar 64, icons 24, title-large 22 ([Compose AppBarSmall][compose-appbar], [mw][mw-topappbar])                                          | none                                                                                                       | 56 + `pt-safe`, 44 icon buttons, title `text-xl` 20 ([top-nav.tsx](../../components/top-nav.tsx))                                                              | OK                                                         |
| Dialog                      | —                                                                                                                                                     | headline-small 24, icon 24 ([mw dialog][mw-dialog])                                                                                         | close button ~16 icon, no hit area ([dialog.tsx][shadcn-dialog])                                           | close `size-touch` 44. Title `text-lg` 18 ([dialog.tsx](../../components/ui/dialog.tsx))                                                                       | OK                                                         |
| Sheet / drawer              | medium (~half) and large detents, show a grabber ([Sheets][hig-sheets])                                                                               | drag handle 32×4 ([mw sheet-bottom][mw-sheet])                                                                                              | drawer handle 100×8 ([drawer.tsx][shadcn-drawer])                                                          | drawer handle 100×8, `pb-safe-4`. No `sheet.tsx` in repo                                                                                                       | OK                                                         |
| Calendar cell               | —                                                                                                                                                     | docked date 48 (state layer 40); modal 40 ([docked][mw-dp-docked], [modal][mw-dp-modal])                                                    | `--cell-size: --spacing(8)` = 32 ([calendar.tsx][shadcn-calendar])                                         | `--cell-size: --spacing-touch` 44. Month/year selects `h-touch text-base`                                                                                      | OK                                                         |
| OTP slot                    | —                                                                                                                                                     | —                                                                                                                                           | 36×36, `text-sm` ([input-otp.tsx][shadcn-otp])                                                             | 44w × 48h, `text-lg`. The hidden input's font-size is the root height, so no zoom (`node_modules/input-otp`: `fontSize:"var(--root-height)"`)                  | OK                                                         |
| Input group + inner buttons | —                                                                                                                                                     | —                                                                                                                                           | group `h-9`. Buttons xs/icon-xs 24, sm/icon-sm 32 ([input-group.tsx][shadcn-input-group])                  | group 44. Buttons 32/36 + Button hitbox                                                                                                                        | OK                                                         |
| Badge                       | tab badge: red oval, number or "!" ([Tab bars][hig-tabbars])                                                                                          | large 16, small dot 6 ([mw badge][mw-badge])                                                                                                | `text-xs`, `py-0.5`, **`overflow-hidden`** ([badge.tsx][shadcn-badge])                                     | same, ≈22px tall. Tappable ones get `touch-hitbox` (role-badge)                                                                                                | OK for display. **Never put a control inside one** (§5 #1) |
| Avatar                      | —                                                                                                                                                     | list avatar 40. App-bar avatar 30 ([mw list][mw-list], [mw top-app-bar][mw-topappbar-c])                                                    | 32 / sm 24 / lg 40 ([avatar.tsx][shadcn-avatar])                                                           | same. Top-nav avatar sits in a 44 icon Button                                                                                                                  | OK                                                         |
| Skeleton                    | —                                                                                                                                                     | —                                                                                                                                           | no variants ([skeleton.tsx][shadcn-skeleton])                                                              | `control` 44, `tabs` 48                                                                                                                                        | OK                                                         |
| Slider                      | —                                                                                                                                                     | handle 20, track 4, state layer 40 ([mw slider][mw-slider])                                                                                 | not checked                                                                                                | none in repo                                                                                                                                                   | n/a. If added: thumb hitbox ≥44                            |
| Safe areas                  | respect system safe areas so hardware and bars don't cover controls ([HIG Layout][hig-layout])                                                        | —                                                                                                                                           | —                                                                                                          | `viewportFit: "cover"` + `pt/pb/pl/pr-safe`, `pb-nav`, `pb-safe-4` ([globals.css](../../app/globals.css), [layout.tsx](../../app/layout.tsx))                  | OK                                                         |

---

## 3. Typography

| Role                | iOS Dynamic Type (Large, default) ([HIG Typography][hig-typo])            | Material 3 type scale ([Compose TypeScaleTokens][compose-type], [mw typescale][mw-typescale])              | Repo                                                                                                                         | Verdict                                                             |
| ------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Body (reading)      | Body 17/22. Default text size 17 pt, minimum 11 pt ([HIG a11y][hig-a11y]) | body-large 16/24, body-medium 14/20                                                                        | 16px (no `body` font-size set, so the browser default). `text-sm` (14) is used 94× and `text-base` 32× across app/components | OK for 16. **Check that `text-sm` is only used for secondary text** |
| Input text          | —                                                                         | text field input = body-large 16 ([mw text field][mw-tf])                                                  | 16 everywhere                                                                                                                | OK, and required on iOS (below)                                     |
| Button / chip label | not stated in the HIG pages read                                          | label-large 14 for buttons and chips ([mw filled-button][mw-filled-button], [filter-chip][mw-filter-chip]) | `text-sm` 14 medium                                                                                                          | OK. Matches M3 exactly                                              |
| Nav bar label       | —                                                                         | label-medium 12 ([mw navigation-bar][mw-navbar])                                                           | `text-xs` 12                                                                                                                 | OK                                                                  |
| Captions / meta     | Footnote 13, Caption 1 12, Caption 2 11                                   | body-small 12, label-small 11                                                                              | `text-xs` 12. Smallest arbitrary size is `text-[0.8rem]` 12.8. Nothing under 11                                              | OK                                                                  |
| Headings            | Title 3 20, Title 2 22, Title 1 28, Large Title 34. Headline 17 semibold  | title-large 22, headline-small 24                                                                          | page/back titles `text-lg` 18. Top bar `text-xl` 20. Dialog title 18                                                         | OK                                                                  |

**iOS zoom on focus, from the WebKit source.** When it reveals a focused element, `-[WKWebView _zoomToFocusRect:…]` sets `webViewStandardFontSize = 16` and `scale = clampTo(16 / fontSize, minimumScale, maximumScale)` ([WKWebViewIOS.mm L1903–1904 @ 9ec93e3][webkit-zoom]). It skips changes of less than 10%, and scales only when `allowScaling` (user scaling) is on ([same][webkit-zoom]). So any input under 16px zooms while pinch-zoom is enabled, which it is for us. shadcn agrees: "The `text-base` prevents the auto zoom on mobile" ([shadcn, #6823][shadcn-6823]). The original report is [#3643][shadcn-3643]. shadcn's `md:text-sm` gives 14px back on desktop only. We don't need that, and dropping it is correct.

**Is 14px fine on phones?** For button labels, yes: that is M3's label-large ([mw filled-button][mw-filled-button]). For body copy people read (event descriptions, posts, messages), 14px is M3's body-medium, below iOS Body 17 and Callout 16 ([HIG Typography][hig-typo]). Use `text-base` (16) for primary reading text. Keep `text-sm` for secondary text: descriptions, helper text, metadata.

---

## 4. Spacing between targets

- **Material/Android:** "at least 48x48dp, separated by 8dp of space or more" ([Android Help][android-help-target]). Touch targets "extend beyond the visual bounds of an element" ([same][android-help-target]).
- **Apple:** "add about 12 points of padding around elements that include a bezel. For elements without a bezel, about 24 points of padding works well" ([HIG Accessibility][hig-a11y]). If two buttons share a row, "use the same height for both" ([HIG Buttons][hig-buttons]).
- **WCAG 2.5.8 spacing exception:** an undersized target passes if a 24px circle centred on it "do[es] not intersect another target or the circle for another undersized target" ([W3C 2.5.8][wcag-258]). Overlapping area "should not be included in the measurement of the target size" ([same][wcag-258]).
- **Repo:** `gap-2` (8px) between small controls ([ADR 0004](../adr/0004-touch-sizing-lives-in-base-components.md)). Two 36px controls with 8px between them have 44px hitboxes that just touch, with no overlap. That meets Android's 8dp. It is under HIG's ~12pt for bezelled controls (chips and outline buttons have a bezel). `xs` (24px) controls side by side would overlap, and the ADR already bans that.
- **Out of line:** `search-bar.tsx` lays out active filter pills with `gap-1.5` (6px). Each pill has a 24px remove button.

---

## 5. Recommendations, ranked by impact

1. **Fix the filter-pill remove button. Its hitbox is clipped.** `ActivePill` puts a `size="icon-xs"` (24px) Button inside a `Badge`. Badge has `overflow-hidden` (in shadcn's [badge.tsx][shadcn-badge] and ours), which clips the Button's `::after` hitbox to the badge box. So the real tap area is about 24×30px, not 44. A target is the "region of the display that will accept a pointer action" ([W3C 2.5.8][wcag-258]), and a clipped pseudo-element accepts none outside the clip. It still roughly passes WCAG AA 24px, but misses HIG's 44pt ([HIG Buttons][hig-buttons]) and 28pt minimum ([HIG a11y][hig-a11y]). The pills are also only 6px apart. Fix: build the pill from Button or Toggle (`chip`, 36 + hitbox) with a trailing X, or remove `overflow-hidden` from that Badge. Then use `gap-2` or more.
2. **Make clipping a documented rule.** Add to ADR 0004: `touch-hitbox` only works when no ancestor between it and the hitbox edge has `overflow: hidden|auto|clip`. Badge and Avatar are `overflow-hidden` by design. A unit test like `touch-sizing.test.tsx` can assert that no base control is rendered inside `Badge`.
3. **Fix the TabsList default (pill) variant.** Its trigger is 41px (list `h-12` minus 3px padding top and bottom minus 1px). Both current screens use `variant="line"` (47px), so this only bites the next person. Fix it in `components/ui/tabs.tsx`, for example by giving the default-variant list enough height for a 44px trigger. HIG wants a 44pt hit region ([HIG Buttons][hig-buttons]) and M3 tabs are 48 ([mw tab][mw-tab-primary]).
4. **Raise or retire `xs`/`icon-xs` (24px).** It is below HIG's 28×28 minimum control size ([HIG a11y][hig-a11y]) and below M3's XS button 32 ([Compose][compose-btn-xs]). Its only use is #1. Same for Switch `sm` (24 tall, unused).
5. **Use `gap-3` (12px) between bezelled small controls** (chip rows, rows of `sm` outline buttons), per HIG's ~12pt padding ([HIG a11y][hig-a11y]). Keep `gap-2` as the floor, per Android's 8dp ([Android Help][android-help-target]). Low effort: change the ADR text and the chip rows.
6. **Use 16px for primary reading text.** Check the 94 `text-sm` uses and move primary content to `text-base`. iOS Body is 17 and M3 body-large is 16 ([HIG Typography][hig-typo], [mw typescale][mw-typescale]). Secondary text at 14 is fine.
7. **Check tappable list rows are ≥48px.** M3 one-line list items are 56 ([mw list][mw-list]). `Item` (`py-3`) wasn't measured here.

**Already matching (don't change):** 44px default controls ([HIG][hig-buttons]). The hitbox approach for small looks ([Android Help][android-help-target]: targets may extend beyond visual bounds). 16px input text ([WebKit][webkit-zoom]). Select and menu rows ≥44 at 16px (shadcn ≈32 at 14). Calendar cells 44 (shadcn 32). OTP 44×48 with a no-zoom hidden input. Switch 52×32 = M3 ([Compose][compose-switch]). Checkbox 20 / radio 20 vs M3 18/20 ([mw][mw-radio]). FAB 56 = M3 ([Compose][compose-fab]). Bottom nav 64 = M3's current bar ([Compose][compose-navbar]), with 24 icons and 12px labels. Dialog close 44. Safe-area utilities ([HIG Layout][hig-layout]). Button labels 14 = M3 label-large. The lint rule that stops screens overriding heights.

---

## 6. Open questions and disagreements

- **44 vs 48.** Apple says 44pt ([HIG][hig-buttons]). Android/Material says 48dp ([Android][android-a11y]), and Compose even notes 48 "may not the same as the system enforced minimum" ([Compose source][compose-ics]). WCAG AAA is 44 ([W3C 2.5.5][wcag-255]). We use 44 everywhere, including Android. Moving `--spacing-touch` to 48 is a one-line change, but it makes forms taller (ADR 0004 already rejected it). A middle path is `48` for the hitbox only (`touch-hitbox`) and 44 for visible heights. That keeps looks and meets Material's target.
- **HIG's 28×28 "minimum control size":** visual size or hit area? The table doesn't say ([HIG a11y][hig-a11y]). This note reads it as visual, alongside the 44pt hit region in Buttons.
- **HIG "12 points of padding around":** around each element (so 24 between two) or between them? Not explicit ([HIG a11y][hig-a11y]).
- **M3 navigation bar height:** material-web v0_192 says 80 ([mw navigation-bar][mw-navbar]). Current Compose has 64 `ContainerHeight` plus 80 `TallContainerHeight` ([Compose][compose-navbar]). M3 changed this recently. m3.material.io couldn't be fetched to confirm the current spec page.
- **M3 buttons are 40 visible**, with a 48 target ([Compose][compose-btn-s], [Android][android-a11y]). Our 44 visible is bigger than M3 and equal to iOS. No action.
- **Not verified:** iOS navigation bar height (HIG navigation-bars JSON wasn't served). The M3 "Accessibility designing" page (JS-only; only a search snippet was seen, which isn't cited). Whether Android WebView zooms on input focus. Whether the WebView follows iOS Dynamic Type or Android font scale. The last could matter for §3 and is worth a follow-up.
- **shadcn and mobile:** the registry has no touch-target guidance. The changelog's density changes are about compact styles (Nova, Mira, Rhea: "smaller controls") ([shadcn create][shadcn-cl-create], [Rhea][shadcn-cl-rhea]), the opposite of what we need. The only touch sizing found in the registry is `pointer-coarse:` padding and text on Combobox items ([combobox.tsx][shadcn-combobox]). Tailwind documents that variant "for providing larger click targets on touch devices" ([Tailwind states][tw-states]). We don't need it, because every user is on touch.

---

## 7. Sources (all accessed 2026-12-15)

Apple (read via `https://developer.apple.com/tutorials/data/design/human-interface-guidelines/<page>.json`):

- [hig-a11y]: https://developer.apple.com/design/human-interface-guidelines/accessibility
- [hig-a11y-json]: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json
- [hig-buttons]: https://developer.apple.com/design/human-interface-guidelines/buttons
- [hig-typo]: https://developer.apple.com/design/human-interface-guidelines/typography
- [hig-layout]: https://developer.apple.com/design/human-interface-guidelines/layout
- [hig-tabbars]: https://developer.apple.com/design/human-interface-guidelines/tab-bars
- [hig-sheets]: https://developer.apple.com/design/human-interface-guidelines/sheets
- [hig-toggles]: https://developer.apple.com/design/human-interface-guidelines/toggles
- [hig-textfields]: https://developer.apple.com/design/human-interface-guidelines/text-fields
- Not fetched: navigation-bars (JSON endpoint returned HTML).

Google / Material:

- [android-a11y]: https://developer.android.com/guide/topics/ui/accessibility/apps
- [android-help-target]: https://support.google.com/accessibility/android/answer/7101858?hl=en
- [android-webview]: https://developer.android.com/develop/ui/views/layout/webapps/targeting
- [mw-tokens]: https://github.com/material-components/material-web/tree/main/tokens/versions/v0_192
- [compose-tokens]: https://github.com/androidx/androidx/tree/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens
- Not fetched: m3.material.io (all pages are JS-only).

W3C:

- [wcag-258]: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- [wcag-255]: https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html

WebKit:

- [webkit-zoom]: https://github.com/WebKit/WebKit/blob/9ec93e33e5366c6adf18b85880168923b024f88f/Source/WebKit/UIProcess/API/ios/WKWebViewIOS.mm#L1903-L1904 "main at access time; line numbers taken from that fetch"

shadcn/ui (registry at commit c666d3cf):

- [shadcn-ui]: https://github.com/shadcn-ui/ui/tree/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui
- [shadcn-3643]: https://github.com/shadcn-ui/ui/issues/3643
- [shadcn-6823]: https://github.com/shadcn-ui/ui/issues/6823
- [shadcn-pr-10889]: https://github.com/shadcn-ui/ui/pull/10889
- [shadcn-cl-create]: https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2025-12-shadcn-create.mdx
- [shadcn-cl-rhea]: https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2026-05-rhea.mdx
- Changelog index: https://ui.shadcn.com/docs/changelog

Tailwind:

- [tw-states]: https://tailwindcss.com/docs/hover-focus-and-other-states
- Theme variables (`--spacing-*` namespace): https://tailwindcss.com/docs/theme

[hig-a11y]: https://developer.apple.com/design/human-interface-guidelines/accessibility
[hig-a11y-json]: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json
[hig-buttons]: https://developer.apple.com/design/human-interface-guidelines/buttons
[hig-typo]: https://developer.apple.com/design/human-interface-guidelines/typography
[hig-layout]: https://developer.apple.com/design/human-interface-guidelines/layout
[hig-tabbars]: https://developer.apple.com/design/human-interface-guidelines/tab-bars
[hig-sheets]: https://developer.apple.com/design/human-interface-guidelines/sheets
[hig-toggles]: https://developer.apple.com/design/human-interface-guidelines/toggles
[hig-textfields]: https://developer.apple.com/design/human-interface-guidelines/text-fields
[android-a11y]: https://developer.android.com/guide/topics/ui/accessibility/apps
[android-help-target]: https://support.google.com/accessibility/android/answer/7101858?hl=en
[android-webview]: https://developer.android.com/develop/ui/views/layout/webapps/targeting
[wcag-258]: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
[wcag-255]: https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html
[webkit-zoom]: https://github.com/WebKit/WebKit/blob/9ec93e33e5366c6adf18b85880168923b024f88f/Source/WebKit/UIProcess/API/ios/WKWebViewIOS.mm#L1903-L1904
[mw-tokens]: https://github.com/material-components/material-web/tree/main/tokens/versions/v0_192
[mw-filled-button]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-filled-button.scss
[mw-icon-button]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-icon-button.scss
[mw-fab-small]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-fab-primary-small.scss
[mw-fab-large]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-fab-primary-large.scss
[mw-tf]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-outlined-text-field.scss
[mw-select]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-filled-select.scss
[mw-list]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-list.scss
[mw-filter-chip]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-filter-chip.scss
[mw-radio]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-radio-button.scss
[mw-switch]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-switch.scss
[mw-tab-primary]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-primary-navigation-tab.scss
[mw-tab-secondary]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-secondary-navigation-tab.scss
[mw-navbar]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-navigation-bar.scss
[mw-topappbar]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-top-app-bar-small.scss
[mw-topappbar-c]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-top-app-bar-small-centered.scss
[mw-dialog]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-dialog.scss
[mw-sheet]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-sheet-bottom.scss
[mw-dp-docked]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-date-picker-docked.scss
[mw-dp-modal]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-date-picker-modal.scss
[mw-badge]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-badge.scss
[mw-slider]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-slider.scss
[mw-typescale]: https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-typescale.scss
[compose-tokens]: https://github.com/androidx/androidx/tree/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens
[compose-ics]: https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/InteractiveComponentSize.kt
[compose-tf]: https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/TextFieldDefaults.kt
[compose-menu]: https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/Menu.kt
[compose-btn-s]: https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/ButtonSmallTokens.kt
[compose-btn-xs]: https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/ButtonXSmallTokens.kt
[compose-btn-m]: https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/ButtonMediumTokens.kt
[compose-fab]: https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/FabBaselineTokens.kt
[compose-switch]: https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/SwitchTokens.kt
[compose-checkbox]: https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/CheckboxTokens.kt
[compose-navbar]: https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/NavigationBarTokens.kt
[compose-appbar]: https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/AppBarSmallTokens.kt
[compose-type]: https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/TypeScaleTokens.kt
[shadcn-ui]: https://github.com/shadcn-ui/ui/tree/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui
[shadcn-button]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/button.tsx
[shadcn-input]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/input.tsx
[shadcn-textarea]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/textarea.tsx
[shadcn-select]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/select.tsx
[shadcn-native-select]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/native-select.tsx
[shadcn-dropdown]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/dropdown-menu.tsx
[shadcn-toggle]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/toggle.tsx
[shadcn-checkbox]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/checkbox.tsx
[shadcn-radio]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/radio-group.tsx
[shadcn-switch]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/switch.tsx
[shadcn-tabs]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/tabs.tsx
[shadcn-dialog]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/dialog.tsx
[shadcn-drawer]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/drawer.tsx
[shadcn-calendar]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/calendar.tsx
[shadcn-otp]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/input-otp.tsx
[shadcn-input-group]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/input-group.tsx
[shadcn-badge]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/badge.tsx
[shadcn-avatar]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/avatar.tsx
[shadcn-skeleton]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/new-york-v4/ui/skeleton.tsx
[shadcn-combobox]: https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/combobox.tsx
[shadcn-3643]: https://github.com/shadcn-ui/ui/issues/3643
[shadcn-6823]: https://github.com/shadcn-ui/ui/issues/6823
[shadcn-pr-10889]: https://github.com/shadcn-ui/ui/pull/10889
[shadcn-cl-create]: https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2025-12-shadcn-create.mdx
[shadcn-cl-rhea]: https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2026-05-rhea.mdx
[tw-states]: https://tailwindcss.com/docs/hover-focus-and-other-states
