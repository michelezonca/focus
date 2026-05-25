# Focus — GNOME Shell Extension

A GNOME Shell panel extension that keeps your daily intentions one click away.

Clicking the panel icon opens a modal dialog with two tabs:

- **Mantra** — your principles and general rules
- **Focus** — your perfect day, today's goal

Both tabs support a light Markdown subset (headings, bold, italic, strikethrough, inline code, bullet lists). Text is stored as plain files in `~/.local/share/focus-extension/`.

## Requirements

- GNOME Shell 45–50

## Installation

```bash
bash install.sh
```

This creates a symlink from `~/.local/share/gnome-shell/extensions/focus@zonca.org` to the repository and enables the extension. If it does not appear immediately:

- **X11** — press `Alt+F2`, type `r`, press Enter to restart GNOME Shell.
- **Wayland** — log out and back in.

## Reading logs

```bash
journalctl -b 0 /usr/bin/gnome-shell -f
# or filtered to this extension:
journalctl -b 0 /usr/bin/gnome-shell --no-pager | grep -i "focus\|JS ERROR"
```

## Data files

| Tab    | File                                              |
|--------|---------------------------------------------------|
| Mantra | `~/.local/share/focus-extension/mantra.txt`       |
| Focus  | `~/.local/share/focus-extension/target.txt`       |

## Architecture

All logic lives in a single ES module (`extension.js`):

| Class | Role |
|---|---|
| `FocusExtension` | Entry point. `enable()` creates `FocusIndicator`; `disable()` destroys it. |
| `FocusIndicator` | Extends `PanelMenu.Button` with `dontCreateMenu = true` to prevent the built-in `ClickGesture` from stealing clicks. Owns a `Clutter.ClickGesture` that toggles the dialog. |
| `FocusDialog` | Extends `ModalDialog.ModalDialog`. Builds two panels via `_buildPanel()`, each with a read view and an edit view. |

## GNOME Shell 50 notes

- Shell JS files are compiled into `libshell-18.so`. To inspect them: `gresource extract /usr/lib/gnome-shell/libshell-18.so /org/gnome/shell/ui/<file>.js`
- `PanelMenu.Button` uses `Clutter.ClickGesture` with `recognize_on_press`; connecting `button-press-event` does not work.
- `ModalDialog` defaults to `destroyOnClose: true`; use the `destroy` signal (not `closed`) for cleanup.

## License

MIT
