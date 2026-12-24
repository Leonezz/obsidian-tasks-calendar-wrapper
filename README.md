# Tasks Calendar Wrapper

Write tasks in meeting notes, daily notes, or project notes. See what's due today and what's overdue in one [Obsidian](https://obsidian.md/) sidebar. No queries to maintain.

[Install Tasks Calendar Wrapper](https://community.obsidian.md/plugins/tasks-calendar-wrapper) · [Watch the 20-second demo](imgs/wrapper-demo.gif) · [Version 0.4.0](https://github.com/Leonezz/obsidian-tasks-calendar-wrapper/releases/tag/0.4.0) · Maintained for bug fixes

![A meeting note and a daily note on the left. The sidebar shows an overdue cover proof and today's print run, each linked to its original note.](imgs/wrapper-sidebar.png)

## Installation

In **Settings > Community plugins > Browse**, search for **Tasks Calendar Wrapper**, then select **Install** and **Enable**.

## Usage

[Step-by-step guides](https://obsidian-tasks.zhuwenq.cc/#guides) · [Today and overdue tasks](https://obsidian-tasks.zhuwenq.cc/guides/today-and-overdue/) · [Quick entry for daily notes](https://obsidian-tasks.zhuwenq.cc/guides/daily-notes/) · [中文教程](https://obsidian-tasks.zhuwenq.cc/zh/#guides)

1. Add a task to any note, for example `- [ ] Send the cover proof 📅 2026-12-16`. Use today's date to try it, or yesterday's to see an overdue task.
2. Run **Open Tasks Timeline** from the command palette. The right sidebar brings tasks from your notes together.
3. On desktop, right-click a task to change its due date, or click its status icon to complete it. Click the task text to return to the original note.

[Try the two-note walkthrough](https://github.com/Leonezz/obsidian-tasks-calendar-wrapper/tree/master/ExampleVault#readme) to reschedule one task, complete another and check both changes in the original notes.

## Features

- Review tasks by date, including due, scheduled and start dates.
- Focus on today, overdue or unplanned tasks, with filters for dates, priorities, tags and paths.
- Add tasks to an inbox or a chosen note from the quick entry panel.
- Use Tasks emoji dates or Dataview fields, and choose how task markers and metadata are displayed.

## Frequently asked questions

### Can I see tasks from different Obsidian notes without writing queries?

Yes. Tasks Calendar Wrapper collects Markdown checkboxes from across your vault in the right sidebar. Keep each task in the note where you wrote it and run **Open Tasks Timeline**. Wrapper reads Tasks-style due dates such as `📅 2026-12-17` without a query block.

### Do I need the Tasks or Dataview plugin?

No. Wrapper alone can display, reschedule and complete ordinary Markdown tasks. It reads both Tasks emoji dates and Dataview date fields. Completing a recurring task requires [Tasks](https://github.com/obsidian-tasks-group/obsidian-tasks) to create the next occurrence.

If you enable Tasks, use version 7.2.0 or later to complete tasks in the sidebar and 7.21.0 or later to open its task editor.

### How do I see tasks due today and overdue tasks together?

By default, **Forward tasks from past** brings overdue tasks into today's group without changing their due dates. Select **Focus on today** to hide the other days. Select it again to see upcoming tasks.

### Can I change a due date from the sidebar?

Yes. On desktop, right-click a task and choose **Set due date to tomorrow** or **Pick due date…**. The change is saved in the original note. Click the task text to check it. If the date menu is unavailable, check whether **Open the note instead of changing tasks in place** is enabled under **Advanced**.

### Why does a task from a daily note appear on more than one day?

Check the task for separate start, scheduled and due dates. Each can place it on a different day. In Wrapper 0.4.0, a task with only a due date uses that date. The daily note's filename does not add a second entry.

### Does Tasks Calendar Wrapper work on mobile?

Yes. Tap a task's text to open its note. With in-place editing enabled, tap **⋯** beside the task to change a date. Keep **Use builtin style** enabled for the touch controls.

### Tasks Calendar Wrapper or Tasks Timeline?

Both plugins require Obsidian 1.11.4 or later. You can keep using Wrapper without migrating.

- **Tasks Calendar Wrapper** works on desktop and mobile. Choose it for the sidebar shown above.
- **[Tasks Timeline](https://github.com/Leonezz/tasks-timeline-obsidian)** is a separate desktop-only plugin built on [tasks-timeline-components](https://github.com/Leonezz/tasks-timeline-components). It includes an optional [MCP](https://modelcontextprotocol.io/) server for AI clients. [Preview its interface](https://raw.githubusercontent.com/Leonezz/tasks-timeline-obsidian/master/assets/1.png).

## Overview

The [example vault](https://github.com/Leonezz/obsidian-tasks-calendar-wrapper/tree/master/ExampleVault) includes a walkthrough and sample notes for priorities, task markers and daily notes. The screenshot below shows the [Blue Topaz](https://github.com/whyt-byte/Blue-Topaz_Obsidian-css) light theme.

![Tasks Calendar Wrapper in the example vault with the Blue Topaz light theme](imgs/overview.png)

## About

This is a simple wrapper for Obsidian-Tasks-Calendar (https://github.com/702573N/Obsidian-Tasks-Calendar) and Obsidian-Tasks-Timeline (https://github.com/702573N/Obsidian-Tasks-Timeline).

This plugin provides setting pages and update support for [702573N](https://github.com/702573N)'s great work, for detailed information
about the options, see [Obsidian-Tasks-Calendar](https://github.com/702573N/Obsidian-Tasks-Calendar) and [Obsidian-Tasks-Timeline](https://github.com/702573N/Obsidian-Tasks-Timeline).

## Controls

### Keyboard

Use Tab to reach the timeline controls and its current task. One task at a time is in the Tab order; use the navigation keys to move between tasks.

| Key                                          | Action                                                       |
| -------------------------------------------- | ------------------------------------------------------------ |
| Tab / Shift+Tab                              | Move between controls, the current task and its controls.    |
| ↑ / ↓                                        | Move to the previous or next task when a task row has focus. |
| Home / End                                   | Move to the first or last task when a task row has focus.    |
| Enter                                        | Open the focused task's note.                                |
| Space                                        | Activate the focused task's status control.                  |
| Shift+F10                                    | Open the focused task's date menu.                           |
| Enter / Space on Focus on today or a counter | Toggle that control.                                         |

In the new task field, Enter adds the task; in the tag filter, Enter applies the tag. Keys used inside an input, select or task control keep that control's behavior. With **Open the note instead of changing tasks in place** enabled, Space opens the note and task date menus are unavailable.

### Mobile

Tap a task's text to open its note. With in-place editing enabled, tap **⋯** beside a task for due, scheduled and start date actions, or tap one of those date badges to choose a date. The mobile layout provides larger touch targets for these controls and quick entry. Keep **Use builtin style** enabled for touch controls. Focus on today, counters and date, priority and tag filters are available from the timeline.

### Date format

Use `YYYY-MM-DD` for dates in task text. For example, `🛫 2026-12-18` and `[start:: 2026-12-18]` both set a start date. Use `📅 2026-12-21` or `[due:: 2026-12-21]` for a due date.

Wrapper can also read a date from a daily note's filename. Under **Settings → Tasks Calendar Wrapper → New tasks → Daily notes**, set **Daily note format** to match your filenames. For `2026-12-18.md`, use `YYYY-MM-DD`.

| Task in `2026-12-18.md`                    | How Wrapper places it on the timeline                                  |
| ------------------------------------------ | ---------------------------------------------------------------------- |
| `- [ ] Send the cover proof`               | Uses December 18 for the undated task.                                 |
| `- [ ] Send the cover proof 📅 2026-12-21` | Uses the December 21 due date. The filename adds no December 18 entry. |

Wrapper uses the filename only when the task has no date it can use on the timeline. It infers the created, start and scheduled dates for display. It leaves the Markdown unchanged and never infers a due date from the filename.

## Components

There are mainly two components in the timeline view, which are the quick entry panel and the content view.

### Quick Entry

The quick entry panel provides four buttons and one input line.
![](imgs/quick_entry.png)

#### Buttons

The four buttons are: Focus On Today, Todo, Overdue, and Unplanned. With Focus On Today button enabled, only task items that are under 'today's' part are going to be displayed, and the other three buttons 'Focus' or 'Filter' tasks with specific status with corresponding options.

#### Input line

With the input line you can append new task items to predefined sections in selected files, for example, you can append a new task to your 'Inbox' file:

![](imgs/newtask.png)

Just some details to make it easier, you can input in the panel with some of the [Tasks-Plugin](https://github.com/obsidian-tasks-group/obsidian-tasks) defined emoji format date, for example, you could input the word 'due' and a blank space, the emoji 📅 will replace the word 'due'. The following word-emoji pairs are now available:

- due: 📅 (for due date)
- start: 🛫 (for start date)
- scheduled: ⏳ (for scheduled date)
- done: ✅ (for done date)
- highest: 🔺 (for priority highest)
- high: ⏫ (for priority high)
- medium: 🔼 (for priority medium)
- low: 🔽 (for priority low)
- lowest: ⏬ (for priority lowest)
- repeat: 🔁 (for recurrence)
- recurring: 🔁 (same as repeat)

Besides, there are some natural language dates support:

- today/tomorrow/yesterday: expand to today/tomorrow/yesterday's date

Choose **Filter** in quick entry to filter by date range or priority. Use the tag filter to enter a tag or pick a suggestion; clearing the tag field removes that tag filter.

![](imgs/filter.png)

### Content

The content component are date-based, to be specific, the task items are organized with their dates. For each date, there could be a date header, and there could be a year head for each year.

![](imgs/content.png)

#### Task Item Component

For a specific task item, this view displays the item content, status, priority, dates, filename and section (if exists), and the tags. Plus there is a button with a pencil icon to call the task edit modal of the [Tasks Plugin](https://github.com/obsidian-tasks-group/obsidian-tasks) out for editing.

The status are displayed in form of icons, and the other meta-data are displayed with icons and badges.

![](imgs/item.png)

### Themes

The timeline follows Obsidian's active theme and light or dark appearance. The default theme needs no extra setup. To use [Blue Topaz](https://github.com/PKM-er/Blue-Topaz_Obsidian-css), install and select it under **Settings > Appearance**, then choose light or dark mode in Obsidian.

Keep **Use builtin style** enabled for the plugin's status icons, or disable it to use your theme's task checkboxes and status styles.

Below is a screen shot with theme [AnuPpuccin](https://github.com/AnubisNekhet/AnuPpuccin).

![](imgs/theme-defined-markers.png)

## Options

Modification to the options will take effect after 5 secs.

- **Use Builtin Style**: Enable plugin defined icons for tasks status or disable them and use those defined by the theme that you prefer.
- **Enable Counters and Filters Panel**: Use counters / filters on the quick entry panel or not, the counters / filters will not be displayed if this option not enabled.
- **Behavior of Counters and Filters Panel**: Control the effect of the counter/filter button, available options are:
    - Focus: Highlight the corresponding items.
    - Filter: Hide other items.
- **Enable Quick Entry Panel**: The quick entry will not be displayed if this option not enabled.
- **Quick Entry Panel Position**: Set the position you would like the quick entry panel to be displayed. Available options are:
    - top: on the first date out of all the dates
    - today: on today's part
    - bottom: on the last date out of all the dates
- **Tasks Files**: Fileanmes separated by ',' to be displayed in the fileselect of the quick entry panel.
- **Inbox**: Set a filename to be your 'Inbox', you can quickly append new tasks to it from the quick entry panel.
- **Section For New Tasks**: Specify under which section the new tasks should be appended.
- **Daily note folder** selects the folder for new tasks sent to a daily note from quick entry.
- **Daily note format** sets the [Moment format](https://momentjs.com/docs/#/displaying/format/) used to recognize daily note filenames.
- **Enable Year Header**: Show a year header before each year or not.
- **Newest First**: Show the latest dates on top instead of the earliest.
- **Hide Tasks of Specific Status**: If you would like not to see tasks with specific status in the view, list the markers separated by ',' here. All markers are available, but do note that if you would like to hide tasks of empty maker, use `[ ]` instead of ` `.
- **Forward Tasks From Past**: If enabled, all unplanned and overdue tasks will be displayed on today's part, and removed form their original dates. If disabled, all overdue tasks will be on their original dates, but all unplanned tasks will disappear.
- **Today Focus On Load**: Enable the Today Focus Button on load or not.
- **Activate Filter On Load**: Select a counter/filter button to be enabled on load. Available options are:
    - No Filters
    - todo
    - overdue
    - unplanned
- **Use Relative Date**: If enabled, the dates will be replaced by description relative to today.
- **Use Recurrence**: Display the recurrence information of an item or not.
- **Use Priority**: Display the priority of an item or not.
- **Use Tags**: If enabled, the tags of an item will be displayed, also you can set color palettes for different tags. If disabled, tags will not be displayed.
- **Hide Tags**: Specify tags that you would like not to see for items in this view.
- **Use Filename**: Display the filenames of items or not.
- **Use Section**: Display the section of items or not.
- **Date Format**: Specify a date format you like the most, the visible dates in this view will be formated as such. Do note the input here should be a valid [moment](https://momentjs.com/docs/#/displaying/format/) format.
- **Sort By**: Specify how would you like the task items in the same date to be sorted. Available options are:
    - (I believe all option texts here explain themselves)
- **Convert Time Prefix**: If enabled, tasks prefixed with a 24-hour timestamp (i.e. "09:00") will be displayed in the timeline with a 12-hour timestamp instead (i.e. "9:00 am"). This is a purely visual option that does not affect sorting, allowing users to display tasks with a 12-hour time format chronologically.
- **Use Include Tags**: If enabled, you could specify tags without which the tasks should not be displayed.
    - **Task Include Filters**: Tasks without any of these tags should not be displayed.
    - **File Include Tags**: Tasks of the files which have none of these tags should not be displayed.
- **Use Exclude Tags**: If enabled, you could specify tags with which tasks should not be displayed.
    - **Task Exclude Tags**: Tasks with any of these tags should not be displayed.
    - **File Exclude Tags**: Tasks of files which have any of these tags should not be displayed.
- **Exclude Paths**: Specify items of which paths should not be counted as tasks. In most of the time your template folder path should be included here.
- **Exclude Properties**: Tasks of files whose frontmatter property has one of these values should not be displayed. One property per line, values separated by commas, e.g. `status: archived, done`.
    - Values are compared as trimmed text and are case-sensitive, like the tag filters. A number or boolean matches its text (`priority: 2`, `pinned: true`), and a link matches as written (`project: [[Home]]`).
    - A list property matches if any of its items does. Empty values never match.
- **Include Paths**: Specify items of which paths should be counted as tasks.
- **Filter Empty**: If enabled, tasks with empty content will not be displayed. If disabled, the raw text of the empty content tasks will be displayed.

## Support development

I maintain Tasks Calendar Wrapper and its continuation, [Tasks Timeline](https://github.com/Leonezz/tasks-timeline-obsidian). If either helps you manage your tasks, you can make a one-time contribution through [Buy Me a Coffee](https://buymeacoffee.com/zhuwenqa) or [Ko-fi](https://ko-fi.com/zhuwenqa).

Your support helps me spend time on bug fixes, compatibility with Obsidian and related plugins, and performance improvements. [PayPal](https://www.paypal.com/paypalme/zhuwenq) and [Patreon](https://www.patreon.com/cw/zhuwenq) are also available if you prefer.

The plugins remain free, and support is always optional. [Bug reports](https://github.com/Leonezz/obsidian-tasks-calendar-wrapper/issues), feedback and contributions are just as welcome.

![Obsidian Downloads](https://img.shields.io/badge/dynamic/json?logo=obsidian&color=%23483699&label=downloads&query=%24%5B%22tasks-calendar-wrapper%22%5D.downloads&url=https%3A%2F%2Fraw.githubusercontent.com%2Fobsidianmd%2Fobsidian-releases%2Fmaster%2Fcommunity-plugin-stats.json)
[![project tokens](https://img.shields.io/badge/built%20with-4.2B%20tokens-10b981?style=flat&labelColor=18181b)](https://github.com/Leonezz/token-island)
[![author tokens](https://tokens.zhuwenq.cc/u/leonezz/badge.svg?metric=tokens&label=author%20tokens&theme=auto)](https://github.com/Leonezz/token-island)

## License

MIT.

## Development

The repository is a [pnpm](https://pnpm.io/) workspace:

- `apps/obsidian-plugin`: the plugin, its settings and the timeline UI (formerly the Obsidian-Tasks-Timeline submodule, now in `apps/obsidian-plugin/timeline`).
- `packages/core`: the task model, parsing and querying, which must not depend on Obsidian. Being filled in.
- `packages/ui`: the timeline components. Being filled in.

`manifest.json` and `versions.json` stay at the root, where Obsidian reads them.

```sh
pnpm install
pnpm run eslint     # lint
pnpm format         # format with Prettier; pnpm format:check only checks
pnpm run typecheck  # type-check every package
pnpm test           # unit tests
pnpm run build      # writes apps/obsidian-plugin/dist/main.js
```

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=leonezz/obsidian-tasks-calendar-wrapper&type=Date)](https://star-history.com/#leonezz/obsidian-tasks-calendar-wrapper&Date)
