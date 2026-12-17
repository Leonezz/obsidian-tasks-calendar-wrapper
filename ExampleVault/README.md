# How to manage tasks across Obsidian notes without writing queries

Start with a meeting note and a daily note. In the Tasks Calendar Wrapper sidebar, move an overdue task to tomorrow and finish today's task. Then check what changed in each note.

[Watch the 20-second demo](https://github.com/Leonezz/obsidian-tasks-calendar-wrapper/blob/master/imgs/wrapper-demo.gif) · [Install Tasks Calendar Wrapper](https://community.obsidian.md/plugins/tasks-calendar-wrapper)

## 1. Add a task to each note

Use two notes in any vault with Tasks Calendar Wrapper enabled. The demo uses the desktop version of Obsidian with Wrapper 0.4.0 and its default settings. These steps work without Tasks or Dataview.

The recording was made on December 17, 2026. **Replace the two dates with yesterday and today** in `YYYY-MM-DD` format. Copy just the task line from each block into the body of its note.

**Meeting note · Design review** — use yesterday's date.

```md
- [ ] Send the cover proof #proof-demo 📅 2026-12-16
```

**Daily note · Today** — use today's date.

```md
- [ ] Confirm the print run #proof-demo 📅 2026-12-17
```

## 2. Find both tasks in the sidebar

Open the command palette and run **Open Tasks Timeline**. Look under today's date in the right sidebar. **Send the cover proof** is overdue. **Confirm the print run** is due today.

If your vault has many tasks, enter `#proof-demo` in the tag field and press **Enter**. The shared tag helps you find these two examples. Wrapper also works with untagged tasks.

## 3. Change both tasks and check the notes

1. Right-click **Send the cover proof** and choose **Set due date to tomorrow**. If **Focus on today** is active, turn it off to see tomorrow's group.
2. Click the status icon beside **Confirm the print run**. Completed tasks are hidden by default.
3. Open the two notes again and compare their task lines.

| Note          | What to look for                                                    |
| ------------- | ------------------------------------------------------------------- |
| Design review | The checkbox is still empty. The date after `📅` is now tomorrow.   |
| Daily note    | The checkbox now reads `[x]`. The original due date is still there. |

If the date menu is missing, check **Settings → Tasks Calendar Wrapper → Advanced**. Turn off **Open the note instead of changing tasks in place** to edit tasks from the sidebar.

## Try the other examples

The older notes in this folder show [priorities](test%20priorities.md), [custom status markers](test%20theme-defined%20markers.md) and [an undated task in a daily note](DailyNote/2023-05-28.md). To try the last example, set **Daily note format** to `YYYY-MM-DD` under **New tasks → Daily notes**. You can leave these files untouched for the walkthrough.

[Back to the plugin guide](https://github.com/Leonezz/obsidian-tasks-calendar-wrapper#readme)
