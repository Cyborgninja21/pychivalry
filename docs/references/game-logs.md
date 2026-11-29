# Reference: the game's logs

The sources of build step 11 ([docs/game-log.md](../game-log.md)): the game's real logs, captured
by this project, and what was known of them before, with where each fact comes from. Checked
2026-11-28; the crash report's sources added the same day (decision 216). Since the captures of 2026-11-28, docs/game-log.md rests on the captures; the other
sources below are what was known before them, and that page says where a capture confirmed or
corrected them.

| Source | What it gives | How sure | May be copied |
| --- | --- | --- | --- |
| **The eight captures of item 11.1** (`fixtures/logs/captured/`, made on the analysis machine on 2026-11-28 on the owner's word, decision 200) | The game's 16 logs at load, each with its capture record: the base game with and without `-debug_mode`, the planted-defect mod, each of the five corpus mods; build 1.21.0.3 | Seen, once each, on one machine | Committed whole, as the capture kept them, after the check of each file for names and paths (decision 202); never edited |
| The spec package's error catalogue (part A4) | 2,671 message texts of the executable, their placeholders, a script-facing mark, a subject and the reason (`script_position`: the message gives a place in a script file) | As the package; see [spec-package.md](spec-package.md) | Through the spec package only |
| `pdx-parser-re`, `research/oracle/1.21.0.3/README.md` and `run-record.txt` | The spec work's two launches of the base game on the analysis machine, 2026-11-21: how the game was started (directly, with `-debug_mode` and a start-up console command, through a scheduled task in the logged-on user's session), how the mod list was set and restored through `dlc_load.json`, the logs folder under Documents and its 25 files, each log's size before and after, and the first line of each log a launch changed, cut short | Seen, on one machine, for the base game alone | Facts only: the procedure, the folder's place, sizes, the form of a line. No log text |
| `pdx-parser-re`, `research/oracle/1.20.0.2/README.md` | The earlier launch: the main menu taken as reached when `debug.log`, `error.log` and `game.log` were unchanged for 30 seconds | Seen, once | Facts only |
| `pdx-parser-re`, `research/overrides/1.21.0.3/windows/FINDINGS.md` | The executable's log set-up: `error.log` registered for log categories 1, `0x10000` and `0x1000a`, `debug.log` for 2; the "Overriding entry" line in a category with no file | Read in the Windows executable | Facts only |
| Valve's Proton FAQ (`github.com/ValveSoftware/Proton/wiki/Proton-FAQ`) | A game's Proton prefix is in the game's own Steam library, `steamapps/compatdata/<app id>/pfx/` | Valve's documentation, read 2026-11-27 | Facts only |
| Proton's prefix layout (Proton itself; community guides) | The Windows user inside a prefix is `steamuser`, its Documents `drive_c/users/steamuser/Documents` (`My Documents` in older prefixes) | Convention, not seen with this game | Facts only |
| Windows' shell folders | The user's Documents folder is the `Personal` value of `HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders`, which follows a move to OneDrive; OneDrive names its folders in `OneDrive`, `OneDriveConsumer` and `OneDriveCommercial` | Windows' and OneDrive's own behaviour, not seen with the game | Facts only |
| The 1.21.0.3 executable's strings beside its crash reporter (`pdx_crashreport.cpp`; the Linux build, read with `strings` on this project's own machine, 2026-11-28) | Where and how the game writes a crash report: `crashes/`, a folder whose name starts `ck3_`, `exception.txt`, `meta.yml`, `dumps/minidump.dmp`, and the files it copies (`logs/debug.log`, `logs/error.log`, `logs/system.log`, `logs/game.log`, `pdx_settings.txt`, `last_save.ck3`) | Read in the executable; no crash report seen (decision 216) | Facts only: names of folders and files |
| Paradox's support forum (`forum.paradoxplaza.com`), its answers to players' crash reports for Crusader Kings III | That the crash reports a player is asked for are in `Documents\Paradox Interactive\Crusader Kings III\crashes` | The publisher's support, searched 2026-11-28; not seen on the analysis machine | Facts only |
| Release 2.3.0's log analyser (`legacy/`) | What not to repeat: 14 patterns written by hand and a guessed `at <file>:<line>` place, tested on one hand-written 16-line log | Guessed; never tested on a real log | Nothing; read only |

## What the launch record showed of a line, and what the captures added

The spec work's launch record showed the first line of each log a launch changed, of the form
`[<time>][<level>][<source file>:<line>]: <message>`, `game.log` with a category in brackets before
the level. The captures confirm it for every entry of every log, and show what one line could not:
an entry continues on the lines after it, which have no prefix, and ends with the only Windows
line break of its lines ([The line prefix](../game-log.md#the-line-prefix)). The matcher takes that
form as the game's line prefix.
