import * as React from "react";
import {
	copy,
	createStore,
	dayKey,
	dayKeyAfter,
	expandShortcuts,
	getFileTitle,
	setTaskDate,
	TasksPrioritySymbolToLabel,
	type MomentFactory,
	type NewDateStyle,
	type QuickEntryReceipt,
	type QuickFilter,
	type Store,
} from "@tasks-calendar-wrapper/core";
import { QuickEntryHandlerContext, QuickEntryLocationContext, useHost, type QuickEntryTracking } from "../contexts";
import { useStore } from "../hooks/useStore";

export type QuickEntryDraft = {
	readonly text: string;
	readonly filePath: string;
	readonly due: string;
	/** An explicit clear overrides an inline due field; an untouched empty control preserves it. */
	readonly clearDue?: boolean;
	/** Retain an empty custom-date editor across keyed timeline remounts. */
	readonly customDue?: boolean;
	/** Keep preset labels current until the timeline's day snapshot catches up with the selection clock. */
	readonly dueBasis?: { readonly viewDay?: string; readonly day: string };
	readonly priority: string;
	readonly pending: boolean;
	readonly error: string;
	readonly savedTo: string;
	readonly receipt?: QuickEntryReceipt;
};

/** The view owns this store, outside the keyed years/days which filters can remount. */
export function createQuickEntryDraft(): Store<QuickEntryDraft> {
	return createStore<QuickEntryDraft>({
		text: "",
		filePath: "",
		due: "",
		priority: "",
		pending: false,
		error: "",
		savedTo: "",
	});
}

type QuickEntryProps = {
	readonly applied?: QuickFilter;
	readonly taskFiles: readonly string[];
	readonly defaultFile?: string;
	readonly draft?: Store<QuickEntryDraft>;
	readonly newDateStyle?: NewDateStyle;
	readonly todayKey?: string;
};

const priorityNames = ["Highest", "High", "Medium", "No", "Low", "Lowest"];
const priorityText = (name: string) => (name === "No" ? copy.quickEntry.none : name);

/** Changes one visible priority, retaining comments, field style and a trailing block ID. */
function withPriority(text: string, priority: string, newDateStyle: NewDateStyle): string | undefined {
	if (!priority) return text;
	const visible = text.replace(/%%[\s\S]*?%%/g, (comment) => "\0".repeat(comment.length));
	const emoji = [...visible.matchAll(/[🔺⏫🔼🔽⏬]\uFE0F?/gu)];
	const fields = [...visible.matchAll(/(\[+)\s*priority\s*::[^\]]*\]/gu)];
	if (emoji.length + fields.length > 1 || /\(\s*priority\s*::[^)]*\)/u.test(visible)) return undefined;
	const symbol = Object.entries(TasksPrioritySymbolToLabel).find(([, label]) => label === priority)?.[0];
	if (symbol === undefined) return undefined;
	if (emoji[0]) {
		const at = emoji[0].index!;
		return text.slice(0, at) + symbol + text.slice(at + emoji[0][0].length);
	}
	if (fields[0]) {
		const field = fields[0];
		const at = field.index!;
		let end = at + field[0].length;
		for (let extra = 1; extra < field[1].length && text[end] === "]"; extra++) end++;
		return (
			text.slice(0, at) +
			`${"[".repeat(field[1].length)}priority:: ${priority === "No" ? "none" : priority.toLowerCase()}${"]".repeat(field[1].length)}` +
			text.slice(end)
		);
	}
	if (priority === "No") return text;
	const existingDataview = /\[+[^[\]]+::/u.test(visible);
	const existingEmoji = /📅|📆|🗓|⏳|⌛|🛫|➕|✅|❌|🔁|🏁|🆔|⛔/u.test(visible);
	const dataview = existingDataview || (!existingEmoji && newDateStyle === "dataview");
	const token = dataview ? ` [priority:: ${priority.toLowerCase()}]` : ` ${symbol}`;
	const at = / \^[a-zA-Z0-9-]+\s*$/u.exec(text)?.index ?? text.length;
	return text.slice(0, at) + token + text.slice(at);
}

function taskText(draft: QuickEntryDraft, moment: MomentFactory, newDateStyle: NewDateStyle): string | undefined {
	let text = withPriority(draft.text.trim(), draft.priority, newDateStyle);
	if (text === undefined) return undefined;
	if (draft.due || draft.clearDue) {
		try {
			const result = setTaskDate(`- [ ] ${text}`, "due", draft.due || null, {
				newFieldStyle: newDateStyle,
				moment,
			});
			if (result.kind === "refused") return undefined;
			if (result.kind === "line") text = result.line.slice(6);
		} catch {
			return undefined;
		}
	}
	return text;
}

/** Only a live success message observes the index. A new draft or a closed view drops the listener and timer. */
function SavedEntry({
	receipt,
	tracking,
}: {
	readonly receipt: QuickEntryReceipt;
	readonly tracking: QuickEntryTracking;
}) {
	const timeline = React.useContext(QuickEntryLocationContext);
	const snapshot = () => tracking.indexState(receipt);
	const indexed = React.useSyncExternalStore(tracking.subscribe, snapshot, snapshot);
	const visibility = indexed === "indexed" ? timeline?.visibility(receipt) : undefined;
	const waiting = indexed === "waiting" || (indexed === "indexed" && visibility === undefined);
	const [slow, setSlow] = React.useState<QuickEntryReceipt>();
	React.useEffect(() => {
		if (!waiting) return;
		const timer = setTimeout(() => setSlow(receipt), tracking.slowMs);
		return () => clearTimeout(timer);
	}, [receipt, tracking, waiting]);
	if (visibility === "visible") return null;
	if (visibility === "unplanned" || visibility === "todo" || visibility === "overdue")
		return (
			<button type="button" className="tcw-recover" onClick={() => timeline?.reveal(receipt, visibility)}>
				{copy.quickEntry.showInSection({ section: copy.timeline.sections[visibility] })}
			</button>
		);
	const locate = visibility !== undefined && visibility !== "unknown";
	const detail =
		visibility && visibility !== "unknown"
			? copy.quickEntry.hidden[visibility]
			: indexed === "excluded"
				? copy.quickEntry.excluded
				: waiting && slow !== receipt
					? copy.quickEntry.waiting
					: copy.quickEntry.unknown;
	return (
		<>
			<span className="tcw-entry-detail">{detail}</span>
			<button
				type="button"
				className="tcw-recover"
				onClick={(event) => tracking.open(receipt, locate, event.nativeEvent)}
			>
				{locate ? copy.quickEntry.showInNote : copy.notices.openNote}
			</button>
		</>
	);
}

export function QuickEntry({
	taskFiles,
	defaultFile,
	draft: suppliedDraft,
	newDateStyle = "emoji",
	todayKey,
}: QuickEntryProps) {
	const host = useHost();
	const callback = React.useContext(QuickEntryHandlerContext);
	const fallback = React.useRef<Store<QuickEntryDraft>>();
	if (!fallback.current) fallback.current = createQuickEntryDraft();
	const store = suppliedDraft ?? fallback.current;
	const draft = useStore(store);
	const textInput = React.useRef<HTMLInputElement>(null);
	const dueInput = React.useRef<HTMLInputElement>(null);
	const focusDue = React.useRef(false);
	const composing = React.useRef(false);
	const [focused, setFocused] = React.useState(false);
	const dueToday = draft.dueBasis && draft.dueBasis.viewDay === todayKey ? draft.dueBasis.day : todayKey;
	const dueChoice = draft.customDue
		? "custom"
		: !draft.due
			? draft.clearDue
				? "none"
				: ""
			: draft.due === dueToday
				? "today"
				: dueToday && draft.due === dayKeyAfter(host.moment(dueToday), 1, "days")
					? "tomorrow"
					: "custom";
	React.useEffect(() => {
		if (!focusDue.current || dueChoice !== "custom") return;
		focusDue.current = false;
		if (focused) dueInput.current?.focus();
	}, [draft.customDue, dueChoice, focused]);
	const filePath = taskFiles.includes(draft.filePath)
		? draft.filePath
		: defaultFile && taskFiles.includes(defaultFile)
			? defaultFile
			: (taskFiles[0] ?? "");

	function change(next: Partial<QuickEntryDraft>): void {
		store.setState((current) => ({ ...current, ...next, error: "", savedTo: "", receipt: undefined }));
	}
	function changeDue(due: string): void {
		const current = store.getSnapshot();
		const clearDue = due === "";
		if (current.due !== due || Boolean(current.clearDue) !== clearDue || !current.customDue || current.dueBasis)
			change({ due, clearDue, customDue: true, dueBasis: undefined });
	}
	function chooseDue(choice: string): void {
		if (choice === "custom") {
			focusDue.current = !store.getSnapshot().customDue;
			change({ customDue: true, dueBasis: undefined });
		} else if (choice === "today" || choice === "tomorrow") {
			focusDue.current = false;
			const now = host.now();
			const day = dayKey(now);
			change({
				due: choice === "today" ? day : dayKeyAfter(now, 1, "days"),
				clearDue: false,
				customDue: false,
				dueBasis: { viewDay: todayKey, day },
			});
		} else if (choice === "none") {
			focusDue.current = false;
			change({ due: "", clearDue: true, customDue: false, dueBasis: undefined });
		}
	}

	async function submit(): Promise<void> {
		const submitted = store.getSnapshot();
		if (submitted.pending || composing.current || !submitted.text.trim() || !filePath) return;
		const content = taskText(submitted, host.moment, newDateStyle);
		if (content === undefined) {
			store.setState((current) => ({
				...current,
				error: copy.quickEntry.metadataConflict,
				savedTo: "",
				receipt: undefined,
			}));
			return;
		}
		change({ pending: true });
		try {
			// Keep the receipt with this submission even if another view writes the same text concurrently.
			const result = await callback.handleCreateNewTask(filePath, content);
			const receipt = typeof result === "boolean" ? undefined : result;
			const added = Boolean(result);
			store.setState((current) => {
				const unchanged =
					current.text === submitted.text &&
					current.filePath === submitted.filePath &&
					current.due === submitted.due &&
					Boolean(current.clearDue) === Boolean(submitted.clearDue) &&
					Boolean(current.customDue) === Boolean(submitted.customDue) &&
					current.priority === submitted.priority;
				return {
					...current,
					pending: false,
					text: added && unchanged ? "" : current.text,
					due: added && unchanged && current.due === submitted.due ? "" : current.due,
					clearDue: added && unchanged ? false : current.clearDue,
					customDue: added && unchanged ? false : current.customDue,
					dueBasis: added && unchanged ? undefined : current.dueBasis,
					priority: added && unchanged && current.priority === submitted.priority ? "" : current.priority,
					savedTo: added ? getFileTitle(receipt?.path ?? filePath) : "",
					receipt: added ? receipt : undefined,
				};
			});
		} catch {
			store.setState((current) => ({ ...current, pending: false, error: copy.quickEntry.createFailed }));
		}
	}

	return (
		<div
			className={focused ? "quickEntryPanel t-acc focus" : "quickEntryPanel t-acc"}
			data-open={focused}
			onFocusCapture={() => setFocused(true)}
			onBlurCapture={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
			}}
		>
			<div className="entryMain">
				<span className="entryPlus" aria-hidden="true">
					{copy.quickEntry.addGlyph}
				</span>
				<input
					className="newTask"
					type="text"
					placeholder={copy.quickEntry.placeholder}
					aria-label={copy.quickEntry.newTask}
					ref={textInput}
					value={draft.text}
					onCompositionStart={() => {
						composing.current = true;
					}}
					onCompositionEnd={() => {
						composing.current = false;
					}}
					onInput={(event) => {
						const input = event.currentTarget;
						const text = composing.current ? input.value : expandShortcuts(input.value, host.now());
						change({ text });
					}}
					onKeyDown={(event) => {
						if (
							event.key !== "Enter" ||
							event.nativeEvent.isComposing ||
							composing.current ||
							event.keyCode === 229
						)
							return;
						event.preventDefault();
						void submit();
					}}
				/>
				<button
					className="ok"
					type="button"
					aria-label={copy.quickEntry.appendTaskAria}
					disabled={draft.pending || !filePath}
					onClick={() => void submit()}
				>
					{copy.quickEntry.add}
				</button>
			</div>
			<div className="entryMetaReveal t-acc-panel" aria-hidden={!focused} {...(!focused ? { inert: "" } : {})}>
				<div className="t-acc-panel-inner">
					<div className="entryMeta">
						<label>
							{copy.quickEntry.saveTo}
							<select
								className="fileSelect"
								aria-label={copy.quickEntry.selectNoteAria}
								value={filePath}
								onChange={(event) => {
									change({ filePath: event.target.value });
									textInput.current?.focus();
								}}
							>
								{taskFiles.map((file) => (
									<option value={file} key={file}>
										{file.replace(/\.md$/i, "")}
									</option>
								))}
							</select>
						</label>
						<div className="entryDue" role="group" aria-label={copy.quickEntry.dueAria}>
							<select
								className="taskDuePreset"
								aria-label={copy.quickEntry.dueChoiceAria}
								value={dueChoice}
								onChange={(event) => chooseDue(event.currentTarget.value)}
							>
								<option value="" disabled hidden>
									{copy.quickEntry.due}
								</option>
								<option value="none">{copy.quickEntry.noDate}</option>
								<option value="today">{copy.quickEntry.today}</option>
								<option value="tomorrow">{copy.quickEntry.tomorrow}</option>
								<option value="custom">{copy.quickEntry.chooseDate}</option>
							</select>
							<input
								className="taskDue"
								type="date"
								ref={dueInput}
								hidden={dueChoice !== "custom"}
								aria-label={copy.quickEntry.dueAria}
								value={draft.due}
								onInput={(event) => changeDue(event.currentTarget.value)}
								onChange={(event) => changeDue(event.currentTarget.value)}
							/>
						</div>
						<label>
							<span className="tcw-sr-only">{copy.quickEntry.priority}</span>
							<select
								className="taskPriority"
								aria-label={copy.quickEntry.taskPriorityAria}
								value={draft.priority}
								onChange={(event) => change({ priority: event.target.value })}
							>
								<option value="">{copy.quickEntry.priority}</option>
								{priorityNames.map((priority) => (
									<option value={priority} key={priority}>
										{priorityText(priority)}
									</option>
								))}
							</select>
						</label>
					</div>
				</div>
			</div>
			{draft.error && (
				<div className="entryError" role="alert">
					{draft.error}
				</div>
			)}
			{draft.savedTo && (
				<div className="entryStatus" role="status">
					<span>{copy.quickEntry.addedTo({ note: draft.savedTo })}</span>
					{draft.receipt && callback.tracking && (
						<SavedEntry receipt={draft.receipt} tracking={callback.tracking} />
					)}
				</div>
			)}
		</div>
	);
}
