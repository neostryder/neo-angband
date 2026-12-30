# Changelog

All notable changes to Neo Angband are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project aims
to follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

As of 1.0.0, Neo Angband follows standard Semantic Versioning: a breaking
change to the API, save format, or mod interfaces is a MAJOR bump, a
backward-compatible feature is MINOR, and a fix is PATCH. This file is
maintained going forward - each notable change lands in the Unreleased
section and moves under a version heading when that version is cut.

**Only work that has SHIPPED appears here.** An entry is written when the code is
in the tree, never in advance of it: to a reader who did not write it, a
changelog describing intentions is indistinguishable from one describing
features, and they go looking for the feature. Work that is planned but not yet
implemented lives in [docs/PLANNED.md](docs/PLANNED.md).

An entry also has to matter to somebody playing the game or writing a mod.
Documentation wording, internal refactoring and test-only additions are not
recorded here. Bug fixes are, however small.

**A bug or a difference somebody outside the project reported gets their name
on the fix.** "Reported by `<name>`" closes the entry, with the name exactly as
they gave it in public (a GitHub issue author, a named commenter in a public
thread) - never a real name learned any other way, and never for a private
conversation. A fix nobody outside reported carries no such line.

Starting with this entry, an entry opens with one or more bracketed tags.
`[Visible]` marks a change a player would notice in the game or mod itself;
`[Internal]` marks one that touches only code, tooling, or a maintainer's own
workflow, with nothing for a player to see. A further tag (`[Security]`,
`[Balance]`, `[UI]`, `[Modding-API]`, `[Localization]`, `[Save-Compat]`,
`[Docs]`, `[Content]`, `[Compatibility]`, and others as they come up) names
what kind of change it is. Lists appear in this order and each is omitted
when empty for a release: Added, Changed, Removed, Fixed. Earlier entries
were not retagged.

`0.x` was the pre-release line, where every feature release bumped the MINOR
number instead (`0.9.0` was followed by `0.10.0` rather than `1.0.0`) and
`1.0.0` was reserved for this, the public release. The first-party mods
followed the same scheme, reaching `1.0.0` with the game - and a mod whose
released tag needs to be superseded takes whatever bump its actual change
warrants, because a published tag must never be moved: the game records the
commit a tag resolved to when the mod was installed, and a tag that has
since been retargeted is reported as moved rather than as the version it
still calls itself.

## [Unreleased]

## [1.23.0-beta.10] - 2026-12-30

### Added

- [Visible] [Modding-API] `ModProject.build()` now also accepts a readonly array of loaded packs, such as `build([core, dependency])`, and composes them as distinct packs. Callers supply Core and declared dependencies. Record ownership is preserved, missing dependencies are reported as before, and existing `build()` and single-pack calls remain valid.

### Fixed

- [Visible] [Compatibility] **The SDK checker accepts valid data-only mods, including the starter from ModForge's first tutorial.** It validates the original manifest with its schema envelope and reports unsupported schema versions instead of silently skipping them.
- [Visible] [Balance] **Cuts no longer keep characters with the Rock flag resting indefinitely.** Their cuts do not heal during complete rest, so rest ignores them, including with mod-configured rest effects. Poison and other conditions still count, as in upstream Angband.
- [Visible] [Save-Compat] **Timers for inactive item curses now stay at zero.** Old saves with negative curse timers load with those timers reset to zero. Active curses keep their timing and strength, as in upstream Angband.
- [Visible] [Compatibility] **When a store restocks, it now picks which items to remove in the same order as native Angband, given the same random choices.** (neostryder/neo-angband#525)
- [Visible] [Compatibility] **Starting equipment quantities are now rolled in the same order as in Angband, so a new character can start with different quantities than before from the same seed.** (neostryder/neo-angband#526)

## [1.23.0-beta.9] - 2026-12-30

### Fixed

- [Visible] Choosing a mod's new character or confirming its activation now asks for and starts that mod, even when both Borg and Squire are installed, and the new character uses that mod's birth presenter when it is eligible.
- [Visible] [Compatibility] **Digging now uses the weapon already in your hand when a tool in your pack would dig equally well.**
- [Visible] [Compatibility] **Artifacts that have their own activation message now show it when you activate them.**

## [1.23.0-beta.8] - 2026-12-30

### Added

- [Visible] [Modding-API] **Mods can ask for a player's offer during a store transaction.** Store negotiation API 2.10.0 lets a mod request an offer through a Core prompt while a store transaction is active, with a remembered offer as an optional suggestion. Core controls the prompt and checks funds, quantity, and ownership before committing the transaction. Mods supply the bargaining rules.

### Fixed

- [Visible] [Compatibility] **Successor birth now works with Squire and Borg enabled together.** The game uses the successor birth authorized for the active autoplayer, regardless of mod order. Ordinary birth still follows its regular behavior.

## [1.23.0-beta.7] - 2026-12-30

### Added
- [Visible] [Modding-API] Mod API 2.9.0 awaits in-process birth presenter decisions, so a mod can read saved preferences before choosing to run character creation, and a declined or failed presenter returns birth to Core.

### Changed
- [Visible] [UI] You can let the active autoplayer keep playing after its character dies and it creates a successor, until you take back the keyboard. The game still asks before an autoplayer plays any unrelated character you load.
- [Internal] [Security] Desktop packaging now uses tar 8 and node-gyp 13, which removes the tar 7 advisories from the locked dependency tree.

## [1.23.0-beta.6] - 2026-12-29

### Added
- [Internal] [Compatibility] The Windows desktop lab can now run without opening or focusing a game window.
- [Visible] [Modding-API] **Mod API 2.8.0 adds shop negotiation.** Mods with `registry:store` can accept, counter, change quantity, or cancel a trade using a player-known quote. Core checks each trade and reports when it completes so a mod can remember the agreed price.
- [Internal] [Modding-API] **Mod repositories gain three build checks.** The checks report Core exports beyond the compatibility promise, engine floors that trail the newest published Core version, and player-facing item text that reveals unidentified properties.

### Fixed
- [Visible] [Modding-API] An autoplayer's command to stand still in a shop entrance now opens the shop, just as a player's key does, but a rest turn does not.
- [Visible] [Modding-API] **The Mods screen recognizes six fields that Core reads from mod records.** The unknown-field check accepts `type` on monster spells, `light-curse` on ego items, artifacts, and curses, `curse` on ego items, and `exp` on classes.
- [Visible] [Modding-API] **Mods that replace the Mods screen can open a panel from the Game menu or the title screen.** The game opens its own Mods screen if the replacement fails. (neostryder/neo-angband#527)

## [1.23.0-beta.5] - 2026-11-17

### Added
- [Visible] [Modding-API] **Mods can annotate birth options and list changed options at the final confirmation.** The hook `birthOptionAnnotation`, or the policy `birthOptionAnnotations` (up to 64 rows), gives a birth option row a mark of up to 8 characters and a hint of up to 120 characters, shown on one line for the selected row. The hook or boolean policy `birthConfirmOptions` makes the final confirmation list every birth option the player changed from its default, with that default, before play starts, paging when the list is long. Both use capability `registry:ui-entry`, and the existing `birthConfirmNote` (160 characters) still works. (neostryder/neo-angband#392)
- [Visible] [Modding-API] **Mods can keep chosen object kinds out of store stock.** The policy `storeAllocationExclude` (capability `registry:store`) names up to 256 object kinds by content key, for example `staff--attunement`, that never appear in any store's random stock, including the black market. A rejected kind uses up one of the six stock attempts and the store draws again, as the original does with black-market candidates. Fixed staples, items the player sold, and saved stock are unchanged, and absent or empty keeps stock and random numbers as before. (neostryder/neo-angband#389)
- [Visible] [Modding-API] **Mods can mark a single artifact or ego as a light curse.** The `{ marker: "LIGHT_CURSE" }` form of `cursedLightRadius` also matches artifact and ego records marked `"light-curse": true`, so content can darken one artifact or ego, such as an artifact crown, without darkening every item of its base kind. The marker stays with the artifact or ego for the item's life, and removing a curse does not clear it. No shipped record has the marker.
- [Visible] [Security] **The Mods screen has a new "Mod compartments" setting that keeps mods apart from each other.** When it is on, each in-process mod runs in its own SES compartment with its own globals, and panel mods get filtered access to the page; the setting is off by default and takes effect after a restart. It slows the game: in 16 paired runs on one machine with nine mods, loading mods took about 7 seconds instead of 1, and turns ran about 30 percent slower. Mods that run in a Worker are unaffected, and in-process mods still receive live game objects, so a compartment does not isolate a mod as fully as a Worker does.

- [Visible] [Modding-API] **Mods can make the status line show remembered terrain.** With `statusTerrainFromMemory` (capability `registry:ui-entry`) set to true, the status line's terrain entry follows later upstream and uses remembered terrain and remembered traps, with a remembered feature shown as the feature it mimics, so a secret door shows as granite wall. When the player does not know the terrain underfoot, the status line shows no terrain and no trap, even if old trap memory is left over. Absent or false keeps the original status text, built from the true terrain.
- [Visible] [Modding-API] **Mods can choose which timed effects a complete rest waits out.** The `completeRestEffects` policy (capability `registry:command`) takes a list of up to 64 timed-effect names that replaces the game's ten standard effects. An empty list means no timed effect blocks a complete rest, and null or an absent policy keeps the standard ten. The policy is folded last-answer, so the last mod in load order wins.
- [Visible] [Modding-API] **Mods can make cursed light sources give no light.** With `cursedLightRadius` (capability `registry:ui-entry`) set to true, a wielded item with an active curse or the sticky flag gives no light. Absent or false keeps the original behavior, where a cursed light still shines.
- [Visible] [Modding-API] **Mods can set how often archer monsters shoot before keeping their distance.** `monsterArcheryFrequency: { greaterThan: N }` (capability `registry:monster`, N from 0 to 100) sets the archery frequency a monster with archery spells must exceed before it prefers to keep its distance, using a strict bound. Without the policy the original test applies (frequency below 4).
- [Visible] [Modding-API] **Mods can make ball FORCE effects push from the blast center.** With `forceFromBlastCenter` (capability `registry:projection`), FORCE effects from balls push targets away from the blast center in place of the caster, and a target standing on the center is pushed at a random angle. Bolts and beams still push from the source. Without the policy, all FORCE effects push from the source.
- [Visible] [Modding-API] **Mods can make the player forget unlit impassable terrain underfoot.** With `forgetUnlitImpassableTerrain` (capability `registry:projection`), the player forgets remembered impassable terrain underfoot when their light is zero or less and they lack UNLIGHT. Without the policy, only blindness causes this.
- [Visible] [Modding-API] **Mods can switch monster lore to the later upstream rules.** `monsterLoreCompleteness` (capability `registry:monster`) applies the later upstream rules for monster lore masks, for when lore counts as fully known, and for what a first sighting teaches.
- [Visible] [Modding-API] **Mods can limit theft penalties to a monster's own drops.** With `monsterOwnDropThefts` (capability `registry:monster`), a successful theft by the player counts against a monster's later treasure only when the stolen item was that monster's own drop. The count stops at 65535.
- [Visible] [Modding-API] **Mods can set the number and placement of general traps on classic levels.** `trapAllocation` (capability `registry:room`) sets the trap count as a die roll bounded by depth, min, max, and a divisor, each an integer from 1 to 256, and places the traps in rooms, corridors, or both. Room, vault, and junction traps are unchanged. Without the policy, general traps go in corridors only.
- [Visible] [Modding-API] **Mods can change how many random artifacts a new random-artifact character can find.** `randartSetSize: { multiplier }` (new capability `registry:randart-size`) scales the set, clamped to 0.25 through 4 times the standard count and capped at 4096, and fixed artifacts keep their indices. The chosen size is saved with the seed, so removing the mod later leaves a saved set unchanged. The character sheet and the character dump name the mod and its multiplier. (neostryder/neo-angband#378)
- [Visible] [Modding-API] **`inspect.simulateLoadout(change)` returns known combat and spell summaries.** Each result covers both the current and the hypothetical loadout: blows per round, average damage per round with known brands and slays (null when unarmed), and each learned spell's mana cost and fail chance. The spell list requires `state:spells.read`. The call spends no energy or random numbers and teaches the player nothing.
- [Visible] [Modding-API] **Map cells from the `view` read gain a `vault` field.** The field records whether the player last saw that square as part of a vault. It comes from the player's memory of the square, so it stays set after the square leaves view and does not follow the live cave flag.
- [Visible] [Modding-API] **Mods can remove up staircases when forced descent is on.** With `forcedDescentStairs` (capability `registry:room`) set to true and the forced descent birth option on, random stair allocation and room or vault stairs place no up staircase, and CREATE_STAIRS on a quest or bottom level does nothing ("Nothing happens!"). Stair connectors that the level seed places from the previous level, including the arrival stair, stay, so a seed still reproduces its level. Absent or false keeps stairs and random numbers unchanged.
- [Visible] [Modding-API] **Mods can base missile critical chances in item information on the inspected loadout.** With `missileCritFromState` (capability `registry:effect-info`) set to true, item information computes bow and throw critical chances from the state it was given instead of the live player state, matching a later upstream fix. Combat rolls are unchanged.
- [Visible] [Modding-API] **Mods can add Angband 4.0.5 searching as a command.** Under `classicSearch` (capability `registry:command`), a mod registers a `turn: true` command with `hostOperation: "classic-search"` or `"toggle-classic-search"`, and the game runs active searching or continuous search mode, which costs ten speed, doubles regeneration, searches while moving, and shows the status "Searching". The mod learns about hidden traps and doors only through the messages and map the player sees, and the command works the same for in-process and Worker mods.
- [Visible] [Modding-API] **Mods can add a -more- pause after chosen messages.** The `messagePauseAfter` hook and policy (capability `registry:message`) take up to 256 literal message prefixes, and a matching message is followed by a -more- pause, so the object level feeling "You feel that ..." can stay on screen. (neostryder/neo-angband#391)
- [Visible] [Modding-API] **Mods can add a closing line to the tombstone, the winner screen, and the character dump.** The `runEndLine` hook and policy (capability `registry:ui-entry`) give one plain line of up to 72 characters, shown on the tombstone and winner screens and under the cause of death in the character dump. A policy lists 1 to 256 alternatives, and the game picks one deterministically from the run's outcome, name, turn, and seed. (neostryder/neo-angband#393)
- [Visible] [Modding-API] **Mods can follow birth option focus and show a note before play starts.** The `birthOptionHighlight` hook tells a mod which birth option has focus, with its full name, description, value, and default. The `birthConfirmNote` hook (capability `registry:ui-entry`) shows a plain note of up to 160 characters that the player dismisses with one key before play starts. (neostryder/neo-angband#392)
- [Visible] [Modding-API] **Mods can read and rewrite help screens by paragraph.** Help screens give mods the page as classified groups (paragraph, table, key hints, art, and aligned) before layout. `helpText` can rewrite a whole paragraph, and the game wraps the new text to the screen width. (neostryder/neo-angband#280)
- [Visible] [Modding-API] **The command browser shows mod row hints.** The hint from `MenuTransformRow.hint` appears for the selected command, as it already does in other menus. (neostryder/neo-angband#147)
- [Visible] [Modding-API] **Mods can give content the `ATTUNE` effect.** Content records can select `ATTUNE`, which teaches one unknown rune on a wearable item or identifies an unknown flavor on any other item. No core object uses it. (neostryder/neo-angband#389)
- [Visible] [Modding-API] **Loadout simulation can use remembered shop stock.** When the player is away from a shop, `view.simulateLoadout` and `inspect.simulateLoadout` accept an item from that shop's last observed stock, and the result lists items taken from memory in `fromMemory`. Stock the player never saw stays unavailable.
- [Visible] [Modding-API] **Mods can read the player's chosen setting values.** A mod's `hooks`, `policies`, and `armed` functions receive `context.settings`, a frozen record of the mod's own declared manifest settings with the player's values, both in-process and in a Worker, and no capability is needed. Unset settings take their defaults, out-of-range numbers are clamped and snapped to the declared step, and undeclared keys are left out. A setting marked `requiresReload` applies after a reload. (neostryder/neo-angband#390)
- [Visible] [Modding-API] **Mods can limit cursed darkness to marked items.** `cursedLightRadius` (capability `registry:ui-entry`) also accepts `{ marker: "LIGHT_CURSE" }`, and then only an item whose object content record, or an active curse's curse content record, has `"light-curse": true` gives no light. An unrelated curse or the sticky flag alone still shines, and no shipped record has the marker. The `true` form is unchanged.
- [Visible] [Modding-API] **Mods can make flag intersections report removed bits.** With policy `flagIntersectionResult` (capability `registry:rune`) set to `"removedBits"`, a flag-intersection call given a `FlagSetContext` reports whether bits were removed, matching later upstream. A call without a context keeps the original result.
- [Visible] [Modding-API] **Mods can skip derived updates when experience leaves the level unchanged.** With policy `experienceUpdates` (capability `registry:command`) set to `"levelChangeOnly"`, an experience gain or loss that keeps the same level skips the derived updates to bonuses, hit points, mana, and spells, matching later upstream. Random numbers are unchanged.
- [Visible] [Modding-API] **Mods can restore object knowledge and monster noise when a character loads.** With policy `loadRehydration` (capability `registry:rune`) set to `{ objectKnowledge: true, noise: "restoreOrRebuild" }`, loading a living character makes floor, carried, and store objects and their curses show what the player's learned runes reveal. Missing monster-hearing noise is rebuilt from the last noise source the save recorded, matching later upstream, and saves made with the policy still load without it. A save from before this change has no recorded source, so its noise stays silent until play resumes.
- [Visible] [Modding-API] **Mods can register named views of the map display, and the player cycles through them with F6 or the Game menu row `Cycle view`.** The row shows the current view's proper name, and the Neo Angband (glyph) view always comes first in the cycle. The chosen view is saved per install in the settings field `activeView`, and F6 can be rebound in the keymap. A mod registers a view under the `display:replace` capability, either as an API 2 Worker `display.replace(describe)` registration or, for a first-party in-process mod, as a `presentation.frontend` factory. If a view fails or stops renewing its frame lease, the game skips it until the next reload, returns to the Neo Angband view, and shows a notice, and the Mods screen shows the reason. Previously a mod could take over the display only as one contested slot, so two such mods could not coexist. (neostryder/neo-angband#417)
- [Visible] [Modding-API] **The `armed(context)` controller hook now receives `context.armed`, the same boolean as `mod.meta.controllerArmed` in both runtimes.** It is true when the save records that this character has been armed for an autoplayer, including after a Ctrl-Z confirmation and reload. Reading it needs no `engine:access` grant and no profile or save management grant, so a controller mod such as Squire can drop `engine:access` if that was its only reason for it. Arming still does not grant keyboard ownership or skip the session consent dialog. The manifest checker also reports `input:controller` through the undeclared-capability diagnostic when an API 2 or legacy controller declaration leaves it out. (neostryder/neo-angband#376)

### Changed

- [Visible] [Modding-API] **The game implements mod API 2.7.0, up from 2.1.0 in the last release.** Version 2.7.0 adds named front-end views and the `context.armed` read. A mod declaring `">=2.0.0 <3.0.0"` loads as before. A mod that needs a 2.2.0, 2.3.0, 2.4.0, 2.5.0, 2.6.0, or 2.7.0 addition declares that version as its lower bound, for example `">=2.7.0 <3.0.0"`, so an older game refuses it with a version message instead of ignoring the declaration.

### Fixed
- [Visible] [UI] **The title screen no longer says Neo Angband is waiting for AnybandUI to download when AnybandUI is installed but turned off.** With the Neo look chosen, the screen now says AnybandUI is turned off and offers an (E)nable AnybandUI row (key E), which turns it on with the same checks as the Mods screen and reloads the game. A missing install still shows the download message.
- [Visible] [UI] **The text-mode bitmap font is no longer stretched out of proportion.** With AnybandUI on or off, the font used to be stretched to the cell size. It is now drawn at the largest whole-number scale that fits the cell, centered, with no smoothing. Cells smaller than one glyph keep the old stretched drawing. Grid geometry, tile sizes, and tile packs are unchanged.
- [Visible] [UI] **Some out-of-date text on the Mods screen is corrected.** The autoplayer speed help now says there are four speeds instead of three, and the desktop notes say the shell opens one terminal window. The notes on installed mods now say the game records a mod's repository and file digests and blocks replacements from a different repository, instead of describing a check against a digest shipped inside the game. The folder help says a mod folder holds `manifest.json` plus one `.json` per kind of record it changes, and the stop-using hint says installed mods stay.
- [Visible] [Parity] **The end screen now stays up until a key is pressed.** After the character dies, retires, or wins, the tombstone or the winner's crown waits for a key, as in the original. Before, the map was drawn over it at once, so the player never saw it. (neostryder/neo-angband#393)
- [Visible] [Modding-API] **Mods now see saved settings the first time their hooks run.** `context.settings` holds the player's saved setting values the first time a mod's hooks and policies run at startup, so a setting can shape a new character. Before, the first evaluation saw an empty record, so a random artifact set multiplier saved at 4x still built a 1x set. (neostryder/neo-angband#390)

- [Visible] [Parity] **The repeat key `n` now repeats a counted rest.** After resting with a count, such as `R` then 50, `n` repeats the rest as the original does, where before it repeated a single turn of holding still because the browser and desktop shell ran rest as a series of hold commands instead of the game's own rest action. A command a mod marks as background no longer replaces what `n` repeats.
- [Visible] [UI] **The desktop app now remembers the profile sync folder and each mod's backup folder across updates.** Before this fix, every update made you pick the folder again and started a new subfolder, so old backups stayed behind and two computers on different app builds never shared sync files. On first use after updating, the game adopts your existing folders and renames the old subfolder when it is safe to do so, without deleting any files. An updated mod still needs your approval before it can use the folder. (neostryder/neo-angband#498)
- [Visible] [Modding-API] **The `wield` command now honors `args.slot` for a ring when it names an empty ring slot.** Previously, when another ring slot was also empty, the ring went to the hand the game would have picked.
- [Internal] [Save-Compat] **Saves with out-of-range player experience now fail to load with a clear error.** This covers maximum experience below 0 or above the game's cap, current experience below 0 or above the maximum, and experience that is not a whole number. Such saves previously loaded a broken character.
- [Visible] [UI] **The update check and the Mods screen's mod lists no longer use up GitHub's hourly request limit and then fail everywhere.** Both now share one cache of GitHub's answers: an answer is reused for ten minutes, then refreshed with a conditional request that does not count against GitHub's limit of 60 anonymous requests an hour when nothing changed. When GitHub refuses a request for being over the limit, the game sends nothing to GitHub until the time GitHub gave and remembers that wait across a restart, though a wait longer than one hour or an ordinary GitHub error such as a 404 or 500 never pauses reads. During a wait, the update screen says "Could not check for updates right now." with the minutes left, and the mod lists show the last answer they had. (neostryder/neo-angband#493)
- [Visible] [UI] **Pressing Ctrl-Z when an enabled autoplayer mod did not start now names the mod instead of saying "You do not have an autoplayer mod installed."** The message says the mod failed to load, or that it is not running when it is held back, for example while it waits for the player's consent. Both messages point to Mods in the Escape menu, which shows the reason. A mod that loaded with only a warning about outdated features is not reported as failed. (neostryder/neo-angband#482)
- [Visible] [UI] **The Mods screen no longer labels a code mod imported from a zip "(trusted)".** That mod runs in an isolated sandbox and asks for each permission, but it took its label from the folder list it was found in. The label now comes from what the game finds about the mod itself: only a first-party mod shows "trusted" (runs inside the game) or "sandbox" (runs isolated), and every other code mod shows "third-party". (neostryder/neo-angband#484)
- [Visible] [UI] **An enabled unreviewed mod whose code is off can now be acknowledged from the Mods screen.** An unreviewed (third-party) mod's code stays off until the player reads the unreviewed-mod notice and agrees, and once the mod was not loaded the Mods screen had no way to open that notice again. The mod's own menu now has a row that opens the notice, with a hint that its code stays off until the player reads it and agrees. (neostryder/neo-angband#483)
- [Visible] [UI] **The permission and unreviewed-mod notices now wrap instead of losing the end of a sentence past the right edge of the screen.** Lines break inside the width the game actually draws. (neostryder/neo-angband#481)
- [Visible] [UI] **The detail pane in the mod browser (Mods screen, Browse) now wraps its Version, Installed, Download, and Engine lines instead of cutting them mid-word.** At 80 columns these lines ran past the pane's edge, which could hide the end of the Engine line: the warning that the mod will not run on this version of the game. They now wrap at any pane width, and each continued line starts under the value, not under the label. (neostryder/neo-angband#424)
- [Visible] [UI] **Starting a new character from another profile's row on the title screen now accepts a mod turned on only through load-order.json.** A mod manager writes that file, and the check used to read only the profile's own saved list of enabled mods, so the start failed. The check now uses the same set of enabled mods the game loads and counts only what that profile keeps, so a mod staged for the current browser session or added with the ?mods= address override does not count for another profile. A mod the player turned off in that profile is still refused. (neostryder/neo-angband#491)
- [Visible] [UI] **The desktop app's background profile sync no longer opens a mod's system permission dialog on its own.** Each background check asked for the sync folder, which could open the dialog even before the player had chosen a folder. Now only choosing a folder opens it, and a background check for a mod with no remembered folder asks nothing and finds no folder.
- [Visible] [Security] **A mod installed from GitHub now contains the files the Mods screen found, even if the repository owner moves its release tag.** The game used to download files by the tag's name, so an owner who moved the tag to another commit after the player saw the mod and its permission summary could swap in files the player never reviewed. Every file now comes from the commit the Mods screen found and is checked against the checksum GitHub lists for it when there is one, and if that commit is missing or a file does not match, the install stops and asks the player to refresh the repository. (neostryder/neo-angband#470)
- [Visible] [Security] **A code mod can no longer slow the game or use up its memory with one huge message.** Code mods from outside the project talk to the game by messages of up to 64 KiB each, but the game copied a whole message before checking its size. The game now measures each message as it reads it and refuses it as soon as it passes 64 KiB, before copying anything, and normal messages work as before. (neostryder/neo-angband#472)
- [Visible] [Security] **A content mod can no longer make the game try to build a list over four billion entries long.** A mod that changes one item in a list by its position could name position 4294967294, and the game tried to make the list that long. The game now refuses a position above 65535 or more than one past the end of the list, reports the problem while loading the mod, and leaves that record as it was. (neostryder/neo-angband#471)
- [Visible] [Security] **Scanning a backup folder in the browser no longer loads oversized character files into memory.** The game read each .neochar file before checking it against the 5 MiB import limit. It now checks the size first, so an ordinary scan skips an oversized file and a request to import one shows a message explaining why. (neostryder/neo-angband#473)
- [Internal] [Security] **Importing a damaged old save now gives a clear error instead of reading past the end of the file.** When an old-style save is cut short in its header, in a section's header or contents, or in the padding after a section, the game stops before it runs off the end. The error names the part that is missing. (neostryder/neo-angband#474)
- [Visible] [Modding-API] **In-process autoplayer controllers now start after the Ctrl-Z prompt.** An in-process controller starts once the player confirms the Ctrl-Z autoplayer prompt and the game reloads, as Worker controllers already did. The manifest checker now warns when a mod declares a controller without the `input:controller` capability.
- [Internal] [Content] **Compiled game data rejects out-of-range values as later upstream does.** The checks reject monster life-drain outside 0 to 100, negative spell levels, spell or monster experience past the integer limit, and monster depth past the maximum dungeon depth. Valid data is unchanged.
- [Visible] [UI] **The desktop app now remembers a mod's desktop access approval, such as Quality of Life's backup folder, so the system "Allow desktop access" dialog appears only the first time.** The approval carries over when the mod updates, and the dialog asks again only when the mod requests more access. Revoking the mod's access clears the approval, and canceling the dialog lasts until the game closes. Startup no longer waits on the dialog because the boot-time backup check skips mods not yet approved, and the dialog now opens in front of the game window. (neostryder/neo-angband#506)
- [Visible] [UI] **Updating mods from the Mods screen works again, and the new version stays installed.** Before, the confirmation screen sat with no progress after the permission questions, and restarting the game undid the update with "This mod's files or permissions changed. Review its permissions again." The Mods screen now shows each mod and file as it downloads, keeps your permission answers for the new version, and stops with an error if a download stalls for 30 seconds. Updating a single disabled mod no longer fails with "This mod is not installed." (neostryder/neo-angband#504)
- [Visible] [UI] **Mod items in the Game menu, such as Quality of Life's "Loadouts..." and "Compare gear...", open their windows again.** The Game menu now closes before the mod's window opens. Before, the open menu kept the window from opening, and the game showed a message that wrongly blamed a permission prompt. (neostryder/neo-angband#508)

## [1.23.0-beta.4] - 2026-11-14

- [Visible] [Security] **After the player consents, a Worker mod can add bounded behavior to eight registry domains: effects, rooms, profiles, blows, glyphs, randarts, vocabulary, and gameplay menu rows.** Each domain takes validated data and runs through host primitives. Before the behavior activates, the host saves marks that make the character permanently unscorable and nondeterministic. The host rejects stale or revoked requests, and it falls back if consent is revoked or the Worker stalls. Engine access stays closed until persistence is atomic. The registry wildcard also stays closed until every domain it covers has a Worker mechanism.
- [Visible] [Security] **With consent, Worker mods can propose a character and request desktop backups.** A proposed birth goes through legal, host-owned steps and ends on a summary the host draws, and only the player can accept that summary. The UI replacement wildcard now covers all six families. Each desktop backup write asks for native confirmation and follows a single-use plan checked against current authority. Filenames and text are bounded and stay inside the installation's own subfolder. A save backup can point to a host-held file by opaque id without uploading the file's bytes.

- [Visible] [Security] **After consent, Workers can request bounded spawning and share published JSON.** The player is asked for every spawn, and the permanent scoring consequence is saved before anything is created. Published data goes out under the host-owned publisher id as JSON copies, within quotas, and leaves a permanent publication record. Saves and run reports keep both consequences. The SDK now has types for the Worker profile rename method.
- [Visible] [Security] **Workers can request content installs the player confirms, session packs, repository lookups, exits, and wizard testing on a detached save.** Each content install follows a single-use plan bound to the measured bytes. The host refuses code and capability grants, and installs stay switched off. A session archive cannot reuse an id that is already installed. Repository lookups return metadata and file names only. Wizard commands need proof that the save is permanently detached, and the character must be unscorable.
- [Visible] [Security] **With consent, a Worker mod can replace menus, screens, the map, and the Mods screen by sending data the host draws.** The host bounds descriptions and glyph frames and validates every selection. The player keeps the dismissal and permission controls. Stale or slow answers are rejected, and mod drawing pauses while a Core dialog is open.

- [Visible] [Security] **Worker mods can read hidden state once the player consents.** Either explicit truth grant opens bounded truth snapshots, whoever wrote the mod. Before building a snapshot, the host saves the permanent unscorable mark and the provenance record. If that save fails, the read is refused. Replies are dropped after revocation. The map grant also includes monster and race truth, while the monsters grant gives no map access.
- [Visible] [Security] **Worker mods can request bounded management operations, and the player confirms them.** A mod can run profile operations only on profiles it created. Character operations take opaque ids that the player selects. A cheat change saves its scoring consequence before it applies. Before committing, every management request is checked again against grants, payload bindings, epochs, and plans. Workers cannot write permission decisions, and they have no access to installs, session packs, quit, exit-to-title, or wizard operations.
- [Visible] [Security] **First-party Workers get capabilities under the same eligibility rules as other Workers.** They are still refused broad presentation and unavailable domains, and the implemented simple grants need player consent.

- [Visible] [Security] **Worker mods can request the game's pure authoring library.** The host stages a fixed module graph for preparing and validating drafts locally. The graph exposes no installation, no session loading, and no live host library.

- [Visible] [Security] **Worker mods can request text replacements and grid regions that the host draws.** Messages, vitals, status, and additional rectangles each need their own grant. The host bounds text and geometry and accepts only fixed style tokens. Mod output is hidden while a host dialog is open.

- [Visible] [Security] **Worker mods can request interface option changes, keybinding edits, and named visual filters.** The broker rejects changes to birth, cheat, and score options. Keybinding edits apply to the current keyset only, and recovery keys are protected. When a host dialog opens, key capture is canceled and mod presentation is hidden.

- [Visible] [Security] **The controller and hidden-information marks apply to mods from every author.** Any mod controller makes its character permanently unscorable and its save nondeterministic. Either truth grant permanently marks the affected characters unscorable, and a truth read gets no reply until that mark is saved. Saves and run reports keep capability-use provenance separately from controller history, which can be truncated, and from mod-owned bags. The consent text discloses access to unseen creatures and the map grant's monster and race access. Worker capability eligibility has not changed.
- [Visible] [Security] **First-party API 2 code now gets engine and presentation access only within its declared permissions, and player refusals apply to it.** Each live presentation facility needs its own grant. Profile roll-on waits for controller confirmation no matter who wrote the mod. Worker capabilities and execution tiers have not changed.
- [Visible] [Security] **On desktop, each installation needs native consent before it can use the network or backups.** The main process ties that authority to the mod id and payload digest, approves each network destination, and cancels requests once consent is revoked. Backup files live in a separate subfolder for each installation. Listing backups returns names and sizes, and reading a file's text needs its own native confirmation. The game asks again after a restart. A new installation gets no access from existing backup folders or credential records.

- [Visible] [Security] **A mod permission decision needs a measured payload and a fresh choice made in the host.** First-party code loads from retained measured bytes. Permission checkboxes start unchecked, and each dialog shows the mod id, repository, and digest. A profile copy carries only the enabled-mod selections. A session archive cannot reuse an installed id or grant itself permissions through page storage. Management responses sent to mods leave out private decisions and settings. Executable session imports and headless runs without measured bindings are refused.
- [Visible] [Security] **If any isolation global survives lockdown, the Worker mod fails closed.** The frame authenticates boot with a single-use nonce and a port handshake. Module source never travels in window messages, and the frame forwards only bounded JSON with no Worker handles. The game-page CSP ships as report-only, and runtime data: imports stay confined to the sandbox.
- [Visible] [Mods] **A mod's title-screen action that asks the player a question (ui.title.choose) now shows that question instead of having the title screen drawn over it.** The title screen now waits for the action to finish. Before this fix the question was hidden while a key press still answered it, and this blocked the Squire mod's new-character question. (neostryder/neo-angband#496)
- [Visible] [Security] **The desktop app now asks before opening a web link that the game or a mod requests.** It shows the full address first, and it refuses addresses on the local network or the player's own machine and addresses that carry a user name or password. (neostryder/neo-angband#497)
- [Visible] [Security] **The desktop app no longer lets the game or a code mod open extra copies of the game window.** Every request for a new window is now refused, and web links still ask the player before they open in the browser. (neostryder/neo-angband#497)
- [Visible] [Security] **The desktop app now refuses shortcut-style links (junctions and symbolic links) placed inside the save, mods, or override folders.** Loading and saving characters, loading game and mod files, and storing imported mods all refuse these links, and saving also refuses a file that is hard-linked to another file. A folder linked in from somewhere else still works, such as a profile moved with a junction, /home linked to /var/home on Fedora Atomic, or a mods folder a mod manager set up as a junction. (neostryder/neo-angband#497)
- [Visible] [Security] **The desktop app now checks the backup folder again and asks before replacing a backup.** Before any bytes are written, the game confirms that the chosen folder is still the same folder when the file is opened and asks the player before it replaces an existing backup. (neostryder/neo-angband#497)
- [Internal] [Security] **The desktop app now accepts bug report and mod archiving requests only from the game's main page.** Frames embedded in the page can no longer write a bug report file or archive an imported mod ZIP. (neostryder/neo-angband#497)
- [Visible] [Security] **In the browser, the backup folder and the folders mods use for their own files now follow the same rules as the desktop app.** Each file needs a safe name with the expected extension, replacing a file asks first, and a folder holds at most 200 files, 8 MiB per file, and 256 MiB in total. Character files are still held to the 5 MiB import limit. (neostryder/neo-angband#497)
- [Visible] [Security] **A mod ZIP that would unpack too large is now refused at the start of the import.** The game compares the total size the ZIP lists for its contents against the limit before unpacking anything, so an oversized import no longer fails partway through. This also covers a sandboxed mod's content archive and importing several ZIPs at once. (neostryder/neo-angband#495)

### Added

- [Visible] [Modding-API] **Third-party mods can now play the game as autoplayer controllers once the player grants their permissions.** Public mods can also observe gameplay keys and register commands, and they can add rows to the title screen and the game menu. Before, only the game's own mods could take the keyboard as a controller. Public API 2 code always runs in an isolated Worker that the host checks on every message, and the game page draws its own consent dialog bound to a digest of the mod's files and requested permissions. A public controller needs a second dialog each time a save is loaded or resumed, and starting one marks the character unscorable and the save nondeterministic.
- [Visible] [Modding-API] **The run report now carries the game's seed and birth state, so a mod can journal a run for replay.** `RunReport`, the payload of `event:run-end`, has three optional read-only fields: `seed` (the original master seed), `birthRngState` (the random-number generator state accepted at birth, before character and world generation, as `{ quick, value, state, stateI, fixed, fixval }`), and `birthOptions` (the birth options chosen for the character). The seed follows the original stream through the birth reload and through save and load, older saves load unchanged without these fields, and a character created by reincarnation omits `birthRngState` because it continues the earlier stream. The lab hook's `seed()` reports the same value, or `undefined` when unknown, and a replay also needs the same birth path, code, and controller policy. (neostryder/neo-angband#431) Reported by diegoami.
- [Visible] [Modding-API] **`ctx.saves.load(id, { resumeAutoplayer: true })` hands a loaded character to your autoplayer.** Before, a loaded save never gave the keyboard back to a mod's autoplayer, so an unattended run that loaded a stored character stopped and waited for the player. The option matches `create`'s and is also accepted by the API 2 `saves.load(id, options)`. (neostryder/neo-angband#430) Reported by diegoami. Fixed by diegoami.

### Changed

- [Internal] [Compatibility] The published core, content, and mod-sdk packages now declare Node 26 or newer in `engines`. Mod authors on Node 22 or 24 get an engines warning at install, and npm stops the install only if `engine-strict` is set. The game is unaffected because browsers and the desktop app bring their own runtime. The desktop app now runs on Electron 45.
- [Visible] [Security] **On desktop, mod requests to private and metadata destinations are refused.** The relay checks DNS before each request and again when it opens the connection, redirects included. It caps request rates and headers and strips raw authorization headers. Backup writes refuse Windows device names and linked files, stay within file and byte limits, and ask before each replacement. Quit and update actions also ask first in a native dialog. These checks do not authenticate individual mods in the shared game page.
- [Visible] [Modding-API] **The game now implements mod API 2.1.0, up from 2.0.0.** The minor version rises because this release adds features. The new `input:controller` and `input:observe` permissions let third-party mods run controllers and watch gameplay keys. The release also adds the `resumeAutoplayer` option on `saves.load` and the `seed`, `birthRngState`, and `birthOptions` fields on the run report, and the `input-flush` event now fires. A mod that declares `">=2.0.0 <3.0.0"` loads as before. If a mod needs any of these additions, declare `">=2.1.0 <3.0.0"` so an older game refuses it with a version message instead of failing at run time.
- [Visible] [Modding-API] **Repeated `view` reads at the same wait for input no longer rebuild the known world.** The object a read such as `view.player()` or `view.monsters()` returns is now built once per wait for input, frozen, and handed back to every later read at that wait, where before each call built and copied the known world afresh and cost one autoplayer mod about 3.5 seconds of a 21 second run. The reuse ends when the game takes a turn, changes level, or sets a target, and a read made while a game event is being delivered is always built fresh. Read results are unchanged apart from speed, and the shared object is frozen and cannot reach live state.
- [Visible] [Modding-API] **The known player's `status` gains `countdown`, a number that rises by one each time the game counts any timed effect down.** That happens once per world tick while any effect is running out, so a stall check can now tell waiting out an effect, such as a stun that stays "Stun" for ten turns, from being stuck. Two reads with the same `countdown` and the same grades mean nothing counted down between them. The number does not tell how many turns any effect has left, starts at 0 each session, and is not saved.
- [Visible] [Modding-API] **Every known item now has an `objectId`, and chests have `trapKnown`.** An item that is carried, worn, in the quiver, on the floor, or in the home keeps the same `objectId` from the first read that shows it until the session ends, through a pickup, a drop, and a trip to another level, and a floor item read while in view keeps its id after it falls out of view, so a mod can tell the stack it dropped from the stack at its feet even though `itemKey` turns a carried item's `gear:` key into a position-based `memory:` key on the floor. Dropping part of a stack gives the dropped part its own id, shop wares have no `objectId`, and ids are not saved, so a reloaded game hands out new ones. Only chests carry `trapKnown`, which becomes true once the character has learned the chest's trap, and from then on `pval` holds the trap's strength with 0 meaning no trap, while before that `pval` reads 0 whether or not the chest is trapped, so a mod should open the chest or search it first.
- [Visible] [Modding-API] **The known player gains `slainUniques`, a list of `{ raceIndex, raceId, name }` for each unique the character has killed.** Entries come in race order, and `raceId` appears when the race has a namespaced id. The list is built from the character's own kill record, the one the knowledge menu shows, so it leaves out uniques killed by anything else or before the character was started and gives no kill count. A mod that needs to know Sauron is dead looks for his race in the list.
- [Visible] [Compatibility] **Public API 1 code is refused on the game page.** Legacy in-process code runs only in a lab build opened with `?labprocess=<mod-id>`, and the mod must declare `engine:access`, be granted it, and have its content approved. The headless runner runs folder mods with code only when it starts with `--unsafe-in-process`.
- [Visible] [UI] **Mod consent dialogs now use the look of the black Angband screen.** The permissions dialog and the "Automatic gameplay" dialog show a black panel with light grey monospace text and white bold headings. The mod's name is yellow, the buttons are outlined, the focus ring is yellow, and the page behind is dimmed. Focus still starts on Cancel, and Escape still declines.
- [Internal] [Docs] **The mod API 2 migration guide now starts with what to do and what happens if you do nothing.** Its tables of the old context and plugin entries show where each entry went, including the keyboard controller and presentation entries. The release guide now names the kind of evidence behind each claim that a game version and a set of mods work together, and it keeps one kind of evidence from standing in for another.

- [Internal] **Lab builds of the desktop game (bundled with NEO_ANGBAND_LAB_BUILD=1) can now send a GitHub token to api.github.com, so mod install and update checks no longer share GitHub's anonymous limit of 60 requests an hour per address, which several lab runs on one machine used up.** The lab launcher sets NEO_ANGBAND_LAB_GITHUB_TOKEN for one run, and the desktop shell removes the value from its environment as it starts and adds it as an Authorization header to GET requests on api.github.com for a repository's tags, its releases, one release by tag, and one tag's file tree, covering both the page's requests and the shell's own update lookup (packages/desktop/src/lab-github-auth.ts). A mod running in the page cannot use it for other GitHub requests such as writes or account reads. No other host receives the token, the shell never logs or stores it, and release builds ignore the variable and stay anonymous.

### Fixed

- [Visible] [Modding-API] **`disturb()` now fires `event:input-flush`.** The event was declared and grantable but nothing fired it. It now fires at the end of every disturbance, as upstream's `disturb()` does, even when nothing needed cancelling, so a mod with the `event:input-flush` grant can stop a multi-step action when the character is hit, a monster comes into view, or a rest ends. (neostryder/neo-angband#414) Reported by diegoami. Fixed by diegoami.
- [Visible] [Save-Compat] **Starting a permitted autoplayer with Ctrl-Z no longer shows a stray "Saving failed." warning during the reload.** A save requested before the page can write saves now waits, and one catch-up save is written as soon as boot reaches the point where saving works. Saving after boot is unchanged.
- [Internal] [Security] **A backup folder purpose id in the desktop game must now be 1 to 64 lowercase letters, digits, and hyphens starting with a letter or digit,** since the id becomes part of a file name in the user data folder and an id such as "x/../../sentinel" could point a forget request at a JSON file outside it. A purpose id that does not match is rejected before any file is read, written, or deleted.
- [Internal] [Security] **The desktop shell now rejects an update download in the installing process when the release is not newer than the installed version or its tag is not a version.** The page already applied this rule when choosing an update, but any script in the page can call the update bridge with any tag, and because the save format only moves forward, an older engine can damage characters it cannot read.

## [1.23.0-beta.3] - 2026-11-05

### Fixed

- [Visible] [Compatibility] **When the terrain of a grid the player can see changes during play, the remembered map now updates to the new terrain right away, as in Angband.** This applies when a door opens or closes, a wall is tunneled, or a rubble pile is cleared. Before, the remembered map kept the old terrain for that grid until something else refreshed it, so a program that plans from the remembered map, such as the Borg, treated a door it had just closed as still open and tried to close it again every turn while the game clock stood still. Grids the player cannot see are left alone, as before. Reported by diegoami.

## [1.23.0-beta.2] - 2026-10-30

### Fixed

- [Visible] **A new install of a beta build now starts on the beta channel.** It used to start on stable, which only offers mods written for the old mod API and never finds a newer beta. Beta builds also keep the fuller log.

## [1.23.0-beta.1] - 2026-10-30

### Added

- [Visible] [Modding-API] **A mod can draw the mod manager.** A first-party mod with the screen permission can open its own manager from the game menu and the title screen instead of the game's Mods screen. If it fails to open, the game's own screen opens.
- [Visible] [Modding-API] **Exact monsters no longer need the real map.** A new permission, `state:monsters-actual.read`, lets a first-party mod read exact monster numbers and race records without also seeing the hidden map. It has its own consent sentence. The real map and shop stock still need `state:map-actual.read`.
- [Visible] [Modding-API] **The consent text for monster and projection access names the narrow uses.** The projection permission now says it can stop a blast growing past the longest spell range, and the monster permission says it can clear noise and age scent on a level you come back to. Before, a mod that only turned one of those on showed a sentence that read as far more than it did.
- [Visible] [Docs] **The mod API's version is documented as separate from the game's.** The API 2 page now says the game implements API 2.0.0 and that a mod's `api` range is checked against that number alone, so the game's own version can move without changing it.
- [Visible] [Docs] **`world().turn` is documented.** It is the game turn counter, filled only with `state:turn.read` (or `state:*.read`), and it moves only when game time passes, so a mod can tell whether a command it sent spent a turn.
- [Visible] [Modding-API] **A first-party mod can ask for the real map mid-game.** `permissions.requestTruth(reason)` shows the game's own yes/no question, so a mod no longer has to hold the real map from the first turn just in case. A yes is remembered, and it marks your characters the way debug mode does.
- [Visible] [Modding-API] **A key-bound mod command can spend a turn.** `ui.commands.register` takes `{ turn: true }`, and a key bound to the command runs it inside the turn and spends the `{ energy }` that `run` returns, so a command like spiking a door lets the monsters answer. Before, the command ran outside the turn and cost nothing.
- [Visible] [Modding-API] **A mod projection works in projection-based effects.** A projection a mod adds can now be named as the subtype of an effect such as a ball, bolt, or breath. Before, only the projections compiled into the game resolved by name there.
- [Visible] [Modding-API] **A mod command can ask for a direction.** `ui.commands.register` takes `{ direction: true }`, and a key bound to the command asks with the game's own direction prompt and hands `run` the digit as `args.dir`. Before, a key could only run a command that needs no direction, so a command like spiking a door had no key.
- [Visible] [Modding-API] **A mod can move the close button of a panel it mounts.** A panel spec takes `closeAt`, naming one of the four corners, and the close control sits there, so a panel that draws its own header no longer has the control on top of it. The control is still there on every panel, which keeps a touch screen able to dismiss one.
- [Visible] [Modding-API] **A mod can add a row to the game menu with the `ui:menu.row` permission.** Before, `ui.gameMenu.register` needed `registry:menu`, which also lets a mod replace menu behavior. The narrow permission adds one row and nothing else, and a mod that holds `registry:menu` keeps working.
- [Visible] [Modding-API] **A first-party API 2 mod can register effects, projections and commands with the game through `engine.registry`.** The same host an API 1 `register` was given is now handed to `start` as `mod.engine.registry` for first-party mods and for a mod the player gave `engine:access`, with each member needing the same `registry:` permission, and `neo-angband-mod-check` reports a missing one. A restoration that adds a spell effect, a projection or a command no longer has to stay on API 1.
- [Visible] [Modding-API] **The desktop game takes `--log=<level>`, so a mod's log lines can be seen without editing a setting.** The level is one of `error`, `warn`, `info` and `debug`, and applies to that launch only; a release build otherwise keeps warnings and errors, which hides what `mod.meta.log` writes. The API 2 guide now says where those lines go and the three ways to raise the level.
- [Visible] [Modding-API] **`neo-angband-mod-check` flags a title row id the game would refuse.** The game drops a title row whose id is not lower-case letters, digits and hyphens starting with a letter, and the refusal came back as a result that nothing logged, so the row just never appeared. The checker now reports a literal id outside that format as `checks/title-row-id`, and the API 2 guide states the format.
- [Internal] [Modding-API] **A lab build can be read as typed data and started from a fixed seed.** `window.__neoLab` gains `view()` (the world a mod with every `state:*` grant reads), `messages(n)`, `seed()` and a `wizard` facade that refuses until `sandbox()`, and the desktop shell takes `--lab-seed=<n>`, so a test harness can assert on depth, hit points and monsters without parsing the map and can replay a failing run.
- [Visible] [Modding-API] **An API 2 mod can declare `onKey` and `onDeath` beside its `controller`, and a controller can shop.** The mod pump now asks a controller with `input:intent` for a decision while a store is open instead of pressing Escape, and `neo-angband-mod-check` flags a controller mod that lacks `state:interaction.read`, `input:intent` or `input:prompt.reply`.
- [Visible] [Modding-API] **A first-party API 2 mod can give the game's tile filler and player-tile provider through `engineTiles`.** A tile set can now draw a mod's added monsters and objects as their kin and show the character's shapechange form, which only an API 1 plugin could do before.
- [Visible] [Modding-API] **CellView now carries the terrain the player remembers, in knownFeat and knownPassable.** The existing feat and passable fields report the live terrain, so an undiscovered secret door, a door opened out of sight, or a wall dug out of view shows its true state there even though the player's map does not. The new knownFeat holds the remembered feature (-1 when the square is unknown), and knownPassable says whether that remembered terrain is passable (false when unknown).
- [Visible] [Docs] [Modding-API] **`docs/modding/MIGRATING_TO_API2.md` takes an API 1 plugin to mod API 2 step by step.** It lists what has no API 2 form yet, converts the manifest with `convertManifestV1`, and gives a before and after for each part of the old `ctx`: reads, actions, events, hooks, panels, keys, storage and network. It also says what moving into a Worker costs a mod, and that this build cannot yet load an API 2 mod from a folder.
- [Visible] [Modding-API] **You now decide on each permission a mod asks for.** The first time you turn on a mod that runs code, the game lists its permissions with what stops working without each, and you pick **Allow these** or **Choose one by one**. The mod runs without the ones you turn off. To its code, a refused permission looks the same as one it never asked for: API 2 answers `not-granted`, and an API 1 mod's context leaves it out. An update asks only about what is new, answers are kept per mod with the version they were given at, and **Change permissions** on the mod's screen changes them later. Seeing the real map starts off. Session-only code uses the same choices and keeps grants and refusals beside its archive. A wildcard turns off if a refused permission falls within it, and Worker calls resolve to `not-granted` during startup too.
- [Visible] [Security] [Modding-API] **Mods nobody has reviewed show a full-screen notice before their first run, and keep an unreviewed badge.** The notice says nobody has checked the code, what a mod like it can do, and how to turn it off, safe mode included. The game draws this notice and the permission screens itself. Menu and screen presenters, `registry:menu` and `screenText` cannot touch them, and mod panels are hidden while they are open, including API 2 and Worker panels mounted or patched during a confirmation. The loader requires notice acknowledgment before importing already enabled code or a first-party copy whose files have changed.
- [Internal] [Security] [Modding-API] **The loader works out a mod's tier from where its files came from.** A mod downloaded from a repository on the build's `FIRST_PARTY_ORIGINS` list, whose files still match the digests recorded at install, is first-party. The loader verifies a retained snapshot and imports those same bytes. A registry install records the list it came from, which makes a community mod listed. A repository-level `"tier": "R"` label cannot confer reviewed trust without approval of that release's commit and payload. Everything else is sideloaded. A tier does not limit what code in the page can do in the game: `SEAM_POLICY` in `mod-tier.ts` keeps back only the `manage` capabilities, since they can install or turn on other code, and gives them to a named first-party mod once the player confirms each one. `modStartGrants(id)` returns a mod's tier and grants for its runtime, and in-process API 2 mods load through `api2Plugin` with the same grants. API 2 reports measured first-party identity separately from consent to the real map. While AnybandUI can see the real map, each character the game loads is marked `NOSCORE.DEBUG`.
- [Internal] [Modding-API] **The SDK has a fixed-check library, and `neo-angband-mod-check` runs all of it.** The checks cover archives (path traversal, duplicate names, directory metadata, shared size limits, zip bombs), the payload, entry modules and imports regardless of file extension, the capabilities the code uses against the ones the manifest requests, network hosts and credentials, alternate forms of `eval` and function construction, DOM script injection, obfuscated code, manifest and exported API ranges and load order, the 500 ms budget ceiling, and references broken by composing the mod over the base game. The code checks follow function arguments and require a guard controlling a capability call before treating it as a feature test. Management stays first-party only; any in-process mod may request hidden-state access under consent. Every result is a `ModFinding` in a `ModFindingReport`; the command fails only on a `block` finding, and code it cannot follow is reported as could not check rather than passed. `runModChecks` comes from the `@rpgm-tools/neo-angband-mod-sdk/checks` export so its JavaScript parser stays out of the game; the main entry adds `installChecks`, `CHECK_RULES`, `worstSeverity` and the finding types, and `REQUIREMENTS.md` lists every rule.
- [Visible] [Modding-API] **The game will not install a mod that fails an install check, and it tells you which mod.** Mods installed from a repository or a zip are now checked for problems like two files whose names differ only in capital letters, a file the mod promises but does not include, or a time budget over 500 ms. A mod with one of these problems is turned away, with a message that starts with the mod's name.
- [Visible] [UI] **Safe mode starts the game with every mod off for one session, and changes nothing else.** Hold Shift while the game starts, start the desktop app with `--safe-mode`, or add `safe=1` to the address in a browser. The game also offers it after two starts in a row that stopped before the menus. Your enabled mods, mod settings and characters are left alone, and a notice in the corner offers **Restart with mods**. The screen shown when the enabled mods cannot be combined now offers this instead of switching every mod off for good.
- [Internal] [Modding-API] **Dev builds and the mod canary record which `ctx.core` names each mod reads or checks for.** A dev build turns the recording on at boot and `__neo.coreUsage()` returns each mod's names, sorted, including any it asked for that core does not export; the mod canary prints the same list at the end of its run. A player's build hands every mod the bare namespace, as before.
- [Internal] [Docs] **Releases can go out as public betas first.** `node tools/version.mjs beta patch|minor|major` starts a `-beta.N` version and `beta next` advances it, a beta tag is published as a pre-release that only the beta and early channels offer, npm gets it under the `next` dist-tag, and the itch.io and GitHub Pages web builds stay on the last release.
- [Internal] [Modding-API] **The SDK describes version 2 of the mod code API, and an in-process host runs it over the existing mod context.** A mod gets bounded domains (`meta`, `view`, `act`, `events`, `hooks`, `content`, `ui`, `store`, and `net` when its manifest names a host). Every call returns plain data in an `Api2Result`, and a missing permission comes back as `not-granted` naming the permission. `view` and every event payload carry only what the player knows, built from the known world, and `manage` and `truth` are present only for an allowlisted first-party mod. `apiRangeVerdict` checks a mod's `api` range against `MOD_API2_VERSION` (2.0.0). `api2Plugin` runs an API 2 mod through the API 1 loader, API 1 plugins and Worker mods run unchanged, and `docs/modding/API2.md` covers the API for mod authors. Core gains `trueMonsterViews`, the unfiltered monster list behind `truth`.
- [Internal] [Modding-API] **Mod manifests have a schema 2, and every capability is defined in one table.** A schema 2 `manifest.json` is a `neo-angband/mod/manifest` document that states an `api` semver range and a `runtime` (`data`, `worker` or `in-process`), lists dependencies as required, optional and conflicts with a reason for each, and can add `text`, `listing` and a per-turn time `budget` (50 ms by default, 500 ms at most). Schema 1 manifests load as before; `modApi: 1`, and `modApi: 2` with a Worker runtime, map to schema 2 explicitly, `convertManifestV1` converts a manifest, and `modProject().emit()` writes schema 2 only. A schema 2 `data` mod that ships a script is refused. `packages/mod-sdk/src/capability-vocabulary.ts` holds each capability's argument, consent sentence, what stops working without it and which kinds of mod may hold it, and the parser and the consent screen read it. `mod:install`, `mod:session`, `session:control`, `profiles:manage` and the new `screens:manage` are first-party only, and no wildcard covers `state:map-actual.read`.
- [Visible] [Modding-API] **A mod that keeps failing is switched off for the rest of the session.** Three failures within 200 game turns (a throw, a promise that rejects, a refused Worker message, or a turn over the 500 ms hard limit) switch a plugin off until the game next starts, with a notice that names the mod and offers the report page. The mod stays enabled in your mod list. Each plugin also has a 50 ms budget per turn, and the new Mod performance screen under Mods lists every mod's calls, CPU time, longest call, failures, slow turns and Worker data sent. Mod authors: `MOD_LIFECYCLE.md` section 4 lists the entry points the check covers.
- [Internal] [Modding-API] **`pnpm mod-runner <folder>` boots the game under Node with a mod and reports how it behaved.** It loads the mod through the game's own loader in the enabled order with a fresh module graph for each run, plays a fixed session from one seed with the mod off and then on (new character, turns, the stairs down, a potion, character storage through a save and reload), and prints a `neo-angband/mod/headless-run` document. The report lists faults, slow turns against the manifest budget, refused capabilities, events a listener stopped, and a save that differs when the mod does not declare `affectsGameplay`. Invalid requested manifests, directory failures, unattributed promise rejections, unfinished callback promises and failed phases prevent a passing verdict, and teardown runs after session failures. Worker-tier mods are reported as not checked unless a host returns a result for every Worker. The runner has the host process's full privileges, so untrusted mods must only run inside an ephemeral OS sandbox. The SDK exports the format as `headlessRunFormat`, along with the shared `ModFinding` report types, and `docs/modding/HEADLESS_RUNNER.md` covers the output.
- [Internal] [Modding-API] **A lab build can give a folder mod the access the game's own mods have.** Launched with `--lab-trust=<mod ids>`, a build compiled with `NEO_ANGBAND_LAB_BUILD=1` treats each named folder mod as if it came from the official repository, as long as its id belongs to one of the game's own mods. A release build is compiled without the flag and ignores both the switch and the address parameter.
- [Internal] [Modding-API] **The management namespace can read and choose the look.** `manage.look.read()` returns the look the player chose, the one showing, and the one waiting on a download, and `manage.look.choose("Vanilla" | "Neo")` records a choice that shows on the next start. It needs `screens:manage` and is available only to the game's own mods.
- [Internal] [Modding-API] **Policy tables can clamp a blast radius, track a revisited level, and name a tile-sheet cell.** `projectionRadiusClamp: true` holds a blast's radius at the maximum projection range, and `levelRevisitTracking: true` clears the noise and ages the scent of a level that returns after being put aside. A `tileMap` rule can take `cell: [column, row]` in place of `like` to draw that cell of a fixed tile sheet.
- [Internal] [Modding-API] **An in-process API 2 mod can give the game's own hooks.** `engineHooks(context)` returns hook members such as `levelGenerated`, `partialStackMerge`, `packOverflowVictim`, and `artifactCommit` by name. The game asks only a mod that has the engine domain and refuses a name the mod already declares through an API 2 hook or table.
- [Internal] [Modding-API] **The mod checker accepts an in-process mod written for API 2.** `neo-angband-mod-check` no longer reports a missing `modApi` for a schema 2 manifest whose `api` range admits the API this build runs, which is the test the loader applies.
- [Internal] **A lab build can be read as text.** A build compiled with `NEO_ANGBAND_LAB_BUILD=1` exposes a read-only `window.__neoLab` with the screen's rows, its size, whether a menu is open and the turn count, so a test can check what a screen says without taking a screenshot. A release build never carries it.

### Changed

- [Visible] [Security] **The item-class permission now says it covers pricing and floor order.** The sentence a player reads before allowing `registry:tval` leads with changing how items are priced and ordered, so a mod that only floors a price no longer reads as adding a new kind of item.
- [Visible] [Docs] **`docs/MODS.md` covers safe mode, a mod switched off for failing, and the Mod performance screen.** It lists every way into safe mode, including the offer after two failed starts and the **Start without mods** button, and what **Restart with mods** does. It says what the switch-off notice means and how to keep the mod off, and what each column of the Mod performance table shows. It also corrects which mod updates ask first: only listed community mods do.
- [Internal] [Docs] **The modding pages now match the code on API 2, Worker isolation, manifest schema 2, capabilities and runtime health.** The API 2 page says what the loader runs and refuses, the plugin page lists every capability, the manifest reference marks the schema 2 fields the game does not read yet (`budget` among them), and the compatibility page warns that API 1 plugins written for the old `monsterBecameVisible` and `artifactIdentified` arguments break.
- [Internal] [Docs] **The API 2 migration guide treats Worker mods as API 2 mods.** It covers loading API 2 mods in process and in a Worker, what a Worker mod gives up, which mods get `manage` and `truth`, and how to rebuild a mod written for the retired Worker preview. The plugin, modding and SDK READMEs and PLANNED.md no longer name `2.0.0-worker` as the Worker version, and the SDK README lists the API 2 exports.
- [Visible] [Modding-API] [Security] **Worker mods are written against API 2 and get the same domains an in-process mod gets.** A mod with `"runtime": "worker"` default-exports an API 2 definition, and each call crosses to the game, which answers it with the in-process host, so permissions, results and what the mod can know are the same in both. Running in a Worker is the isolated choice for a mod, not the only way to change the game. Hooks that answer inside a turn come from policy tables (`policies`) that the game applies itself; in-process mods can declare them too, and a hook function still wins over a table. Each kind of table is one entry in `API2_POLICY_KINDS`, and two new kinds install game registrations: `storeDiscountRoll` gives store stock a rolled discount, and `tileMap` fills tiles a pack leaves empty from another monster's or object's tile. Every table needs its matching registry permission in either runtime, and a refused grant skips only its tables. Text policies bound their output and work before allocating replacements, and keep the original text or history entry when a bound is exceeded. Both runtimes install registrations in the selected mod order, and in-process registrations reuse the tables from guarded hook composition, so a throwing policy factory cannot stop startup. Concurrent preference reads share one migration, and a newer preference write or clear takes precedence over a pending migration. The game pings a running Worker and stops one that goes 5 seconds without answering, with a notice that it stopped responding; a question the game asks a Worker falls back to the neutral answer after 3 seconds, and a late reply is dropped. Superseded calls are refused before they run, pending calls keep their original epoch on replies, and the Worker rejects pending calls when it learns of a new epoch. The Worker proxy rejects oversized calls locally, and the broker answers identifiable rejected calls with bounded errors. Credentials stay with the game, and no Worker is granted `"*"`. The Mod performance screen gains Reply and Net ms columns for Worker mods. The preview Worker ABI (`modApi: 2` with `workerEntry`) and its message protocol are retired: such a manifest still reads, with its Worker-only permission names mapped to API 2 ones, and the loader asks for a rebuild. `docs/modding/API2.md` covers the Worker tier and what it gives up.
- [Internal] [Security] [Modding-API] **API-2 Worker mods now run in a sandbox with no network and none of the game's storage.** Each Worker mod starts inside a hidden sandboxed frame of its own opaque origin, under a policy that refuses every request, so it cannot open the game's IndexedDB or Cache Storage, fetch anything, or load code from elsewhere; the game is reachable only through the permission-checked message port. The game reads the mod's module files and hands them over as text, so a Worker mod's imports must be relative paths to its own files with no cycles, and `import.meta.url` no longer points at them. The browser game and the desktop app use the same sandbox, and `docs/modding/WORKER_ISOLATION.md` describes it, its tests and what it leaves open.
- [Visible] [Security] [Modding-API] **The read-everything permission no longer shows a mod the real map.** A mod that asks to read all game state now sees only what your character knows of the map; the hidden layer (traps, items, terrain and creatures not yet found) needs its own permission, `state:map-actual.read`, which the consent screen names and marks as powerful.
- [Visible] [UI] **Mod messages now call each mod by its proper name.** The notice shown when a mod fails partway through a turn, the problem lines on the Mods screen, the line saying which mod installed another, the install refusals, the import and try screens and the orphaned data screen all take the name from the mod's manifest instead of showing its id. When the game does not know a mod's name, the message is worded so it does not need one; the id appears only for a mod whose manifest never loaded or whose saved items outlived it, where it is the only name there is.
- [Internal] [Modding-API] [Security] **`monsterBecameVisible` and `artifactIdentified` now pass what the player knows instead of live game objects.** A sighting passes a `KnownMonster` (a health band, the look statuses, the race's level and speed, and only the race flags and spells the player has learned), and an identification passes the artifact's name and index. Core also exports `buildKnownWorld`, which returns the whole game as the player knows it as frozen data, and `AgentView.knownWorld()` returns the same. A monster's `id` is a per-level handle given in the order the player first perceives monsters, not its index, and monsters are listed nearest first. Suppressed events assign no handles, and healing while the player was away from a persistent level emits no event. A mimic taken for an object is not a monster, and nothing about monsters shows while the player hallucinates. `visible` reports eyesight separately from telepathy, and sightings suppressed during hallucination fire when it clears. Timed effects show their status-line grade, a recall or deep descent shows only that it is active, an item shows how many of the stack are charging and whether its name carries `{??}`, and a target on a monster the player cannot target is no target. Remembered traps include only perceived traps, saves carry that memory, and remembered item auras use last observed properties with current rune knowledge. Shops show their last inspected stock for the session, or empty stock until inspected. `monsterBecameVisible` no longer fires while the player hallucinates or for a mimic the player still takes for an object; it fires for detection too, freezes its payload, builds it with the client's ids and glyphs, and delivers one pass's sightings nearest first. Combat, motion and heal events carry the monster as the player perceived it when the event happened, so a monster the event killed is still named. Combat against an unseen monster reveals no position or outcome, and motion omits an unobserved origin. Tests build pairs of games that differ only in hidden things and check that both give the same result, each with a control that does change it. `docs/modding/MOD_COMPATIBILITY.md` lists the changed arguments.
- [Internal] [Security] **Every install from a repository now states where the mod came from.** `installModFromRepo` takes the mod's origin and the player's third-party switch as a required argument. It used to be optional, and leaving it out counted as a registry mod, so a caller that forgot it could install a third-party mod without asking the player. No call in the game left it out.
- [Visible] [Docs] **`docs/MODS.md` covers getting a mod reviewed and installing one that is not listed.** A listing issue that gets a mod onto `mods/registry.json` checks that it installs and runs, and that is the only review a mod gets right now; its code goes unread. Mods from anywhere else install fine but nobody vets them, and the page lists the four things that still stand between such a mod and your game: the third-party switch, the permission list, the prompt before a replacement, and safe mode. The planned code review, unlisted-mod warning and per-permission choices are in `docs/PLANNED.md`.
- [Internal] [Docs] **The modding pages now agree with the code on hooks, `ctx.core` and plugin trust.** Every page that counts the behaviour hooks says 22, `MOD_REACH.md` describes each one, and a test fails when the pages and the hook table disagree. The `ctx.core` compatibility section gives the names each first-party mod reads today, the lifecycle page no longer says plugins run in a sandbox that withholds the clock, the marketplace plan gives way to the in-game browser in `docs/PLANNED.md`, and AnybandUI is in the first-party mod table.
- [Visible] [UI] **The look choice and the title screen now say Neo Angband, never just Neo.** The second answer on "Choose your look" reads "Neo Angband - AnybandUI presentation", the line under the title while AnybandUI is still downloading reads "Neo Angband is waiting for AnybandUI to download", and the hint under "Allow these" on the permission screen fits an 80-column screen instead of being cut off mid-sentence.
- [Visible] [UI] **A menu hint too long for its row now ends in "..." instead of stopping mid-sentence, and the install confirmation no longer repeats the mod's name.** The line under a menu choice, such as the one under "Install and enable" in Recommended mods, was cut at the screen edge with no sign that anything was missing. The details screen for a single mod's install also printed its name twice, once as the title and once as the first line.

### Fixed

- [Visible] **Update installed mods follows the update channel you switch to.** Switching to beta or early while the game was running left the Mods screen's update check on the channel the game started with, so it said a mod's newest beta was out of reach. It now reads your channel each time you check.
- [Visible] [Security] **A mod's stored secret is no longer sent over plain http to an outside host.** A request that uses a secret now goes only over https, or over http to this machine or a private network address, so a key a player stored for a mod cannot cross the internet in the clear.
- [Visible] [UI] **Choosing the Neo Angband look restarts the game once AnybandUI is downloaded.** A downloaded mod only applies when the game starts again, so the title kept saying it was waiting for AnybandUI until the player restarted by hand. The game now restarts itself, and AnybandUI comes up enabled.
- [Visible] [UI] **The title screen's look row says "Neo Angband" instead of "Neo".** With the Neo Angband look on, the row read "(L)ook: Neo", the one place the game still used the short name.
- [Visible] [Modding-API] **A mod that plays the game by itself can now buy things.** Every purchase raises a quantity question and then a confirm question in the store, and the mod's pump answered both with Escape, so nothing was ever bought and a mod like Squire could not stock potions, Phase Door, torches, or food. The pump now lets a mod that is allowed to answer prompts do so while the store is open. If the mod leaves a question unanswered for eight turns, it gets the old Escape.
- [Visible] [UI] **The "Allow these" hint now says which mod requests it leaves off.** The line under "Allow these" in a mod's permission screen said it kept only the real map off, but it also leaves off exact monster numbers and the other requests that read the game's real state. It now names both and says they stay off unless you pick them one by one.
- [Visible] **The real-map question clears as soon as you answer it.** When a mod asks to see the real map, the question stayed on screen until your next key; it now repaints the game at once.
- [Visible] [Modding-API] **A mod no longer reads as broken over a flaw the base game already has.** A mod that patches an upstream record, or whose own switched-off section would mend it, used to show "NOT WORKING" for the record's old mistakes. Those are now left out; what the mod itself gets wrong on that record is still listed.
- [Visible] [Modding-API] **A monster casts a spell that a mod adds.** The spell-choice and spell-filter loops stopped at the game's own spell count, so a mod's breath or bolt was never a candidate and monsters with it only clawed and bit. They now run to the live count, and a mod spell's type decides whether it is innate, a breath, or a bolt.
- [Visible] **A monster summoned by name with the wizard command now shows at once.** It was placed beside you but stayed unseen, and missing from the monster list, until your next move, so a summon between turns looked like it had failed.
- [Visible] [Modding-API] **A Linoleum tile pack that names its map with `tileMap` now draws.** The manifest reader required the older `prefFiles` list, so a pack that used `tileMap` alone was dropped and its Graphics rows drew plain text.
- [Visible] [Modding-API] **A mod can no longer remove a record that something else in the game still names.** Taking away a monster's base, a monster another monster brings along as an escort, or every phrase of a history chart another chart leads to used to break the game somewhere far from the mod, such as an error while making a character. A removal like that is now refused and listed against the mod on the Mods screen, the record stays, and the rest of the mod loads. Removing a record together with everything that names it still works. A history chart also keeps its roll-100 phrase, since a high roll has nowhere else to land.
- [Visible] [Modding-API] **A mod's event handler that throws no longer keeps the event from the mods after it.** Each `ctx.events` handler now runs separately, and an error or a rejected promise from one is logged against its mod and listed on the Mods screen while the other handlers still receive the event (#371).
- [Visible] [UI] **"Restore my mods" now reinstalls a recommended mod without asking for the third-party switch.** Restoring a saved mod list treated every mod as third-party, so a list holding Quality of Life stopped with "Third-party mods are not enabled" until the switch was turned on. A mod on the recommended list now restores as recommended, and a community mod still needs the switch. The message on that screen also wraps instead of running off the edge, and the confirmation says how many saved files it checks the mod against instead of printing every file hash.
- [Visible] [UI] **The mod list says "safe mode is on for this session" for a mod that safe mode switched off.** It used to say "not enabled", which read as if the mod had been turned off by hand.
- [Visible] [Modding-API] **A mod can now leave a shop.** The `shop-exit` command went to the game's command queue instead of the open shop screen, so the shop stayed open and a game turn passed. It now closes the shop and spends no turn.
- [Visible] [Modding-API] **The `enter-store` and `leave-store` events now fire.** API 2 documented them but nothing in the game sent them. They now fire when the shop screen opens and after it closes.
- [Visible] [UI] **The map no longer shrinks to a thin column beside wide panels.** The main view keeps at least 240 pixels in each direction, so panels that ask for nearly the whole window can no longer squeeze it to the 96-pixel tile minimum.

## [1.22.0] - 2026-10-03

### Added

- [Visible] [Modding-API] **An autoplayer mod can choose what a key press does while it has the keyboard.** A controller install can include `onKey`, which answers `keep`, with an optional message for the message line, or `release`. Escape and Ctrl-Z always give the keyboard back, whatever the mod answers (#334).
- [Visible] [Modding-API] **A mod can save and restore the whole subwindow layout.** `ctx.subwindows.layout()` returns the arrangement as a layout document, `setLayout()` applies one, and `onLayoutChange()` reports each change once it finishes, so a mod can offer undo and redo or named layouts (#287).
- [Visible] [Modding-API] **The agent view tells a mod which monster spells the character has learned.** `MonsterView.knownSpellFlags` lists the race's spell flags the character has seen it use, the same set the monster recall names, beside `spellFlags`, which lists them all (#359).
- [Visible] [Modding-API] **Inspecting an item gives its combat values as numbers.** `inspectItem` results carry `combat`: blows per round, average damage per round or per throw with a line for each known brand and slay, shooting power, range and breakage chance, from the same calculation as the description (#360).
- [Visible] [Modding-API] **The keybindings seam edits either keyset and lists the game's commands.** `ctx.keybindings` calls take an optional keyset, `commands()` gives each game command with its key in both keysets, and `cancelCapture()` stops a waiting capture so the next key reaches the game (#362).
- [Visible] [Modding-API] **Knowledge entries say whether the player knows them.** Each `ctx.knowledge` entry has `known`, false for an object flavour seen but not identified (#362).
- [Visible] [Modding-API] **A mod can change its own settings.** `ctx.settings.set(id, value)` clamps, saves and announces the value, as the Mods screen does (#362).
- [Visible] [Modding-API] **Character creation gives point-buy costs and can restore the generated background.** The draft's `statCosts` gives each stat's next cost, refund and whether it can be bought or sold, and `restoreHistory()` undoes an edit to the background (#362).
- [Visible] [Modding-API] **A mod can save the game, return to the title screen or quit.** Under the new `session:control` capability, `ctx.session` offers `save()`, `exitToTitle()` and `quit()`, each saving first and staying in the game if the save fails (#361).
- [Visible] [Modding-API] **Mods can share data with each other.** Under the new `shared:publish` capability, `ctx.shared.publish(name, version, value)` publishes a named JSON value, and a mod with `shared:read` gets a frozen copy from `ctx.shared.read(modId, name)`, or null when that mod is absent, disabled or has not published it (#365).
- [Visible] [Modding-API] **Mods now receive the `dungeonlevel` event.** A mod with `event:dungeonlevel` hears it once each time the character arrives on a level, the town included, and once for the first level after a new character starts or a save loads. The payload gives the `depth`, a `levelId` matching `ctx.knownLevel()`, the `cause` (`new-game`, `load` or `change`) and whether the level is the arena. A listener that throws is logged, and the arrival still completes (#363).
- [Visible] [Modding-API] **A mod can correct one background phrase with a content patch.** Each `history` record now has a ref made of its chart and roll, so `core:50--100` is "You have blue-gray eyes, ". A patch, replace or remove can target that one phrase. A pack's own `history` records still replace the whole file, because the order of a chart's records decides which phrase a roll picks (#282).
- [Visible] [Modding-API] **`objectInfoText` now says where each fragment of an item description comes from.** Its new second argument names the section that wrote the fragment, such as `stats` for the "Affects your" lines, and gives the item's tval and whether the player knows its kind. The kind is named only once the player knows it; before that the hook gets the flavour the player sees, such as "Light Blue". A hook that takes only the text keeps working, and with no mod installed every description is unchanged (#282).
- [Visible] [Modding-API] **A mod can compare an item on the floor against what the character wears.** `simulateLoadout` and `compareLoadoutSlots` take `{ from: "floor", x, y, index }`, the grid and pile index `inspectItem` uses for a floor item, under `state:floor.read`. Only an object the player remembers on that grid resolves, and the index must be a whole number (#364).
- [Visible] [UI] [Security] [Docs] **Mods by other authors can be listed in the game, and every released mod has a page.** The Recommended mods screen shows listed community mods under their own Community mods heading, after the first-party ones. Installing or updating one needs Allow third-party mods turned on, as for a mod added by its repository address, and the install-all and update-all actions leave them out. Before a new release of a community mod replaces the installed one, the game shows the mod, both versions and the repository's owner, and installs it only on a yes. The list starts empty, and authors ask to join it with the new List a community mod issue form. A generated [mod list](docs/MOD_LIST.md) in the docs shows each released mod with its newest release and the game builds it runs on (#373).

### Changed

- [Visible] **Switching windows no longer stops an autoplayer.** Alt-Tab, the Windows key and its shortcuts, Shift, Control, Alt, the lock keys and an input method's keys leave it driving. Any other key still gives you the keyboard back unless the mod handles keys itself, and the banner now names Escape, which always works (#334).
- [Visible] **The log records what took the keyboard back from an autoplayer.** Each hand-back writes one line naming the key, the touch or gamepad stop, or the mod's own release and its reason (#334).
- [Visible] [UI] **The autoplayer banner and the hand-back line name the mod properly.** They used to show its id, so Squire appeared as "squire"; they now use the name from the mod's manifest, and the log still records the id.
- [Visible] [Modding-API] **Gear comparisons count only what the player knows about an item.** `simulateLoadout` and `compareLoadoutSlots` used to work from the item's real properties, so a comparison could show a resist or bonus from a rune the player had not learned. They now use the same calculation as the character sheet, and `delta.unknownRunes` says when an item put on or taken off may have runes the player has not learned. An autoplayer choosing between unidentified items can choose differently (#366).
- [Visible] [Modding-API] [Security] **The agent player view shows only what the player knows about worn gear.** `player()` used to read armour class, to-hit, to-dam, the object flags and the fear status from the real state, so a mod could put an item on and read off a resist or bonus from a rune the player had not learned. These fields now come from the known state the character sheet prints and change when the player learns the rune. The Borg and Squire see the same numbers the player does (#368).
- [Visible] [Modding-API] **The agent API version is now 1.5.0.** `apiVersion` reports it for this batch of loadout, player and item view changes: the floor arm of `LoadoutItemRef`, `LoadoutDelta.unknownRunes`, comparisons and `player()` that count only runes the player has learned, the capability checks on every item a comparison names, and `ItemView.aware` with flavour-named fields for an item the player has not identified (#364, #366, #367, #368, #369).
- [Visible] [Modding-API] [Security] **Mods see an unidentified potion, scroll or other flavoured item by its flavour.** An `ItemView` used to carry the kind's name, key, sval and content id, and its full value, before the player had learned the flavour, so a mod could tell a Potion of Speed from a Potion of Salt Water before either was tried. Such an item now has `aware: false`, the flavour as its `label`, a `flavor:<index>` key, a negative `sval`, no `kindId`, and the value the game guesses from its tval. This holds in the pack, on the floor, in the home and in the full map read. A shop's wares keep their kind names, as the shop screen shows them, and the knowledge list's `id` for an unidentified flavour names the flavour too (#369).

### Fixed

- [Visible] [Modding-API] [Security] **Comparing gear needs the read for every item it names.** `simulateLoadout` used to check only `state:player.read`, so a mod without `state:inventory.read` or `state:stores.read` could read pack items and shop wares through the result. It now needs `state:inventory.read` for every call, since the answer lists the pack, and `state:stores.read` or `state:floor.read` when a reference names a ware or a floor item. `compareLoadoutSlots` asks for the same reads. A view built with capabilities refuses a `{ from: "object" }` reference outright, since only code inside the engine holds a `GameObject` (#367).
- [Visible] [Modding-API] [Security] **Item descriptions no longer count bonuses you have not learned.** With an unidentified +to-dam or +to-hit on a ring or armour you wear, a weapon's blows and melee damage lines used to include it, and mods read the same text through `inspectItem`. The lines now use what you know, as 4.2.6 does, and they count a worn curse's stat penalties once you know the stat rune. The thrown and missile damage lines still use your real to-hit, as 4.2.6's do (#370).

## [1.21.1] - 2026-10-01

### Fixed

- [Visible] **An autoplayer keeps playing at full speed when the desktop window is minimized or covered.** The window used to slow to about one command a second whenever it was out of sight, so Squire spent minutes in each shop. While an autoplayer has the keyboard, the window now keeps its normal pace; once you take the keyboard back, a hidden window idles as before (#333).

## [1.21.0] - 2026-09-30

### Added

- [Visible] [Save-Compat] **The desktop app keeps a restore point from before each update.** The first time a new version starts, it copies your characters, settings, mods and mod data into `data/restore-points` before changing any of them, and keeps the last three. Start the game with `--restore-point=latest` to put the newest one back (#330).

### Fixed

- [Visible] [Save-Compat] **Mods, mod settings and named profiles come back after the 1.20.0 update.** If your enabled mods, their settings, or the characters in a profile other than the default went missing when you updated to 1.20.0, launch this version once and they are copied over from where 1.20.0 left them. That includes data a mod stores for itself, so Squire's history returns and Ctrl-Z finds it again. Anything you changed in 1.20.0 stays as you set it (#329).

## [1.20.0] - 2026-09-30

### Added
- [Visible] [Modding-API] **Mods can check an item's flags the way the game does, counting the flags its curses grant, with `objHasFlag` and `objCanTakeoff`.** (#283)
- [Visible] [Modding-API] **Mod effects can raise and lower experience the way the game's own effects do.** `playerExpGain`, `playerExpLose` and the rest of the experience helpers are now exported, and `effectExpDeps(ctx, env)` gives a handler what those calls need, so a mod can drain experience without making the loss permanent.
- [Visible] [Modding-API] **Mods can add item classes that Angband 4.2 doesn't have.** A `tval.json` names each class, and the mod's `object_base` and objects can then use it. Objects of a new class are called by their own names and can't be worn or used until the mod says otherwise, and they load correctly from a save even when a different set of mods numbers the class differently.
- [Visible] [Modding-API] **Mods can give restored monsters and flavours their old tiles, and tint a tile they share with their replacement.** `restoredMonsterArt` and `restoredFlavorArt` join `restoredItemArt` in the manifest, and a flavour can use `drawAs` to draw another flavour's tile. A `hue` rotates the tile's colours in Linoleum tile packs; Angband's own tile sheets draw it unchanged.
- [Visible] [Modding-API] [Save-Compat] **A mod section can lock its choice at character creation.** A section that declares `"lockedAtBirth": true` keeps the on/off state it had when the character was made, whatever the toggle says later, and the mod manager marks it `new characters only`. In a save made before this change, or one with no record for a section, the section stays off unless its default is on. Before loading a character that needs a locked section from a disabled mod, the game warns the player.
- [Visible] [Modding-API] [Save-Compat] **Mods can set up a new character once, when it is created.** A plugin's hooks can include `newCharacter(state, registries)`, which runs after a new character is built and never when a save loads. Anything it sets, including ignore settings, is saved with that character as ordinary state.
- [Visible] [Modding-API] **A mod's own item class can join the ignore menus.** A `tval.json` record with `"ignoreMenu": "<label>"` lists the class in item ignoring setup after Angband's own categories and offers kind ignoring for its objects in the `k` menu.
- [Visible] [Modding-API] **Restored flavour art no longer draws over another mod's flavour when the section that adds it is off.**
- [Visible] [Modding-API] **Mod plugins can type their host context from Core.** `ModPluginContext` and the panel, network, birth, input, prompt, intent, display and event types it uses are exported from `@rpgm-tools/neo-angband-core`. The web host uses the same types, so a mod's types match the objects it receives.
- [Visible] [UI] **A bug button and an idea button sit in the corner of the dungeon view.** Either one opens a short form and sends it on as a filled-in GitHub issue or a Discord forum post. A bug report can carry the game's version, where you play and your mods once you tick the box, copy a screenshot or your character dump, and look for similar reports first. After an update, the game says when an issue you reported is marked fixed. The `x` beside the buttons hides them, and Subwindow setup brings them back (#326).
- [Visible] [Modding-API] **A controller mod can hand the keyboard back when its task ends.** `ctx.controller.release(reason?)` stops the controller, hides the banner and shows the reason in the message line.
- [Visible] [Modding-API] **Autoplayer mods can see the floor the way the player does.** `knownFloorItems(x, y)` lists the items the player has seen or remembers at a grid, with the description the look command would give, and `inspectKnownFloorItem` inspects one only while it is in view. A cell's `knownObjectCount` counts remembered piles. Saves keep what the player last saw of each remembered item.
- [Visible] [Modding-API] **Mods can add rows to the title screen and start a character in a profile of their own.** With `ui:title` a mod adds a title row and can ask the player to pick from a short list. With `profiles:manage` it can create a profile, fresh or copied from another without its saves, choose which mods run in it, and switch to it; character creation then starts in that profile after the reload.

### Changed
- [Visible] [UI] **New installs open with the dungeon view alone, as the original does, and screens that can also be panels say so.** The first few times you open the inventory, equipment, monster or item list, messages, character sheet, or a monster or object recall, a note says that `+` or the new `+` button keeps that screen open beside the map. On the first dungeon level, one line points to Subwindow setup. The notes stop once any panel is open, and a Panel tips switch in Subwindow setup turns them off. Existing installs keep their layout (#317).
- [Visible] [UI] **Panels open in the same places whatever order you open them in.** Until you move, resize, tab or float a panel, the game arranges the open panels from a fixed side for each, and closing one gives its room back to the rest. Once you arrange anything by hand, a new panel docks beside the dungeon view and the others stay put. A layout saved without its panel positions gets the same automatic arrangement (#317).
- [Visible] [UI] **A controller can keep a screen open beside the map too.** On a pad with triggers, hold the left trigger and press the right trigger while the screen is open. The mapping screen can move this to another button (#317).
- [Internal] [Docs] **The Cutting Room Floor charter defines which upstream content belongs in the mod and how restorations cite sources, preserve prices, and handle birth-locked content and art.**

### Fixed
- [Visible] [UI] **The game no longer stops on the crash screen the first time it converts an old pref file that holds a panel layout.** The converted layout now applies once startup is far enough along to draw it (#324).
- [Visible] [UI] **Letting go of a dragged panel where it started no longer leaves the yellow drop marker over the map, and Escape now cancels a drag.** Escape puts the panel, floating window or divider back where it was instead of opening the game menu. A drag also ends when the window loses focus or the game misses the mouse release (#325).
- [Visible] [Modding-API] **A curse that grants STICKY now keeps its item on, as an item's own STICKY does.** You can't take the item off, drop it, throw it, sell it or wield something in its place, and tunnelling no longer swaps it for a better digger. The game's own curses grant no flags, so this matters only for curses a mod adds. (#283)
- [Visible] [Save-Compat] **Characters no longer go missing from the desktop game when another program is using its port.** The game now loads from its own `neo-angband://game` address instead of a port on 127.0.0.1, so it no longer opens a network port at all. The first launch after updating copies characters, settings and installed mods from every port an older version used, and leaves the old copies where they were (#323).
- [Visible] [Modding-API] **Core installs from npm again.** Core 1.19.0 and 1.19.1 listed mod-sdk with a range only this repository can resolve, so installing either one failed. Core now names the mod-sdk version released with it. (#318)
- [Visible] [Modding-API] **A mod monster can cast a spell the same mod adds.** The game no longer stops loading with "mon: invalid spell name" when a mod declares its own monster spell. (#319)

## [1.19.1] - 2026-09-28

### Added
- [Visible] [Modding-API] **Mods can set the ground colour of the text subwindows, or of every terminal, with `ctx.display.setTerminalGround` under `display:filter`.** Cell backgrounds and text colours stay the game's, and screen dumps still report the game's own colours.
- [Visible] [Modding-API] **Mods can make HTTP requests through the game with `ctx.net`, including to servers that send no CORS headers.** A `network:` capability may now name a port (`network:localhost:8010`) or `network:local` for this computer and a home network, and each request is checked against those grants. In the desktop app the main process sends the request, keeps a mod's API keys encrypted where the page cannot read them, and asks the player before reading an environment variable; in a browser tab it is an ordinary `fetch` and keys stay in page storage. (#300)
- [Visible] [Modding-API] **An autoplayer can mark the save nondeterministic when its controller installs rather than when the mod is enabled, keep the ordinary death flow, and carry on to the next character.** `controller()` may return `{ controller, nondeterministic, onDeath }`, `ctx.controller.markNondeterministic()` marks the save later in a session, and `ctx.saves.create({ resumeAutoplayer: true })` starts a character the same autoplayer takes over without a second prompt. (#300)
- [Visible] [Modding-API] **The `player-command` event reports each command the player issues, with its arguments and the input token it answered.** Keys, keymaps, the mouse and mod intents all fire it; an autoplayer's commands do not. (#300)
- [Visible] [Modding-API] **The player's status now says whether the character is too afraid to fight, from any cause.** `status.fearful` covers Terror and fear from curses, items and shapes as well as the Fear timer, and `status.terror`, `status.amnesia` and `status.image` report those timers.
- [Internal] [Modding-API] **Mods can repaint the window chrome.** `ctx.display.setChromeTheme` under `display:filter` sets its colours, font, corner rounding and shadow, and clearing it puts the game's own look back (#299).

### Changed
- [Visible] [UI] **Panel title bars, tabs and buttons look like Angband.** They use the game's own 8x13 font and colours instead of a system font and a gold highlight (#299).
- [Visible] [UI] **The notice about panels sharing a space fades after a few seconds.** It appears at the top of the dungeon view instead of the message line, and it no longer fills the message log (#301).
- [Visible] [UI] **Closing a panel gives its space to the panels that need it.** Cramped panels beside it grow first, and otherwise the dungeon view takes the room instead of the other panels stretching (#302).
- [Visible] [UI] **A mod's panels open when you first turn it on.** Each one opens where the mod places it, and a panel you close stays closed until you add it again from Subwindow setup (#296).
- [Visible] [UI] **Panels opened beside the dungeon view no longer shrink it each time.** A new panel on a side that already has panels joins them and shares their space, so only the first panel on each side takes room from the map (#297).

### Removed
- [Internal] **Removed this repo's own Discord release announcer.** Its workflow, script and test are gone, and the release workflow no longer dispatches it. The releases site at releases.rpgm.tools now posts each new release to the Neo Angband announcements forum.

### Fixed
- [Visible] [Modding-API] **Mods and autoplayers no longer learn what the player cannot see or has not identified.** A square's occupant, the monster list and floor objects are reported only when the player perceives or remembers them, in an autoplayer's view as in any other, and an item's ego, artifact, bonuses, runes, curses and value come from what the player knows about it, as its name already did. (#304)
- [Visible] **Wielding a light in the dark, or a light going out, now redraws the view at once rather than on the next step.** (#305)
- [Visible] **Stun, poison and cuts now wear off faster with Constitution from equipment and shapes, not only base Constitution.** (#310)
- [Visible] **Monsters' status changes are now announced: holding, haste and slowness running out, confusion and stuns from your blows and shield bashes, and monsters waking to noise.** (#311)
- [Visible] **Dwarves now sense treasure veins within three squares, as long as they are not afraid, confused, stunned or otherwise impaired.** (#312)
- [Visible] **Standing still to enter a shop no longer gives monsters a turn.** Walking back out takes the turn, as in the original. (#313)
- [Visible] [Modding-API] **An autoplayer mod sees item names and shop prices the way the player does.** Its view used to carry only each item's raw kind name, so it could not tell a Potion of Cure Light Wounds from any other potion. Wares in a shop are now named as the shop screen names them, which shows a potion's name even before its flavour is known. (#300)
- [Visible] [UI] **Turning off a mod feature no longer leaves a "mod is not loaded" pane behind.** The pane leaves the screen and comes back to the same place when you turn the feature on again. A pane whose mod is missing now names the mod instead of showing its id (#298).

## [1.19.0] - 2026-09-27

### Added
- [Visible] [UI] **AnybandUI is on the recommended mods list.** It adds a mouse-first interface ported from Wurli Monkhaven's AnybandUI frontend, and each of its features starts off until you choose it.
- [Internal] [Modding-API] **Mods can declare numbers the player sets on the Mods screen.** A manifest's `settings` gives each one a range, a step, a default and an optional unit and parent switch. The row steps with Left and Right, and the mod reads the value from `ctx.settings`, which stays in range and can tell the mod when it changes (#295).
- [Internal] [Modding-API] **Interface mods can act on floor objects and read more of what the game shows.** Object commands and pickup take `args.floor`, and floor items carry a pile index and an item key. Item views add the inventory name and the ignore mark. Store quantity prompts list the total for every amount and the price confirmation carries its price. The snapshot reports the store rows for the quiver and equipment, message repeat counts and colours, and the rest mode with the length asked for. The command catalogue names each command, and blast previews take a breath's arc. Text and spell prompts accept a cancel reply (#294).
- [Internal] [Modding-API] **Interface mods can read richer map, item, spell, store and character state.** Frozen input snapshots and inspections expose quiver and floor items, stable item keys, slot names, spell study facts, stock inspection, blast metadata, store quotes, message history, rest activity and roster lineage events. The intent catalogue, grid look, click modifiers, ignore rules and rest interruption use existing game paths. (#291)
- [Internal] [Modding-API] **Mods can run character creation.** With `ui:birth.replace`, a mod's `birth(ctx)` presenter gets each character creation as a draft it edits through the game's own point-buy, roller, name and background rules, then accepts or cancels. `ctx.saves.create()` starts creation from the title, optionally from a previous character. (#291)
- [Internal] [Modding-API] **Mods can read the run journal and an end-of-run report.** `ctx.character.history()` returns the character's history as data, and `ctx.character.onRunEnd` delivers one report when a character dies or retires, with the cause, the score, the final belongings, the last messages and the character sheet. (#291)
- [Internal] [Modding-API] **Mods can read the knowledge menu with `ctx.knowledge`.** A mod lists each category's known entries in the game's own groups and gets each entry's recall page, and reading a page never moves the game's random stream. (#291)
- [Internal] [Modding-API] **Mods can read what visual effects need.** Monsters in the snapshot mark uniques and quest guardians, and the player view adds the low hit point threshold and the recall and descent timers. Remembered floor objects carry a glow class that matches their `{cursed}` and `{??}` markers, `ctx.inspect.terrainCatalogue()` lists terrain with its stairs and fire flags, and the bolt and explosion events name their element. (#291)
- [Internal] [Modding-API] **Menu mods can read the character sheet and change options and keymaps.** `ctx.character.sheet()` returns the sheet's panels, stats, history and flag grids as data. `ctx.saves.rename` renames characters that are not in play by rewriting their saves. `ctx.options` reads the game's options and, with `options:write`, changes interface options and the delay settings. `ctx.keybindings`, with `keymap:edit`, lists, sets and removes keymaps and captures a key to bind. (#291)

- [Internal] [Modding-API] **Mods can read the current controller and enabled peers.** Frozen driver and public mod reads, controller status events, input ownership refusals, and per-mod display setter restoration let interface mods coexist with other controllers and display mods. (#290)

- [Visible] [UI] **Subwindows can float inside the game viewport.** Float and Dock controls move panels between floating windows and remembered docked places; a switch can show floats docked without losing their positions, and hidden panels return to their last place. (#287)
- [Internal] [Modding-API] **Interface mods can read travel routes, grid actions, and item rules.** Frozen inspect answers use the game's pathfinder, remembered terrain, and learned ignore settings; a display margin keeps whole map cells clear for mod controls. (#289)
- [Internal] [Modding-API] **Mods can provide panels for the tiled subwindow layout.** `ctx.ui.registerPanelKind` adds a host-mounted shadow-root panel under `ui:panel.mount`, with saved placement, tabs, state updates, cleanup and a placeholder when its mod is not loaded. (#287)

- [Visible] [UI] **Subwindow panels can share one space as tabs.** Dropping a panel on the new Tab target in the middle of another panel adds it as a tab, and a tab strip in the title bar switches between them. A window too small for every panel now folds the most cramped panel into a tab beside the panel closest to it in shape instead of hiding it, and separates them again when there is room. (#287)
- [Visible] [UI] **Each part of the subwindow manager has its own switch.** The Subwindow setup screen turns tabs, small-window folding, divider locking and fit to content on or off one at a time, and none of them changes a saved arrangement. Fit to content gives a panel that asks for a set height that height until you drag its divider; double-clicking the divider hands the size back. (#287)
- [Visible] [UI] **The dungeon view can be moved like any other panel.** A grip in its top-right corner drags it to another panel's edge or swaps it with a panel, and a switch on the Subwindow setup screen hides the grip. It never closes, hides or becomes a tab. (#287)
- [Internal] [Modding-API] **JSON documents share a schema registry and canonical writer.** The mod SDK validates envelopes and scalar values, migrates older versions, and serializes stable output; desktop window placement now converts `window.txt` to `window.json` on first read. (#288)
- [Internal] [Modding-API] **Mods can read the game's own inspection answers.** `ctx.inspect` and `AgentView` return an item's description, a monster's recall, a spell's details, the items a command would offer, and aiming paths, each stamped with the current input token. Answers cover only what the player knows, need the matching state read grant, and leave game state and RNG unchanged. (#285)
- [Internal] [Modding-API] **Resolved combat, healing, and movement events expose outcomes to interface mods.** Core emits copied hit, miss, damage, death, restored HP, and typed walk or teleport facts at their resolving paths, with a visibility flag; web mods subscribe through `ctx.events` using individual `event:<name>` grants. (#285)
- [Internal] [Modding-API] **Mods can manage characters from their own title screens.** The `saves:manage` grant exposes frozen roster entries and routes load, rename and confirmed deletion through the host's character paths; only the character in play can be renamed. (#285)

- [Internal] [Modding-API] **Mods can filter panel content with the terminal canvas.** The optional `scope: "game"` on `ctx.display.setVisualFilter` covers mod panels and tiled subwindows under the existing `display:filter` grant. The default remains canvas-only, while host recovery and consent screens stay clear. (#285)
- [Internal] [Modding-API] **Mods can read the player's known level in one call.** `ctx.knownLevel()` returns frozen cells with remembered terrain and objects; real contents require `state:map-actual.read` (#285).
- [Internal] [Modding-API] **A mod can submit player actions with `ctx.intent.submit()`.** The `input:intent` grant exposes validated commands, travel and targeting at the current snapshot token through the game's existing input path without marking the character as autoplayed. Rejected actions leave game state unchanged. (#285)
- [Internal] [Modding-API] **Mods can read and answer the game's open prompts.** The input snapshot reports typed confirmation, quantity, text, direction, item, spell, and target waits under `state:interaction.read`; `input:prompt.reply` grants an optional context method that validates an answer and sends it through the existing handler (#285).
- [Visible] [UI] **Open the Mods screen from the title screen before creating a character.** Install, enable and order mods there; applying changes reloads the title and birth screens with the new mod set (#286).
- [Internal] [Modding-API] **A mod can read one input wait whole with `ctx.snapshot()`.** It returns the player, pack, equipment, monsters, target, stores and spellbooks from one moment, with the shell's phase, whether a "-more-" pause holds input, and the last map frame, under a token that changes only when the game does. `AgentView.capture()` and `inputToken()` give the core half, and `tokenIsCurrent()` checks a token against the game as it stands now. Reading changes no game state or RNG (#285).

### Changed
- [Internal] [Modding-API] **A mod manifest, locale file or font catalog can be wrapped in the house JSON document.** Projects from the SDK scaffold now start with a wrapped manifest, which needs this engine or later, and every reader in the host and the SDK tools accepts both that and the bare manifest published mods ship (#288).
- [Internal] [Save-Compat] **Load orders, the build id, `.ndelve` exports and installed-mod records are JSON documents.** Each reader still takes the older form, and an installed-mod record is rewritten the first time it is read (#288).
- [Visible] [Save-Compat] **High scores, your last character choices and the desktop app's small settings files move to the new save format.** Your existing copies convert the first time the game opens them, and nothing in them is lost (#288).


- [Internal] [Modding-API] **A mod's `prefs` resource is a JSON preference document.** Visual overrides, colours, sounds, auto-inscriptions, entry renderers and keymaps apply for the session, through the same grammar and tile replay as before, and never change the player's saved preferences. A `.prf` path fails manifest validation. (#288)
- [Internal] [Save-Compat] **The web game's single-value settings share one JSON document.** Language, graphics mode, sidebar layout, update channel, log level, control profile, autoplayer speed, the third-party mods switch and two one-time flags live under `neo-angband:settings` instead of ten separate browser-storage keys. The first launch after an update moves each old value into the document and removes the old key once the document reads back; a document from a newer build is left untouched. (#288)
- [Internal] [Save-Compat] **The mod manager's state and the profile list are JSON documents.** Each profile keeps its enabled mods, choices, consents, rule and section choices and load-order pins in one `neo-angband:mod-state` document, and the install keeps its profiles and active profile in `neo-angband:profiles`. Values under the older keys move in the first time the game starts. When the desktop app's local address changes, it now carries over every `neo-angband:` document the new address lacks, these two and the settings among them. (#288)
- [Visible] [UI] **A new install opens with the default subwindow arrangement.** The first launch shows the panels of the shipped Loth.prf layout around the main view instead of the game view alone. A layout with every panel turned off now stays that way between launches. If you had every panel off before this version, the default arrangement appears once; turn the panels off again and that choice sticks. (#287)
- [Visible] [UI] **The title screen calls Neo Angband a faithful but moddable port of Angband, meant to be playable almost anywhere.** The line under the logo used to describe it by its programming language.
- [Visible] [Save-Compat] **A character export is a plain JSON document.** A `.neochar` file holds the character and the save as readable JSON. An older character file still imports, and a save from before this change still loads. (#288)
- [Visible] [Save-Compat] **Saved option defaults, monster memory, random-artifact exports and Linoleum tile packs are stored as JSON.** Your existing files convert the first time the game reads them, and the old copies are removed once the new ones read back correctly. A tile pack already saved in your browser converts the same way. If a file cannot be read, it is left untouched and the game uses the defaults for that session. (#288)

### Fixed

- [Visible] [UI] **The Mods screen no longer says that turning a mod on turns all its switches on.** It says how many are on by default and what turning the mod on will ask. For a mod that is already on, it points to the mod's own page.
- [Visible] [UI] **Subwindows stay in place when a mod tints the display.** A colour or CRT effect used to shift each subwindow's picture off its panel by the panel's own offset, which left the panel blank.
- [Visible] [UI] **A mod's panel shows its content from the top.** The panel's unused text canvas used to fill the panel's whole height and push the mod's content out of sight.
- [Visible] [Modding-API] **A mod's spell or item use that names no direction asks the game's own questions first.** The player picks the direction, confirms a spell cast with too little mana, and chooses any item the effect targets, just as with the keyboard. Before, the spell or device fired at the current target, and with no target set the mana or the charge was spent on nothing.
- [Internal] [Modding-API] **A mod's quality rule for rings and amulets stops at "bad", as the game's own quality menu does.** A mod can also give the whole sidebar back to the map with a zero sidebar size. A Ctrl travel intent outside play is refused for the phase rather than as a bad grid (#294).
- [Internal] [Modding-API] **A mod's monster list holds only the monsters the player can perceive.** `ctx.snapshot().core.monsters` used to include every monster on the level. It now matches the game's own monster list, so detected and telepathically sensed monsters appear, and unseen monsters and mimics posing as objects do not. (#293)
- [Visible] [UI] **Installing an update on Windows no longer opens a console window.** The script that swaps in the new version runs hidden, and the game still reopens on screen when it finishes. (#292)
- [Internal] [Modding-API] **Store intents now ask the store's quantity and price questions before trading.** Mods answer or cancel the typed prompts, while core agent callers with an explicit quantity keep their direct transaction path. (#291)

## [1.18.0] - 2026-09-26

### Added

- [Internal] [Modding-API] **A mod can reword help pages, screen legends and prompts through the new `screenText(raw, site)` hook.** It is called once for each line, table cell, caption, title and footer of a screen opened with `showTextScreen`, and for the prompt of `getString`, `getCheck` and the other row-0 prompts. The `site` argument gives the screen id and, for a table cell, its column and the other cells in its row, so a mod can change one cell when another row holds the same text. With no mod installed the text is drawn as before (#282).
- [Internal] [Modding-API] **A mod can reword the character background with the new `characterBackground(text)` hook.** It gets the whole paragraph assembled from `history.txt` before word wrap, on the character sheet, the birth screen and the character dump. The save keeps the original text, so turning the mod off restores it (#282).
- [Internal] [Modding-API] **A mod can reword item descriptions with the new `objectInfoText(text)` and `effectIntro(intro)` hooks.** `objectInfoText` gets each fragment the description writes, such as a whole "Affects your stealth" line. `effectIntro` gets the words that open an effect description along with the facts that chose them: the item class, whether the effect is known, whether it needs aiming and whether it comes from an activation (#282).

### Changed

- [Visible] [Save-Compat] **Preference exports now use JSON documents.** Existing user `.prf` files, keymaps, controller bindings, colors, and subwindow layouts convert on first read. The Options Menu exports and imports JSON files, including named mod blocks in subwindow layouts. (#288)
- [Visible] [Docs] **The README, install guide, mod guides, modding docs and policy pages are reworded for plainer reading, with every fact kept.** Long asides are cut down and sentences are shorter, which takes about 7,600 words out of the docs in total (#278).

### Fixed

- [Visible] **Item descriptions use Angband 4.2.6's wording again for "Affects your" lines and for the sentence before an item's effect.** The port had shipped upstream's later wording. A line such as "Affects your stealth" has no full stop again, and an effect opens with "It can be aimed.", "It can be activated.", "When aimed, it" or "When activated, it" where the port wrote "It requires a target.", "It may require a target." or "When used, it". Mods can still show the later wording through `objectInfoText` and `effectIntro` (#282).

## [1.17.0] - 2026-09-24

### Added

- [Internal] [Modding-API] **A mod can now read and paint a monster race's tile art from the active graphics pack.** `ctx.tiles` exposes whether a tileset (rather than ASCII) is the current display mode, whether the active pack assigns a given race a tile at all, and a paint call that composites that tile over a neutral floor exactly as the dungeon view draws a monster standing on open ground. Nothing in core content consumes this; it exists for a mod's own UI, such as a monster portrait drawn outside the dungeon grid. Absent on an older host, so a mod degrades to its own ASCII glyph (#256).
- [Visible] [UI] [Modding-API] **A "Save a Delve..." and "Load a Delve..." row on the Mods screen write and read a portable, shareable snapshot of the enabled mod set.** A Delve (`.ndelve`, plain JSON, gated on its own `magic` marker rather than the file name) carries each mod's id, repository, version and per-mod flag choices - never the resolved value, so it still resolves correctly against a different install of the same mod - plus, optionally, general game options and birth options. Saving offers a checklist of the currently enabled mods (unchecking one drops it from the file entirely) and can save to a file or copy to the clipboard for pasting into a chat message. Loading previews what would happen to each named mod (already installed and unchanged, already installed at a different version with a per-row update-or-keep choice, fetchable from its repository, or unreachable and skipped without failing the rest of the import), asks once whether to replace the current mod set or add to it, and applies through the same install and per-mod consent flow "Install a mod..." already uses - a Delve's own `consents` field is preview information only and never grants anything on its own (#87).
- [Visible] [UI] [Modding-API] **A remembered folder can now keep two installs' mod sets in sync, instead of a Delve only ever moving by hand.** "Mod profile sync folder..." on the Mods screen picks a folder (independent of the mods-source folder); the current enabled set is written there, in the same `.ndelve` shape, each time changes are applied (never on a single toggle) and carries a revision number and a short device label. Opening the Mods screen checks that folder for a newer revision than this device has seen and, if there is one, offers to apply it at once (only when every named, enabled mod is already installed here at the exact version named) or to review it through the existing Load-a-Delve preview. A folder whose enabled set was produced under an external mod manager's own management, rather than this game's, is written and shown for review only - it never offers a one-click apply, since nothing here can confirm what a managed folder actually loaded (#158).

## [1.16.0] - 2026-09-22

### Added

- [Internal] [Modding-API] **`ctx.readMod(ref)` resolves a mod repository reference through the same tags-API, channel-filter and manifest walk the mods screen's own install door uses, and returns its manifest and payload listing.** It never fetches file bytes and never installs anything. An address that does not resolve, or one that resolves to a version this build cannot run, comes back as a refusal rather than a throw. Present only when a mod's manifest declares the new `mod:read` capability and the player has consented to it (#172).
- [Visible] [UI] **Subwindows too small to read comfortably are now hidden instead of staying at an illegible size.** A second, more generous minimum (140px, alongside the existing 96px anti-invisibility floor) decides whether a panel gets to stay: when the enabled panel set cannot all fit above that comfortable minimum in the real viewport, the smallest panel is dropped and its neighbours reflow into the freed space, repeating until everything remaining fits or only one panel is left. A one-time message names whichever panel(s) were hidden. A layout that already fits comfortably today is unaffected (#275).
- [Visible] [UI] **One item can now be thrown away from the missing-mod set-aside, instead of only the all-or-nothing keep/purge choice.** The "Set aside by a missing mod" screen gains a "throw one thing away" action that lists every quarantined entry flat, asks which to delete, then asks again with the entry's name, the mod it came from, and the word "permanently" on the destructive row, the same house style the all-purge prompt uses. The deletion removes only that one entry from the underlying store and forces a save; the rest of the pack stays frozen, and reinstalling the mod still rehydrates the survivors (#76).
- [Visible] [UI] **The home now has its own door into the missing-mod stash, instead of only reaching it through Mods.** Standing in the home and pressing 'k' opens the same "Set aside by a missing mod" screen the Mods menu already shows; the key and its help-legend row appear only while something is actually stashed, and neither one adds anything to the home's own inventory or spends a home storage slot (#76).
- [Internal] [Modding-API] **Two new `ModHooks` events let a mod react to a monster sighting or an artifact identification without polling.** `monsterBecameVisible` fires the live `Monster` at the same MFLAG_VISIBLE transition `update_mon` already counts into a race's "sights" lore, once per fresh sighting and never on a turn where an already-visible monster merely stays visible. `artifactIdentified` fires the live `GameObject` alongside its already-resolved `Artifact` record at the same `OBJ_NOTICE.ASSESSED` transition `objectTouch` already logs to history, once per object rather than on every re-touch of an already-known artifact. Both are notifications: core does not read a return value, and every enabled mod that declares one is told, in load order (#171).
- [Visible] [Modding-API] [UI] **Pasting a mod's repository address now shows a pre-install summary before anything is installed.** What the mod would add, and what it patches, replaces or removes (each touched record paired with whether its owning pack is currently enabled), its requested capabilities in the mod manager's own plain language, its license, and any conflict it declares against an already-enabled mod (or one that mod declares against it) are all shown together, with a confirm-or-cancel choice before the existing install path runs. Recommended mods and other registries are unchanged (#23).
- [Visible] [UI] [Modding-API] **The visible-monster list ('[') can now show a one-line key explaining its row colours.** A new display seam, `setMonsterListColorKey`, adds the line naming that violet marks a unique, red marks a monster whose native level is above the current dungeon depth, and white marks an ordinary monster for the depth - the same convention the row colours already followed - to both the interactive screen and its passive subwindow. Off by default: core's own screens are unaffected until a mod turns the seam on (#269).
- [Internal] [Modding-API] **The root keydown handler now judges whether a keydown is a stale key-repeat, and hands that judgment to mods through `ctx.keyRepeat`.** The browser's own native auto-repeat dispatch is what actually keeps firing an action after a key is released or a fast monster closes distance, below any queue this codebase owns, so nothing here could tell a held key apart from a fresh press before now. The new judgment combines the browser's own `event.repeat` flag with the gap since the previous keydown of the same key, and also reports how stale an event was by the time it was handled. Nothing yet reads the verdict to change what a repeat does; this is the read-side primitive only, progress toward #35.
- [Internal] [Modding-API] **A mod can now read and write its own live per-character storage during play, instead of approximating a save key from birth-fixed facts.** `ctx.characterStore` (`get()` / `set(value)`) is the live counterpart to `migrateBag`: it reads and writes the same save bag, scoped to the mod's own id exactly as `ctx.prefs` is, so one mod's storage can never collide with or overwrite another's. A write is stamped with whatever `saveSchema` the mod's manifest currently declares, the same number `migrateBag` reads back on a later load. Entirely ungated, and present only once there is a live character; a value that cannot round-trip through JSON is rejected rather than reaching the save (#171).
- [Visible] [UI] [Modding-API] **The game now notices a character file waiting in a mod's cloud-backup folder that this machine has not played yet, and offers to bring it in.** Checked once per launch: `BackupFolder` gains `list()`, a cheap peek at every `.neochar` file in the chosen folder (name, lineage, character name and level, without decoding its save bytes), and any lineage that is neither in the local roster nor a recorded death is offered with a plain yes/no prompt. Saying yes runs the exact same import path Shift-M already uses, so the anti-scum death-ledger refusal applies exactly as it would to a manual import; saying no, or dismissing it, leaves the file untouched to be offered again on the next launch (#24).
- [Visible] [UI] [Modding-API] **A "Save a Delve..." and "Load a Delve..." row on the Mods screen write and read a portable, shareable snapshot of the enabled mod set.** A Delve (`.ndelve`, plain JSON, gated on its own `magic` marker rather than the file name) carries each mod's id, repository, version and per-mod flag choices - never the resolved value, so it still resolves correctly against a different install of the same mod - plus, optionally, general game options and birth options. Saving offers a checklist of the currently enabled mods (unchecking one drops it from the file entirely) and can save to a file or copy to the clipboard for pasting into a chat message. Loading previews what would happen to each named mod (already installed and unchanged, already installed at a different version with a per-row update-or-keep choice, fetchable from its repository, or unreachable and skipped without failing the rest of the import), asks once whether to replace the current mod set or add to it, and applies through the same install and per-mod consent flow "Install a mod..." already uses - a Delve's own `consents` field is preview information only and never grants anything on its own (#87).
- [Visible] [UI] [Modding-API] **A remembered folder can now keep two installs' mod sets in sync, instead of a Delve only ever moving by hand.** "Mod profile sync folder..." on the Mods screen picks a folder (independent of the mods-source folder); the current enabled set is written there, in the same `.ndelve` shape, each time changes are applied (never on a single toggle) and carries a revision number and a short device label. Opening the Mods screen checks that folder for a newer revision than this device has seen and, if there is one, offers to apply it at once (only when every named, enabled mod is already installed here at the exact version named) or to review it through the existing Load-a-Delve preview. A folder whose enabled set was produced under an external mod manager's own management, rather than this game's, is written and shown for review only - it never offers a one-click apply, since nothing here can confirm what a managed folder actually loaded (#158).

## [1.15.0] - 2026-09-20

### Added

- [Visible] [UI] **Mods can itemize the inventory subwindow's quiver rows by name instead of a capacity summary.** Core keeps Angband's exact "in Quiver: N missiles" summary unless a display mod enables the dedicated seam (#254).
- [Visible] [Modding-API] **A mod can now adjust an object's computed gold value after core's own faithful pricing has already run.** `registry:tval`'s new `valueAdjust` table (keyed on tval) hands a handler the faithful value, the item's total effective AC, and its kind, and returns whatever value should be used instead; left unregistered, it is exactly a no-op and core's own pricing is unaffected. `neo-angband-mod-bug-fixes` is the first consumer: its opt-in armour-value floor closes the case where 4.2.6's own formula can price a magical item below a plain item of the same total AC (#179).

### Fixed

- [Visible] [UI] [Modding-API] **The high-contrast and colourblind-correction accessibility filters now actually change what's on screen.** A mod's `ctx.display.setVisualFilter` CSS filter is now drawn onto a second, alpha-enabled canvas that mirrors the main view every frame, instead of being set directly on the main canvas - whose own alpha-disabled 2d context (kept deliberately, for its own performance reasons) never composited a CSS filter in the first place, so the filter was silently a no-op no matter what a mod or a player selected. `setVisualFilter`'s own signature is unchanged; only how the web shell realises it moved (#184).

## [1.14.0] - 2026-09-13

### Added

- [Visible] [UI] **The dungeon map subwindow has its own graphics dropdown.** ASCII and all installed, enabled graphics packs are selectable independently of the main view, with the choice retained across reloads and subwindow pref-file save/restore (#239).
- [Visible] [UI] **Subwindow setup can save and restore a personal default layout.** Save as my default snapshots the current panel selection and tiling arrangement separately from the live layout; Restore my default reapplies it, or reports that no saved default is available (#236).
- [Visible] [UI] **Each subwindow panel now has its own close control in its title bar.** A panel can be closed directly from its own chrome, the same as unchecking it in the Interface Options subwindow checklist (#246).
- [Visible] [UI] **"Save subwindow setup to pref file" now dumps the full tiled panel arrangement, not just its header, and "Load a user pref file" restores it.** A subwindow layout can now be carried between installs (hosted and local, or one machine to another) the same way any other pref file is (#238).
- [Visible] [Modding-API] **A mod can now read and resize any subwindow panel's own whole-cell geometry, and add a control to its title bar.** `ctx.subwindows` mirrors `ctx.display`'s geometry seam, but scoped to one tiled panel instead of the main view, for a mod implementing its own per-panel zoom gesture (#241).
- [Visible] [UI] **Dragging a subwindow panel now outlines every place it could be dropped on every other panel at once**, instead of only revealing one target's drop zone as the cursor happens to pass over it, and a panel's title bar carries a small drag-handle cue with a tooltip explaining that right-click-drag rearranges it (#249).
- [Visible] [Modding-API] **The display seam a mod reads now reports a distinct mode while any full-screen modal is open**, not only a shop screen, matching every place core itself already hides tiled subwindow panels for the same reason (#250).
- [Visible] [UI] **Tiled text panels (message history, monster/item lists, and every other panel painted from plain text lines) now wrap content wider than the panel instead of clipping it, and can be scrolled with the mouse wheel or a trackpad swipe to see everything that overflows** (#258).
- [Visible] [Modding-API] **A mod can now register its own named block of state in the subwindow pref-file export/import**, saved and restored alongside the tiled panel arrangement itself (a per-panel zoom level, for instance) without teaching core anything about what that state is. An unregistered or malformed block is a silent no-op, exactly like any other unrecognised pref line, and can never alter core's own subwindow layout (#262).

### Changed

- [Visible] [UI] **The Display player (basic) subwindow reads in a clearer order.** Identity, then age/height/weight/turns, then level/experience/gold/burden/depth, then the stat table, then combat stats, then saving throw and skills, then flavor text last (#243).
- [Visible] [UI] **The Display player (extra) subwindow's Sustains block now leads, ahead of the resistance/ability/hindrance/modifier regions, and carries its own stat row labels.** Shown on its own in this subwindow, without the stat table beside it, the block previously gave no indication of which row was which stat (#244).
- [Visible] [UI] **A newly-enabled subwindow panel without a saved arrangement of its own now joins a full multi-panel default layout**, built around a main view sharing its row with the dungeon map, instead of upstream's flat Term-1..7 right-hand column (#236).

### Fixed

- [Visible] [UI] **The title screen and every pre-play screen (Open, Update, Profile, character creation) now fill the whole viewport**, instead of being confined to whatever sub-rectangle the persisted subwindow tiling layout currently allots the main view, leaving the space belonging to other (inert, pre-game) panels as dead black space (#260).
- [Visible] [UI] **Subwindow panels no longer blank out during ordinary gameplay.** Opening the Options Menu, an inventory or spell selection screen, the character sheet, a shop, the target loop, or waiting out a "-more-" message prompt used to hide every other enabled panel for as long as the screen was up; they now keep showing their last-rendered content undisturbed (#261).
- [Visible] [Modding-API] **The display seam a mod reads now reports a distinct mode while a shop screen is open, rather than reporting ordinary play.** A mod-rendered overlay meant only for ordinary play can now hide itself over a shop's own item listing instead of painting across it (#234).
- [Visible] [UI] **A subwindow panel no longer draws over a full-screen modal.** The Options Menu, the inventory selection screen, and every other screen that takes over the keyboard now hide every tiled panel while they are up, instead of leaving one floating over part of the screen (#248).
- [Visible] [Localization] **A message wrapping a substituted value in quote marks, such as "Loaded 'Amram.prf'.", now actually substitutes the value.** The single quote immediately before the placeholder was read as the start of a brace-escape sequence instead of a literal apostrophe, so the placeholder itself never resolved (#247).

## [1.13.2] - 2026-09-13

### Fixed

- [Visible] [Parity] **A projectile animation's marker glyph no longer sticks on unexplored terrain after the spell resolves.** A bare unexplored grid with nothing else to draw used to omit its resolved glyph entirely, which let the terminal's redraw skip over it and leave the last-painted marker in place indefinitely (#222).
- [Visible] [UI] **The message line no longer leaves the tail of a longer previous message on screen when a shorter one follows it.** The line is now erased before each new message is drawn, matching the terminal's own erase-then-print convention used elsewhere (#232).
- [Visible] [Parity] **A projectile-hit animation no longer visually lands on a monster's old position when that monster also moves the same turn.** The turn (including any monster's own move) had already fully resolved by the time the replay started, so every frame of the animation drew monsters at their post-turn grid. The replay now draws from a snapshot of monster positions taken before the turn began, settling onto the real, live positions once the animation ends (#233).

## [1.13.1] - 2026-09-12

### Fixed

- [Visible] [UI] [Modding-API] **Store listings now label restored discounts with the historical "{N% off}" inscription.** The price column already applied the reduction, but its missing label made a real discount indistinguishable from an ordinary price (#219).

- [Visible] [Parity] **A telepathically-sensed (or otherwise detected) creature now draws even on ground that has never been explored**, instead of only on ground the player had already seen or remembered at least once. Whether a monster's own terrain was known used to gate whether it was drawn at all, when upstream only ever lets that gate the terrain glyph underneath it (#231).

## [1.13.0] - 2026-09-12

### Added

- [Visible] [UI] **Subwindows now offer every non-Borg content type from Angband 4.2.6**, not just the four lists that previously lived in a fixed side column. `=` then `w` can show inventory, equipment, the four player displays, the dungeon map, messages, the overhead view, monster and object recall, the monster and item lists, and the status line, each in its own panel (#191).

### Changed

- [Visible] [UI] **Subwindow panels tile the viewport with the main view instead of stacking in one right-hand column.** Right-click-drag docks a panel onto another panel's edge, splitters resize the tiles, and the arrangement always fills the window with no gaps. The layout is stored with the on/off flags and still starts with every panel off; enabling the original Term-1 through Term-7 types places them around a large main view (#191).

### Fixed

- [Visible] **A drained stat's number now updates on the character screen at the moment it is actually drained**, instead of only after some later action happens to recompute derived stats. The stat's color still flipped immediately and the drain message still fired, but the displayed current/best values could keep reading as undrained for a while, which read as though the drain message and color change had happened with no real effect (#223).

- [Visible] [UI] **A revealed trap, and the player's own tile (including a mod's shapechange override), are now warmed ahead of time along with terrain, monsters and floor items**, so they no longer flash their ASCII glyph for a frame before the real tile loads in a Linoleum-engine tile pack (#224).

- [Visible] [Modding-API] **Toggling a tile mod off and back on within the same visit to the Mods screen now correctly offers to pick a tile set again on reload.** The "is this newly available" check compared against a snapshot taken when the screen was first opened, so a mod already enabled at that moment still read as unchanged after an off-then-on cycle, and the reload happened without ever routing to Graphics (#208).

- [Visible] **A spell's projectile or explosion animation can no longer leave a stray marker glyph stuck on an unexplored cell if something interrupts the animation partway through.** The animation always reaches a cleanup redraw now, even when a step fails, instead of leaving the interrupted frame on screen indefinitely (#222, #213).

- [Visible] [Parity] **Resting no longer refuses to spend even one turn just because a monster is known somewhere on the level.** The check gating rest used the flag telepathy sets at unlimited range with no regard for line of sight, and ignored the disturb_near option entirely, so a single telepathically-sensed monster anywhere made resting impossible from any position, forever, regardless of that option (#225).

- [Visible] [UI] **Clicking a distant tile pathfinds there again instead of taking a single step.** The click handler required the destination to be currently lit, which a click beyond torch radius almost never is, so the pathfind branch was practically unreachable and every distant click silently fell back to a one-step walk. Matches upstream's own click handler, which has no such requirement (#192). Reported by darkness.

## [1.12.0] - 2026-09-12

### Added

- [Visible] [UI] [Modding-API] **Content mods can declare recovered historical object art per bundled tile pack.** Native atlas cells overlay missing classic mappings before tile fillers run, while a mod-owned standalone image can supply a confirmed substitute where a pack has no real art (#218).

- [Visible] [UI] **Mods can show the selected store item's full description on the message line.** The dedicated display seam remains off by default, preserving Angband's ordinary store screen until an opt-in convenience enables it (#214).

- [Visible] [UI] **Mods can opt store item names into a trailing ellipsis when they exceed their list column.** Core keeps Angband's exact plain truncation unless a display mod enables the dedicated seam (#214).

- [Visible] [Modding-API] **Mods can select the full-detail Map overview instead of the compressed ASCII miniature.** This lets an opt-in convenience preserve every known cave grid while keeping the core default faithful to Angband's text-terminal map (#212).

- [Visible] [UI] [Modding-API] **Switching a mod on that declares any features now asks which of them to turn on**, rather than silently taking the manifest's own defaults: enable default features, choose features to enable (opens that mod's own options screen), or enable none of them regardless of default. Enabling several mods in one visit to the Mods screen asks once per mod, in order, before the single reload that applies them all. The "Enable all options from recommended mods..." bulk action changes meaning to match: checked, it takes every mod's own default features (plus every optional part) with no per-mod question; unchecked, it now asks the same per-mod question instead of silently taking defaults.

### Fixed

- [Visible] **Curing blindness now refreshes the view immediately, instead of leaving reading and spellcasting blocked until the next move.** The player's own grid could keep reading as unseen (still showing "You have no light to read by." / "You cannot see!") after blindness cleared with no move in between - a rest, or a cure landing while stationary - because nothing recomputed the view on a blindness transition; a later move papered over the gap by recomputing anyway, which is why it went unnoticed until now (#220).

- [Visible] [Modding-API] **Restored store discount handlers now apply to a new character's initial town stock after enabled plugins finish registering.** Later maintenance already used the live handler; the initial shelves now do too (#219).

- [Visible] [UI] [Modding-API] **Object registry binding now rejects duplicate tval/sval pairs before graphics preferences can misdirect an item tile.** Mod-added objects sharing an existing tval retain their own mapping and fall back to their ASCII glyph when a tile pack has no matching art (#218).

- [Visible] [UI] **Linoleum tiles for nearby live monsters and floor items now begin loading before they enter view.** Floor items reuse the flavor-aware display tile selection, so an unidentified item never warms its true kind tile (#215).

- [Visible] [UI] **A spell's description in the Cast, Study, and Browse menus no longer drops text mid-word.** The description pane was wrapped to the full terminal width regardless of how narrow the boxed menu actually sat, so a line could run past the box's real edge and lose whatever did not fit; it now wraps to the box's own available width (#217).

- [Visible] [UI] **The Linoleum Map overview now rebuilds when a tile image finishes loading.** Tiles that were still loading when the overview opened no longer remain ASCII until it is reopened (#216).

- [Visible] [UI] **The graphics Map overview now uses high-quality smoothing when its complete picture is reduced to fit the modal.** Its final scale was forcing nearest-neighbour sampling despite the upstream graphical overview using linear scaling (#211).

- [Visible] [UI] **A responsive mod display can now use the terminal's actual bounded surface instead of guessing from the browser window.** This keeps a mod's enlarged layout aligned with the game view when it is narrower or offset, without changing the default fixed-grid renderer (#207).

## [1.11.0] - 2026-09-11

### Added

- [Visible] [UI] **Messages, inventory, visible monsters, and visible floor items
  can now stay open beside the main play view.** The new `=` -> `w` Subwindow
  setup enables each independently in its own right-hand canvas term, remembers
  the choices, and leaves all four off by default so the existing single-window
  layout is unchanged. These are upstream's Term-1 through Term-4 defaults:
  messages are bottom-aligned, inventory includes burden and quiver summaries,
  and both static object and monster lists fit their height with an overflow
  count. The remaining default Term-5 through Term-7 recall, overhead, and
  compact-player terms stay planned, along with arbitrary term/flag assignment,
  pref-file window flags, movable panel geometry, and the `^E`
  inventory/equipment flip. Reported by darkness.

- [Internal] [Docs] **Every mod repository now carries a `docs/README.md` quick
  reference, and the mod table in this repository's README links each mod at
  its own.** One page per mod, in the same shape for all eight: every switch it
  exposes, the flag or section id a save knows it by, whether it starts on or
  off, and the engine range and capabilities it asks the game for. Each page is
  built from that mod's `manifest.json`, and a `docs-sync.test.ts` in each
  repository fails when the two part, so a renamed switch or a flipped default
  cannot leave a page quietly claiming the old one.

### Fixed

- [Visible] [UI] **Clicking a distant visible floor tile now pathfinds to it.** Adjacent clicks still take one careful step, while a longer route follows the normal running and disturbance rules. Reported by darkness.

- [Visible] [UI] **The store sell picker now accepts inventory choices while shopping.** It now opens through the store's active screen surface, so its item selection inherits the screen's input ownership. Reported by darkness.

- [Visible] [UI] **The shared command wheel now follows the live game canvas.** Its former 360px cap left its labels too small in an ordinary desktop window. The wheel now measures the canvas whenever it opens or resizes, uses CSS pixels so high-density displays retain correct geometry, and preserves the larger touch share that keeps phone wedges finger-sized (neostryder/neo-angband#185).

- [Visible] [UI] **Desktop mod bindings can now use Ctrl+=, Ctrl+- and Ctrl+0.** Electron's default application menu intercepted these chords before the game renderer could receive them, even while the menu bar was hidden. The desktop app now installs no application menu. Its otherwise unreachable DevTools and standard copy, paste, cut and select-all commands remain available through browser-process key handling; the default menu's other accelerators are removed (neostryder/neo-angband#182).

- [Visible] [Modding-API] **Rules that change plugin registration now request a reload instead of claiming to apply live.** A rule may declare `requiresReload: true` when its effect is read by `register()`. The manager records that choice and uses its existing reload prompt, while hooks-side rules keep applying at once (neostryder/neo-angband#186).

- [Visible] [Modding-API] **A mod that asks for a new permission after you allowed it now asks again, instead of quietly doing nothing.** Permission is granted once, when a mod is turned on. A mod that adds a permission in a later version and then updates in place was left holding an out-of-date grant, and its code stopped loading. Nothing said so: the mod stayed switched on, stayed in the list, and every one of its settings still appeared and still took a click, because those settings are read from the mod's description rather than from the code that was never loaded. A mod whose permission list grew over four releases could lose all thirteen of its settings at once, all in the same moment, with no message anywhere. The mod's own screen now offers to allow what is newly asked for, showing only what changed rather than the whole list again, and the detail pane says the code is not running and names what is holding it. Saying no offers to switch the mod off, so a mod listed as on and contributing nothing is a state you chose rather than one you cannot see. Only mods that run code are affected; a mod that adds content only was never gated this way (#190).

## [1.10.1] - 2026-09-07

### Changed

- [Visible] [UI] **The install screens name the browser's own install command instead of gesturing at a menu.** Only Chromium lets a page offer an install button, so Safari and Firefox players were told to look for "Install" somewhere in their browser. Safari on iPhone and iPad is now pointed at Share and Add to Home Screen, Safari on macOS at File and Add to Dock, Chromium at the address bar icon or the Android menu, and a non-Safari browser on iOS is told that only Safari can install there. Firefox is told plainly that it cannot install a web app on any platform and pointed at the desktop app instead, rather than sent hunting for a menu item that does not exist. An unrecognised browser keeps the general wording rather than being guessed at (#181).

### Fixed

- [Visible] [UI] **The title screen's documentation link reaches the documentation.** The service worker answered every navigation with the game, including the one path on the site that is a page of its own, so the link loaded the title screen again. It worked exactly once, on a first visit before a worker was installed, and never again from a returning visit or the installed app (#180).

## [1.10.0] - 2026-09-07

### Added

- [Visible] [UI] **A controller can now play the game, and its command wheel is shared with the mouse and the touchscreen.** A connected gamepad walks, fights and answers the item, direction and target prompts, with a radial command wheel reaching every command the keyboard has and, while a prompt is open, that prompt's own replies. The same wheel opens on a right-click and on a long press, with the same wedges, the same icons, the same words and the same rule: point first, then commit, because letting go has to stay free for abandoning the wheel. A pointer gesture over a map square still opens the map's own context menu, which is a menu about that square; the wheel takes the sidebar, the status lines, the margins and any open prompt, where nothing was bound before. The wheel is icon-led: every wedge is a picture with a single word under it, and it opens on eight groups chosen for how often a hand reaches for them during play - Use, Magic, Fight, Gear, Travel, Carry, Map, and More for everything else - rather than on the command list's own filing. It draws straight onto the map with no panel behind it, and each wedge carries its own plate so it stays readable over a lit room or an unlit corridor alike. On a touchscreen the ring grows so a wedge is comfortably finger-sized, and nothing else about it changes. Layouts are derived from what the pad reports rather than from a list of known models, so a pad with four buttons stays playable and a pad the browser does not recognise still works; button names follow the detected family. Every button is remappable on its own screen, including a second layer under a held modifier, and the bindings are saved per controller; that screen offers every command the game has, Center map and the save, help and message commands included, which a first pass could not name and so left out. Sticks use a scaled radial dead zone with sector hysteresis and a hold-to-repeat delay, so a diagonal is not lost and a released stick does not take a step backwards (#65).

### Changed

- [Visible] [UI] **The title screen now scales to fit every viewport without stretching or clipping.** Its 80 by 24 grid stays centered and keeps link targets aligned with the painted URLs.

### Fixed

- [Visible] [UI] **The title screen credits Angband's own maintainer.** The thank-you line named this port's author, who has done no work on Vanilla Angband. It now names Eric Branlund, who has maintained Angband since the 4.2.6 release, and a blank row separates the credit from the links above it.

## [1.9.0] - 2026-09-06

### Added

- [Visible] [UI] **Touch controls follow successive item, direction and target prompts.** A collapsible control sheet provides full-label choices, menu navigation, a command drawer and native text entry. Touch and desktop keymaps persist independently. Map taps resolve on release, while a hold opens the existing context menu without first moving; a second finger cancels the single-finger gesture (#145).

- [Visible] [Modding-API] **Mods can replace each named HUD region through the presentation owner seam.** hud() independently owns the message area, vitals, and status line with core fallback, frozen frame data, and per-region fault recovery; the accompanying design records the menu and screen presentation contracts and code-derived surface inventory (#12).

- [Visible] [Modding-API] **Mods can manage their own keyboard bindings through the consented keymap facade.** `keymap:write` now lets a mod enumerate, rebind, and remove only bindings it owns; player edits take ownership back and mod teardown removes remaining claims (#93).

- [Visible] [Modding-API] **`neo-angband-mod-check` now refuses a manifest whose capability strings the game would reject at load.** The check calls `CapabilitySet.fromManifest`, so a typo'd capability or a capability on a content pack fails in the author's own folder instead of in a player's install (#79).

- [Visible] [UI] [Modding-API] **Items and creatures set aside by a missing mod are now visible, explained, and reclaimable.** Uninstalling a content mod has always frozen its entities in the save rather than deleting them, but nothing said so: they simply disappeared from the pack. Mods now has a "Set aside by a missing mod" row carrying the count, and its screen lists everything held, grouped by the mod that owned it, with what each thing was, why it is inert, and what would bring it back. A load that newly freezes something says so on the message line, naming what it was, and a character with something set aside is asked once whether to keep it frozen (the default) or throw it away permanently. Nothing held takes a pack slot, weight or a home slot while it waits, and reinstalling the mod returns a worn item to the slot it came off and a carried one to the pack (#76).

### Changed

- [Visible] [UI] **The title screen centres its project information under the art.** The block of links and credits was painted from column 0, which left it hanging off the left edge of a centred screen.

- [Visible] [UI] **Player-facing text names Angband rather than a specific upstream release.** The title screen, help, accessibility notes, the mods screen and the bug-report form named a specific version, which is a moving target and had to be re-edited on every upstream bump.

- [Visible] [Modding-API] **The mod compatibility promise now covers a named subset of `ctx.core`.** Twenty-three runtime exports that first-party plugins actually call are guaranteed to remain, and a test fails if any of them disappears or changes `typeof`. The rest of the namespace stays an escape hatch (#81).

### Fixed

- [Visible] [UI] **The title screen no longer cuts its closing line off mid-word.** The thank-you line ran 39 columns past the 80-column grid and was silently clipped, so it ended partway through a word. Every painted row is now width-checked (#174).

- [Visible] [UI] **Panels follow the visible viewport on phones.** The game canvas and host-owned panel container now resize together when a virtual keyboard changes the visual viewport, keeping a modal panel's usable area above the keyboard.

## [1.8.0] - 2026-09-04

### Added

- [Internal] [Modding-API] **Added API-2's generic Worker transport caches and messages.** Workers can now read allow-listed versioned snapshots, receive invalidations, install host-evaluated policies, answer serial asynchronous hook decisions, declare host-owned commands, and push cached text regions. This is ABI plumbing only; no shipped mod has moved to API-2 yet.

- [Internal] [Modding-API] **Mods can observe newly gained spells and known item activations, then create an unused keymap through a consented host facade.** `ModHooks.abilityGained` reports the committed ability, while `keymap:write` exposes `ctx.keymaps` backed by the live keymap store and its normal preference save path (#167).

- [Visible] [Modding-API] **Mods can apply a consented post-processing visual filter to the terminal canvas.** The new `display:filter` capability exposes `ctx.display.setVisualFilter(filter)`, which affects the final ASCII or tile frame and every terminal-grid screen without changing the game's named color palette (#166).

- [Internal] [Modding-API] **Added the opt-in API-2 Worker plugin ABI.** A manifest can select `modApi: 2`, `runtime: "worker"`, and a `workerEntry`; Neo Angband then starts that entry through a host-owned Dedicated Worker bootstrap with a versioned, validated structured-clone protocol. API-1 `plugin.js` remains explicitly trusted in-process code (#155).

- [Internal] [Modding-API] **Completed API-2's reactive model and host-owned panel protocols.** Subscribed Worker plugins now receive cloned state and display snapshots after changed rendered frames, and the `ui:panel` capability now renders a small host-owned text/button/layout panel grammar rather than forwarding a placeholder UI intent (#155).

- [Visible] [Docs] **Added the `neo-angband-bin` AUR package definition.** It
  installs the released x86_64 AppImage with an Arch launcher, desktop entry and
  icon, and documents both local `makepkg` installation and the one-time AUR
  submission still required from an account (#130).

- [Internal] [Modding-API] **Mods can add runnable rows to the Escape Game menu.** A plugin that declares `registry:menu` can call `host.menus.addAction("core:game-menu", action, label, handler)`; the host namespaces the action to that mod and invokes only its callback when selected. This closes the menu-callback seam needed by save-backup UI without making a new row accidentally select a core command (#96).

- [Visible] [UI] **Accepting a game update can now include every installed mod with a newer compatible tag.** The Update screen asks whether to carry those pinned mod updates too; a failed mod is named before the game update continues, with the Mods screen left as its retry door (#111).

- [Visible] [Docs] **Added a beginner walkthrough and tested finished mod for making a custom town shop.** It uses Neo Angband's content and store-behaviour seams instead of upstream source-file edits (#148).

- [Visible] [UI] **Linoleum tile-pack conversion now shows a rotating terminal-HUD glyph and messages when it starts and finishes.** First-time atlas conversion continues in the background while the game remains responsive (#124).

- [Visible] [UI] **The title screen's footer is now a short project description, a Docs/GitHub/Releases/Discord link block, and a thank-you line, replacing the Morgoth quote, the Website/Forums lines, and both credit lines.** The four links are real clickable/tappable spans using the same mechanism issue #59 established, not just printed URLs (#168).

- Deleting a profile now asks whether to keep its living characters first;
  kept ones go into a small holding pool and can be reclaimed into any
  profile afterward from a new `Reclaim saves...` row on the Profile screen
  (#163).

### Changed

- [Visible] [UI] **Recommended mods now open directly from the Mods screen, and selecting an uninstalled mod offers one explicit "Install and enable" action instead of asking the same enable question again after downloading.** The successful-install screen now goes straight to the existing reload choice instead of requiring backtracking through the source and mod menus. The mod's detail pane remains visible before that decision; capability consent, mod-conflict, and non-scoring-game warnings still stop the flow before anything runs. Other install sources remain available from the recommended list (#103).

- [Visible] [UI] **The Discord invite, the GitHub issues address, and the support email printed on the Help, Report-a-problem, mid-turn-fault, and crash screens are now real links.** A tap, click, or the existing key (`G`/`1`/`C` on the report screen, or a click on the community page) opens the address in a browser tab or, for the support address, a `mailto:` compose window; the email's displayed text stays the obfuscated "strider-angband (at) rpgm.tools" form. Link text is coloured with the terminal's own "-more-" cyan rather than an invented hyperlink blue, and the crash screen (a DOM overlay, not the terminal) draws real `<a>` anchors in the same colour (#59).

### Fixed

- The title screen's `(P)rofile` rollout (#163) renamed New/Open/Install but
  missed the fourth row: `(L)oad last save` is now `(R)esume` (key `r`), as
  the issue originally scoped.

- [Internal] [Docs] **The modding docs still described Borg activation through a "Let the Borg play" settings-screen toggle.** The Borg mod dropped that toggle in favor of Ctrl-Z-only activation some time ago; the host-side code already reflected it, but `docs/modding/BORG.md` and a few code comments did not (#133).

## [1.3.0] - 2026-08-29

### Added

- Player/testing profiles: a new `(P)rofile` row, first on the title screen,
  opens a screen to create, rename, delete, and switch between named
  profiles. Each profile keeps its own options, mod loadout, and save
  roster within the one install; only the Hall of Fame scores are shared
  across all of them. The starting profile needs no setup - it is the
  default until a second one is created, at which point creating it offers
  to name the original and to start the new one from the current profile's
  settings or from a full reset. Switching profiles reloads the game
  (#163).

### Removed

- The Mods menu's `Profiles...` row, which let a player save the currently
  enabled mod set and capability consents under a name and switch back to
  it - superseded by player/testing profiles above, which carry an
  independent mod loadout per profile (#163).

## [1.2.1] - 2026-08-29

### Fixed

- A menu's cursor reset to the first row whenever a submenu closed, instead of
  staying on the row you opened it from - `manageMod` (a mod's own Disable /
  Move / Read description actions), the top-level Mod options browser, and the
  Options Menu (`=`) all rebuilt their menu on every pass without threading a
  cursor through it, unlike `manageModOptions`, which already did (#159). Fixed
  the same way that screen already was, and while doing so found the pattern
  itself was incomplete: `selectFromMenu`'s cursor tracking only followed
  arrow-key navigation, not a tag letter, a jump key or a tap - so a caller
  that reported its cursor to reopen a menu in the right place could still be
  wrong if the row was reached any other way. Every caller using this pattern
  benefits, not just the three fixed here.
- The birth-options-style yes/no toggle screens (Birth options, Interface
  options, Cheat options) treated their two horizontal arrows asymmetrically:
  ArrowRight toggled the highlighted row, ArrowLeft exited the whole screen
  outright. Both now toggle in place, matching t/T/Enter; only Escape leaves
  (#161).
- Escape on those same screens left silently even when a setting had changed
  and "(s)ave" was never pressed. Where the screen has a save action at all
  (Interface options and the at-birth Birth options editor - the only two
  upstream ever gives one), Escape now asks "Save changes before leaving?"
  first if anything changed since the screen opened or was last saved (#161).

## [1.2.0] - 2026-08-29

### Added

- A `patches`-scoped section's resolved flag now also reaches the mod it
  patches, not only its own mod (neo-angband#32). A `compat: [{claim:
  "patches", with: X, scope}]` claim already meant "this section only makes
  sense when X is present" - handing its resolved value to X's own ctx.flags
  is the same declaration read one step further, not a new one, and it stays
  narrow: only a flag a `patches` claim already names, never a whole mod's
  flags wholesale. The Bug Fixes mod's new "Borg Fixes" section is the first
  user of this - a toggle that lives in Bug Fixes' own menu but gates code in
  the Borg mod.

### Fixed

- A mod id retired by `RENAMED_MOD_IDS` (mod-store.ts) stayed installed forever
  once its successor was also installed: the settings migration already moved
  the player's enabled choice and rule choices to the new id, but nothing
  removed the old id's own installed files, so Mod options kept a permanent,
  greyed-out, unusable row for it. `installedMods()` now removes an old id's
  install the moment its successor is also found installed (#153).
- The autoplayer decline message (Ctrl-Z, "not now") still told the player to
  turn its autoplay rule back off from Mods - a setting that no longer exists
  now that activation is Ctrl-Z-only. It now describes what actually happens:
  the player is asked again next time (#133).
- The README glossed ToME as "Troubles of Middle-Earth" instead of its real
  name, Tales of Middle-earth.
- The game's combat text, status messages and yes/no prompts were still
  written as hardcoded English in the web front end's main module, so a
  mod-supplied locale could not reach any of them: every melee hit, miss,
  crit and kill line, the targeting and item-picker status messages, the
  spell, study and browse refusals, the save, retire, quit and death
  confirmations, the screen-dump and pref-command reports, and the borg and
  autoplayer notices. All of it now routes through `t()`, with variable text
  carried as named placeholders so a translation can put the count, the
  monster or the verb where its own grammar needs it. The bundled
  `demo-resources` mod's `en-XA` pseudo-locale catalog grew to match, and
  also picked up the entries the mods, mod-browse and options screens had
  been missing since they were routed (neostryder/neo-angband#95).

## [1.1.2] - 2026-08-27

Current state of the project at version `1.1.2` - a fixes release. No player
action is needed for the Linoleum id change below; an existing install
carries its enabled choice and rule choices across automatically.

### Changed

- The Linoleum mod's id is `linoleum`, not `neo-linoleum` - it moves back the
  other way from the 2026-07-31 rename now that the id no longer leaks into
  what a player sees. An existing install carries its enabled choice and
  rule choices across automatically.

### Fixed

- `@rpgm-tools/neo-angband-mod-sdk` stopped regenerating its packaged docs from
  `docs/modding/` before every publish - a version-bump revert dropped the
  `prepack` wiring along with the version number it meant to undo, so the
  1.0.1 and 1.1.1 packages both shipped whatever was sitting in `docs/` at
  commit time rather than the current source. The gap was real: `MOD_SEAMS.md`
  had gone stale since, missing the 1.1.0 `ctx.display` seam entirely. Wiring
  restored; `docs/` is generated fresh on every `npm pack`/`publish` again.

## [1.1.1] - 2026-08-27

Current state of the project at version `1.1.1` - a fixes release. Nothing
new for a player; two corrections for anyone reading the Mod options screen
or writing a mod against the SDK.

### Fixed

- `@rpgm-tools/neo-angband-mod-sdk`'s published package never actually shipped
  its `docs/` directory - the manifest's `files` list named `dist`, `src` and
  `bin` but not `docs`, so every consumer of the real published package (as
  opposed to a local, unbuilt checkout) was missing the mod-authoring
  documentation the 1.1.0 changelog entry below describes. `files` now
  includes `docs`.
- The Mod options screen no longer labels each row "Fix:" or "Part:" - an
  internal distinction (a behavioural rule versus a content section) that
  meant nothing to a player reading the row. The detail panel already
  explains that distinction in a full sentence when it matters.

## [1.1.0] - 2026-08-27

Current state of the project at version `1.1.0` - mods can now reach the
sidebar and play grid's own display geometry, and mod settings are easier to
navigate.

### Added

- A display-geometry seam for mods: `ctx.display.snapshot()` and a runtime
  grid/camera/map-view/sidebar/tile-scaling control surface
  (`GlyphTerm.setReflow`, `setGrid`, `setCamera`, `setMapView`,
  `setSidebarExtent`, `setTileScaling`, `repaint`), plus a capture-phase key
  subscription mods can use for their own display controls. Deliberately
  policy-free: no zoom steps, no persistence, no gesture handling, and no UI -
  a mod builds those on top, the same "necessary in core, nice is a mod" split
  every other seam in this project follows. Automatic camera re-clamping after
  a resize is included, so a mod does not have to re-derive it.
- The standard Options (`=`) menu gained a **Mod options** entry: an "All
  mods" flat list of every installed mod's settings, plus one entry per mod.
  The recommended-mods flow gained a single bulk action (enable/update all
  recommended mods, with an explicit follow-up choice about turning their
  options on too) instead of working through each mod by hand, and capability
  approvals for a batch now happen on one screen.
- `@rpgm-tools/neo-angband-mod-sdk` now packages the real mod-authoring
  documentation, including the beginner tutorials and API references, under
  `docs/`. The package generates that copy from `docs/modding/` when it builds
  or packs, so the repository documentation remains the single source of truth.

### Changed

- The Mods screen's "Fixes & tweaks" and "Parts of this mod" are merged into
  one "Mod options" entry, matching the new `=` menu entry above.

### Fixed

- The "Update installed mods" screen showed a mod's internal codename instead
  of its real display name (neo-angband#132).
- A character that had ever handed the keyboard to an autoplayer mod (even
  once, even long ago) no longer silently resumes under its control on every
  later, unrelated boot. The warn-and-confirm prompt now runs every time,
  except on the one reload that immediately follows an explicit "yes"
  (neo-angband#138).

## [1.0.0] - 2026-08-26

### Added

- Two new `ModHooks` extension points for the bug-fixes mod: `partialStackMerge`,
  a veto on combinePack's uneven-stack merge (the point a mod can refuse to
  drain an already-full source stack into a smaller one, neostryder/neo-angband#115),
  and `packOverflowVictim`, a decision hook that lets a mod redirect
  pack_overflow's NULL-victim shed to the item that actually displaced out of
  the quiver rather than the last inventory slot (neostryder/neo-angband#116).
  With no hook installed, both call sites are byte-identical to 4.2.6.
- `checkRecords` now emits an advisory `field/vocabulary` hint when a
  record's value falls outside the closed set `RECORD_BLUEPRINTS` measures
  for that field - the same measurement the workshop's record-screen
  dropdown and file editor already read independently of each other. The two
  consumers now share one answer instead of each deciding on its own
  (neostryder/neo-angband#48).
- Agent API 1.4.0: `PlayerStatusView` now exposes thirteen buff timers
  (fast, sprint, protection from evil, hero, berserker strength, mystic
  shield, stoneskin, blessed, fastcast, and the five temporary elemental
  resists) alongside the eight negative afflictions it already carried,
  the same read-only, add-only way. Unblocks a mod-side buff cross-check
  against real engine state instead of the mod's own message-based
  bookkeeping (neostryder/neo-angband#121).
- The desktop build now bundles README.md and the other root policy/legal
  docs (CHANGELOG, LICENSE, TERMS, PRIVACY, SECURITY, CODE_OF_CONDUCT,
  CONTRIBUTING, AI_USAGE_POLICY) at the install folder's own root, beside
  the executable - they were never copied there before.

### Changed

- The browser tab icon, PWA install icon, and iOS home-screen icon are now
  the actual app icon (the same mascot artwork the desktop build ships)
  instead of a placeholder green "@" glyph. The web app's `index.html` also
  gained explicit favicon `<link>` tags, which it never had before.
- The portable data folder beside the executable is named `data` instead
  of `neo-angband-data`. Only a fresh install or a fresh portable data
  folder gets the new name; an existing `neo-angband-data` folder is found
  and used in place, exactly as before, both at startup and across an
  in-place update - nothing migrates and no save is moved, and neither
  name is ever deleted out from under an install that has it.

### Fixed

- A message longer than the display line took up a whole page of its own;
  upstream splits it at the rightmost space and recurses on the rest
  instead. The pager now does the same (neostryder/neo-angband#7).
- Selecting a Linoleum tile pack that had never been converted before blocked
  the whole game until the entire source atlas finished slicing into loose
  files - long enough on a large pack (Shockbolt) to look identical to a
  hang. The game now hands control back immediately and shows a banner
  naming what is converting; the tileset applies once it finishes. Streaming
  individual tiles in as they convert, instead of applying the whole pack at
  once at the end, remains open (neostryder/neo-angband#124).
- The birth point-buy stat allocation screen never showed the gold-rectangle
  cursor upstream draws just after the current stat's cost (ui-birth.c:1135),
  because that screen is hand-rolled rather than built on the shared menu
  widget every other cursor-driven screen in the game already gets it from.
  Up/down now moves a real cursor there like everywhere else
  (neostryder/neo-angband#60).
- `menuNav`, the one navigation helper every overlay and menu screen shares,
  never recognized h/j/k/l, even with the roguelike keyset selected - a
  game-wide gap, not limited to the birth screen where it was first
  reported. It now takes a `roguelike` parameter and resolves h/j/k/l
  through the same direction mapping arrows and numpad already use.
  Reported by Nate (neostryder/neo-angband#127).
- The store's item context menu (Examine/Buy/Buy One) printed its labels
  directly over the live stock list with no backdrop, so the stock row's own
  text bled through around and behind them. It now draws as a bordered,
  backed popup near the selected row instead. Reported by Nate
  (neostryder/neo-angband#128).

- A mod's unresolvable reference or malformed patch could take the whole game
  down at boot in six places the mod-resilience audit had not yet reached: an
  artifact's `flags:`/`values:` tokens, a curse's `type:` entries, a monster's
  `base:`/`friends-base:`/`friends:`/`shape:`, a terrain feature's `mimic:`,
  and a store record whose `owner:` list a `replaces` body dropped entirely.
  Each now drops only the mod's own bad entry (or, where the field is the
  whole record's foundation, the one record) and reports it, the same way an
  ego's unresolvable `item:` line already did; core's own data still fails
  loudly. A malformed `fieldPatch` operation - an `append` written with
  `value` instead of `values`, for instance - used to abort composition
  entirely with no partial result and could drop every installed mod at once
  when the resulting error named none of them; it is now refused the same way
  a missing patch target already was (neostryder/neo-angband#8).
- Nearly every screen in the web front end still wrote its UI text as a
  hardcoded English literal, so a mod-supplied locale could not reach it no
  matter what it declared: context menus, the mods and mod-browse screens,
  options, keymap editing, pref-file screens, the wizard/debug console, the
  shop, the character sheet, the knowledge browser, the title screen's
  credits, and birth and character-select. All of it now routes through
  `t()` - over a thousand message ids added in this pass - and the bundled
  `demo-resources` mod's `en-XA` pseudo-locale catalog grew to match, so
  switching to it no longer shows plain English for anything that is in fact
  translatable. main.ts's combat messages and its `confirmYesNo`/`getCheck`
  prompts were outside this pass's scope and remain untranslated
  (neostryder/neo-angband#95).
- An autoplayer mod (the Borg) took over the keyboard with no way to hand it
  back short of force-quitting: its own answer to a blocking prompt reached
  the game the same way a real keypress did, so opening the game menu to
  disable it just closed again on the mod's next tick. Any real keypress now
  interrupts an autoplayer immediately, only while the window actually has
  focus, so one left running in the background does not hand back control on
  a keystroke meant for another window. Ctrl-Z also now offers to start one,
  through upstream's own warn-and-confirm prompt, rather than a silent
  mod-manager toggle that took effect on the next reload
  (neostryder/neo-angband#125).

## [0.34.2] - 2026-08-25

### Fixed

- The desktop build's injected mod-origin-merge script carried its own copy of
  the save database's schema, out of sync with a store added earlier: it still
  expected schema version 2 and did not know about the linoleum tile-cache
  store, so an install landing on that path could fail to open a save
  (neostryder/neo-angband#122).

## [0.34.1] - 2026-08-24

### Fixed

- The desktop in-place updater refused to download any release after GitHub
  renamed the CDN host release downloads redirect to, failing every update
  attempt with "the release download redirected to an unexpected host." The
  trusted-host check now matches any `*.githubusercontent.com` subdomain
  instead of one specific hostname, so a future rename does not repeat this.
  A copy already stuck on the old check has to be reinstalled by hand once
  (see the README) since the broken check runs in the copy that is already
  installed, not in whatever is published next.

## [0.34.0] - 2026-08-24

### Added

- **A Linoleum-engine tile pack can now ship as a single source tilesheet
  atlas instead of a pre-converted loose-file tree.** A `tilesheet` source
  descriptor on a manifest's `tilePacks` entry (`packages/mod-sdk/src/manifest.ts`)
  names the atlas image and its `graf-*.prf` mapping files; the new
  `@rpgm-tools/neo-angband-linoleum` package's shared conversion plan (also used
  by the mod's own build tooling) runs the first time a player actually selects
  that pack, and the generated loose files are cached in IndexedDB
  (`packages/web/src/linoleum-cache.ts`) so later enables reuse them without
  reconverting. This exists because a fully pre-converted multi-pack tileset mod
  can exceed the installer's archive entry-count guard before any content is
  examined (neostryder/neo-angband#120); shipping the small source atlas instead
  keeps a legitimate mod's archive far under that limit without weakening the
  guard for anything else.
- **A mod can now decide whether a shapechange's obvious flags are learned
  directly**, through a new `shapeLearnObviousFlagsDirectly` hook on the
  behaviour seam (`ModHooks`). Core reads it in `shapeLearnOnAssume` after
  computing the shape's obvious (OFID_WIELD) flags, on top of the existing
  equipment-based learning rather than instead of it. With no mod contributing
  one the hook is absent and a shape's obvious flag is learned only when a worn
  item also carries it, which is Angband 4.2.6's own behaviour: a flag the
  shape alone grants is never learned. Upstream corrected that after the tag
  ([`c8036c515`](https://github.com/angband/angband/commit/c8036c51537942a560e3d7f81749c431bbb4701f)),
  and the correction ships as the `upstream-catchup` mod's rule; core stays
  pinned to the tag and holds only the point at which the direct-learn
  decision is made.
- Mods can observe a frozen level returning through the `levelRevisited` behaviour
  hook. With no contributor, the port still resumes its cached level exactly as
  4.2.6 did. The `upstream-catchup` mod uses the notification for upstream
  `5c45eb958`'s noise-clear/scent-aging behaviour on persistent-level and
  single-combat returns (neostryder/neo-angband#119).

## [0.33.0] - 2026-08-24

### Added

- Character history now exposes a write-time mod seam that can retain raw input
  with a display-expansion marker, plus a display-time formatter shared by the
  history screen and character dump. Unused seams preserve the faithful 4.2.6
  stored text and rendering.
- **A mod can now decide the radius a blast is built from**, through a new
  `projectionRadius` hook on the behaviour seam (`ModHooks`). Core reads it in
  `computeProjection` before any grid is collected, and it is folded `chained`,
  so two mods narrowing one blast for two unrelated reasons both get their
  narrowing. With no mod contributing one the member is absent and the radius is
  used exactly as it was given, which is Angband 4.2.6's own behaviour: 4.2.6
  sizes its damage-at-distance table by `max_range` and never checks the radius
  against it, so a radius above the maximum reaches distances the table has no
  entry for. Upstream corrected that after the tag
  ([`f0f6bd223`](https://github.com/angband/angband/commit/f0f6bd223b6b9faf0072b0ae7ffb34a812b97349),
  upstream issue [#6671](https://github.com/angband/angband/issues/6671)); core
  stays pinned to the tag and holds only the point at which the radius is
  decided, and the correction ships as the `upstream-catchup` mod's
  `catchup.projections` rule. The hook is RNG-free by contract - the radius
  decides how many grids the blast collects, so a draw there would move the
  stream by an amount that depends on the terrain.

### Fixed

- Long capability descriptions and other scrollable table text now wrap instead
  of being silently cut off at the edge of the terminal. Reported by neostryder.

## [0.32.0] - 2026-08-24

### Added

- A mod's declared screenshots, previously validated but never shown
  anywhere, now appear in the mod-detail view during install/browse
  alongside its other metadata.
- **`upstream-catchup`** added to the recommended first-party mods
  ([mods/registry.json](mods/registry.json)): changes upstream Angband accepted
  after the `4.2.6` tag core is pinned to, each cited to the commit that made it,
  one toggle per class of change and every toggle off by default. Its first
  release carries the four post-4.2.6 tile-assignment commits, which give a
  creature or an item a picture in a tile set that was leaving it as a coloured
  letter. A change with no accepted upstream commit still belongs to `bug-fixes`;
  that one question is the whole boundary between the two mods, and a fix
  upstream later accepts moves across at the next release. The mod expires by
  design - a rebaseline onto a newer upstream tag makes every row in it redundant.
  See [docs/modding/UPSTREAM_CATCHUP_MOD_SCOPE.md](docs/modding/UPSTREAM_CATCHUP_MOD_SCOPE.md).

### Fixed

- A menu list squeezed by a detail pane (the mod manager's "Recommended mods"
  screen among others) gave no on-screen sign that more rows existed above or
  below the visible window - arrowing past the edge scrolled correctly but
  looked identical to reaching the end of the list. A small arrow now marks
  the clipped edge, in the column every row already leaves empty.
- The Escape (game) menu and the death menu had every label, hint, and footer
  written as a hardcoded English literal. A mod-supplied locale could not
  touch any of them no matter what it declared. Both menus now route through
  `t()` like the help pages already did, and their footers moved from a
  module-level constant to a function so a language switched mid-session
  takes effect instead of freezing whatever was active at boot.
- The bundled `demo-resources` mod's `en-XA` pseudo-locale, the tool
  `docs/modding/AUTHORING.md` documents for finding strings the translator
  never reaches, only covered 6 of the ids already wired through `t()`.
  Switching to it left several already-translatable help titles showing
  plain English, which looks identical to a string that bypasses the
  translator and defeats the pseudo-locale's own purpose. It now covers
  every message id currently wired up.

## [0.31.1] - 2026-08-24

### Fixed

- The install-choice screen ((I)nstall locally) silently cut off its text on a
  24-row terminal instead of showing all of it. It now scrolls, with the same
  arrow/page/home/end keys and "(a-b/n)" footer cue `showTextScreen` already
  uses elsewhere.
- A mod-defined player race or class, or a mod-defined monster, whose name
  collided with an existing one was silently bound over the earlier record.
  The first-loaded name now wins and the later, colliding record is refused
  and reported instead.
- A mod pack's chest traps and its world-topology data (level names by depth)
  were composed into the pack but never bound into the running game, so a mod
  supplying either had no effect and the game fell back to the built-in
  defaults with no indication anything was missing. Both are now wired
  through to the level the same way other composed content is.
- A loose (Linoleum-style) tileset's family-level glow, tint, and pulse
  effects, declared with a `:when:` rule, were never evaluated at render
  time. They now apply, and `docs/LINOLEUM.md`'s claim that they were is
  corrected to match.
- The graphics-mode full dungeon map overview did not render the level
  correctly; it now draws a miniature tile per grid, matching the ASCII
  overview's coverage. The ASCII path is unchanged.
- A mod-composition failure during boot left the game unable to start with no
  recovery path. It now falls back to a safe mode that disables all mods and
  reloads, the same way a live in-session mod failure already does.
- The desktop app's stranded-origin recovery logged its own successful
  recovery at "error" severity, reading as a crash in the logs when nothing
  was actually broken. It now logs at "warn".

## [0.31.0] - 2026-08-23

### Security
- The desktop updater no longer accepts a download URL or checksum from the
  renderer. The main process re-reads the named release from GitHub and
  resolves the platform asset's URL, digest, and size itself; redirects are
  followed manually with a host check on every hop, and extraction now
  enforces archive size, entry count, and expansion-ratio limits.
- A content patch path such as `__proto__.x` no longer reaches
  `Object.prototype`. Every path-walking entry point in the patch and compose
  modules now rejects `__proto__`, `prototype`, and `constructor` and reads
  only a container's own properties.
- Repository mod downloads and imported `.neochar` saves now decompress
  within the same resource limits the local mod importer already enforced,
  instead of expanding an untrusted archive or save with no ceiling.
- The game window no longer navigates away from its own origin on a
  same-window navigation. The check that decides what counts as the game's
  own address now parses the URL instead of matching a string prefix.
- Three dependencies pinned to versions with published advisories
  (`fast-uri`, `js-yaml`, `nanoid`) are updated.

## [0.30.0] - 2026-08-23

### Added
- The mod conflict report now includes a row for two or more mods that both
  provide the player's own tile. `TileRegistry.playerTile` already took the
  first non-null answer in load order; a later provider's opinion was
  silently discarded with nothing to show for it, unlike every other
  contested slot the report already covers.

### Changed
- Mod sizes now display as their exact byte count instead of a KiB/MiB
  approximation. Every size in the pipeline was already measured exactly;
  only the display step was rounding it.

### Fixed
- Text-entry prompts (including the mod install "Repository" prompt) now
  accept a pasted value, and no longer insert a character typed while
  composing text through an IME.
- A session-only mod's consent now refreshes when a re-staged draft changes
  the archive's bytes, instead of carrying the original consent across the
  edit.

## [0.29.0] - 2026-08-23

### Added
- Mod authors can now put `renamedSectionFlags` on a `PackSection` to preserve
  a player's explicit on/off decision when a section is renamed or when a rule
  becomes a section to gate content. The host imports the first matching legacy
  rule or section choice before applying the section default.
- A save's manifest now records the content digest of every present pack.
  Loading warns when a still-present pack's digest no longer matches what the
  save was written with, catching a session or installed mod that patched a
  core record (rather than only adding one) differently, or dropped the patch
  entirely, even though nothing was orphaned. Installed mods use their
  install-time per-file digests, prefetched before the synchronous boot path.
- **The agent view can answer "does this player's class have flag X."**
  `PlayerView.classFlags` reports the PF_* codes on the player class's own flag
  set (class.txt's `player-flags:` lines) - COMBAT_REGEN for a Blackguard, ZERO_FAIL
  for a Mage, and so on. The view already carried equipment-derived object flags
  and derived skills, but nothing that read the class definition itself, so a mod
  asking a class-flag question had no seam to ask it through. A new field on an
  existing view rather than a new accessor, so the agent API is now 1.3.0.

### Fixed
- **`flavor.txt`'s `fixed:`/`flavor:` order is now recoverable from the
  compiled record.** The content compiler used to split the two directives
  into separate arrays, so a record that interleaved them could not be
  reproduced from the compiled shape at all - the entry `index` cannot stand
  in for file order either, since flavor.txt's own numbering is not the order
  the file writes lines in. Nothing shipped interleaves the two directives, so
  this was latent rather than live; it would have become live the moment a
  mod's flavor.txt did. The compiler now emits one ordered `entries` list per
  record, each entry tagged with which directive produced it, so binding
  follows the file's real line order regardless of how a flavor.txt
  interleaves `fixed:` and `flavor:`.

## [0.28.1] - 2026-08-23

A fixes release: two keymap defects are corrected, and the Mod Builder mod is
renamed to ModForge.

### Fixed
- Home/PageUp/End/PageDown now walk the same diagonal the numpad digits
  7/9/1/3 do with Num Lock on, matching the numpad's own orthogonal keys
  (Arrow keys), which already worked either way.
- A custom keymap can now be triggered by a plain F-key (F1-F12, no modifier)
  or by Enter, and an action sequence can now include Enter as one of its
  keypresses - so a macro ending in Enter, such as the rest command
  `R&[Enter]`, can be bound. Both the keymap editor's capture prompt and the
  keymap resolver that fires a bound key during play now accept the same set
  of trigger keys, so a trigger the editor accepted could no longer silently
  fail to ever fire.

### Changed
- The Mod Builder mod is now named ModForge, with a new manifest id (`forge`).
  An existing install's enabled and consent choices carry over automatically.

## [0.28.0] - 2026-08-22

A mod-authoring release: a plugin now gets the SDK's authoring stack and the
game's own composed records live in `ctx`, and can apply a staged mod with a
proper reload instead of asking the player to press one - alongside a fix for
two windows open on the same character overwriting each other's saves, and a
Turbo speed tier for a mod's autoplayer.

### Fixed

- Two windows open on the same character no longer overwrite each other's saves.
  The character a window writes to is now that window's own, held for as long as
  it is open, instead of being read from a setting every window on the origin
  shared. Opening a character that is already being played somewhere else is
  refused with an explanation rather than allowed and then silently lost, and a
  window that ends up without the character - a duplicated tab, which resumes
  without passing the character select - says so instead of playing on unsaved.
  `neo-angband-active` still records which character to offer at the next launch;
  it no longer decides where a save goes.

### Added
- A player-visible speed control for a mod's autoplayer: the mod's own Fixes &
  tweaks screen (Mods -> the mod) now shows an Autoplayer speed row - Turbo,
  Fast, Normal or Slow - beside the rule that hands it the keyboard in the
  first place, once it holds the controller slot. Takes effect at once, no
  reload. Fast, Normal and Slow match the debug agent seam's existing
  `?speed=fast|normal|slow` tiers; Turbo (10ms) has no named equivalent there,
  since the debug seam already reaches 10ms by passing a raw millisecond
  value instead of a tier name.
- **`ctx.authoring`: the mod SDK's authoring stack, handed to a plugin.** The
  whole public barrel, live, on the terms `ctx.core` is handed over: blueprints
  measured from core's own records, `peersFor`, `suggestFields`, `templateRecord`,
  `draftRecord`, `checkRecords` and `ModProject`. Always present and gated by no
  capability, because these are pure functions over data the caller supplies. A
  tool that helps somebody write a monster could reach none of it before: a plugin
  resolves no bare specifier, so the published npm package was out of reach of the
  game it describes.
- **`ctx.composedRecords`: the records the running game was composed from.**
  Every content record as JSON, keyed by pack-file stem with no extension, which
  is the shape the authoring functions accept. This is the unbound twin of
  `ctx.registries`: a bound `MonsterRace` has no `base`, because the binder
  resolved the name into a pointer, so a table of comparable records could not be
  built from the registry. Mod-added records are in it on the same terms as
  core's, each carrying its provenance, so a draft based on another mod's content
  can name the dependency it just acquired. Absent during content composition,
  for the reason `ctx.registries` is.
- **`ctx.reloadGame`: a mod can apply what it just staged.** The game's own
  mod-change sequence, behind either `mod:install` or `mod:session` - whichever
  capability the mod already holds - because content composes at load and
  staging plus reload are one act: a mod that cannot follow a stage with a
  reload leaves the player holding something the running process will never
  load. What the host does that a mod cannot do for itself is the sequence -
  every plugin's `uninstall()` runs, the autoplayer hands the keyboard back, the
  live character is written down, and the session comes back on that character
  instead of on the title screen. It is not a permission to reload: a plugin
  runs in the page and reaches `location` with no grant at all, and a mod
  calling that directly loses the player's progress since the last save.
- **An install outcome now carries the game's own wording.**
  `ctx.installMod(bytes)` answers with `lines` on both arms: the lines the Mods
  screen itself prints for that same install, including one row per unmet
  requirement and the author's advice under them. A mod built inside the game
  therefore fails a standards check in the same words as one somebody downloaded,
  rather than in a second vocabulary a player cannot look up. `problem` is
  unchanged and is still one whole sentence.
- **A second API-surface ratchet, over the SDK.**
  `packages/mod-sdk/mod-sdk-api-surface.json` records its 94 runtime exports and
  `mod-authoring-surface.test.ts` fails in both directions against it. Handing a
  namespace to a plugin puts every name in it beyond the compiler's reach, which
  is why core has had this since 2026-08-02; `node tools/api-surface.mjs` now
  checks and updates both baselines in one run.

### Changed

- The download screen's size line now shows the exact byte count, comma-grouped,
  instead of rounding to KB or MB - "162,343,507 Bytes" rather than "155 MB".
  The screen already reads as a terminal (the ASCII progress bar); an unrounded
  count fits that and visibly climbs while the download runs, where a
  one-decimal MB figure barely moves.

## [0.27.2] - 2026-08-22

An install-clarity and defaults release: picking (I)nstall locally now lays
out the desktop-vs-browser tradeoff before committing to either, and a new
character starts able to sell to stores instead of needing to find the birth
options page first.

### Added

- "(I)nstall locally" now opens a choice screen first instead of going
  straight to the browser's PWA install page. It lays out the desktop app and
  the installed-PWA path side by side - platform list, update mechanism, the
  desktop's real mods folder versus the PWA's offline service-worker cache,
  and the desktop build's current lack of code signing - so the player picks
  a platform before committing to either download. Picking the desktop app
  opens the Releases page in the real browser; picking the PWA path continues
  into the existing install screen unchanged.

### Changed

- A new character now starts with selling enabled. Core's `birth_no_selling`
  option still exists and still works exactly as upstream describes it - it
  can be turned back on at birth, or made the permanent default again through
  a `customized_birth_options.txt` line - but the shipped default flips from
  upstream's own ON to OFF, so a new player is not silently locked out of
  every shop until they find the birth options page. See
  [docs/PARITY.md](docs/PARITY.md) ("Accepted: birth_no_selling defaults to
  off in core") for the parity accounting.

## [0.27.1] - 2026-08-22

A keyboard-input release: the documented `^` fallback for a control command
now works, the roguelike keyset's caret-plus-direction alter keys are fully
wired, and the birth screen's help matches the keyset actually in use.

### Fixed

- Pressing and releasing `^` (caret) and then a letter did nothing: only a
  real Ctrl-plus-key chord reached a control command. `commands.txt` documents
  the caret sequence specifically for a host that swallows the real chord
  before any page script sees it, and a browser tab is exactly that host -
  `Ctrl-W` closes the tab outright, and no `preventDefault` changes that. The
  keydown handler now arms a pending-caret flag on a bare `^` and resolves the
  next keypress through the same dispatch a real Ctrl chord uses.
- The roguelike keyset's eight caret-plus-direction alter keys (`^b`, `^h`,
  `^j`, `^k`, `^l`, `^n`, `^u`, `^y`) were unbound; only `^t`, `^d` and `^v`
  reached a command. All eight now resolve to alter (attack, tunnel, open,
  disarm or close) in the direction their letter already walks.
- The birth screen's help key always showed the original keyset's command
  summary, even when the roguelike keyset was the customised default or had
  already been chosen for the character being born. `do_cmd_help` reads the
  keyset live off the player under construction; the birth screen now reads
  the same customised interface-option default the running game does and
  opens the matching summary.

## [0.27.0] - 2026-08-21

A trading and rest release: an agent's `shop-buy`, `shop-sell` and `shop-exit`
commands now reach a real handler instead of a silent no-op, and the `rest`
command carries its own multi-turn continuation matching upstream instead of
spending exactly one turn per call, so resting reaches the doubled
regeneration rate upstream gives it. Alongside these, "Report a problem" opens
the right issue tracker for the game or an installed mod directly from the
report screen, repeated messages page correctly during a run or a rest, and
the recall screen's run-length format matches upstream's own.

### Added

- **"Report a problem" now opens the right issue tracker, for the game or for a
  mod.** Once the report file is written the screen lists a destination per
  project and opens the chosen one in the real browser: `G` for Neo Angband, `C`
  for the RPGM Tools Discord, and a digit for each enabled mod that has a
  recorded origin. Nothing is uploaded; the file is still attached by hand.

  A mod's address is read from its install record, which is the repository the
  mod was pinned to on first install rather than whatever the copy on disk now
  claims. Neo Angband's own row goes to the template chooser, because its two
  templates are known to exist; a mod's row goes to the tracker root instead,
  because whether somebody else's repository has templates, or has issues open at
  all, cannot be known from inside the game. A mod whose origin is not a
  repository the game can address - one imported from a file that declared none,
  for instance - says so and offers no key, rather than guessing at a URL that
  might open a stranger's project. Every address is printed under its row, so no
  page is opened that the player has not read first.

  The same screen now gives the advice that decides whether a report is
  actionable: one problem per report, search the tracker first, say what you did
  and expected and got, and which of the two forms a difference from Angband
  belongs in.

### Fixed

- The `rest` command spent exactly one game turn per invocation no matter what
  duration was requested, because it was wired to the same handler as standing
  still in place. Upstream's own rest command takes one turn too, but re-queues
  itself on the internal command queue so a single keypress runs to the full
  requested duration - a turn count, "until HP and SP are full", "until nothing
  is needed", or "until either is full" - without asking for input again, and
  stops early on a disturbance exactly as any other rest would. The port's
  desktop keyboard worked around the gap with its own turn-by-turn loop outside
  the engine, so it looked correct at the keyboard; every other caller of the
  command queue got only the single turn, and never reached the five-turn
  threshold for resting's doubled regeneration rate. The command now carries
  its own multi-turn continuation, matching upstream, and reaches every caller
  the same way.
- Repeated identical messages showed as one top line with a ticking `<Nx>`
  counter instead of being reprinted. Upstream keeps the run-length count for
  the recall screen only: the top line is redrawn for every occurrence, several
  share the line, and a `-more-` prompt stops for each screenful. The recall
  screen (`Ctrl-P`) still collapses the run, unchanged. Two related cases came
  with it: the top line no longer carries a `<Nx>` suffix that belongs only to
  the recall screen, and the partial line left by a step of a run or a rest now
  carries into the next step instead of being wiped, so its `-more-` arrives
  when the line fills rather than never. A dig, an open or a disarm keeps
  starting each attempt on a fresh line, which is what upstream does for a
  command repeating on its own count. Reported by `nck_m`.
- Leaving a level with several screenfuls of pending messages read only the
  earlier ones: the last screenful got no `-more-` and was wiped by the new
  level. The flush before a level change now stops for every screenful.
- A run of identical messages on the recall screen (`Ctrl-P`) read `text (xN)`;
  upstream's own format (`ui-knowledge.c`, `ui-display.c`) is `text <Nx>`. Three
  comments describing the old, wrong format as upstream's are corrected too.
  Reported by `nck_m`.
- "Report a problem" told a player to send the written file "wherever you got
  the game from," naming no actual destination. It now names the GitHub issue
  tracker and the RPGM Tools Discord, and the two issue form templates note
  that the report file already answers several of their required fields.
  Reported by `nck_m`.
- An agent's `shopBuy` / `shopSell` / `shopExit` commands reached no handler at
  all: the engine's command registry had nobody registered for `shop-buy`,
  `shop-sell` or `shop-exit`, so a controller's shopping decisions were a
  silent no-op and an autoplayer that stepped into a shop could not spend or
  raise a copper. The three now resolve a stock index or a gear handle into a
  real object, re-check standing in the right store, and commit through the
  same buy/sell path the interactive shop screen uses.

## [0.26.0] - 2026-08-21

A mod-authoring release: a mod can now drive the debug/wizard command set on a
throwaway session, load and run for a single session without installing,
conjure an item or creature into the live game, install a content mod through
the same door the player's own import uses, and draw a real HTML panel over
the game. Alongside these, an autoplayer no longer stalls at a `-more-` prompt
or loops forever on a locked door, a stale capability check that compared kind
rather than action is fixed, quitting a living character shows the two pauses
upstream shows, and several help screens are transcribed from `lib/help`
instead of a curated subset that had drifted from it.

### Added

- **A mod can drive the game's debug commands, on a session that has stopped being
  saved.** A new capability, `debug:wizard`, hands a consenting mod `ctx.wizard`:
  the depth jumps, the experience and gold and stat edits, acquirement, summoning,
  banishment, mapping, lighting and lore, plus a catalogue of every item, creature
  and artifact the running game has with the pack that added each one. Every
  command is the function the `^A` menu already dispatches to, called from a mod's
  screen instead of from a text prompt, so nothing about the rules is reproduced
  here.

  What makes it offerable is that it refuses to run until the session has been cut
  loose from its save. The character on disk keeps whatever the last save left,
  everything after that is discarded, and there is no way back - so a mod holding
  this can never write a cheated character over one somebody cares about. The
  autosave runs at the tail of a turn and throttles to three seconds, so what is
  given up is at most three seconds of turns; reloading the page returns to the
  character select with the character waiting as it was.

  It is a separate grant from `debug:spawn` and neither covers the other. Spawning
  happens to the character the player is actually playing and costs them that
  character's score permanently; this one costs the session and leaves the save
  alone, which makes it the safer of the two for anything on disk.

- **A mod can be loaded for one session, without joining your library.** A new
  tier of mod source holds an archive in session storage instead of installing it:
  the game picks it up on the next reload, composes it exactly as it composes any
  other pack, and forgets it when the game is closed. It is reached two ways.

  The player's way is a new row on `Import a mod` - "Try a .zip for this session
  only" - and it accepts an archive that ships CODE, because a player choosing a
  file is making the same decision they make when they import one permanently. It
  asks in a screen of its own first, which names the code files, shows the archive's
  size and digest, and lists what the manifest asks for in the same words and the
  same order the install consent prompt uses. Grants made there are held beside the
  archive rather than written to the stored consents, so trying somebody's mod once
  leaves no standing permission behind.

  A mod's way is `ctx.loadModForSession(bytes)`, behind the new `mod:session`
  capability, and it is CONTENT ONLY on exactly the terms `mod:install` is: code
  under any extension is refused, and so is an archive whose manifest asks for a
  capability. A mod handing the engine another mod's code to run is a different act
  from a player choosing a file, and it stays refused. `mod:session` is a separate
  grant from `mod:install` rather than a relaxation of it - an install arrives
  switched off and waits for the player, a session load is on as soon as the game
  reloads - and the capability comparison checks the action so neither consent
  sentence can be spent on the other.

  Everything that makes an install safe runs here too, through the same functions:
  the third-party switch before the archive is opened, the archive ceilings and the
  zip-slip check, the standards inspection that refuses a mod which would install
  and then do nothing, and the origin pin, so a staged archive cannot shadow an
  installed mod of the same id under a different origin. A staged copy of an id you
  already have DOES shadow the installed one for the session, which is the point of
  trying a draft, and the collision is reported on that mod's row.

  **What is temporary is the mod, not what it does.** The archive is forgotten; a
  character it changed stays changed, anything it stored stays stored, and anything
  it sent has been sent. Every screen involved says so, because "just for this
  session" reads as a safety feature and is not one. The lifetime is also a strong
  convention rather than a boundary: session storage survives a reload, which is
  what makes the tier work, and a browser restoring a closed or crashed window
  restores it too. So a session mod is always listed, always marked `SESSION ONLY`,
  and its detail screen offers `Drop it` instead of an on/off switch - it is on
  because it was staged, and dropping the archive is the only thing that stops it.

- **A mod can conjure an item or a creature into the live game, and the character
  is marked for it.** `ctx.debug`, behind the new `debug:spawn` capability, drops
  one item at the player's feet or scatters one creature near them, exactly as the
  debug commands do. It adds almost no ability and a good deal of honesty: every
  primitive behind it was already on `ctx.core`, and the gate they check reads a
  `debug` flag out of a deps bag the caller assembles - so a mod could always have
  conjured whatever it liked, with no capability and no trace.

  What the capability adds is the mark. The first use in a character asks the
  game's own debug question, in the same words and through the same function `^A`
  uses, and accepting sets the same permanent `NOSCORE.DEBUG` bit - before
  anything is placed, so nothing can arrive in a character the player did not
  agree to spend. It also adds a line on the consent list, its own kind with no
  wildcard over it, so a player can see exactly which of their mods can do this.

  The question is asked on the character grid, which a mod's own modal panel would
  be covering, so the first spawn in a character is refused by name while one is
  open rather than posing a prompt nobody can see or answer. Placement is the
  game's and the API has no coordinates.

- **A mod can install a content mod.** `ctx.installMod(bytes)`, behind the new
  `mod:install` capability, takes the bytes of a mod archive and lands it through
  the same door the player's own zip import uses - so it is read under the same
  ceilings, inspected against the same requirements in the same words, keyed and
  digested the same way, and pinned to the same origin on first import. This is
  the caller `ModProject` was written for: it has emitted a mod folder's exact
  bytes since it was written and had nothing to hand them to, because nothing a
  mod can reach turns bytes into an installed mod.

  The door installs CONTENT only. An archive that ships code, under any name and
  not merely `plugin.js`, is refused by file; so is one whose manifest asks for
  any capability. That is what keeps the grant the size of its own sentence: "may
  add records and tweaks to your library" rather than "may write a program,
  install it, and have you enable something it authored". And an install is not
  an enable - what arrives is switched off, the player is shown its own
  capability list before any of it runs, and a mod takes effect on reload - which
  is what stops one grant becoming every grant. The consent line says both halves
  rather than leaving either to be discovered.

  Refusals are values, never throws, because the caller is a mod that will be
  showing the answer to a player. The bytes are copied before anything
  asynchronous runs, so what was inspected is what is stored.

- **A mod can draw with real HTML instead of the character grid.** A mod holding
  the new `ui:panel.mount` capability gets `ctx.ui.openPanel(spec)`, which mounts
  a panel on the page above the game and hands back a shadow root to build in.
  The five UI seams before it all paint character cells through the same seven
  methods, which is right for a compass or a carried-weight readout and wrong for
  a form: a field with a caret, a list with a scrollbar and a table the player
  sorts by clicking a column are three things every browser already has and this
  codebase has none of.

  The part a mod could not do for itself is the keyboard. The front end has one
  keydown registration - `window`, capture phase, installed at import - and every
  modal handler behind it cancels the event, so a real `<input>` on this page
  received nothing and its keystrokes were read as game commands instead: typing
  a name walked the character across the level. The door now stands down for a
  keystroke whose composed path runs through the top panel before it reaches the
  game's canvas, so the caret decides whose key it is, per keystroke.

  Escape belongs to the player and a mod cannot take it. It closes the topmost
  panel, decided at the door before the panel is offered the key, and focus
  returns to the game rather than to whatever the panel had focused; a modal
  panel also carries a close control the host draws outside the mod's shadow
  root, because a phone has no Escape key. The suppression fails OPEN: a
  container that has been detached, moved out of the panel layer, or made a
  parent of the game's own canvas is closed and the keyboard goes back, checked
  as each key arrives rather than once at mount, and a panel under another is
  inert. A panel the player closed puts that mod on a brief pause, so reopening
  cannot outrun the key they used to get out, and eight panels is the ceiling
  because Escape closes one at a time.

  The shadow root is style hygiene rather than a sandbox and the consent text
  says so: a plugin runs in the page's own realm, so a mod can reach the document
  with or without this grant. What the grant carries is the sentence the player
  reads before enabling the mod - that it can draw something which looks exactly
  like the game's own screens and read what is typed into it - and a container the
  host owns, places, stacks and takes away. Panels come down when the mod set
  changes, after each plugin's `uninstall()` and before the save.

### Fixed

- **An autoplayer mod stopped dead at every `-more-`, and only a human could
  free it.** A turn's tail can raise a prompt that blocks for a keypress - two
  screenfuls of messages, the forced `-more-` a level change puts in front of the
  stair message, the floor-item list on a pile of two or more, a shop screen - and
  the autoplayer clock skipped every tick while one was up. So a mod that plays the
  game by itself could not go downstairs: it printed "You enter a maze of down
  staircases." and waited for a key that was never coming. The `auto_more` option
  cleared the pager and reached neither of the other two, and it is stored per
  character, so it reverted every time the autoplayer started a new one.

  While an autoplayer holds the keyboard, the host now answers the prompt itself:
  one ESCAPE through the same input door every real keystroke goes through, logged
  each time. That is upstream's own mechanism in this shell's terms - its borg
  installs itself as the hook `inkey()` consults for every key the game reads, and
  answers a `-more-` with a space before it thinks about a move at all. Nothing is
  answered before there is a game to play, so character creation still belongs to
  the player. See `docs/modding/BORG.md`.

- **`CellView.trap` reported a locked door as a trap, and an agent that believed
  it hung.** The field meant "this grid holds any trap record", and a closed door's
  lock IS a trap record - so is a glyph of warding, a web and a decoy. The `disarm`
  command wants a VISIBLE PLAYER trap and refuses anything else without spending a
  turn, so an autoplayer that walked up to a locked door disarmed it forever with
  game time frozen. The field is now `square_isdisarmabletrap`, the same predicate
  `disarm` tests and the trap layer draws from.

  It also closes a leak: an undetected trap used to be readable through this
  field, on a view whose own rule is that a trap the player has not found is not on
  the screen and therefore not in the view. **This is a behaviour change for any mod
  reading `CellView.trap`**; see `docs/modding/MOD_COMPATIBILITY.md`.

- **`debug:spawn` would have carried a second `debug:` capability along with it.**
  The grant check compared the capability's kind and not its action, which was
  correct by accident while `spawn` was the only debug action. Adding a second one
  would have meant a player who agreed to a mod conjuring one monster had also
  agreed to the depth jumps, the experience grants and the acquirement. The action
  is now compared, as it already was for `mod:` and `ui:`.

- `^X` pauses on the way out, and shows the score it would have scored. Saving and
  quitting a living character prints "Press Return (or Escape)." and waits, and
  then, unless that key was Escape, opens the character's would-be Hall of Fame
  entry - "Killed by nobody (yet!)" - to page through before the game leaves. Both
  are what `close_game` does once `playing` goes false, and the port had neither:
  it wrote the save and went straight to the title screen, so the last thing a
  quitting player saw was the dungeon. Neither pause asks a question or can cancel
  the quit, and the preview writes nothing to the score table - a score is only
  ever entered at a real death. `^S`, which saves without quitting, is unchanged,
  because `save_game` stops at the save.
- The `?` command summary is `lib/help`'s own again, keyset for keyset. It had
  been a curated subset written when most of upstream's keyset was unbound here,
  and the port has bound all of it since: the page had drifted into saying that
  `S` saves the game and `V` shows the hall of fame (they are See abilities and
  Display version info, as upstream), listed a `p` that recites prayers, and
  omitted the staircase keys that the playing-guide page beside it explains. It
  now prints `commands.txt` or `r_comm.txt` according to `rogue_like_commands`,
  the way `do_cmd_help` chooses between `index.txt` and `r_index.txt`, and names
  the keyset in its title. The rows this build has nothing behind are named
  once, above the table, instead of being left out of it.
- The symbol legend prints `symbols.txt`, two glyphs to a line as the file has
  them, with the two paragraphs a curated version had dropped: `/` identifies a
  symbol here and user pref files load here, so both were true all along.
  Flattening the file into one column had also dropped upstream's `x  -` row and
  slid "Xorn/Xaren" onto the lowercase `x`, so the legend named a glyph no xorn
  has.
- The help index offers "Available symbols", `index.txt`'s own wording, and
  carries upstream's pointer to the manual - which had been sitting at the foot
  of the command summary, 56 rows below where a player looks for it.
- `V` prints the Angband copyright notice, which is what upstream's
  `do_cmd_version` puts on that screen and which this build had replaced with
  credits alone.
- The targeting banner uses `target_display_help`'s own wording again ("`r`
  displays details", "`+` and `-` cycle through places", "`t` targets
  selection").

## [0.25.0] - 2026-08-21

Current state of the project at version `1.0.0` - a features release for mod
authors. A tileset mod can now say what the player's own cell draws and ask for
a palette-swapped or mirrored copy of any tile; a hypothetical loadout can be
scored without wearing it; and an autoplayer mod's character now starts again
when it dies, in the same session, the way upstream's borg always has.

### Added

- **A tileset mod can say what the PLAYER's own cell draws, and ask for a
  mirrored or palette-swapped copy of any tile.** Two additions to
  `registry:tiles`, both mechanism with no taste in them, and both there because
  a mod wanted something the door could not express.

  `TileFill.transform` is the sibling of `derive`: where `derive` rotates a
  donor's own hue, this replaces the palette outright, indexing each pixel by
  brightness into a ramp the caller hands over and carrying alpha through
  untouched. It refuses on the same three grounds `derive` does, and it returns
  null on a fixed tilesheet for the same reason - there is no spare cell in an
  atlas to put a variant in. `TilesFacade.player` is a provider asked once per
  frame the player is drawn: given the character's shape, level, class and race,
  which tile should this cell show? Null is "the tile set's own player picture",
  which is what happens with no provider installed, and first non-null in load
  order wins so two such mods can coexist.

  The player's cell needed a door of its own rather than a fill. The player is
  race 0 in the monster tile table (`grid_data_as_text`'s is_player branch reads
  that slot for both the colour and the character) and every shipped tile set
  assigns it, so `fillMonster(0, ...)` is refused and should be. What is asked
  here is a different question, at a different time, and it owns nothing: the
  tile map is never written, so a condition switching off restores the pack's own
  tile with no rebuild, a provider that throws costs one frame's answer, and the
  '@' and its HP decile are untouched either way.

  Nothing in the game uses either of these. The consumer is neo-linoleum 0.16.0,
  which draws a shapechanged character as the creature - Angband 4.2.6 has no
  per-shape player picture, so what one should look like is a judgement, and a
  tile set gets to make judgements about its own art where the port does not.

- **A loadout the character is not wearing can be derived.** `simulateLoadout`
  answers "what would I be, wearing this instead": it runs the engine's own
  `calc_bonuses` over a hypothetical set of worn objects and returns the
  character before, the character after, and the difference between them - every
  field of upstream's `player_state`, plus max hitpoints, max mana, the armour
  encumbrance and the carried weight. Nothing in the live game is written.

  It reuses the real derive rather than summing an item's own bonuses. That is
  what keeps the answer from drifting away from the loadout the character is
  actually in, and it is the only way the interactions are visible at all: the
  ring of strength that changes the blow count, the cuirass that costs a caster
  half their mana, the weight that costs speed. A test asserts the simulated
  answer field for field against really equipping the item.

  A whole before/after/delta surface rather than a score, because the two things
  that want this want different halves of it. An autoplayer reduces it to one
  number; a player comparing two items wants to see which resist was traded for
  which, and a scalar can never say. Reachable by a mod as
  `view.simulateLoadout(change)` on the agent view - additive and optional, so the
  agent API is now 1.2.0 - and by the engine as the exported function.

  `neo-angband-mod-borg` 0.6.0 is the first consumer, and this is what closes the
  last of its four resolver seams: the Borg wears what it finds, buys what it
  needs and sells what it is finished with, where before it could not tell whether
  any of the three would help and so did none of them.

- **An autoplayer mod's character starts again when it dies, in the same
  session.** `StartedGame.reincarnate` is upstream's `reincarnate_borg`
  (`borg/borg-reincarnate.c`): it wipes the live player in place, rolls a new race
  and class, outfits them from the class kit and carries on. The game loop's death
  handler calls it instead of showing the tombstone whenever a mod holds the
  keyboard, which is what turns an autoplayer from something that plays one
  character into something that plays.

  **It is a reincarnation, not a new game**, and every part of that is deliberate.
  The `GameState` object, the player object inside it, the gear store, the RNG
  stream, the option store, the turn counter and the save slot are all the same
  objects afterwards - the same reason a level change swaps the chunk in place
  rather than rebuilding the session around it. Nothing reloads the page, no
  second slot is claimed, and the new character autosaves over the one that died.
  Race and class are ROLLED unless a caller pins them, matching upstream's own
  default (`borg_cfg[BORG_RESPAWN_RACE] == -1` is a reroll). The new character is
  born from `generatePlayer` and `outfitPlayer`, the two functions a genuinely new
  game births from, rather than from a second copy of the birth pipeline.

  Two things upstream does here are deliberately not done: `seed_flavor` and
  `seed_randart` are left alone, because this port's savefile re-derives the
  flavour assignment and the randart set FROM those seeds (`docs/PARITY.md`), so
  moving either mid-session would make the save describe a world the game is not
  in. The flavour KNOWLEDGE is reset instead, which is the half a player can
  observe - a reincarnated character does not inherit what the dead one identified,
  and does not inherit its shopping or its home stash either (`store_reset`).

- **`NOSCORE_BORG` is set, at last.** The bit was defined at upstream's own value,
  included in the score-invalidating mask, persisted in the savefile and read at
  death to print "Score not registered for borgs." - and set by nothing, so every
  read answered false. It is now set at upstream's own activation gate
  (`do_cmd_try_borg`, `cmd-misc.c:140`): the moment a mod takes the keyboard, so
  the character that was already alive when it took over is marked too, and again
  on every character the restart loop produces, because birth zeroes the field.

  The mark is one-way - `markNoscore` only ORs, and no path clears it - so a save
  that has run an autoplayer for one turn stays marked for the rest of its life.
  The character dump says so in an `[Autoplayed]` block, on the same terms as
  `[Mods enabled]`: written only when the bit is set, so a faithful dump ends
  exactly where upstream's does. `[Mods enabled]` answers what was installed, and
  an autoplayer mod can be installed and enabled without ever holding the
  keyboard; this answers who played.

- **A mod's controller now has a clock of its own.** `ModPlugin.controller` was
  installed and then nothing drove it, so an autoplayer only took a turn when a
  human happened to press a key - which meant an autoplayer could not actually
  play by itself, restart loop or not. The mod-controller install site now pumps
  `advance()` on a plain interval, the same shape the debug agent (`?agent=`) and
  sandboxed plugin (`?plugin=`) seams already used: a latch arms one action per
  tick, because `runGameLoop` asks for a command for as long as the player has
  energy, and a controller answering every call would never let `advance()`
  return. Unlike the debug seams, there is no tick cap - a "let it play" mod is
  supposed to keep going, not stop after a fixed number of turns.

## [0.24.0] - 2026-08-21

Current state of the project at version `0.24.0` - a fixes release. Nothing
about the game's rules changed. A game played with random artifacts on now
reloads correctly, which it did not; the desktop build checks a URL before
handing it to the operating system; a mod whose newest release needs a newer
game now offers one that runs here instead of refusing outright; and the mod
consent screen stopped implying that a short permission list bounds what a
mod's code can reach.

### Fixed

- **Random artifacts keep their created, seen and everseen flags across a reload,
  and a carried random artifact stays an artifact.** With `birth_randarts` on,
  every artifact id in the savefile was matched against the STANDARD artifact
  names rather than the random ones. An id is a slug of the artifact's name and
  the save was written from the random names, so nothing matched: an artifact you
  had already found came back unknown, and a random artifact in your pack, in a
  shop or on the floor came back as its plain base item. The artifact set is now
  rebuilt before those ids are resolved, reading the birth option and the seed as
  the file recorded them, so one resolver serves the save migration, the flags and
  every saved object alike. Upstream writes these fields positionally by index and
  so has nothing to lose here, which makes this the port's own defect rather than a
  wart to preserve. A game with `birth_randarts` off is unchanged.

- **A mod's artifact keeps its provenance when random artifacts are on.** The
  whole artifact array is replaced by the generated set, and the clone it was
  built from dropped two fields: the stamp saying which pack contributed the
  record, and the place a mod's own fields on that record live. An artifact's
  savefile id is minted from that stamp, so a mod's artifact was written into the
  save under core's namespace instead of the mod's, and a plugin reading its own
  fields back off the artifact found nothing. Nothing about an unmodded run
  changes: core's records carry neither field, and neither is read by artifact
  generation, which the recorded whole-set vectors confirm.

- **The desktop build checks a URL before handing it to the operating system.**
  The update page's reveal link and the external-link opener both called
  `shell.openExternal` with whatever string reached them, and the reveal link's
  string usually begins as GitHub's own release JSON, fetched over the network
  rather than built into the program. Both are also reachable directly from any
  script running in the game page, a mod's plugin.js included, since a mod's code
  is a plain module import into that same page. Neither origin was validated, so a
  scheme other than http or https would have reached whatever program is
  registered for it on your machine instead of a browser. The reveal link is now
  checked against this project's own github.com releases pages and the
  external-link opener against http and https generally; either rejection is
  logged with what was rejected rather than failing silently.

### Changed

- **The mod consent screen warns about the code for every mod that ships code,
  and the modding docs say what a permission actually gates.** The warning used to
  appear only when one of the requested permissions was flagged powerful, which
  made it read as a consequence of the list: a plugin asking for nothing but a
  tile or vocabulary registry got a consent screen with no such line, and a plugin
  asking for nothing at all got no consent screen and a manager row reading `Asks
  for no permissions`. That reassurance was wrong. A `registry:*` permission gates
  one convenience facade, and the same live registries arrive at the plugin a
  second time with no check at all, so a mod that declared no domain can still
  register a room builder, a cave builder, a dungeon profile, a vault glyph, an
  item class, a rune, a randart ability or a message type. Fourteen of the gated
  domains have such a twin. That is inherent in running trusted code inside the
  engine rather than a gap to close, since nothing reachable from inside the engine
  namespace can be withheld from code already inside it, so the words moved instead
  of the mechanism: the screen names the code, the manager row on a code mod that
  asks for nothing says it still runs code, and `docs/modding/PLUGINS.md` gains
  "What a capability gates, and what it does not" with the table of twins and the
  reason declaring still matters, which is that the player reads the declaration
  and the conflict report is built from it. The boundary that does hold is the
  install, which is where a player decides to trust a mod's code at all. A test
  measures both halves, the gate refusing and the twin reaching, against the real
  bound registries and the real plugin context, so the prose cannot drift back into
  claiming containment.

- **A mod whose newest release needs a newer game now offers the newest release
  that does not.** The mod screen used to read `will not run on this version` and
  stop there, even when the same mod still had an earlier release that ran
  perfectly on your build. It now looks back through that mod's earlier releases
  and offers the newest one your game can actually run. It names the newer release
  it stepped past, and it tells you to update the game only when updating the game
  is what would get you that release. A mod with nothing that runs here is still
  refused, and now says how many of its releases were tried instead of leaving you
  to wonder whether the older ones were looked at.
  - **Update installed mods** stopped offering an update the game would then
    refuse to load. A mod already on the newest release your build can run is
    described that way rather than as out of date, and the row says which newer
    release is waiting on a game update.

## [0.23.0] - 2026-08-20

Current state of the project at version `0.23.0` - the release where the port
gives something back. Nothing about the game's rules changed. What changed is that
a mod can ask what the game is made of, that the Borg finally uses it, and that
the game stopped deciding what a mod's monster looks like - a rule 0.22.0 had
added and 4.2.6 has no opinion about, handed to the tile set where it belongs.

### Added

- **A plugin can now ask the game what it is made of: `ctx.registries`.** Every
  race, object kind, feature, trap, store and projection the session actually runs
  on, bound, at its real index. Until now a plugin could see `ctx.state` - the
  monsters standing on the current level - which is enough to draw a frame and not
  enough to answer a question about a thing by index: what a creature you are
  merely remembering can do, what an item you have never picked up is worth, which
  kinds share a `tval`. It is the whole registry set rather than a curated slice,
  for the reason `ctx.core` is the whole namespace. **A mod's own content is in it
  on the same terms as core's**, because binding happens after every enabled mod
  composes and mods append, so nothing in a lookup tells a modded race from a core
  one. That is what lets a consumer treat modded and vanilla content identically
  without trying to.
  - The first consumer is the **Borg**, which had shipped since its port with its
    danger evaluator fed zeroes: `makeCoreResolvers` existed, was documented, and
    had no caller, because the race registry was not reachable from a plugin. It
    is now, so the Borg fears real monsters, including ones a mod added.

- **A tileset mod can supply tiles for content the pack has never heard of:
  `registry:tiles`.** A plugin registers one filler, which runs after every pref
  layer - the pack's own and each mod's - and writes through a door that only ever
  fills what nothing assigned. So it cannot repaint the tile set even by mistake,
  and two mods filling different blanks cannot fight over one. The loose-pack
  engine also hands a filler a `derive(donor, hue)`, which allocates a slot drawing
  an existing asset with its hue rotated; the tilesheet engine answers null,
  because its tiles are cells of a fixed atlas with no spare cell for a variant,
  and a filler copies the donor instead.

### Removed

- **The game no longer decides what a mod's monster looks like
  (`fillTilesFromKin`).** 0.22.0 gave an added creature the tile of a race sharing
  its `base`, and an added item the tile of a kind sharing its `tval`. It is gone
  one release later, on the rule that has not moved since the port started: the
  port adds nothing to 4.2.6. Angband 4.2.6 has no concept of a record a mod added,
  so it has no opinion about what one should look like, and "the lowest-index
  relative's picture" is a judgement rather than ported behaviour. It was also a
  judgement about art the game does not own - a tile set drawn in 2003 has no
  picture for content added twenty years later, and a relative's picture there is a
  confident lie where a letter was the honest answer.

  **Nothing is lost for a player who wants the behaviour**, and it got better on
  the way out: `neo-linoleum` 0.15.0 carries exactly that rule, restricted to its
  own packs, and gives the added creature a recoloured tile of its own rather than
  a pixel-identical copy of its cousin's. It is one switch in that mod's options,
  on by default. Under Angband's own tile sheets an added creature is a letter
  again, which is what it was before 0.22.0 and what a fixed atlas can honestly
  offer.

  For mod authors: **ship tiles with your content, and if you do not, say so in
  your description and point players at a tile mod that fills blanks.** Tutorials 2
  and 3 now say that where the tile question comes up, and neither treats
  neo-linoleum as a dependency - a content mod is complete in ASCII with no tile
  set at all. The removal and its replacement are recorded in
  [docs/modding/MOD_COMPATIBILITY.md](docs/modding/MOD_COMPATIBILITY.md) under
  "Removals taken knowingly", which is the fourth entry of exactly this shape and
  the first whose subject had shipped.

## [0.22.0] - 2026-08-20

Current state of the project at version `0.22.0` - the mod-resilience release.
Nothing about the game's rules changed. What changed is that a mod can now add
one line to a list instead of restating it, that a mod's own content is drawn
rather than lettered, and that thirteen defects are fixed - four of them ways one
line of one mod could take the whole game down at boot, which now cost that mod
its line and nothing else.

### Added

- **A mod can add one entry to a list.** Two new field-patch ops: `append`, which
  adds entries to the array at a dot-path without restating it, and `removeValue`,
  which drops entries deep-equal to a value. This closes the limitation recorded
  under 0.21.0: putting a modded item in a shop's stock is now a three-line patch,
  core's own stock list survives untouched, and two mods can both add to the same
  store because neither has to replace the other's list. `append` is treated as
  composing (like the flag ops) so two mods appending to one list is not a
  conflict; `removeValue` is order-dependent, because it can erase another mod's
  entry, so it is reported and the mod that loads last wins.
- **An added monster or item is drawn from its family in tile mode.** A tile set
  maps named monsters to pictures and has never heard of a mod's, so modded
  content used to stand out as a coloured letter among pictures, and the only
  fix available to an author was a pref file naming *atlas coordinates*, which are
  correct for one tile set and wrong for every other. A monster with no tile of
  its own now takes one from a race sharing its `base`, and an object kind from a
  kind sharing its `tval`, so a modded ant is an ant in every tile set at once.
  Restricted to records a mod ADDED, by provenance, so core's own drawing is
  untouched, including the object kinds that are deliberately blank because they
  are drawn by flavour. Runs in both tile engines. A pref file naming a specific
  tile still wins.
- Tutorial 2 now stocks its item in the Armoury, and its finished mod is checked
  against the real store binder, which is where an item name that does not
  resolve is caught, rather than becoming a shop that quietly lacks it.
- **A seventh tutorial: add an artifact.** The one shape the first six did not
  cover, and the last of the three examples a player asked for by name. An
  artifact is a layer over an item the game already ships rather than an item of
  its own, so it gets its own page: what `base-object` is, why an artifact's
  `name` is only half a name and carries none of the `&` and `~` decoration an
  ordinary item's does, and the trap that a wrong `tval` is reported while a
  wrong `sval` silently invents a placeholder base object, because that is the
  behaviour the Phial, the Star and the Arkenstone depend on. Its finished mod
  is a real folder like the other six, bound by the real object registry rather
  than read back as JSON.

### Fixed

- **A mod's artifact naming a base object that is not there costs the artifact,
  not the game.** Third instance of the store binder's defect, and the first
  where the right size of the drop is the whole record: a shop with one fewer
  stock line is a shop and an ego with one fewer candidate base is an ego, but an
  artifact with no base kind is not an artifact, because every number on it is an
  adjustment to a kind that has to exist. So a mod-contributed artifact whose
  `base-object` resolves to nothing is dropped whole and reported against that
  mod through the same mod-manager path the store and ego drops already use, and
  core's own still throws the message it always threw. Index-safe in the
  direction that matters: core's pack composes first and mods append, so no core
  artifact can sit behind a mod's and a savefile's core artifacts keep their
  numbers. An invalid `flags`, `values` or `act` token on a mod's artifact still
  throws and is recorded in [docs/PLANNED.md](docs/PLANNED.md).
- **The look/target UI ran terrain prefixes into the name: "the entrance to
  theArmoury", "You are inan open door", "somelava".** `terrain.txt` writes every
  `look-prefix` and `look-in-preposition` without a trailing space, and upstream
  separates them from the name in `finish_parse_feat` (`init.c` L2256-2272),
  which appends a space to each non-empty one after the parse. The port copied
  the data faithfully and never ported that hook, so the targeting code's
  `<preposition><prefix><name>` concatenation had nothing between its parts.
  Ten features, three visible strings: the eight store entrances ("the entrance
  to the"), the open and broken doors ("in"), and lava ("some"), plus the
  stores' "at" preposition, which the same normalisation covers. Two comments in
  `known.ts` asserted this was upstream's own data rather than a missing hook
  and are corrected; the assertions that had encoded the unseparated values are
  now the test that would have caught it. A port defect rather than an upstream
  wart: upstream renders these lines correctly, so it belongs in core, not in
  `bug-fixes`.
- **The town laid out eight store lots no matter what the terrain data said, and
  three other post-parse hooks were absent.** `finish_parse_feat`'s trailing-space
  half landed above; the same hook also derives each shop entrance's `shopnum`
  from the order of the `SHOP` flags and counts them into `z_info->store_max`
  (`init.c` L2249-2257, L2275), and the port hard-coded that eight-feature list in
  `town_gen_layout` instead. So a mod that flags another terrain `SHOP` got a
  store with no door anywhere in town, unreachable for the whole game, and one
  that cleared a `SHOP` flag left a lot leading to a shop that no longer existed.
  `FeatureRegistry` now assigns `shopnum` in `FEAT` order and exposes
  `storeMax` / `shopFeats()`, and the town reads those. `TOWN_STORE_FEATS` stays
  as the shipped-data expectation with a test that fails if the two ever part.

  Audited the other twelve `finish_parse_*` hooks against the port at the same
  time. Two more were missing:

  - **A bad critical-level table was accepted in silence.**
    `finish_parse_constants` runs `check_critical_levels` (`init.c` L986-1020) over
    the melee and ranged cutoff tables and refuses the data when the cutoffs do
    not strictly increase, because the `power >= cutoff` walk can never reach a
    row whose cutoff did not rise. That critical grade simply stops happening and
    the damage multiplier is quietly wrong. `bindConstants` did no such check, and
    `melee-critical-level` is a top-level key of the constants record that a mod
    can replace wholesale. It now rejects, with the last row's cutoff exempt
    exactly as upstream leaves it (which is why the shipped tables can end in
    `-1`), and the `o-` tables unchecked exactly as upstream leaves them.
  - **Shopkeeper tips came out in the wrong order.** `parse_hint` prepends onto a
    list and `finish_parse_hints` publishes its head, so upstream's `hints` is in
    reverse `hints.txt` order; `bindCore` published file order. `random_hint`
    reservoir-samples over that list, so the draw count matched and the tip did
    not. Reversed at boot, the way `names.txt` already is for the same reason.

  The remaining ten are reproduced or have nothing to reproduce, recorded here so
  the next audit does not repeat the reading: `player_prop`'s per-element
  expansion and its `bindui` binding are ported (`player/abilities.ts`,
  `game/ui-entry.ts`), `names`' list-to-array reversal (`session/boot.ts`),
  `trap`'s list-to-array with `tidx` (`world/trap.ts`), `history`'s entry
  reversal and successor resolution (`player/bind.ts`), `p_race`'s `ridx` and
  `class`'s `cidx` (array index, `player/bind.ts`); `body`'s `equip_slots_max`
  padding is a no-op for a single 12-slot body and the port carries the real slot
  count; `world`'s level-reference validation has no port subject, since nothing
  binds `world.json`; `realm`, `shape` and `flavor` publish a list and free the
  parser, and `flavor`'s reverse order is reproduced at its reader
  (`obj/flavor.ts`).
- **A shop line naming a missing item took the whole game down.** `bindStore`
  threw on a stock entry it could not resolve, from inside `bindCore` →
  `startGame`, which the host runs at module top level, so the player got the
  crash screen and no game at all. The `append` field op made that reachable from
  an ordinary pair of mods and an ordinary click: mod A appends an item mod B
  defines to a store's `normal` table (tutorial 2 is exactly this patch), the
  player disables mod B, and the appended line now names nothing. A
  mod-contributed entry that resolves to nothing is now dropped and reported
  against the mod on its own row in the mod manager; the rest of the store and
  every other shop in town are untouched. **Core's own data still fails loudly:**
  the tolerance is decided per entry from the record's provenance, so an
  unresolvable line in a store no pack has touched throws exactly the message it
  always threw, which is every store in a modless game. Covers every field a
  patch can reach: `normal`, `always` (including its svalless book lines) and
  `buy` each lose one entry, and a `store:` entrance repointed at a feature that
  does not exist leaves the shop unenterable rather than taking the game down.
  The record keeps its place in the store list, because that list is read
  positionally and renumbering it would move a saved game's stock between shops.
  The owner list resolves no names and so has nothing to refuse.
- **The character dump called every installed content mod "(not installed)".** The
  `[Mods enabled]` block resolved each enabled id's version out of the two bundled
  PLUGIN registries only, so a mod carrying no `plugin.js` (most of them, and all
  of the tutorial mods) matched neither and printed the "(not installed)"
  fallback. A pack in the player's own mods folder was equally invisible whether it
  shipped code or not, since those registries glob the bundle rather than the
  folder. Measured in the running desktop build: two tutorial content packs
  enabled and demonstrably composed, both reported as not installed. The version
  now also resolves through the content-pack registry: every bundled pack plus
  everything from the mods directory, a picked folder, or a repository install,
  and "(not installed)" is kept for an id that genuinely resolves to nothing,
  which is a real state worth a line. This mattered because naming the mods is the
  block's entire purpose: a dump claiming a loaded mod is absent points the reader
  at core for behaviour a mod caused. The list also moved out of `main.ts` into
  `mod-summary.ts` so it is testable at all: the entry module cannot be imported,
  which is why a list that was wrong for every content-only mod stayed green.
- **Monster recall did not know what a monster's KIND implies.** Upstream unions
  each race's base flags into its lore at startup (`finish_parse_lore`), so a
  player who has never met a giant black ant still knows ants are animals with
  weird minds, and that ainu resist fire and cannot be confused. The port had
  the race half of that inheritance and not the lore half, which is exactly why
  nothing noticed, since the flags were on the race all along and simply never
  known. Measured against the shipped pack: 54 of the 56 monster bases carry
  flags, so recall was quieter than upstream's for every monster the player has
  not met. The wizard "wipe monster lore" command still loses them for good,
  because upstream's union runs once at startup and never again; the existing
  wipe test is what caught the first attempt putting it in the wrong place.
- **A curse could multiply an object's weight by a negative number.**
  `finish_parse_curse` refuses a curse that carries `MULTIPLY_WEIGHT` together
  with a negative weight adjustment, and the port had the parser-side weight
  check but not this one: it is a FINISH hook, and the port's own comment said
  as much while never implementing it, which is exactly the blindness a parity
  test written against upstream's parser tests cannot see. Core's own data now
  fails the same way upstream's does. A mod's curse instead loses the FLAG and
  is told: of the two halves, the flag is the one whose removal leaves a
  coherent curse (a plain additive weight reduction), and failing the parse for
  a mod would mean the crash screen and no game. Core ships no curse using the
  flag at all, so nothing shipped changes.
- **An ego's `item:` line naming a missing base item took the game down.** The
  same defect the store's stock table had, in a second file: `item:` names a
  specific base kind, `append` lets one mod add an entry to another pack's list,
  and "mod A gives an ego a base item mod B defines, player disables mod B" then
  reached `ego: unknown sval` out of `bindCore` inside `startGame`, the crash
  screen over one line of one ego. A mod-contributed line that resolves to
  nothing is now dropped from that ego's candidate list and reported against the
  mod; core's own still throws the message it always threw. Dropping one entry is
  the whole cost here, because `poss_items` is a set of candidates and an ego
  with one fewer candidate still works: it simply cannot land on the kind that
  went away, which is what the player asked for by disabling the pack that
  defined it. The core-versus-mod decision itself now lives in one place
  (`mod/refusal.ts`) rather than in each binder, so two binders cannot come to
  different answers about the same provenance.
- **A patch could make a field unreadable and take the game down at boot.** A
  field patch that wrote a scalar, or `null`, over a field core writes as a list
  or an object produced a record that composed perfectly and that no binder could
  read: the store binder's `rec.owner.map(...)` threw a `TypeError` from inside
  `bindCore` inside `startGame`, which the host runs at module top level, so the
  player got the crash screen and no game. The composer already checked this:
  the record check's `field/type` rule fired on it and named the mod, but that
  check reports and never refuses by design, because the blueprint it reads is a
  measurement of core's own records and an unlisted value is legal. Container-ness
  is the exception, since nothing can iterate a string, so the composer now
  refuses that one class: the field is put back to what the record had before, the
  pack is told on its own row, and the rest of the patch still lands. Two things
  it deliberately still allows: a scalar written as the wrong scalar (readable,
  and the measurement cannot prove otherwise), and a patch that REMOVES a field,
  because dropping fields is how a total conversion works and putting them back
  would undo it.
- **Randart games handed out the wrong gems.** flavor.txt writes a ring or
  amulet record's `fixed:` lines above its `flavor:` lines, and the binder bound
  them the other way round, so the flavour list was not in the file's order.
  That list is walked backwards by `flavor_assign_random` (it reproduces C's
  prepend-into-a-linked-list), which makes a flavour's position in it the thing
  that decides which ring it lands on. In an ordinary game nothing showed: a
  fixed flavour keeps its own sval and the random assignment skips it, so the
  random ones kept their relative order and every ring looked right. Under
  `birth_randarts` it did show: `flavor_reset_fixed` scrubs every fixed sval but
  the One Ring's, which drops seven more entries into the random pool at the
  wrong end of the list. The draw COUNT is identical either way, so the RNG
  stream never moved and no seed probe could have caught it; only the assignment
  itself differs, and a test now runs both orders against one seed to show that
  it does under randarts and does not without.
- **Three field-patch ops silently destroyed data instead of failing.** An `add`
  or `mul` aimed at a path holding a list or a string treated it as `0` and wrote
  a number over it; a `merge` aimed at a list replaced the list with an object.
  All three now raise a patch error naming the path and what was actually there.
  This was not theoretical: a documentation example shipped an `add` against a
  store's stock list, which turned the list into a number while composition
  reported no problems at all.

### Changed

- Tutorial 3 no longer says an added monster is stuck as a coloured letter in tile
  mode, and no longer says a mod can carry its own art for its own monsters. A
  mod contributes a whole graphics mode, not one picture added to somebody else's
  set. Both claims had outgrown the code.
- Cleaned up some artifacts in the documentation and in source comments: the
  prose now uses plain ASCII punctuation throughout.

## [0.21.0] - 2026-08-19

Current state of the project at version `0.21.0` - the modding-onboarding
release. Nothing about the game's rules changed; what changed is how much you
have to read before you can modify them.

### Added

- **A `registry:store` discount-roll seam** (`StoreBehaviourRegistry.registerDiscountRoll`,
  `StoreFacade.setDiscountRoll`), alongside the existing stack-size seam. Lets a mod restore
  a store's price-discount roll; core installs no handler, so no store discounts anything
  by default.
- **`feature-restoration`** added to the recommended first-party mods
  ([mods/registry.json](mods/registry.json)): restores spells and mechanics later Angband
  versions quietly dropped, each behind its own opt-in toggle (default off).
- **Six modding tutorials** ([docs/modding/tutorials/](docs/modding/tutorials/README.md)),
  each teaching one idea and ending in a visible result - from changing a single value to
  running code behind a player-facing switch. Every tutorial's finished mod is a real folder
  under `samples/tutorials/`, composed against the shipped game data on every test run and
  checked against the game's own mods-folder reader, so a tutorial cannot go quietly stale
  and its finished mod cannot stop being installable. Copy any of the six into `mods/` to
  run them without typing anything.
- **[Feature restoration](docs/modding/FEATURE_RESTORATION.md)** written up as a named
  concept: vanilla stays vanilla, and dropped mechanics come back as optional mods - with the
  research rules (name the version, respect the modern surrounding system, one switch per
  feature, everything off by default) that keep a restoration honest.
- **The character dump names the enabled mods.** A dump is what players hand each other, and
  a mod's change is indistinguishable from a core bug in one. Written only when a mod is
  enabled, so an unmodded dump is unchanged.

### Changed

- **The README is rewritten for players rather than engineers.** What the project is, why you
  might want it, and how to play come first; parity methodology, architecture and provenance
  move behind links. A prominent "want to make a mod?" path now leads to a tutorial rather
  than to an API reference.
- **`AI_POLICY.md` renamed `AI_USAGE_POLICY.md`**, revised for a clearer disclosure section
  and a narrower, engineering-focused correctness claim.
- **The item and monster tutorials now say what a mod gets for free, and what it does not.**
  An item you add is eligible for every ego, brand, rune and quality enchantment that applies
  to its kind, from the moment the mod is on - a *Padded Jerkin of Resist Fire* needs nothing
  declared. A monster you add carries its own colour but inherits its glyph from its base, and
  in a tile set it keeps drawing as a letter until a mod supplies a tile. Both are now written
  down where the beginner meets them.

### Fixed

- **The tutorials' finished mods could not be installed.** All six shipped in folders whose
  names did not match their manifest ids, and the game refuses such a pack - so the one thing
  a reader is most likely to try, dropping the finished article into `mods/` to compare against
  their own, failed. The folders are renamed and the test suite now drives the game's real
  mods-folder reader rather than assembling the packs itself.
- **Two doc claims the code had already outgrown.** `docs/MODS.md` and
  `docs/modding/MOD_REACH.md` still said a mod installed from disk could supply data only and
  that record layering reached 24 of 44 files. Both gates closed some time ago - a mod folder
  ships `plugin.js` and reaches the capability registries from wherever it was installed
  from, and every record of every shipped file is addressable. The stale passages are marked
  as the before-picture rather than deleted, since the reasoning still explains the design.

### Known limitations

- **A mod cannot add one entry to a list.** Field patches can set, merge, add or remove a flag
  and do arithmetic, but they cannot append to an array - so putting a new item in a shop's
  stock means replacing that shop's whole list, and two mods cannot both do it. Everything
  else about an added item composes cleanly with other mods; this does not.

## [0.20.0] - 2026-08-16

The initial public alpha release.

### Added

- **A TypeScript port of Angband 4.2.6**, checked against the original C down
  to message text and screen layout. Parity is measured rather than merely
  asserted: the port is diffed against thousands of levels generated by the
  real compiled C, across a battery of statistical tests. See
  [docs/PARITY.md](docs/PARITY.md).
- **Web-first, desktop-best.** Play in any current browser, install it as an
  offline PWA, self-host it as static files, or run it as a desktop app for
  Windows, macOS and Linux - all from the same build. The desktop build is the
  recommended way to play: real saves in a real folder, no network, no browser
  reclaiming its storage.
- **Moddable by construction, and it ships no mods.** The base game is itself
  a content pack. Declarative, schema-validated packs for content,
  Linoleum-style tile packs, and sandboxed scripted plugins for the exotic -
  all installing through the same verified route as any third-party mod. See
  [docs/MODS.md](docs/MODS.md).
- **Borg**, a faithful port of Angband's automatic player, riding the mod
  API as its own completeness proof.
- **Deterministic and seeded** generation throughout, with a save format built
  to survive modular content.

[Unreleased]: https://github.com/neostryder/neo-angband/compare/v1.23.0-beta.6...HEAD
[1.23.0-beta.6]: https://github.com/neostryder/neo-angband/compare/v1.23.0-beta.5...v1.23.0-beta.6
[0.24.0]: https://github.com/neostryder/neo-angband/compare/v0.23.0...v0.24.0
[0.23.0]: https://github.com/neostryder/neo-angband/compare/v0.22.0...v0.23.0
[0.22.0]: https://github.com/neostryder/neo-angband/compare/v0.21.0...v0.22.0
[0.21.0]: https://github.com/neostryder/neo-angband/compare/v0.20.0...v0.21.0
[0.20.0]: https://github.com/neostryder/neo-angband/releases/tag/v0.20.0
