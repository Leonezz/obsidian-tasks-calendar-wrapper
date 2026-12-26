/**
 * Copy style guide: use sentence case for names, buttons and titles; keep product names as written:
 * Tasks, Obsidian, Dataview, Tasks Timeline, Tasks Calendar Wrapper, GitHub. Names have no full stop;
 * descriptions are full sentences with one. Concatenated prefixes/suffixes retain their required spaces,
 * and supplied task/note text and error reasons keep their spelling and punctuation.
 * Use the fixed nouns timeline (view), note (file), task, quick entry, and Focus on today.
 * An aria-label describes the action ("Complete task", not "✓"). Use emoji only for task syntax (📅 ⏫ 🔁),
 * never as a button's only label.
 * Settings and timeline copy are checked by text role. Existing task-menu/edit glyphs are visual assets
 * with descriptive aria-labels, rather than English labels; task-syntax emoji may accompany text.
 *
 * Mobile minimum: every interactive element has a 44 px tap target (--tcw-touch-target).
 * Hover effects belong only inside @media (hover: hover). No long press: ⋯ opens the row menu on touch.
 * The timeline strip stays 50 px wide.
 */

/** Freeze every group, array and function once when the table loads. */
function freezeCopy<T>(value: T): T {
	if (value && (typeof value === "object" || typeof value === "function")) {
		for (const child of Object.values(value)) freezeCopy(child);
		Object.freeze(value);
	}
	return value;
}

export const copy = freezeCopy({
	counters: {
		todo: "To-do",
		todoAria: "Toggle to-do counter",
		overdue: "Overdue",
		overdueAria: "Toggle overdue counter",
		unplanned: "Unplanned",
		unplannedAria: "Toggle unplanned counter",
	},
	quickEntry: {
		add: "Add",
		addGlyph: "+",
		saveTo: "Save to",
		due: "Due",
		dueAria: "Due date for the new task",
		dueChoiceAria: "Choose a due date",
		noDate: "No date",
		today: "Today",
		tomorrow: "Tomorrow",
		chooseDate: "Choose date…",
		priority: "Priority",
		selectedPriorities: ({ count }: { count: number }) => `Priority (${count})`,
		taskPriorityAria: "Priority for the new task",
		none: "None",
		dateScopeAria: "Filter by date",
		allDates: "All dates",
		nextWeek: "Next 7 days",
		customRange: "Custom range",
		applyDates: "Apply dates",
		clearFilters: "Clear",
		clearFiltersAria: "Clear all filters",
		rangeIncomplete: "Choose both a start and an end date.",
		rangeReversed: "End date must be on or after start date.",
		metadataConflict: "The task's date or priority cannot be changed safely. Edit its fields in the task text.",
		createFailed: "Could not add the task. Your draft was kept.",
		addedTo: ({ note }: { note: string }) => `Added to ${note}.`,
		waiting: "Waiting for Obsidian to index the task.",
		unknown: "Could not confirm the exact line.",
		excluded: "Hidden by timeline settings.",
		hidden: {
			today: "Hidden by Focus on today.",
			date: "Outside this date range.",
			tags: "Hidden by the tag filter.",
			priority: "Hidden by the priority filter.",
			counter: "Hidden by the selected counter.",
		},
		showInNote: "Show in note",
		showInSection: ({ section }: { section: string }) => `Show in ${section}`,
		newTask: "New task",
		selectNoteAria: "Select a note for the new task",
		priorityAria: "Filter by priority",
		fromAria: "Show tasks on or after this date",
		toAria: "Show tasks on or before this date",
		placeholder: "Enter a task",
		from: "From:",
		to: "To:",
		appendTaskAria: "Add task to selected note",
		tagPlaceholder: "Tags: #work #home",
		tagAria: "Filter by tags",
	},
	row: {
		checkboxAria: "Complete task",
		statusAria: {
			due: "Due",
			scheduled: "Scheduled",
			start: "Started",
			done: "Done",
			unplanned: "Unplanned",
			overdue: "Overdue",
			process: "In progress",
			cancelled: "Cancelled",
		},
		summary: (p: { status: string; dates: readonly string[]; note: string }): string =>
			[p.status, ...p.dates, p.note].join(", "),
		menuAria: "Open task menu",
		menuGlyph: "⋯",
		modifyAria: "Edit task",
		modifyGlyph: "✏️",
		createdPrefix: "Created: ",
		startPrefix: "Start: ",
		scheduledPrefix: "Scheduled: ",
		duePrefix: "Due: ",
		donePrefix: "Completed: ",
		recurrencePrefix: "Repeats: ",
		priorityPrefix: "Priority: ",
		prioritySuffix: " priority",
	},
	timeline: {
		displayText: "Tasks Timeline",
		focusOnToday: "Focus on today",
		focusOnTodayAria: "Focus on today",
		sections: { unplanned: "Unplanned", todo: "Undated to-dos", overdue: "Undated overdue tasks" },
		empty: {
			today: ({ count, counter }: { count: number; counter?: "todo" | "overdue" | "unplanned" }) => {
				const what = counter === "todo" ? "to-do" : counter === "overdue" ? "overdue task" : "task";
				return count === 1 ? `1 ${what} is on another day.` : `${count} ${what}s are on other days.`;
			},
			date: ({ unplanned }: { unplanned: boolean }) =>
				unplanned ? "No unplanned tasks in this date range." : "No matching tasks in this date range.",
			tags: ({ tag }: { tag?: string }) =>
				tag ? `No matching tasks with ${tag}.` : "No matching tasks with the selected tags.",
			priority: ({ priority }: { priority?: string }) =>
				priority && priority !== "No"
					? `No ${priority.toLowerCase()}-priority tasks.`
					: "No matching tasks at the selected priorities.",
			counter: "No matching tasks for this counter.",
			none: "No matching tasks.",
		},
		recover: {
			today: "Show other days",
			date: "Remove date filter",
			tags: "Remove tag filter",
			priority: "Remove priority filter",
			counter: "Show all statuses",
		},
	},
	notices: {
		impossibleDate: (p: { text: string; field: string | undefined; value: string | undefined }) =>
			`“${p.text}” has a ${p.field} date that does not exist (${p.value}). Nothing was written.`,
		changeDateWithMenu: (p: { gesture: string; field: string | undefined }) =>
			` Use ${p.gesture} and choose “Pick ${p.field} date…”.`,
		touchMenu: "the task menu (⋯)",
		rightClick: "the right-click menu",
		fixInNote: " Fix it in the note.",
		unreadableReturnedDate: (p: { token: string | undefined; text: string }) =>
			`Tasks returned a date the timeline cannot read back (“${p.token}”) for “${p.text}”. Nothing was written.`,
		unreadableChangedDate: (p: { text: string; token: string | undefined }) =>
			`“${p.text}” would get a date the timeline cannot read back (“${p.token}”). Nothing was written.`,
		localDigits: (p: { locale: string | undefined }) =>
			` Tasks used the numeral system for Obsidian's language (${p.locale}).`,
		recurrenceLost: (p: { text: string }) =>
			`Tasks could not read the recurrence rule in “${p.text}” and would drop it. Nothing was written. Fix the rule in the note, then try again.`,
		recurringNeedsTasks: "Recurring tasks need the Tasks plugin. Nothing was written.",
		notTaskLine: (p: { text: string }) =>
			`The timeline can't change “${p.text}” safely because it isn't a plain task line. Open the note to change it.`,
		ambiguous: (p: { text: string; note: string }) =>
			`“${p.text}” appears more than once near here in ${p.note}, and the timeline can't tell which one you clicked. Nothing was written.`,
		couldNotUndo: "Could not undo: ",
		movedOrDeleted: (p: { prefix: string; note: string }) =>
			`${p.prefix}${p.note} was moved or deleted. Nothing was written.`,
		notUtf8: (p: { note: string }) =>
			`${p.note} is not saved as UTF-8. Nothing was written: writing would replace its unreadable characters (shown as �) for good. Convert the note to UTF-8 to edit its tasks from the timeline.`,
		queueBlocked: (p: { note: string }) =>
			`${p.note} may not have been saved yet. The timeline won't change it until the note changes or two minutes pass.`,
		dateAmbiguous: (p: { text: string; field: string | undefined; a: string | undefined; b: string | undefined }) =>
			`“${p.text}” has more than one ${p.field} date (${p.a} and ${p.b}). Nothing was changed. Keep one of them in the note, then try again.`,
		dateUnreadable: (p: { text: string; field: string | undefined; found: string | undefined }) =>
			`“${p.text}” has its ${p.field} date written as ${p.found}, which the timeline cannot change. Nothing was changed. Edit it in the note.`,
		dateStyleMixed: (p: { text: string; field: string | undefined }) =>
			`“${p.text}” uses both emoji dates and [key:: value] fields, so the timeline cannot tell which style to add. Nothing was changed. Add the ${p.field} date in the note.`,
		lineChanged: (p: { text: string; note: string }) =>
			`“${p.text}” changed in ${p.note} since the timeline read it. Nothing was written. The timeline updates once Obsidian has re-read the note; then try again.`,
		notReread: (p: { note: string; text: string }) =>
			`Obsidian hasn't re-read ${p.note} yet, so the timeline can't change “${p.text}” again. Try again in a moment.`,
		tasksTooOld:
			"Completing tasks from the timeline requires Tasks 7.2.0 or later. The note was opened at the task.",
		tasksError: (p: { text: string; message: string | undefined }) =>
			`Tasks could not change “${p.text}”: ${p.message}. Nothing was written.`,
		badOutput: (p: { text: string }) =>
			`Tasks returned something the timeline cannot write safely for “${p.text}”. Nothing was written.`,
		undoChanged: (p: { text: string; note: string }) =>
			`Could not undo: “${p.text}” in ${p.note} changed or moved after the timeline wrote it. Nothing was written.`,
		writeFailure: (p: { note: string; reason: string }) => `Could not write to ${p.note}: ${p.reason}`,
		mayNotSavedTimeout: (p: { note: string }) =>
			`${p.note} may not have been saved: the file system did not respond within 60 seconds. Check the note before trying again.`,
		mayNotSavedEditor: (p: { note: string }) =>
			`${p.note} may not have been saved: Obsidian could not save it, and the line changed in its editor afterwards. The change is still in the open note and is saved with it. Check the note before trying again.`,
		slow: (p: { note: string }) =>
			`Saved in ${p.note}. The timeline will show the change once Obsidian has re-read the note.`,
		tasksDialogTooOld: "Editing tasks here requires Tasks 7.21 or later. The note was opened at the task.",
		tasksDialogError: (p: { reason: string }) => `Could not reach the Tasks plugin: ${p.reason}`,
		tasksDialogFailure: (p: { reason: string }) => `The Tasks edit dialog failed: ${p.reason}`,
		tasksDialogDelete:
			"Nothing was written. Tasks returns no result when completing a task that deletes itself. Use the checkbox to complete the task.",
		completed: (p: { task: string; note: string }) => `Completed “${p.task}” in ${p.note}.`,
		recurringReplaced: (p: { task: string; note: string }) =>
			`Completed “${p.task}” in ${p.note}; it was replaced by the next occurrence.`,
		recurringAdded: (p: { task: string; note: string }) =>
			`Completed “${p.task}” in ${p.note}; the next occurrence was added.`,
		deleted: (p: { task: string; note: string }) => `Completed “${p.task}” and removed it from ${p.note}.`,
		uncompleted: (p: { task: string; note: string }) => `Marked “${p.task}” not done in ${p.note}.`,
		dateRemoved: (p: { field: string; task: string }) => `Removed the ${p.field} date from “${p.task}”.`,
		dateSet: (p: { field: string; task: string; day: string }) =>
			`Set the ${p.field} date of “${p.task}” to ${p.day}.`,
		cancelled: (p: { task: string; note: string }) => `Cancelled “${p.task}” in ${p.note}.`,
		replaced: (p: { task: string; note: string }) => `Saved your edit to “${p.task}” in ${p.note}.`,
		undoDone: (p: { task: string }) => `Undid the change to “${p.task}”.`,
		undoAlready: (p: { task: string; note: string }) => `“${p.task}” in ${p.note} is already back to how it was.`,
		undoExpired: (p: { task: string }) =>
			`Could not undo: the change to “${p.task}” was too long ago. Nothing was written.`,
		overwritten: (p: { task: string; note: string }) =>
			`“${p.task}” in ${p.note} is back to how it was before the timeline changed it (another save, a sync, or a change made in the note). Redo?`,
		overwrittenMany: (p: { count: number; note: string }) =>
			`${p.count} timeline changes in ${p.note} are back to how they were before (another save, a sync, or a change made in the note). Redo?`,
		dialogChangesNotUndone: " Changes the Tasks dialog made to other tasks are not undone.",
		copyFailure: "Couldn't copy. Select the text and copy it yourself.",
		editNotSaved: "Edit not saved",
		editChangedBack: "Edit changed back",
		copy: "Copy",
		openNote: "Open note",
		redo: "Redo",
		undo: "Undo",
		openFailure: (p: { path: string; reason: string }) => "Could not open " + p.path + ": " + p.reason,
		fileMissing: (p: { path: string }) => "Note not found: " + p.path,
		reloadFailure: (p: { reason: unknown }) => "Could not reload tasks from notes: " + p.reason,
		readFailures: (p: { count: number }) =>
			`Tasks Calendar Wrapper: ${p.count} ${p.count === 1 ? "note" : "notes"} could not be read. ${p.count === 1 ? "Its" : "Their"} tasks are missing from the timeline. See the developer console.`,
		settingsUnreadable:
			"Tasks Calendar Wrapper: data.json changed outside Obsidian but could not be read, so the settings stay as they were; the next change of a setting saves them. See the developer console.",
		openViewFailure: "Could not open the timeline. See the developer console for details.",
		fileSystemTimeout: "File system operation timed out.",
		pluginUnloaded: "The plugin unloaded.",
		writeAbandoned: "The write was abandoned.",
		queuedTargetChanged: "A queued task target changed notes.",
	},
	commands: {
		openTimeline: "Open Tasks Timeline",
		showWhatsNew: "Show what's new",
	},
	modals: {
		createNote: "Create note",
		createNoteMessage: (p: { path: string }) => "The note " + p.path + " does not exist. Create it?",
		create: "Create",
		removeRecurrence: "Remove recurrence?",
		removeRecurrenceMessage: (p: { expected: string }) =>
			`The edited task no longer repeats. If you removed the recurrence rule, save the task. Otherwise, Tasks could not read the rule in “${p.expected}” and dropped it.`,
		saveWithoutRecurrence: "Save without recurrence",
		cancel: "Cancel",
		whatsNewTitle: "What's new in Tasks Calendar Wrapper",
		version: (p: { version: string }) => `Version ${p.version}`,
		support: "If this plugin is useful to you, star it on GitHub or support its development.",
		starOnGitHub: "Star on GitHub",
		thanks: "Close",
		pickDate: (p: { field: string }) => `Pick ${p.field} date`,
		clear: "Clear",
		save: "Save",
	},
	menus: {
		dueToday: "Set due date to today",
		dueTomorrow: "Set due date to tomorrow",
		pickDate: (p: { field: string }) => `Pick ${p.field} date…`,
		removeDate: (p: { field: string }) => `Remove ${p.field} date`,
	},
	settings: {
		groups: {
			sources: "Sources",
			display: "Display",
			newTasks: "New tasks",
			advanced: "Advanced",
		},
		openViewOnStartup: {
			name: "Open view on startup",
			desc: "Open the view on startup or not.",
		},
		showWhatsNewOnUpdate: {
			name: "Show what's new after updates",
			desc: 'Show the release notes once after the plugin is updated. They can always be opened with the "Show what\'s new" command.',
		},
		filterEmpty: {
			name: "Filter empty",
			desc: "Filter empty items out or not. If not, the raw text will be displayed.",
		},
		excludePaths: {
			name: "Exclude paths",
			desc: "Exclude tasks match specific paths (folders, files).",
			placeholder: "Search or enter a path…",
		},
		includePaths: {
			name: "Include paths",
			desc: "Include tasks match specific paths (folders, files).",
			placeholder: "Search or enter a path…",
		},
		useIncludeTags: {
			name: "Use include tags",
			desc: "Show only tasks or notes matching the tags you choose.",
		},
		taskIncludeTags: {
			name: "Task include filters",
			desc: "Filter tasks with specific tags, only tasks with one or more of these tags are displayed.",
		},
		fileIncludeTags: {
			name: "File include tags",
			desc: "Filter tasks in specific files which contains one or more of these tags to be displayed.",
		},
		useExcludeTags: {
			name: "Use exclude tags",
			desc: "Hide tasks or notes matching the tags you choose.",
		},
		taskExcludeTags: {
			name: "Task exclude filters",
			desc: "Filter tasks without specific tags, only tasks **without any** if these tags are displayed.",
		},
		fileExcludeTags: {
			name: "File exclude tags",
			desc: "Filter tasks in specific files which **does not** contains any of these tags to be displayed.",
		},
		excludeProperties: {
			name: "Exclude properties",
			desc: "Exclude tasks of files whose frontmatter property has one of these values. One property per line, values separated by commas.",
			placeholder: "status: archived, done",
		},
		dailyNoteFolder: {
			name: "Daily note folder",
			desc: "Specify the folder where the daily notes are saved.",
		},
		dailyNoteFormat: {
			name: "Daily note format",
			desc: "Daily note names use this Moment format. See ",
			descAfterLink: " for more details.",
		},
		sectionForNewTasks: {
			name: "Section for new tasks",
			desc: "Specify under which section the new task items should be appended.",
		},
		hideTags: {
			name: "Hide tags",
			desc: "Hide these tag badges on the timeline. The tags remain in your notes.",
		},
		forward: {
			name: "Forward tasks from past",
			desc: "Forward overdue tasks from the past and all unplanned tasks to display them on the today panel or not.",
		},
		forwardPastStartAndScheduled: {
			name: "Forward started and scheduled tasks",
			desc: "Also show tasks that have started or were scheduled before today on the today panel. They are shown there instead of on their own date.",
		},
		forwardUndatedDone: {
			name: "Forward undated done tasks",
			desc: "Show done tasks that have no date at all on the today panel. Turn it off to keep them out of the timeline.",
		},
		sort: {
			name: "Sort by",
			desc: "Choose the order of tasks within each date.",
			options: {
				statusAsc: "status (ascending)",
				statusDesc: "status (descending)",
				textAsc: "text (ascending)",
				textDesc: "text (descending)",
				startAsc: "start time (ascending)",
				startDesc: "start time (descending)",
				dueAsc: "due time (ascending)",
				dueDesc: "due time (descending)",
				priorityDesc: "priority (highest first)",
				priorityAsc: "priority (lowest first)",
				tagsAsc: "tags (ascending)",
				tagsDesc: "tags (descending)",
			},
		},
		dateFormat: {
			name: "Date format",
			desc: "Date headings use this Moment format. See ",
			descAfterLink: " for more details.",
			placeholder: "e.g.: YYYY-MM-DD",
		},
		inbox: {
			name: "Inbox",
			desc: "Set a file as an 'Inbox' for task items from the quick entry panel. This file will be displayed on top of the file list.",
		},
		taskFiles: {
			name: "Tasks files",
			desc: "Choose the notes available as destinations in quick entry.",
			placeholder: "Search or enter a note path…",
		},
		tagColorPalette: {
			addTooltip: "Add a palette",
			name: "Tag and color",
			desc: "Enter one tag, including #, and choose its color.",
		},
		useCounters: {
			name: "Enable counters and filters panel",
			desc: "Show the status cards and filter controls above quick entry.",
		},
		counterBehavior: {
			name: "Behavior of counters and filters panel",
			desc: "Filter shows matching tasks only. Focus keeps all tasks and highlights matches.",
			options: {
				filter: "Filter",
				focus: "Focus",
			},
		},
		useQuickEntry: {
			name: "Enable quick entry panel",
			desc: "Show the input for adding tasks from the timeline.",
		},
		entryPosition: {
			name: "Quick entry panel position",
			desc: "Place quick entry at the top, at the bottom, or alongside today.",
			options: {
				today: "today",
				top: "top",
				bottom: "bottom",
			},
		},
		useYearHeader: {
			name: "Enable year header",
			desc: "Display the year on top of tasks of that year or not.",
		},
		newestFirst: {
			name: "Newest first",
			desc: "Show the latest dates on top instead of the earliest.",
		},
		useRelative: {
			name: "Use relative date",
			desc: "Use relative date to describe the task dates or not.",
		},
		useRecurrence: {
			name: "Use recurrence",
			desc: "Display the recurrence information of tasks or not.",
		},
		usePriority: {
			name: "Use priority",
			desc: "Display the priority information of tasks or not.",
		},
		useTags: {
			name: "Use tags",
			desc: "Display the tags of tasks or not. Color palette can be defined for tags!",
		},
		useFileBadge: {
			name: "Use filename",
			desc: "Display which file the task is from or not.",
		},
		useSection: {
			name: "Use section",
			desc: "Display which section the task is from or not.",
		},
		useModifyBadge: {
			name: "Use modify badge",
			desc: "Display the badge that opens a task in the Tasks plugin dialog or not.",
		},
		openNoteInsteadOfInPlace: {
			name: "Open the note instead of changing tasks in place",
			desc: "The checkbox and ✏️ open the note at the task instead of changing it from the timeline. While this is on, ✏️ does not open Tasks' edit dialog. While it is off, the timeline tells you when another save changes its edit back within a few seconds, but it cannot notice every such change, for example a note replaced by an old synced copy.",
		},
		newDateStyle: {
			name: "Style for new dates",
			desc: "Used when the timeline adds a date to a task line that has no task fields yet (no dates, priority, recurrence or other Tasks fields). Lines that already use one style keep it. If the Tasks plugin is set to the Dataview format, choose Dataview fields.",
			options: {
				emoji: "Emoji (📅 2026-10-25)",
				dataview: "Dataview fields ([due:: 2026-10-25])",
			},
		},
		hideStatusTasks: {
			name: "Hide tasks of specific status",
			desc: "Hide tasks with these checkbox markers. Separate markers with commas; use [ ] for unfinished tasks.",
			placeholder: "Status markers split by comma. e.g.,: x, -.",
		},
		hideSubTasks: {
			name: "Hide subtasks",
			desc: "Hide task items that are nested under another list item.",
		},
		defaultTodayFocus: {
			name: "Today focus on load",
			desc: "Activate today focus on load or not.",
		},
		defaultFilters: {
			name: "Activate filter on load",
			desc: "Activate a filter or not.",
			options: {
				none: "No filters",
				todo: "todo",
				overdue: "overdue",
				unplanned: "unplanned",
			},
		},
		useBuiltinStyle: {
			name: "Use builtin style",
			desc: "Use builtin styles (the marker icons for task status) or not. If disabled, styles defined by the theme you are using will be used.",
		},
		convert24HourTimePrefix: {
			name: "Convert time prefix",
			desc: "Convert 24 hour time prefix to 12 hour time with am/pm. For example, 15:30 at the beginning of a task will become 3:30 pm. This is applied after sorting, enabling a chronological ordering.",
		},
		tab: {
			addTagTooltip: "Add a tag",
			addTagLabel: "Add tag",
			cancelLabel: "Cancel",
			saveLabel: "Save",
			tagPlaceholder: "#tag",
			removeTag: (p: { tag: string }) => `Remove ${p.tag}`,
			editTagColor: (p: { tag: string }) => `Edit color for ${p.tag}`,
			addPathLabel: "Add",
			rootFolder: "Vault root",
			removeGlyph: "×",
			pathPlaceholder: "Search or enter a path…",
			removePath: (p: { path: string }) => `Remove ${p.path}`,
			emptyPathLabel: "Empty path",
			pathInputHint:
				"Choose a path or type one. Press Enter to add; paste several paths separated by commas or new lines.",
			statusPresets: { todo: "To-do", done: "Done", cancelled: "Cancelled" },
			navigationAria: "Settings sections",
			autosaveHint: "Changes are saved automatically.",
			saving: "Saving…",
			saved: "Saved",
			unsaved: "Could not save changes.",
			retry: "Retry",
			sections: {
				dates: "Sorting and dates",
				information: "Task information",
				filters: "Status and filters",
				today: "Tasks shown under today",
				quickEntry: "Quick entry",
				dailyNotes: "Daily notes",
			},
			preview: "Preview display changes",
			previewHint: "Example only. Uses the same task appearance as the timeline.",
			previewReadOnly: "Read-only task preview",
			previewTask: "Plan the next step",
			previewNote: "Project notes",
			previewSection: "Next actions",
			previewTag: "#work",
			previewRecurrence: "Every week",
			resetToDefault: "Reset to default",
			wrongType: (p: { actual: string; expected: string }) =>
				`Saved value is ${p.actual}, expected ${p.expected}. It is used as is.`,
			expectedType: {
				boolean: "true or false",
				string: "text",
				stringList: "a list of texts",
				stringMap: "a map of texts",
				stringListMap: "a map of lists of texts",
			},
			appliesWhen: {
				viewOpen: "Applies when a timeline opens.",
				pluginLoad: "Applies when Obsidian starts.",
			},
			momentPreview: (p: { sample: string }) => `Today in this format: ${p.sample}`,
			propertyRuleSkipped: (p: { line: number }) =>
				`Line ${p.line} is skipped: it needs a property, a colon and a value.`,
			pathFilterWarning:
				"Paths match part of a note path. Use vault-relative paths without a leading or trailing slash.",
			momentDocsLink: "docs of moment.js",
			saveFailed: "Failed to save the timeline settings. See the developer console for details.",
			saveTooltip: "Save",
			emptyColor: "The color seems to be empty, maybe you forget to click the color picker.",
			cancelTooltip: "Cancel",
			tagModalName: "Tag",
			tagModalDesc: "Enter one tag, including #. For example, #work or #work/project.",
			tagExists: (p: { tag: string }) => `Tag ${p.tag} already exists.`,
			invalidTag: (p: { tag: string }) => `${p.tag} seems not a valid tag.`,
		},
	},
} as const);

type WidenCopy<T> = T extends string
	? string
	: T extends readonly string[]
		? readonly string[]
		: T extends (...args: never[]) => string
			? T
			: { readonly [K in keyof T]: WidenCopy<T[K]> };

/** The same keys and parameter types, with string leaves widened for translations. */
export type Copy = WidenCopy<typeof copy>;
