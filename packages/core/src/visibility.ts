/** The logical timeline, before viewport windowing. A folded group still has a reachable heading. */
import {
	counterStatuses,
	daysOf,
	quickFilterTests,
	type CounterFilter,
	type DayGroup,
	type QueryResult,
	type ViewState,
} from "./arrange";
import { hasAnyDate, type QueryEnv, type ResolvedTask } from "./resolve";
import { TaskStatus } from "./status";

export type SectionKind = NonNullable<DayGroup["section"]>["kind"];
export type SectionExpansion = Readonly<Partial<Record<SectionKind, boolean>>>;

function sectionOf(task: ResolvedTask): SectionKind | undefined {
	if (task.status === TaskStatus.unplanned) return "unplanned";
	// Marker-only tasks already have a home on today when forwarded. Otherwise their own counter must reach them.
	if (task.forwarded || task.status === TaskStatus.done || task.status === TaskStatus.cancelled) return;
	if (!hasAnyDate(task.dates, task.extraDates)) return task.status === TaskStatus.overdue ? "overdue" : "todo";
}

/** Project after quick filtering, keeping the original query (including all dates used by the range) intact. */
export function groupTimeline(
	result: QueryResult,
	options: { readonly counter: CounterFilter; readonly expanded: SectionExpansion; readonly newestFirst?: boolean },
): QueryResult {
	const { counter, expanded, newestFirst } = options;
	const groups: Record<SectionKind, ResolvedTask[]> = { unplanned: [], todo: [], overdue: [] };
	for (const task of result.tasks) {
		if (counter && !counterStatuses[counter].includes(task.status)) continue;
		const kind = sectionOf(task);
		if (kind) groups[kind].push(task);
	}
	const sections: DayGroup[] = [];
	for (const kind of ["unplanned", "todo", "overdue"] as const) {
		const tasks = groups[kind];
		if (!tasks.length) continue;
		const open = !!expanded[kind];
		sections.push(
			Object.freeze({
				key: kind,
				label: "",
				isToday: false,
				isEntry: false,
				dated: false,
				section: Object.freeze({ kind, count: tasks.length, expanded: open }),
				statuses: Object.freeze([...new Set(tasks.map((r) => r.status))]),
				tasks: Object.freeze(open ? tasks : []),
			}),
		);
	}
	if (!sections.length) return result;
	const years = result.years.map((year) => {
		let moved = false;
		const days = year.days.map((day) => {
			if (!day.tasks.some((task) => task.status === TaskStatus.unplanned)) return day;
			moved = true;
			const tasks = day.tasks.filter((task) => task.status !== TaskStatus.unplanned);
			const statuses = day.statuses.filter((status) => status !== TaskStatus.unplanned);
			return Object.freeze({ ...day, tasks: Object.freeze(tasks), statuses: Object.freeze(statuses) });
		});
		if (!year.isCurrent && !moved) return year;
		// Today may have no tasks and the entry may be at either end of the timeline.
		if (year.isCurrent) {
			const next = days.findIndex((d) => (newestFirst ? d.key < result.today : d.key > result.today));
			days.splice(next < 0 ? days.length : next, 0, ...sections);
		}
		return Object.freeze({
			...year,
			days: Object.freeze(days),
			showHeader: year.showHeader && (!moved || days.some((d) => d.tasks.length || d.section)),
		});
	});
	return Object.freeze({ ...result, years: Object.freeze(years) });
}

const conditions = ["today", "date", "tags", "priority", "counter"] as const;
type Condition = (typeof conditions)[number];
export type EmptyTimeline = { readonly reason: Condition | "none"; readonly count: number };

/** Test individual conditions independently. An excluded file or hidden status never enters result.shown. */
function conditionsFor(view: ViewState, env: QueryEnv, todayFocus: boolean, today: string) {
	const quick = quickFilterTests(view.quickFilter, env);
	const kept = view.counter && view.settings.counterBehavior === "Filter" ? counterStatuses[view.counter] : undefined;
	return {
		...quick,
		counter: (task: ResolvedTask) => !kept || kept.includes(task.status),
		today: (task: ResolvedTask) =>
			!todayFocus || !!sectionOf(task) || !!task.forwarded || daysOf(task, env.now).has(today),
	};
}

/** Count tasks, not date instances. Offer a single change only when it would actually restore results. */
export function emptyTimeline(
	result: QueryResult,
	view: ViewState,
	env: QueryEnv,
	todayFocus: boolean,
	selectedCounter: CounterFilter = view.counter,
): EmptyTimeline | undefined {
	// In highlight mode the list may contain unrelated rows even when every matching task is on another day.
	if (todayFocus && selectedCounter && view.settings.counterBehavior === "Focus") {
		const statuses = counterStatuses[selectedCounter];
		const visible = result.years.some((year) =>
			year.days.some(
				(day) => (day.isToday || day.section) && day.statuses.some((status) => statuses.includes(status)),
			),
		);
		if (!visible) {
			const count = result.tasks.filter((task) => statuses.includes(task.status)).length;
			if (count) return { reason: "today", count };
		}
	}
	if (result.years.some((year) => year.days.some((day) => day.section || day.tasks.length))) return;
	const tests = conditionsFor(view, env, todayFocus, result.today);
	const counts = { today: 0, date: 0, tags: 0, priority: 0, counter: 0 };
	for (const task of result.shown) {
		if (!task.forwarded && !sectionOf(task) && !hasAnyDate(task.dates, task.extraDates)) continue;
		const missed = conditions.filter((key) => !tests[key](task));
		if (missed.length === 1) counts[missed[0]]++;
	}
	const reason = conditions.find((key) => counts[key] > 0);
	return reason ? { reason, count: counts[reason] } : { reason: "none", count: 0 };
}

/** A confirmed task can be outside the viewport without being hidden by a filter. */
export function taskVisibility(
	task: ResolvedTask,
	result: QueryResult,
	view: ViewState,
	env: QueryEnv,
	todayFocus: boolean,
): Condition | SectionKind | "visible" | "unknown" {
	const tests = conditionsFor(view, env, todayFocus, result.today);
	const blocked = conditions.find((key) => !tests[key](task));
	if (blocked) return blocked;
	const kind = sectionOf(task);
	for (const year of result.years)
		for (const day of year.days) {
			if (day.section && day.section.kind === kind && !day.section.expanded) return day.section.kind;
			if (day.tasks.includes(task)) return "visible";
		}
	return "unknown";
}
