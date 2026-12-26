import * as React from "react";
import type {
	DateField,
	QuickEntryReceipt,
	QuickFilter,
	SectionKind,
	TaskRowModel,
	TextRange,
	taskVisibility,
} from "@tasks-calendar-wrapper/core";
import type { ListChangeClock } from "./clickguard";
import type { UiHost } from "./host";

export const HostContext = React.createContext<UiHost | null>(null);
HostContext.displayName = "HostContext";

/** The app supplies the timeline's host; rendering outside its provider is a wiring error. */
export function useHost(): UiHost {
	const host = React.useContext(HostContext);
	if (host === null) throw new Error("useHost needs a HostContext provider around the timeline");
	return host;
}

/** Per-view filters; counter keeps the raw filter string, with "" for none. */
export interface ViewState {
	readonly counter: string;
	readonly todayFocus: boolean;
	readonly quickFilter?: QuickFilter;
}

/** The counters a timeline can toggle. */
export type CounterId = "todo" | "overdue" | "unplanned";

/** Constant actions shared by a view's controls. */
export interface ViewActions {
	toggleTodayFocus(): void;
	toggleCounter(id: CounterId): void;
}

export const ViewActionsContext = React.createContext<ViewActions>({
	toggleTodayFocus: () => {},
	toggleCounter: () => {},
});
ViewActionsContext.displayName = "ViewActions";

export const RowDayKeyContext = React.createContext("");

export const rowInstanceKey = (dayKey: string, taskId: string): string =>
	`${encodeURIComponent(dayKey)}-${encodeURIComponent(taskId)}`;

export interface RowOverlay {
	readonly dimmed: boolean;
	readonly marker?: string;
	readonly status?: string;
}

export interface RowOverlayStore {
	getSnapshot(id: string): RowOverlay | undefined;
	subscribe(id: string, listener: () => void): () => void;
}

export const RowWriteContext = React.createContext<{
	readonly pendingWrites: RowOverlayStore;
	readonly clock: ListChangeClock;
	readonly prefix: string;
	readonly focusRow: (id: string) => void;
	readonly moveFocus: (id: string, key: string) => void;
	/** A row instance includes its date column; virtual rows cannot be paired with the full list by DOM index. */
	readonly registerRow?: (id: string, element: HTMLElement | null) => void;
}>({
	pendingWrites: { getSnapshot: () => undefined, subscribe: () => () => {} },
	clock: { lastListChangeAt: -Infinity },
	prefix: "tcw-row-",
	focusRow: () => {},
	moveFocus: () => {},
});

export const TaskItemEventHandlersContext = React.createContext({
	handleOpenFile: (filePath: string, position: TextRange, evt?: MouseEvent | KeyboardEvent) => {},
	handleCompleteTask: (model: TaskRowModel, evt: MouseEvent | KeyboardEvent) => {},
	handleTagClick: (tag: string) => {},
	handleModifyTask: undefined as ((model: TaskRowModel, evt: MouseEvent | KeyboardEvent) => void) | undefined,
	handleRowMenu: undefined as ((model: TaskRowModel, evt: MouseEvent) => void) | undefined,
	handleDateBadge: undefined as ((model: TaskRowModel, field: DateField) => void) | undefined,
});

/** A write can succeed before the host indexes its task, or even when note filters exclude it. */
export interface QuickEntryTracking {
	subscribe(listener: () => void): () => void;
	indexState(receipt: QuickEntryReceipt): "waiting" | "indexed" | "ambiguous" | "excluded";
	open(receipt: QuickEntryReceipt, locate: boolean, event: MouseEvent): void;
	readonly slowMs: number;
}

export const QuickEntryLocationContext = React.createContext<{
	visibility(receipt: QuickEntryReceipt): ReturnType<typeof taskVisibility> | undefined;
	reveal(receipt: QuickEntryReceipt, section: SectionKind): void;
} | null>(null);

export const QuickEntryHandlerContext = React.createContext<{
	/** A host that knows the written line can return the receipt in place of true. */
	handleCreateNewTask: (filePath: string, content: string) => Promise<boolean | QuickEntryReceipt>;
	tracking?: QuickEntryTracking;
	handleFilterEnable: (
		startDate: string | undefined,
		enddate: string | undefined,
		priorities: string[],
		tags?: string[],
	) => void;
	quickFilter?: QuickFilter;
	/** Suggests the tags under the tag filter's input; returns what stops it. */
	suggestTags?: (input: HTMLInputElement, tags: () => readonly string[], pick: (tag: string) => void) => () => void;
}>({
	handleCreateNewTask: async (filePath: string, content: string) => false,
	handleFilterEnable: (startDate: string | undefined, enddate: string | undefined, priorities: string[]) => {},
	quickFilter: undefined,
});
