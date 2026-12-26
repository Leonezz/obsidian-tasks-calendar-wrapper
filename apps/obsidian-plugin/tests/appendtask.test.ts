import { test } from "node:test";
import assert from "node:assert/strict";
import type { TFile, TFolder } from "obsidian";

import { appendTaskToNote } from "../timeline/src/appendtask";
import { createStore, type LineTarget, type QuickEntryReceipt } from "@tasks-calendar-wrapper/core";
import { openSavedTask } from "../src/open-note";
import { ConfirmModal } from "../src/confirm-modal";
import { initialTimelineState } from "../src/state/timeline";
import { bridgeActions, type BridgeProps } from "./component-harness";
import type { TaskWriter, WriteResult } from "../timeline/src/taskwriter";
import { ButtonComponent, FakeElement, MarkdownView } from "./stubs/obsidian";
import { deferred, flush, writerHarness } from "./writer-harness";

const task = "- [ ] new";

/** A vault holding the given notes and folders, which records the writes made to it. */
function fakeVault(notes: Record<string, string>, folders: string[] = []) {
	const contents = new Map(Object.entries(notes));
	const writes: string[] = [];
	const vault = {
		getFileByPath: (path: string) => (contents.has(path) ? ({ path } as TFile) : null),
		getFolderByPath: (path: string) => (folders.includes(path) ? ({ path } as TFolder) : null),
		getMarkdownFiles: () => [...contents.keys()].map((path) => ({ path }) as TFile),
		getAllFolders: () => folders.map((path) => ({ path }) as TFolder),
		process: async (file: TFile, fn: (data: string) => string) => {
			writes.push(`process ${file.path}`);
			const data = fn(contents.get(file.path) ?? "");
			contents.set(file.path, data);
			return data;
		},
		create: async (path: string, data: string) => {
			writes.push(`create ${path}`);
			contents.set(path, data);
			return { path } as TFile;
		},
		createFolder: async (path: string) => {
			writes.push(`createFolder ${path}`);
			return { path } as TFolder;
		},
	};
	const writer: Pick<TaskWriter, "insert"> = {
		async insert(path, edit) {
			await vault.process({ path } as TFile, edit);
			return { kind: "written", id: 1, delta: 1, indexed: Promise.resolve() };
		},
	};
	return { vault, writer, contents, writes };
}

const neverAsked = async (): Promise<boolean> => {
	throw new Error("the user should not be asked");
};

test("receipts identify the inserted line and actual note, including new headings, CRLF and new notes", async () => {
	for (const [before, section, line, ambiguous] of [
		["# Inbox\r\n## Tasks\r\n- [ ] older\r\n", "## Tasks", 2, false],
		["# Inbox\nText", "## Tasks", 4, false],
		["- [ ] new\n", "", 1, true],
		["\uFEFF- [ ] new\n", "", 1, true],
		[undefined, "## Tasks", 1, false],
	] as const) {
		const { vault, writer, contents } = fakeVault(before === undefined ? {} : { "Notes/Inbox.md": before }, [
			"Notes",
		]);
		const saved: QuickEntryReceipt[] = [];
		const path = before === undefined ? "notes/Inbox.md" : "notes/inbox.md";
		assert.ok(
			await appendTaskToNote(
				vault,
				writer,
				path,
				section,
				task,
				async () => true,
				(r) => saved.push(r),
			),
		);
		assert.deepEqual(saved, [{ path: "Notes/Inbox.md", sourceLine: task, line, ambiguous }]);
		assert.equal(contents.get(saved[0].path)?.split(/\r?\n/u)[line], task);
	}
});

test("a refused insert or declined note never publishes a receipt", async (t) => {
	const { vault } = fakeVault({ "Inbox.md": "" });
	const onSaved = t.mock.fn();
	const writer: Pick<TaskWriter, "insert"> = {
		async insert(_path, edit) {
			edit("## Tasks");
			return { kind: "cancelled" };
		},
	};
	assert.equal(await appendTaskToNote(vault, writer, "Inbox.md", "", task, neverAsked, onSaved), false);
	assert.equal(await appendTaskToNote(vault, writer, "Else.md", "", task, async () => false, onSaved), false);
	assert.equal(onSaved.mock.callCount(), 0);
});

test("opening a saved task rechecks the live editor and never guesses a changed or duplicate row", async (t) => {
	const receipt = { path: "Inbox.md", line: 1, sourceLine: task, ambiguous: false };
	const file = { path: receipt.path };
	const view = new MarkdownView();
	view.file = file;
	const cursor = t.mock.fn();
	const read = t.mock.fn(async () => "\uFEFF# Inbox\r\n- [ ] new\r\n");
	const opened = t.mock.fn(async (_file: unknown, _options: unknown) => {});
	let editor: string | undefined;
	view.editor = { getValue: () => editor!, setCursor: cursor };
	view.getMode = () => "source";
	const app = {
		vault: { getFileByPath: () => file, cachedRead: read },
		workspace: {
			getLeavesOfType: () => (editor === undefined ? [] : [{ view }]),
			getLeaf: () => ({ openFile: opened, view }),
		},
	};
	await openSavedTask(app as never, receipt, true);
	assert.deepEqual(opened.mock.calls[0].arguments, [file, { active: true, eState: { line: 1 } }]);
	assert.deepEqual(cursor.mock.calls[0].arguments, [{ line: 1, ch: 0 }]);
	for (editor of ["- [ ] new\n- [ ] new", "# Inbox\n- [ ] other\n- [ ] new", "# Inbox\n- [x] new"]) {
		await openSavedTask(app as never, receipt, true);
		assert.deepEqual(opened.mock.calls.at(-1)?.arguments, [file, { active: true }]);
	}
	assert.equal(read.mock.callCount(), 1, "the editor supersedes disk text");
	assert.equal(cursor.mock.callCount(), 1);
});

// Vault.process reads and writes in one step, so an edit made in between is not lost

test("an existing note gets the task under its section through Vault.process", async () => {
	const { vault, writer, contents, writes } = fakeVault({ "Inbox.md": "# Inbox\n## Tasks\n- [ ] older\n" });
	assert.equal(await appendTaskToNote(vault, writer, "Inbox.md", "## Tasks", task, neverAsked), true);
	assert.deepEqual(writes, ["process Inbox.md"]);
	assert.equal(contents.get("Inbox.md"), "# Inbox\n## Tasks\n- [ ] new\n- [ ] older\n");
});

test("a missing note is created only after the user agrees, and the question names it", async () => {
	const { vault, writer, writes } = fakeVault({});
	const asked: string[] = [];
	const declined = await appendTaskToNote(vault, writer, "Inbox.md", "## Tasks", task, async (path) => {
		asked.push(path);
		return false;
	});
	assert.equal(declined, false);
	assert.deepEqual(asked, ["Inbox.md"]);
	assert.deepEqual(writes, []);
});

test("a new note gets the section and the task, and its missing folder is created first", async () => {
	const { vault, writer, contents, writes } = fakeVault({});
	assert.equal(await appendTaskToNote(vault, writer, "01 Tasks/Inbox.md", "## Tasks", task, async () => true), true);
	assert.deepEqual(writes, ["createFolder 01 Tasks", "create 01 Tasks/Inbox.md"]);
	assert.equal(contents.get("01 Tasks/Inbox.md"), "## Tasks\n- [ ] new\n");
});

test("a new note in an existing folder, or at the top of the vault, creates no folder", async () => {
	const inFolder = fakeVault({}, ["01 Tasks"]);
	await appendTaskToNote(inFolder.vault, inFolder.writer, "01 Tasks/Inbox.md", "## Tasks", task, async () => true);
	assert.deepEqual(inFolder.writes, ["create 01 Tasks/Inbox.md"]);

	const atTop = fakeVault({});
	await appendTaskToNote(atTop.vault, atTop.writer, "Inbox.md", "## Tasks", task, async () => true);
	assert.deepEqual(atTop.writes, ["create Inbox.md"]);
});

// On macOS and Windows a path that differs only in letter case names the same file, so creating it again fails

test("a note whose path differs only in letter case gets the task instead of a failing new note", async () => {
	const { vault, writer, contents, writes } = fakeVault({ "Inbox.md": "## Tasks\n" });
	assert.equal(await appendTaskToNote(vault, writer, "inbox.md", "## Tasks", task, neverAsked), true);
	assert.deepEqual(writes, ["process Inbox.md"]);
	assert.equal(contents.get("Inbox.md"), "## Tasks\n- [ ] new\n");
});

test("a new note goes into the folder that exists under another letter case, instead of creating that folder", async () => {
	const { vault, writer, writes } = fakeVault({}, ["Daily"]);
	await appendTaskToNote(vault, writer, "daily/2026-10-17.md", "## Tasks", task, async () => true);
	assert.deepEqual(writes, ["create Daily/2026-10-17.md"]);
});

test("quick entry into a GBK note refused, bytes unchanged, input text kept", async (t) => {
	const bytes = new Uint8Array([...new TextEncoder().encode("## Tasks\n- [ ] "), 0xd6, 0xd0]);
	const harness = writerHarness({ "Inbox.md": bytes });
	const writer = harness.create();
	t.after(() => writer.dispose());
	const vault = { ...fakeVault({}).vault, ...harness.app.vault };
	assert.equal(await appendTaskToNote(vault, writer, "Inbox.md", "## Tasks", task, neverAsked), false);
	assert.deepEqual(harness.bytes.get("Inbox.md"), bytes);
	assert.deepEqual(harness.writes, []);
	assert.deepEqual(harness.processCalls, ["Inbox.md"]);
	assert.deepEqual(harness.binaryCalls, ["Inbox.md"]);
	assert.deepEqual(harness.dirty, []);
	assert.equal(harness.holds.get("Inbox.md"), 0);
	assert.deepEqual(harness.notices, [
		"Inbox is not saved as UTF-8. Nothing was written: writing would replace its unreadable characters (shown as �) for good. Convert the note to UTF-8 to edit its tasks from the timeline.",
	]);
});

test("quick entry goes through the writer's queue after a running write of the same note", async (t) => {
	const harness = writerHarness({ "Inbox.md": "## Tasks\n- [ ] older\n" });
	const writer = harness.create();
	t.after(() => writer.dispose());
	const waiting = deferred();
	harness.onProcess(() => waiting.promise);
	const first = writer.write(() => harness.target(1, "Inbox.md"), { kind: "toggle" });
	await flush();
	assert.deepEqual(harness.processCalls, ["Inbox.md"]);
	const vault = { ...fakeVault({}).vault, ...harness.app.vault };
	const added = appendTaskToNote(vault, writer, "Inbox.md", "## Tasks", task, neverAsked);
	await flush();
	assert.deepEqual(harness.processCalls, ["Inbox.md"]);
	waiting.resolve();
	assert.equal((await first).kind, "written");
	assert.equal(await added, true);
	assert.equal(harness.text("Inbox.md"), "## Tasks\n- [ ] new\n- [x] older ✅ 2026-10-31\n");
	assert.deepEqual(harness.processCalls, ["Inbox.md", "Inbox.md"]);
});

test("quick entry inserted before a rename is reported added", async (t) => {
	const harness = writerHarness({ "a.md": "## Tasks\n" });
	const writer = harness.create();
	t.after(() => writer.dispose());
	harness.afterProcess(() => harness.rename("a.md", "b.md"));
	const vault = { ...fakeVault({}).vault, ...harness.app.vault };
	assert.equal(await appendTaskToNote(vault, writer, "a.md", "## Tasks", task, neverAsked), true);
	assert.equal(harness.text("b.md"), "## Tasks\n- [ ] new\n");
	assert.deepEqual(harness.refusals, []);
	assert.equal(harness.holds.get("a.md"), 0);
});

test("quick entry into a missing note still asks Create note and creates it outside the writer", async (t) => {
	const { vault, contents, writes } = fakeVault({});
	const writer: Pick<TaskWriter, "insert" | "write" | "editInTasksDialog" | "refuseIfNotReread"> = {
		write: async () => {
			throw new Error("a new note must not use the writer");
		},
		insert: async () => {
			throw new Error("a new note must not use the writer");
		},
		editInTasksDialog: async () => {
			throw new Error("a new note must not use the writer");
		},
		refuseIfNotReread: () => {
			throw new Error("a new note must not use the writer");
		},
	};
	let asked = false;
	t.mock.method(ConfirmModal.prototype, "ask", function (this: ConfirmModal) {
		asked = true;
		this.open();
		assert.equal((this.titleEl as unknown as FakeElement).text, "Create note");
		assert.equal((this.contentEl as unknown as FakeElement).text, "The note Inbox.md does not exist. Create it?");
		assert.deepEqual(writes, []);
		const buttons = (this.contentEl as unknown as FakeElement).children
			.flatMap((child) => (child instanceof FakeElement ? child.children : []))
			.filter((child): child is ButtonComponent => child instanceof ButtonComponent);
		assert.deepEqual(
			buttons.map((button) => button.buttonText),
			["Cancel", "Create"],
		);
		this.close();
		return Promise.resolve(true);
	});
	const props = {
		plugin: { app: { vault } } as never,
		store: createStore(initialTimelineState()),
		writer,
	} satisfies BridgeProps;
	const bridge = bridgeActions(props, { mount: false });
	bridge.onUpdateTasks = () => {};
	assert.equal(await bridge.handleCreateNewTask("Inbox.md", "new"), true);
	assert.equal(asked, true);
	assert.deepEqual(writes, ["create Inbox.md"]);
	assert.equal(contents.get("Inbox.md"), "## Tasks\n- [ ] new\n");
});

test("quick entry failure shows Could not write to {note}: {reason}", async (t) => {
	const harness = writerHarness({ "Inbox.md": "## Tasks\n" });
	const writer = harness.create();
	t.after(() => writer.dispose());
	harness.onProcess(() => {
		throw new Error("disk full");
	});
	const vault = { ...fakeVault({}).vault, ...harness.app.vault };
	assert.equal(await appendTaskToNote(vault, writer, "Inbox.md", "## Tasks", task, neverAsked), false);
	assert.deepEqual(harness.notices, ["Could not write to Inbox: disk full"]);
	assert.deepEqual(harness.writes, []);
});

test("written quick entry notifies indexed reload once, after its write result", async (t) => {
	const harness = writerHarness({ "Inbox.md": "## Tasks\n" });
	const writer = harness.create();
	t.after(() => writer.dispose());
	const insert = t.mock.fn(writer.insert);
	const order: string[] = [];
	const onWriteResult = t.mock.fn((_target: LineTarget, _result: WriteResult) => {
		order.push("result");
	});
	const onQuickEntryWritten = t.mock.fn((_path: string, _indexed: Promise<void>) => {
		order.push("quick entry");
	});
	const props = {
		plugin: { app: { vault: { ...fakeVault({}).vault, ...harness.app.vault } } } as never,
		store: createStore(initialTimelineState()),
		writer: { ...writer, insert },
		onWriteResult,
		onQuickEntryWritten,
	} satisfies BridgeProps;
	const bridge = bridgeActions(props, { mount: false });
	bridge.onUpdateTasks = () => {};
	assert.equal(await bridge.handleCreateNewTask("inbox.md", "new"), true);
	assert.equal(insert.mock.callCount(), 1);
	assert.equal(insert.mock.calls[0].arguments[0], "Inbox.md");
	const result = await insert.mock.calls[0].result;
	assert.ok(result?.kind === "written");
	assert.equal(onWriteResult.mock.callCount(), 1);
	assert.equal(onQuickEntryWritten.mock.callCount(), 1);
	assert.equal(onQuickEntryWritten.mock.calls[0].arguments[0], "Inbox.md");
	assert.equal(onQuickEntryWritten.mock.calls[0].arguments[1], result.indexed);
	assert.deepEqual(order, ["result", "quick entry"]);
});

for (const result of [
	{ kind: "refused", reason: "not-utf8", message: "not UTF-8" },
	{ kind: "failed", unknownOutcome: false, error: new Error("disk full") },
	{ kind: "unchanged" },
] satisfies readonly WriteResult[]) {
	test(`${result.kind} quick entry does not notify indexed reload`, async (t) => {
		const harness = writerHarness({ "Inbox.md": "## Tasks\n" });
		const writer = harness.create();
		t.after(() => writer.dispose());
		const insert = t.mock.fn(async () => result);
		const onQuickEntryWritten = t.mock.fn();
		const onWriteResult = t.mock.fn((_target: LineTarget, _result: WriteResult) => {});
		const props = {
			plugin: { app: { vault: { ...fakeVault({}).vault, ...harness.app.vault } } } as never,
			store: createStore(initialTimelineState()),
			writer: { ...writer, insert },
			onWriteResult,
			onQuickEntryWritten,
		} satisfies BridgeProps;
		const bridge = bridgeActions(props, { mount: false });
		assert.equal(await bridge.handleCreateNewTask("Inbox.md", "new"), false);
		assert.equal(onWriteResult.mock.callCount(), 1);
		assert.equal(onWriteResult.mock.calls[0].arguments[1], result);
		assert.equal(onQuickEntryWritten.mock.callCount(), 0);
	});
}

for (const accepted of [false, true]) {
	test(`${accepted ? "created note" : "declined creation"} does not notify indexed reload`, async (t) => {
		const { vault, writes } = fakeVault({});
		const harness = writerHarness({});
		const writer = harness.create();
		t.after(() => writer.dispose());
		const insert = t.mock.fn(writer.insert);
		const ask = t.mock.method(ConfirmModal.prototype, "ask", async () => accepted);
		const onQuickEntryWritten = t.mock.fn();
		const onWriteResult = t.mock.fn((_target: LineTarget, _result: WriteResult) => {});
		const props = {
			plugin: { app: { vault } } as never,
			store: createStore(initialTimelineState()),
			writer: { ...writer, insert },
			onWriteResult,
			onQuickEntryWritten,
		} satisfies BridgeProps;
		const bridge = bridgeActions(props, { mount: false });
		bridge.onUpdateTasks = () => {};
		assert.equal(await bridge.handleCreateNewTask("Inbox.md", "new"), accepted);
		assert.equal(ask.mock.callCount(), 1);
		assert.equal(insert.mock.callCount(), 0);
		assert.equal(onWriteResult.mock.callCount(), 0);
		assert.equal(onQuickEntryWritten.mock.callCount(), 0);
		assert.deepEqual(writes, accepted ? ["create Inbox.md"] : []);
	});
}
