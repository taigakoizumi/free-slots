# Free Slots

Find your **open time slots** from plain Markdown schedules — with customizable working hours, minimum slot duration, before/after event buffers, and **one-tap copy** ready to paste into Slack, email, or chat.

Completely **standalone** (no Daily Notes or Calendar plugins required), mobile-friendly, and built with **5 languages**: **English**, **Simplified Chinese (简体中文)**, **German (Deutsch)**, **Russian (Русский)**, and **Japanese (日本語)**.

![Free Slots modal](docs/screenshot.png)

---

## Features

- **Automatic free-slot calculation**: Merges overlapping scheduled blocks, applies optional before/after buffers (`None` / `15m` / `30m`), and filters out gaps shorter than your chosen minimum (`30m` / `60m` / `90m` / `120m`).
- **One-tap date selection**: Pick `7d`, `14d`, or `30d` ranges and toggle individual dates — with **All**, **Weekdays**, and **Clear** quick buttons.
- **Multiple copy-ready formats**:
  - **Compact**: `12/08 (Tue): 09:00-10:00, 11:30-14:00, 15:00-22:00`
  - **Bullets**: `- 12/08 (Tue) 09:00-10:00`
  - **Grouped**: Date heading with bullet slots underneath
  - Plus **Schedule** mode to copy your busy events cleanly.
- **Flexible all-day event handling**: Choose to **add as a note**, **block the whole day**, or **ignore** all-day entries (`All day` / `全天` / `Ganztägig` / `Весь день` / `終日`).
- **Works with any Markdown schedule (zero dependencies)**:
  - Reads `## YYYY-MM-DD` sections from its own auto-created `Free Slots Schedule.md` (or **Todays Home Inbox.md** seamlessly).
  - Optionally scans dated notes (`YYYY-MM-DD.md`) anywhere in your vault.
  - Includes a built-in **Add busy event** form right inside the modal.
- **Desktop & mobile ready**: Editable preview before copying, with automatic text-selection fallback on mobile WebViews where clipboard access is restricted.

---

## Quick start

1. Install and enable **Free Slots** in **Settings → Community plugins**.
2. Click the **clock-calendar icon** in the ribbon (or run `Free Slots: Find and copy free slots`).
3. Adjust start/end hours, minimum slot length, buffer, and dates, then click **Copy to clipboard**.

### Recognized schedule line formats

```markdown
## 2026-12-08

### Schedule
- All day Conference
- 10:00-11:30 Design sync
- 14:00 Client call
```

- **Time ranges**: `09:00-10:30`, `9:00–10:30`, `09:00〜10:30`
- **Start-only events**: `14:00 Client call` (uses configurable default duration, default 60 min)
- **All-day events**: `All day ...`, `全天 ...`, `Ganztägig ...`, `Весь день ...`, `終日 ...`

---

## Commands

| Command | Action |
| :--- | :--- |
| `Free Slots: Find and copy free slots` | Open the slot finder modal with your default range |
| `Free Slots: Find free slots (next 7 days)` | Open the modal for the next 7 days |
| `Free Slots: Find free slots (next 14 days)` | Open the modal for the next 14 days |
| `Free Slots: Quick-copy next 7 days free slots` | Immediately calculate and copy the next 7 days of free slots |

---

## Support development

Free Slots is free and open source under the MIT License. If it saves you time scheduling meetings, you can support ongoing maintenance here:

- [Buy Me a Coffee](https://buymeacoffee.com/taigakoizumi)

---

## 日本語概要

**Free Slots** は、Markdownに書かれた予定から**空き時間枠を自動計算し、LINE・Slack・メール貼付用のテキストを1タップでコピーできる**軽量・モバイル対応プラグインです（他プラグイン不要・単体完結）。

- **開始/終了時刻・最小空き枠（30〜120分）・前後バッファ（なし/15分/30分）・終日予定の扱い・平日のみ一括選択**を直感的に調整できます。
- 専用の `Free Slots Schedule.md`（モーダル内から予定追加可）に加え、**Todays Home** の記録ノートやVault内の日付ノート（`YYYY-MM-DD.md`）の予定も自動で読み取れます。

---

## License

[MIT](LICENSE)
