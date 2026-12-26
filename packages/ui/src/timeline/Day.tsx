import * as React from "react";
import {
	copy,
	type DayGroup,
	type EmptyTimeline,
	type NewDateStyle,
	type ResolvedTask,
	type SectionKind,
	type Store,
	type TaskRowModel,
} from "@tasks-calendar-wrapper/core";
import { Counters, type CounterProps } from "../entry/Counters";
import { QuickEntry, type createQuickEntryDraft } from "../entry/QuickEntry";
import { QuickFilters } from "../entry/QuickFilters";
import type { createTagFilterDraft } from "../entry/TagFilter";
import { TodayFocus } from "../entry/TodayFocus";
import { DayHeader } from "./DayHeader";
import { DayContent } from "./DayContent";
import { QuickEntryHandlerContext, ViewActionsContext, type CounterId } from "../contexts";
import { chevronDownIcon } from "../icons";
import { recordRender } from "../renderprobe";
import { WindowGap, type WindowDayPlan } from "./Windowed";

declare const process: { readonly env: { readonly NODE_ENV?: string } };

// The date line's height (20.8 px plus its 10 px margins), rounded up.
const DATE_LINE_ESTIMATE = "41px";

export type EntryProps = {
	readonly counters: readonly CounterProps[];
	readonly taskFiles: readonly string[];
	/** The tags on the tasks, suggested by the tag filter. */
	readonly tags: readonly string[];
	readonly todayFocus?: boolean;
	readonly todayKey?: string;
	readonly activeCounter?: CounterId;
	readonly empty?: EmptyTimeline;
	readonly draft?: ReturnType<typeof createQuickEntryDraft>;
	readonly tagDraft?: ReturnType<typeof createTagFilterDraft>;
	readonly priorityMenu?: Store<boolean>;
	readonly defaultFile?: string;
	readonly newDateStyle?: NewDateStyle;
};

type DayProps = {
	readonly day: DayGroup;
	/** The day's year in the locale's digits. */
	readonly yearLabel: string;
	readonly entry?: EntryProps;
	readonly onSectionChange?: (kind: SectionKind, open: boolean) => void;
	readonly modelFor: (task: ResolvedTask) => TaskRowModel;
	readonly window?: WindowDayPlan;
};

// The comparator is the negation of the old shouldComponentUpdate.
export const sameDayProps = (prev: DayProps, next: DayProps): boolean =>
	next.window === prev.window &&
	next.yearLabel === prev.yearLabel &&
	next.modelFor === prev.modelFor &&
	next.entry === prev.entry &&
	next.onSectionChange === prev.onSectionChange &&
	(next.day === prev.day ||
		(next.day.key === prev.day.key &&
			next.day.label === prev.day.label &&
			next.day.isToday === prev.day.isToday &&
			next.day.isEntry === prev.day.isEntry &&
			next.day.dated === prev.day.dated &&
			next.day.section?.kind === prev.day.section?.kind &&
			next.day.section?.count === prev.day.section?.count &&
			next.day.section?.expanded === prev.day.section?.expanded &&
			next.day.statuses.length === prev.day.statuses.length &&
			next.day.statuses.every((status, index) => status === prev.day.statuses[index]) &&
			next.day.tasks.length === prev.day.tasks.length &&
			next.day.tasks.every((task, index) => task === prev.day.tasks[index])));

function EmptyState({ empty, counter }: { readonly empty: EmptyTimeline; readonly counter?: CounterId }) {
	const { reason, count } = empty;
	const { handleFilterEnable, quickFilter } = React.useContext(QuickEntryHandlerContext);
	const actions = React.useContext(ViewActionsContext);
	const messages = copy.timeline.empty;
	function explanation() {
		switch (reason) {
			case "today":
				return messages.today({ count, counter });
			case "date":
				return messages.date({ unplanned: counter === "unplanned" });
			case "tags":
				return messages.tags({ tag: quickFilter?.tags?.length === 1 ? quickFilter.tags[0] : undefined });
			case "priority":
				return messages.priority({
					priority: quickFilter?.priorities.length === 1 ? quickFilter.priorities[0] : undefined,
				});
			default:
				return messages[reason];
		}
	}
	function recover(event: React.MouseEvent<HTMLButtonElement>) {
		if (reason === "none") return;
		// Return the tab stop to the affected control when the recovery button disappears.
		const button = event.currentTarget;
		if (button.ownerDocument.activeElement === button) {
			const selector = {
				today: ".todayHeader",
				date: ".dateScope",
				tags: ".tagFilterBar input",
				priority: ".priorityFilter summary",
				counter: `.counter#${counter}`,
			}[reason];
			button.closest(".taskido")?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
		}
		if (reason === "today") actions.toggleTodayFocus();
		else if (reason === "counter") {
			if (counter) actions.toggleCounter(counter);
		} else if (quickFilter) {
			handleFilterEnable(
				reason === "date" ? undefined : quickFilter.from,
				reason === "date" ? undefined : quickFilter.to,
				reason === "priority" ? [] : [...quickFilter.priorities],
				reason === "tags" ? [] : [...(quickFilter.tags ?? [])],
			);
		}
	}
	return (
		<div className="tcw-empty" role="status">
			<div>{explanation()}</div>
			{reason !== "none" && (
				<button type="button" className="tcw-recover" onClick={recover}>
					{copy.timeline.recover[reason]}
				</button>
			)}
		</div>
	);
}

// Keep the former Consumer's subscription here so a filter change does not render an unchanged day.
function EntryFilters({ entry }: { readonly entry: EntryProps }) {
	const { quickFilter } = React.useContext(QuickEntryHandlerContext);
	return (
		<div className="entryControls">
			<Counters counters={entry.counters} />
			<QuickFilters
				applied={quickFilter}
				tags={entry.tags}
				todayFocus={entry.todayFocus}
				todayKey={entry.todayKey}
				activeCounter={entry.activeCounter}
				tagDraft={entry.tagDraft}
				priorityMenu={entry.priorityMenu}
			/>
			<QuickEntry
				taskFiles={entry.taskFiles}
				draft={entry.draft}
				defaultFile={entry.defaultFile}
				newDateStyle={entry.newDateStyle}
				todayKey={entry.todayKey}
			/>
			{entry.empty && <EmptyState empty={entry.empty} counter={entry.activeCounter} />}
		</div>
	);
}

/**
 * A day of the timeline, as core arranged it: the entry panel when the entry sits on it, then its heading and its
 * rows when it lists any. The statuses it lists before the counter filter go on its data-types, as before.
 * Days other than the entry day skip their rows' style, layout and paint while off screen.
 */
export const Day = React.memo(function Day(props: DayProps) {
	// Counted for the tests only; the production build drops the call and the probe.
	process.env.NODE_ENV !== "production" && recordRender("DateView", props.day.key);
	const { day, yearLabel, entry, modelFor, window } = props;
	const { section } = day;
	const className = day.isToday ? "details today" : "details";
	const types = day.statuses.join(" ");
	return (
		<div ref={window?.ref} {...(window ? { "data-tcw-day": day.key } : {})}>
			{entry && (
				<>
					<TodayFocus visual={copy.timeline.focusOnToday} active={entry.todayFocus} />
					<EntryFilters entry={entry} />
				</>
			)}
			{(day.tasks.length > 0 || section) && (
				<div
					className={className + (entry === undefined ? " tcw-day" : "")}
					data-year={yearLabel}
					data-types={types}
					style={
						entry === undefined
							? ({
									"--tcw-day-estimate": `calc(${day.tasks.length} * var(--tcw-day-row-estimate) + ${DATE_LINE_ESTIMATE})`,
								} as React.CSSProperties)
							: undefined
					}
				>
					{window && !window.showHeader && !section ? (
						<WindowGap height={window.headerHeight} />
					) : section ? (
						<button
							type="button"
							className="dateLine tcw-section"
							data-section={section.kind}
							aria-expanded={section.expanded}
							onClick={() => props.onSectionChange?.(section.kind, !section.expanded)}
						>
							<span aria-hidden="true">{chevronDownIcon}</span>
							{copy.timeline.sections[section.kind]}
							<span className="tcw-section-count">{section.count}</span>
						</button>
					) : (
						<DayHeader thisDate={day.label} />
					)}
					{day.tasks.length > 0 && (
						<div className={className} data-year={yearLabel} data-types={types}>
							<DayContent dayKey={day.key} tasks={day.tasks} modelFor={modelFor} window={window} />
						</div>
					)}
				</div>
			)}
		</div>
	);
}, sameDayProps);
