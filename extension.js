import GObject from 'gi://GObject';
import St from 'gi://St';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Pango from 'gi://Pango';
import Clutter from 'gi://Clutter';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as ModalDialog from 'resource:///org/gnome/shell/ui/modalDialog.js';

import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

const DATA_DIR = `${GLib.get_user_data_dir()}/focus-extension`;
const FILES = {
    mantra: `${DATA_DIR}/mantra.txt`,
    target: `${DATA_DIR}/target.txt`,
};

function ensureDir() {
    const dir = Gio.File.new_for_path(DATA_DIR);
    if (!dir.query_exists(null))
        dir.make_directory_with_parents(null);
}

function readFile(path) {
    try {
        const [, contents] = Gio.File.new_for_path(path).load_contents(null);
        return new TextDecoder().decode(contents);
    } catch {
        return '';
    }
}

function writeFile(path, text) {
    ensureDir();
    Gio.File.new_for_path(path).replace_contents(
        new TextEncoder().encode(text),
        null, false,
        Gio.FileCreateFlags.REPLACE_DESTINATION,
        null
    );
}

function markdownToPango(text) {
    let s = text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    s = s.replace(/^##\s+(.+)$/gm, '<b>$1</b>');
    s = s.replace(/^#\s+(.+)$/gm,  '<span size="large"><b>$1</b></span>');

    s = s.replace(/~~([^~\n]+)~~/g,                           '<s>$1</s>');
    s = s.replace(/\*\*([^*\n]+)\*\*/g,                       '<b>$1</b>');
    s = s.replace(/(?<!\*)\*(?!\*)([^*\n]+)(?<!\*)\*(?!\*)/g, '<i>$1</i>');
    s = s.replace(/`([^`\n]+)`/g,                             '<tt>$1</tt>');

    s = s.replace(/^[ \t]*[-*]\s+(.+)$/gm, '• $1');

    return s;
}

const FocusDialog = GObject.registerClass(
class FocusDialog extends ModalDialog.ModalDialog {
    _init() {
        super._init({ styleClass: 'focus-dialog', destroyOnClose: true });

        this.contentLayout.style = 'min-width: 900px; padding: 8px 4px;';

        // Title
        this.contentLayout.add_child(new St.Label({
            text: 'Focus',
            style: 'font-size: 18px; font-weight: bold; padding-bottom: 16px;',
        }));

        // Tab bar
        const tabBar = new St.BoxLayout({ style: 'spacing: 6px; padding-bottom: 16px;' });
        this._tabBtns = {};
        for (const [key, label] of [['mantra', 'Mantra'], ['target', 'Focus']]) {
            const btn = new St.Button({ label, style_class: 'button', style: 'min-width: 90px;' });
            tabBar.add_child(btn);
            this._tabBtns[key] = btn;
            btn.connect('clicked', () => this._switchTab(key));
        }
        this.contentLayout.add_child(tabBar);

        // Panels
        this._panels = {
            mantra: this._buildPanel('mantra', 'I tuoi principi, le regole generali…'),
            target: this._buildPanel('target', 'La tua giornata perfetta, l\'obiettivo di oggi…'),
        };
        for (const p of Object.values(this._panels))
            this.contentLayout.add_child(p.actor);

        this.addButton({ label: 'Chiudi', action: () => this.close(), key: Clutter.KEY_Escape });

        this._switchTab('mantra');
    }

    _buildPanel(key, hint) {
        const actor = new St.BoxLayout({ vertical: true, x_expand: true, style: 'min-height: 180px;' });

        // Read view
        const viewBox = new St.BoxLayout({ vertical: true, x_expand: true });
        const textLabel = new St.Label({ x_expand: true, style: 'padding: 4px 0 14px 0;' });
        const ct = textLabel.clutter_text;
        ct.line_wrap = true;
        ct.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
        ct.ellipsize = Pango.EllipsizeMode.NONE;
        const editBtn = new St.Button({ label: 'Modifica', style_class: 'button' });
        viewBox.add_child(textLabel);
        viewBox.add_child(editBtn);
        actor.add_child(viewBox);

        // Edit view
        const editBox = new St.BoxLayout({ vertical: true, x_expand: true });
        const entry = new St.Entry({ hint_text: hint, x_expand: true, can_focus: true, style: 'min-height: 140px;' });
        const entryText = entry.clutter_text;
        entryText.single_line_mode = false;
        entryText.line_wrap = true;
        entryText.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
        entryText.activatable = false;
        const btnRow = new St.BoxLayout({ style: 'spacing: 8px; padding-top: 10px;' });
        const saveBtn = new St.Button({ label: 'Salva', style_class: 'button', x_expand: true });
        const cancelBtn = new St.Button({ label: 'Annulla', style_class: 'button', x_expand: true });
        btnRow.add_child(saveBtn);
        btnRow.add_child(cancelBtn);
        editBox.add_child(entry);
        editBox.add_child(btnRow);
        editBox.hide();
        actor.add_child(editBox);

        const showView = () => {
            const raw = readFile(FILES[key]).trim() || '(vuoto)';
            try {
                ct.set_markup(markdownToPango(raw));
            } catch (_e) {
                textLabel.set_text(raw);
            }
            viewBox.show();
            editBox.hide();
        };
        const showEdit = () => {
            entry.set_text(readFile(FILES[key]));
            viewBox.hide();
            editBox.show();
            // Defer the grab: the "Edit" button click would otherwise steal focus
            // immediately after. We target clutter_text, the actual editable actor.
            GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
                entry.clutter_text.grab_key_focus();
                return GLib.SOURCE_REMOVE;
            });
        };

        editBtn.connect('clicked', () => showEdit());
        saveBtn.connect('clicked', () => { writeFile(FILES[key], entry.get_text()); showView(); });
        cancelBtn.connect('clicked', () => showView());

        showView();
        return { actor, showView };
    }

    _switchTab(key) {
        for (const [k, p] of Object.entries(this._panels)) {
            k === key ? p.actor.show() : p.actor.hide();
            if (k === key) p.showView();
        }
        for (const [k, btn] of Object.entries(this._tabBtns)) {
            if (k === key)
                btn.add_style_pseudo_class('checked');
            else
                btn.remove_style_pseudo_class('checked');
        }
    }
});

const FocusIndicator = GObject.registerClass(
class FocusIndicator extends PanelMenu.Button {
    _init() {
        // dontCreateMenu=true: disables the internal ClickGesture that would
        // intercept clicks before our own handler.
        super._init(0.0, 'Focus', true);

        this.add_child(new St.Icon({
            icon_name: 'starred-symbolic',
            style_class: 'system-status-icon',
        }));

        this._dialog = null;

        const click = new Clutter.ClickGesture();
        click.set_recognize_on_press(true);
        click.connect('recognize', () => this._toggleDialog());
        this.add_action(click);
    }

    _toggleDialog() {
        if (this._dialog) {
            this._dialog.close();
            return;
        }
        this._dialog = new FocusDialog();
        this._dialog.connect('destroy', () => { this._dialog = null; });
        this._dialog.open();
    }

    destroy() {
        if (this._dialog) {
            this._dialog.close();
            this._dialog = null;
        }
        super.destroy();
    }
});

export default class FocusExtension extends Extension {
    enable() {
        this._indicator = new FocusIndicator();
        Main.panel.addToStatusArea(this.uuid, this._indicator);
    }

    disable() {
        this._indicator?.destroy();
        this._indicator = null;
    }
}
