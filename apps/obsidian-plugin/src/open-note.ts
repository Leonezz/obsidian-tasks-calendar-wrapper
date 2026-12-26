import { App, Keymap, MarkdownView, type UserEvent, type WorkspaceLeaf } from "obsidian";
import { copy, type QuickEntryReceipt } from "@tasks-calendar-wrapper/core";
import { normalized } from "../timeline/src/writerchecks";
import { reportNotice } from "../timeline/src/notices";
import { ERROR_NOTICE_MS } from "../timeline/src/writerconstants";

/** Opens a note once, positioning only when a zero-based line has been confirmed. */
export async function openNoteAt(
	app: App,
	path: string,
	line: number | undefined,
	evt?: UserEvent | null,
): Promise<WorkspaceLeaf | null> {
	const file = app.vault.getFileByPath(path);
	if (!file) {
		reportNotice(copy.notices.fileMissing({ path }), ERROR_NOTICE_MS);
		return null;
	}
	const leaf = app.workspace.getLeaf(Keymap.isModEvent(evt));
	await leaf.openFile(file, line === undefined ? { active: true } : { active: true, eState: { line } });
	if (line !== undefined && leaf.view instanceof MarkdownView) leaf.view.editor.setCursor({ line, ch: 0 });
	return leaf;
}

/** The list may be stale by the time the link is clicked. Never position on a moved or ambiguous line. */
export async function openSavedTask(app: App, receipt: QuickEntryReceipt, locate: boolean, evt?: UserEvent) {
	const { path, sourceLine, line, ambiguous } = receipt;
	let confirmed: number | undefined;
	const file = app.vault.getFileByPath(path);
	if (locate && file && !ambiguous) {
		try {
			const editor = app.workspace
				.getLeavesOfType("markdown")
				.map((leaf) => leaf.view)
				.find(
					(view): view is MarkdownView =>
						view instanceof MarkdownView && view.file?.path === path && view.getMode() === "source",
				);
			const content = editor ? editor.editor.getValue() : await app.vault.cachedRead(file);
			const lines = normalized(content).split("\n");
			if (lines.indexOf(sourceLine) === line && lines.lastIndexOf(sourceLine) === line) confirmed = line;
		} catch {
			// A failed verification must not prevent opening the note itself.
		}
	}
	return openNoteAt(app, path, confirmed, evt);
}
