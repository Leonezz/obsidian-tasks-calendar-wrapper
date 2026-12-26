/**
 * What the timeline in fixtures/golden-vault shows, taken in a real Obsidian, to check that a change looks the same.
 * The sets: Obsidian's default theme in light and dark, plus Blue Topaz light and dark with --themes=all.
 * The states: each entry position (top, today, bottom), "Focus on today"
 * off and on, and no active counter or the Todo, Overdue or Unplanned counter with the Filter or the Focus behaviour.
 * Two records per state, in fixtures/screenshots:
 * - visible/<state>.txt, for every light state: one line per year, date, counter and task that is displayed, in order,
 *   with the task's status, whether the Focus behaviour highlights it, and its text. Exact, small and diffable, and the
 *   same whether a hidden task is left out of the DOM or hidden with CSS.
 * - <state>.png, a screenshot of the whole timeline: 84 states by default, or 168 with --themes=all, all in this folder.
 *
 * `pnpm screenshots` builds the plugin, takes both and compares them with fixtures/screenshots, the screenshots pixel by
 * pixel, writes what it took and a diff image of each screenshot that differs to a folder it names, and fails if anything
 * differs. `pnpm screenshots --update` writes to fixtures/screenshots instead what no longer matches it, and keeps the
 * rest, so re-recording changes no file that only differs by rendering noise or colour drift, see screenshotVerdict in png.mjs. `--only=<text>` takes only the states whose
 * name contains the text, e.g. `--only=dark-today`, and cannot be combined with --update.
 * `--styles` compares computed-style fingerprints only; `--styles --update` records them in styles/<theme>/<state>.json.
 * Blue Topaz fingerprints go in styles/blue-topaz-{light,dark}/; PNGs stay flat alongside the default-theme PNGs.
 * `--themes=default` is the default for every mode. `--pin-theme`, on its own, records the installed community theme's
 * version and CSS SHA-256 in screenshots.json; install it by hand first. Every --themes=all run checks that pin.
 * `--ab <ref>` compares visible text, PNGs and styles of that build and this checkout in one session; --candidate <ref>
 * builds another candidate, --report <file> saves the Markdown report, and --any-base allows a different merge base.
 * Both modes also fingerprint a dimmed row in each theme, without taking its visible text or PNG.
 * `--expanded-filter --review=<dir>` collects one applied High + None, Jan 10–20 state per selected theme into a
 * separate review directory, including controls, applied state and ordered row identities. After image approval,
 * `node scripts/screenshots.mjs --expanded-filter --record=<dir>` records those exact bytes offline; leave out
 * review/record to compare the dedicated expanded-filter baselines. This opt-in mode never extends the ordinary plan.
 * `--force-windowing --only=light-` exercises the windowed path in the 42 light golden states, comparing existing
 * baselines without recording any. `--windowing-parity [--report <json>]` instead compares only viewport-intersecting
 * rows at top/today/bottom in both generated benchmark vaults, with windowing disabled and enabled in the same build.
 *
 * Pixels and colours depend on the machine, the Obsidian version, the golden vault's appearance settings (accent colour,
 * font size and fonts, community theme, CSS snippets, ribbon, zoom), the font the timeline ends up with, and the display
 * the window is on, whose colour space Chrome converts screenshots into. fixtures/screenshots/screenshots.json records
 * all of them, and the script warns, naming each one, when this run's differ; compare on the same setup.
 *
 * Needs Obsidian running with the vault named golden-vault open, as for `pnpm capture:golden`. The script only talks to
 * that vault, after checking its notes are exactly fixtures/golden-vault. It installs the build into the vault, turns
 * community plugins on, pins today to 2026-01-15, sizes the window's page through the DevTools protocol, switches the
 * theme and the layout, and puts all of that back at the end. Each group selects and verifies the loaded community
 * theme, including an empty stylesheet for the default theme. appearance.json is restored byte for byte.
 */
import { execFileSync } from "child_process";
import { createHash } from "crypto";
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "fs";
import os from "os";
import path from "path";
import { abMergeBase, checkAbBase } from "./bench-ab.mjs";
import { buildAt, localBuild } from "./bench-builds.mjs";
import { otherBenchProcesses } from "./bench-host.mjs";
import { benchVaultName, benchVaultNotes } from "./bench-notes.mjs";
import {
	buildInfo,
	fixtureCli,
	fixtureVaultPath,
	fixtureWindow,
	installPlugin,
	machineInfo,
	manifest,
	notesOf,
	quietSettings,
	releaseBuild,
	repoRoot,
	runAndUndo,
	runScript,
	ScriptError,
	TIMELINE_VIEW,
} from "./fixture-app.mjs";
import { comparePngs, cropPng, decodePng, encodePng, screenshotVerdict } from "./png.mjs";
import { abExitCode, abReport, compareArms, firstDifference, parseScreenshotArgs } from "./screenshots-ab.mjs";
import { runExpandedFilter } from "./screenshots-expanded-filter.mjs";
import {
	collectViewportRows,
	compareOpeningScroll,
	compareViewportRows,
	windowingPage,
	WINDOWING_POSITIONS,
	WINDOWING_VIEWPORT,
} from "./screenshots-windowing.mjs";
import {
	collectTouchTargets,
	formatTouchTargetReport,
	MOBILE_WIDTH,
	mobilePlan,
	TOUCH_TARGETS,
	touchTargetProblems,
} from "./screenshots-mobile.mjs";
import {
	collectStyles,
	ROOT_CUSTOM_PROPERTIES,
	serializeStyles,
	STYLE_PROBES,
	STYLE_PROPERTIES,
	stylesBaselineProblems,
	stylesFile,
} from "./screenshots-styles.mjs";
import {
	checkInstalledTheme,
	comparedBaselineNames,
	COUNTERS,
	plan,
	missingPngBaseline,
	readAppearanceBackup,
	readInstalledTheme,
	resetCssTheme,
	restoreAppearanceFile,
	saveAppearanceBackup,
	selectCssTheme,
	statesToRemove,
	styleUpdateCommand,
	themeNames,
	THEMES,
	updatedManifest,
	updatedStylesManifest,
	warnAboutSetup,
	withThemePin,
} from "./screenshots-themes.mjs";

const VAULT_NAME = "golden-vault";
const baselineDir = path.join(repoRoot, "fixtures", "screenshots");
const manifestFile = path.join(baselineDir, "screenshots.json");
const stylesDir = path.join(baselineDir, "styles");
const stylesManifestFile = path.join(stylesDir, "styles.json");
const VISIBLE = "visible";
/** The page size the screenshots are taken at; the height grows to fit the whole timeline. */
const VIEWPORT_WIDTH = 600;
const MIN_HEIGHT = 600;
const MAX_HEIGHT = 16_000;
/**
 * Up to phase 4 step 1, the options push 200 ms after loading (#203) rendered the timeline again. The timeline is
 * left this long after opening, and then until it is quiet, before the first screenshot.
 */
const SETTLE_AFTER_LOAD_MS = 1_500;

const TODAY_FOCUS = "Focus on today";

/**
 * Runs in Obsidian: everything the screenshots do in the window. Each action ends when the timeline's DOM has not
 * changed for a while, so rows that render their markdown later are in the picture.
 */
async function timeline({ action, viewType, pluginId, label, theme, settleMs, windowMinRows }) {
	// A window behind others may draw no frames, so waiting for one is cut short.
	const frame = () =>
		Promise.race([
			new Promise((resolve) => requestAnimationFrame(() => resolve())),
			new Promise((resolve) => setTimeout(resolve, 500)),
		]);
	const content = () => document.querySelector(`.workspace-leaf-content[data-type="${viewType}"] > .view-content`);
	async function quiet(ms, timeoutMs = 15_000) {
		const target = content();
		if (!target) throw new Error("the timeline view is not open");
		let last = performance.now();
		const observer = new MutationObserver(() => {
			last = performance.now();
		});
		observer.observe(target, { subtree: true, childList: true, characterData: true, attributes: true });
		const start = performance.now();
		while (performance.now() - last < ms) {
			if (performance.now() - start > timeoutMs) {
				observer.disconnect();
				throw new Error(`the timeline kept changing for ${timeoutMs / 1000} s`);
			}
			await new Promise((resolve) => setTimeout(resolve, 50));
		}
		observer.disconnect();
		await document.fonts.ready;
		await frame();
		await frame();
	}
	function measure() {
		const target = content();
		const rect = target.getBoundingClientRect();
		return {
			x: rect.left,
			y: rect.top,
			width: rect.width,
			height: rect.height,
			scrollHeight: target.scrollHeight,
			clientHeight: target.clientHeight,
			below: innerHeight - rect.bottom,
			viewport: { width: innerWidth, height: innerHeight, devicePixelRatio },
		};
	}
	function forcedWindowingInfo() {
		const root = content()?.querySelector(".taskido");
		const info = app.workspace.getLeavesOfType(viewType)[0]?.view.getWindowingInfo?.();
		const active = root?.classList.contains("tcw-windowed") ?? false;
		if (!info || !Number.isInteger(info.rowCount) || info.rowCount < 0 || typeof info.windowed !== "boolean")
			throw new Error("the forced golden has no committed getWindowingInfo() row count");
		if (info.windowed !== active || (info.rowCount > 0 && !active))
			throw new Error(
				`the forced golden is not using the expected windowed path: ${JSON.stringify({ ...info, classActive: active })}`,
			);
		return info;
	}
	switch (action) {
		case "open": {
			// The plugin is loaded again, so the timeline starts without a counter or "Focus on today".
			app.workspace.detachLeavesOfType(viewType);
			if (app.plugins.plugins[pluginId]) await app.plugins.disablePlugin(pluginId);
			if (!(await app.plugins.enablePlugin(pluginId)))
				throw new Error(`Obsidian could not load the plugin ${pluginId}`);
			if (windowMinRows === 0) {
				const plugin = app.plugins.plugins[pluginId];
				if (!plugin?.debug || typeof plugin.debug !== "object")
					throw new Error("this build has no windowing debug override for --force-windowing");
				plugin.debug.windowMinRows = 0;
			}
			const others = [];
			app.workspace.iterateRootLeaves((leaf) => others.push(leaf));
			let leaf;
			try {
				leaf = app.workspace.getLeaf("tab");
			} catch (error) {
				if (error?.message !== "No tab group found.") throw error;
				leaf = app.workspace.createLeafInParent(app.workspace.rootSplit, 0);
			}
			await leaf.setViewState({ type: viewType, active: true });
			// An empty tab can be reused for the timeline, so only the other leaves go.
			others.filter((other) => other !== leaf).forEach((other) => other.detach());
			app.workspace.leftSplit.collapse();
			app.workspace.rightSplit.collapse();
			if (!document.getElementById("tcw-screenshots")) {
				// The status bar floats over the bottom of the view. The page grows until nothing scrolls, so a scroll bar
				// would only take room, and whether it does depends on the system: macOS reserves room for one only
				// when it shows scroll bars always, e.g. with a mouse connected.
				document.head.createEl("style", {
					attr: { id: "tcw-screenshots" },
					text: `.status-bar { display: none !important; } .workspace-leaf-content[data-type="${viewType}"] > .view-content { scrollbar-width: none !important; }`,
				});
			}
			await new Promise((resolve) => setTimeout(resolve, settleMs));
			await quiet(500);
			if (windowMinRows === 0) forcedWindowingInfo();
			return measure();
		}
		case "click": {
			const target = content()?.querySelector(`[aria-label="${label}"]`);
			if (!target) throw new Error(`the timeline has nothing labelled "${label}"`);
			// Every click changes the timeline's state, so one that changes nothing in the DOM did not land.
			let changed = false;
			const observer = new MutationObserver(() => {
				changed = true;
			});
			observer.observe(content(), { subtree: true, childList: true, characterData: true, attributes: true });
			target.click();
			const start = performance.now();
			while (!changed && performance.now() - start < 2_000)
				await new Promise((resolve) => setTimeout(resolve, 20));
			observer.disconnect();
			if (!changed) throw new Error(`clicking "${label}" changed nothing in the timeline within 2 s`);
			document.activeElement?.blur();
			await quiet(300);
			return measure();
		}
		case "theme": {
			app.changeTheme(theme);
			// changeTheme turns CSS transitions off for 200 ms.
			await new Promise((resolve) => setTimeout(resolve, 300));
			await quiet(300);
			return measure();
		}
		case "dim": {
			const view = app.workspace.getLeavesOfType(viewType)[0]?.view;
			if (typeof view?.onWrite !== "function")
				throw new Error(
					"this build's timeline view has no onWrite(event), which the row-dimmed states call to dim a row; update the hook in scripts/screenshots.mjs",
				);
			const file = app.vault.getAbstractFileByPath("Inbox.md");
			if (!file) throw new Error("the vault has no Inbox.md for the row-dimmed state");
			// Task line numbers are zero-based, as in pendingMarkupEvent.
			const sourceLine = (await app.vault.cachedRead(file)).split(/\r?\n/)[3];
			if (!sourceLine?.includes("[ ]"))
				throw new Error('Inbox.md line 3 (zero-based) does not contain "[ ]" for the row-dimmed state');
			view.onWrite({
				id: 1,
				kind: "pending",
				action: "toggle",
				path: "Inbox.md",
				line: 3,
				sourceLine,
				lines: [sourceLine.replace("[ ]", "[x]")],
			});
			const start = performance.now();
			while (!content()?.querySelector('.task[aria-busy="true"]')) {
				if (performance.now() - start >= 2_000)
					throw new Error('the timeline has no .task[aria-busy="true"] within 2 s of onWrite(event)');
				await new Promise((resolve) => setTimeout(resolve, 50));
			}
			await quiet(300);
			return true;
		}
		case "settle": {
			document.activeElement?.blur();
			await quiet(300);
			const start = performance.now();
			for (;;) {
				const animations = document.getAnimations().filter((animation) => {
					const target = animation.effect?.target;
					return target && content().contains(target);
				});
				if (!animations.length) return true;
				if (performance.now() - start >= 5_000) {
					const names = animations.map(
						(animation) =>
							`${animation.animationName || animation.transitionProperty || animation.constructor.name} on ${animation.effect.target.getAttribute("class") ?? "(no class)"}`,
					);
					throw new Error(`the timeline still has animations after 5 s: ${names.join(", ")}`);
				}
				await new Promise((resolve) => setTimeout(resolve, 50));
			}
		}
		case "measure":
			await quiet(300);
			return measure();
		case "visible": {
			// What is displayed, as one line per element, whether the rest is hidden with CSS or not rendered.
			const root = content()?.querySelector(".taskido");
			if (!root) throw new Error("the timeline has no .taskido element");
			await quiet(300);
			if (windowMinRows === 0) forcedWindowingInfo();
			const text = (element) => (element?.innerText ?? "").replace(/\s+/g, " ").trim();
			const lines = [];
			for (const element of root.querySelectorAll(
				".year, .todayHeader, .counter, .quickEntryPanel, .dateLine, .task",
			)) {
				if (!element.checkVisibility({ checkVisibilityCSS: true })) continue;
				if (!element.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true }))
					throw new Error(`the visible timeline contains an auto-skipped element: ${element.className}`);
				const style = getComputedStyle(element);
				if (element.matches(".year")) lines.push(`year ${text(element)}`);
				else if (element.matches(".todayHeader"))
					lines.push(`today header "${text(element)}", color ${style.color}`);
				else if (element.matches(".counter"))
					lines.push(`counter ${text(element)}, color ${style.color}, background ${style.backgroundColor}`);
				else if (element.matches(".quickEntryPanel")) lines.push("quick entry");
				else if (element.matches(".tcw-section")) lines.push(`section ${text(element)}`);
				else if (element.matches(".dateLine")) lines.push(`date ${text(element)}`);
				else {
					const status = [...element.classList].filter((name) => name !== "task").join(" ");
					const highlighted = style.backgroundColor === "rgba(0, 0, 0, 0)" ? "" : " highlighted";
					const badges = [...(element.querySelector(".info")?.children ?? [])]
						.map(text)
						.filter(Boolean)
						.join(" · ");
					lines.push(
						`  task ${status}${highlighted}: ${text(element.querySelector(".content"))} | ${badges}`,
					);
				}
			}
			return lines;
		}
		case "windowing-info":
			return forcedWindowingInfo();
		case "appearance": {
			const root = content()?.querySelector(".taskido");
			if (!root) throw new Error("the timeline has no .taskido element");
			const settings = [
				"accentColor",
				"baseFontSize",
				"interfaceFontFamily",
				"textFontFamily",
				"monospaceFontFamily",
				"cssTheme",
				"enabledCssSnippets",
				"showRibbon",
			];
			const display = require("@electron/remote").screen.getDisplayMatching(electronWindow.getBounds());
			return {
				...Object.fromEntries(settings.map((key) => [key, app.vault.getConfig(key) ?? null])),
				zoom: require("electron").webFrame.getZoomFactor(),
				timelineFont: getComputedStyle(root).fontFamily,
				display: {
					name: display.label,
					internal: display.internal,
					colorSpace: display.colorSpace,
					scaleFactor: display.scaleFactor,
				},
			};
		}
		case "cleanup":
			document.getElementById("tcw-screenshots")?.remove();
			return true;
		default:
			throw new Error(`unknown action ${action}`);
	}
}

/** Moves the mouse off the page, so no task is drawn hovered. */
function unhover(cli) {
	cli.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: -50, y: -50 });
}

function setViewport(cli, height) {
	cli.cdp("Emulation.setDeviceMetricsOverride", {
		width: VIEWPORT_WIDTH,
		height,
		deviceScaleFactor: 1,
		mobile: false,
	});
	return cli.evaluate(timeline, { action: "measure", viewType: TIMELINE_VIEW });
}

/**
 * Captures the whole timeline: starting from a short page, which the timeline overflows, the page grows until the
 * timeline is not scrolled. Starting short every time makes the size depend only on the timeline.
 */
function capture(cli, viewport = setViewport, beforeScreenshot = () => {}) {
	let box = viewport(cli, MIN_HEIGHT);
	for (let attempt = 0; box.scrollHeight > box.clientHeight; attempt++) {
		if (attempt === 3) throw new ScriptError(`the timeline does not fit the page: ${JSON.stringify(box)}`);
		const height = Math.ceil(box.y + box.scrollHeight + box.below);
		if (height > MAX_HEIGHT)
			throw new ScriptError(
				`the timeline is ${box.scrollHeight} px high, more than the ${MAX_HEIGHT} px a screenshot can take.`,
			);
		box = viewport(cli, height);
	}
	// Once, right after a change of the page size, the timeline measured 0 px wide; it is measured again then.
	for (let attempt = 0; !(box.width >= 1 && box.height >= 1); attempt++) {
		if (attempt === 3)
			throw new ScriptError(`the timeline has no size to take a screenshot of: ${JSON.stringify(box)}`);
		box = cli.evaluate(timeline, { action: "measure", viewType: TIMELINE_VIEW });
	}
	const clip = {
		x: Math.round(box.x),
		y: Math.round(box.y),
		width: Math.round(box.width),
		height: Math.round(box.height),
		scale: 1,
	};
	const dimensions = box.viewport;
	if (
		!dimensions ||
		!Number.isInteger(dimensions.width) ||
		!Number.isInteger(dimensions.height) ||
		dimensions.width <= 0 ||
		dimensions.height <= 0 ||
		dimensions.devicePixelRatio !== 1
	)
		throw new ScriptError(
			`the screenshot needs a positive integer CSS viewport at DPR 1: ${JSON.stringify(dimensions)}`,
		);
	beforeScreenshot();
	// Capture the surface once, then crop pixels: CDP's clip can rasterise fractional SVG strokes differently.
	const { data } = cli.cdp("Page.captureScreenshot", {
		format: "png",
		fromSurface: true,
		captureBeyondViewport: false,
	});
	if (!data) throw new ScriptError("Page.captureScreenshot returned no image.");
	return cropPng(Buffer.from(data, "base64"), clip, { width: dimensions.width, height: dimensions.height });
}

/** Takes every state's records into `outDir` and returns what the manifest records about them. */
function takeScreenshots(
	cli,
	plugin,
	outDir,
	only,
	mode,
	themes,
	pins,
	buildLabel = "this checkout",
	forceWindowing = false,
) {
	const shots = {};
	if (mode !== "styles") mkdirSync(path.join(outDir, VISIBLE), { recursive: true });
	for (const group of plan(only, mode, themes)) {
		plugin.writeSettings(quietSettings(group.settings));
		cli.cdp("Emulation.setDeviceMetricsOverride", {
			width: VIEWPORT_WIDTH,
			height: MIN_HEIGHT,
			deviceScaleFactor: 1,
			mobile: false,
		});
		const { cssTheme } = THEMES[group.shots[0].theme];
		cli.evaluate(selectCssTheme, { cssTheme, sha256: pins[cssTheme]?.themeCssSha256 });
		cli.evaluate(timeline, {
			action: "open",
			viewType: TIMELINE_VIEW,
			pluginId: manifest.id,
			settleMs: SETTLE_AFTER_LOAD_MS,
			...(forceWindowing ? { windowMinRows: 0 } : {}),
		});
		const state = { theme: null, todayFocus: false, counter: "none" };
		for (const shot of group.shots) {
			if (state.theme !== shot.theme) {
				const { base, cssTheme } = THEMES[shot.theme];
				if (state.theme !== null)
					cli.evaluate(selectCssTheme, { cssTheme, sha256: pins[cssTheme]?.themeCssSha256 });
				cli.evaluate(timeline, { action: "theme", viewType: TIMELINE_VIEW, theme: base });
				if (state.theme !== null && THEMES[state.theme].cssTheme !== cssTheme)
					cli.evaluate(timeline, { action: "settle", viewType: TIMELINE_VIEW });
				state.theme = shot.theme;
			}
			if (shot.styles && shot.dimmed) {
				try {
					cli.evaluate(timeline, { action: "dim", viewType: TIMELINE_VIEW });
				} catch (error) {
					throw new ScriptError(`${buildLabel}: ${error.message}`);
				}
			}
			if (state.todayFocus !== shot.todayFocus) {
				cli.evaluate(timeline, { action: "click", viewType: TIMELINE_VIEW, label: TODAY_FOCUS });
				state.todayFocus = shot.todayFocus;
			}
			if (state.counter !== shot.counter) {
				// Clicking the active counter turns it off; clicking another one switches to it.
				const label = COUNTERS[shot.counter === "none" ? state.counter : shot.counter];
				cli.evaluate(timeline, { action: "click", viewType: TIMELINE_VIEW, label });
				state.counter = shot.counter;
			}
			unhover(cli);
			const { name, png: takePng, visible: takeVisible, styles: takeStyles, ...states } = shot;
			const record = { ...states, png: null, visibleLines: null };
			if (mode !== "screenshots") record.styles = takeStyles;
			// Force mode keeps its full capture before V; ordinary V runs in capture's full-height hook.
			const forcedPng = forceWindowing && takePng ? capture(cli) : null;
			if (forceWindowing)
				record.windowing = cli.evaluate(timeline, { action: "windowing-info", viewType: TIMELINE_VIEW });
			const collectVisible = () => {
				if (!takeVisible) return;
				const lines = cli.evaluate(timeline, {
					action: "visible",
					viewType: TIMELINE_VIEW,
					...(forceWindowing ? { windowMinRows: 0 } : {}),
				});
				writeFileSync(path.join(outDir, VISIBLE, `${name}.txt`), lines.join("\n") + "\n");
				record.visibleLines = lines.length;
			};
			if (forceWindowing) collectVisible();
			if (takeStyles) {
				setViewport(cli, MIN_HEIGHT);
				unhover(cli);
				cli.evaluate(timeline, { action: "settle", viewType: TIMELINE_VIEW });
				const fingerprint = cli.evaluate(collectStyles, {
					container: `.workspace-leaf-content[data-type="${TIMELINE_VIEW}"] > .view-content`,
					probes: STYLE_PROBES,
					properties: STYLE_PROPERTIES,
					rootCustomProperties: ROOT_CUSTOM_PROPERTIES,
				});
				const dir = path.join(outDir, "styles", shot.theme);
				mkdirSync(dir, { recursive: true });
				writeFileSync(path.join(dir, `${name}.json`), serializeStyles(fingerprint));
			}
			if (takePng) {
				const png = forcedPng ?? capture(cli, undefined, collectVisible);
				writeFileSync(path.join(outDir, `${name}.png`), png);
				const { width, height } = decodePng(png);
				record.png = { width, height };
			}
			shots[name] = record;
			console.log(
				`screenshots: ${name} (${[record.png && `${record.png.width}×${record.png.height}`, record.visibleLines !== null && `${record.visibleLines} visible`, takeStyles && "styles"].filter(Boolean).join(", ")})`,
			);
		}
	}
	return shots;
}

function compareVisible(outDir, name) {
	const expectedFile = path.join(baselineDir, VISIBLE, `${name}.txt`);
	if (!existsSync(expectedFile)) return "has no visible/*.txt baseline";
	const expected = readFileSync(expectedFile, "utf8");
	const actual = readFileSync(path.join(outDir, VISIBLE, `${name}.txt`), "utf8");
	return expected === actual ? null : `what is displayed changed, first at ${firstDifference(expected, actual)}`;
}

function comparePng(outDir, name, expectedDir = baselineDir) {
	const expectedFile = path.join(expectedDir, `${name}.png`);
	if (!existsSync(expectedFile)) return missingPngBaseline(name);
	const expectedBytes = readFileSync(expectedFile);
	const actualBytes = readFileSync(path.join(outDir, `${name}.png`));
	if (expectedBytes.equals(actualBytes)) return null;
	const expected = decodePng(expectedBytes);
	const actual = decodePng(actualBytes);
	const result = comparePngs(expected, actual);
	if (result.differing === 0) return null;
	writeFileSync(path.join(outDir, `${name}.diff.png`), encodePng(result.diff));
	const size = result.sameSize ? "" : ` (${expected.width}×${expected.height} → ${actual.width}×${actual.height})`;
	const summary = `${result.differing} of ${result.total} pixels differ, by up to ${result.maxDelta} (${((100 * result.differing) / result.total).toFixed(2)} %)${size}`;
	const verdict = screenshotVerdict(result);
	if (verdict === "changed") return summary;
	console.log(
		`screenshots: ${name}: ${summary}, counted as ${verdict === "noise" ? "rendering noise" : "colour drift"}`,
	);
	return null;
}

function compare(outDir, shots, only, themes) {
	const baseline = JSON.parse(readFileSync(manifestFile, "utf8"));
	const names = new Set([...Object.keys(shots), ...comparedBaselineNames(baseline.shots, only, themes)]);
	const results = [];
	for (const name of [...names].sort()) {
		const shot = shots[name];
		if (!shot) {
			results.push({ name, problem: "is no longer taken" });
			continue;
		}
		const problems = [
			shot.visibleLines !== null && compareVisible(outDir, name),
			shot.png && comparePng(outDir, name),
		].filter(Boolean);
		for (const problem of problems) results.push({ name, problem });
	}
	return { baseline, results };
}

/** Only theme folders hold fingerprints; styles.json is the setup record, never a state to remove. */
function styleBaselines(themes) {
	const baselines = new Map();
	for (const theme of themeNames(themes)) {
		const dir = path.join(stylesDir, theme);
		if (!existsSync(dir)) continue;
		for (const file of readdirSync(dir).filter((file) => file.endsWith(".json") && file !== "styles.json"))
			baselines.set(`${theme}/${file.slice(0, -".json".length)}`, readFileSync(path.join(dir, file), "utf8"));
	}
	return baselines;
}

/** Compare or update the fingerprints after the window and plugin have been restored. */
function finishStyles(outDir, shots, env, build, only, update, themes) {
	const previous = existsSync(stylesManifestFile) ? JSON.parse(readFileSync(stylesManifestFile, "utf8")) : null;
	if (previous) warnAboutSetup(previous, env, "the styles.json baselines");
	const baselines = styleBaselines(themes);
	const taken = new Map(
		Object.entries(shots)
			.filter(([, shot]) => shot.styles)
			.map(([name, shot]) => {
				const state = `${shot.theme}/${name}`;
				return [state, readFileSync(path.join(outDir, "styles", `${state}.json`), "utf8")];
			}),
	);
	if (update) {
		const changed = [];
		for (const [state, actual] of taken) {
			if (baselines.get(state) === actual) continue;
			const file = path.join(stylesDir, `${state}.json`);
			mkdirSync(path.dirname(file), { recursive: true });
			writeFileSync(file, actual);
			changed.push(`${state}.json`);
		}
		const removed = [];
		for (const state of baselines.keys()) {
			if (taken.has(state)) continue;
			rmSync(path.join(stylesDir, `${state}.json`));
			removed.push(`${state}.json`);
		}
		const record = updatedStylesManifest({
			previous,
			env,
			takenAt: new Date().toISOString().slice(0, 10),
			plugin: build,
			shots,
			probes: STYLE_PROBES,
			properties: STYLE_PROPERTIES,
			rootCustomProperties: ROOT_CUSTOM_PROPERTIES,
			themes,
		});
		writeFileSync(stylesManifestFile, JSON.stringify(record, null, "\t") + "\n");
		for (const file of changed) console.log(`screenshots: changed styles/${file}`);
		for (const file of removed) console.log(`screenshots: removed styles/${file}, a state no longer taken`);
		console.log(
			`screenshots: took ${taken.size} style fingerprints; ${changed.length} baseline files changed and ${removed.length} were removed in ${path.relative(repoRoot, stylesDir)}, the others still match and were kept.`,
		);
		return 0;
	}
	const problems = stylesBaselineProblems(taken, baselines);
	const differing = new Set([...taken.keys()].filter((state) => taken.get(state) !== baselines.get(state)));
	let gone = 0;
	for (const state of baselines.keys()) {
		if (!state.split("/")[1].includes(only) || taken.has(state)) continue;
		problems.push(`${state}: is no longer taken`);
		differing.add(state);
		gone += 1;
	}
	for (const problem of problems) console.log(`screenshots: ${problem}`);
	console.log(
		problems.length === 0
			? `screenshots: all ${taken.size} style fingerprints match fixtures/screenshots/styles.`
			: `screenshots: ${differing.size} of ${taken.size + gone} style fingerprints differ. What this run took is in ${path.join(outDir, "styles")}.`,
	);
	return problems.length ? 1 : 0;
}

/** Read only the records an arm took, with null for record kinds absent from that state. */
function armStates(outDir, shots) {
	return new Map(
		Object.entries(shots).map(([name, shot]) => [
			name,
			{
				visible:
					shot.visibleLines === null ? null : readFileSync(path.join(outDir, VISIBLE, `${name}.txt`), "utf8"),
				png: shot.png ? readFileSync(path.join(outDir, `${name}.png`)) : null,
				styles: shot.styles
					? readFileSync(path.join(outDir, "styles", shot.theme, `${name}.json`), "utf8")
					: null,
			},
		]),
	);
}

function screenshotVault() {
	const cli = fixtureCli(VAULT_NAME);
	const vaultDir = path.join(repoRoot, "fixtures", VAULT_NAME);
	const vaultPath = fixtureVaultPath(
		cli,
		VAULT_NAME,
		notesOf(vaultDir),
		`Open ${vaultDir}, or a copy of it in a folder named ${VAULT_NAME}, with "Open folder as vault", then run this again.`,
	);
	return { cli, vaultPath };
}

const communityThemes = () => [
	...new Set(
		Object.values(THEMES)
			.map(({ cssTheme }) => cssTheme)
			.filter(Boolean),
	),
];

/** Check the installed files before changing the window or installing either build. */
function checkedThemePins(vaultPath, themes) {
	if (themes === "default") return {};
	try {
		const previous = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, "utf8")) : null;
		return Object.fromEntries(
			communityThemes().map((cssTheme) => {
				const pin = checkInstalledTheme({ vaultPath, cssTheme, pin: previous?.themePins?.[cssTheme] });
				console.log(`screenshots: ${cssTheme} version ${pin.version}, sha256 ${pin.themeCssSha256}`);
				return [cssTheme, pin];
			}),
		);
	} catch (error) {
		throw new ScriptError(error.message);
	}
}

/** Pin only the installed community theme files; no timeline or plugin build is needed. */
function pinThemes() {
	const { vaultPath } = screenshotVault();
	try {
		const previous = JSON.parse(readFileSync(manifestFile, "utf8"));
		const pins = communityThemes().map((cssTheme) => ({
			cssTheme,
			...readInstalledTheme({ vaultPath, cssTheme }),
		}));
		const record = pins.reduce((current, pin) => withThemePin(current, pin), previous);
		writeFileSync(manifestFile, JSON.stringify(record, null, "\t") + "\n");
		for (const { cssTheme } of pins)
			console.log(
				`screenshots: ${cssTheme} pin ${JSON.stringify(previous.themePins?.[cssTheme] ?? null)} -> ${JSON.stringify(record.themePins[cssTheme])}`,
			);
		return 0;
	} catch (error) {
		throw new ScriptError(error.message);
	}
}

/** The last timeline is still open; record each community theme used, leaving the default until last. */
function appearances(cli, shots, pins) {
	const cssThemes = [...new Set(Object.values(shots).map(({ theme }) => THEMES[theme].cssTheme))];
	const records = Object.fromEntries(
		cssThemes
			.sort((a, b) => Number(a === "") - Number(b === ""))
			.map((cssTheme) => {
				cli.evaluate(selectCssTheme, { cssTheme, sha256: pins[cssTheme]?.themeCssSha256 });
				const appearance = cli.evaluate(timeline, { action: "appearance", viewType: TIMELINE_VIEW });
				return cssTheme === ""
					? ["appearance", appearance]
					: [
							"blueTopazAppearance",
							{
								...appearance,
								themeVersion: pins[cssTheme].version,
								themeCssSha256: pins[cssTheme].themeCssSha256,
							},
						];
			}),
	);
	return {
		...(records.appearance ? { appearance: records.appearance } : {}),
		...(records.blueTopazAppearance ? { blueTopazAppearance: records.blueTopazAppearance } : {}),
	};
}

function backupAppearance(vaultPath) {
	if (saveAppearanceBackup(vaultPath).leftover)
		console.warn(
			".obsidian/.tcw-fixture-appearance.json is left from a run that did not finish; taking the backup as the original appearance.",
		);
}

function restoreAppearance(cli, vaultPath) {
	const backup = readAppearanceBackup(vaultPath);
	if (backup === null) return;
	try {
		cli.evaluate(resetCssTheme, { cssTheme: backup.cssTheme });
	} catch (error) {
		// Obsidian did not answer; the bytes on disk are still ours to put back.
		restoreAppearanceFile(vaultPath);
		throw error;
	}
	restoreAppearanceFile(vaultPath);
}

/** Check theme pins, build both arms, then take them in one fixture session without consulting stored shots. */
function runAb(ab, only, themes) {
	try {
		const git = (args) =>
			execFileSync("git", args, {
				cwd: repoRoot,
				encoding: "utf8",
				...(args[0] === "rev-parse" && args[1] === "--abbrev-ref"
					? { stdio: ["ignore", "pipe", "ignore"] }
					: {}),
			}).trim();
		const { baseCommit, mergeBase } = abMergeBase({ base: ab.base, candidate: ab.candidate, git });
		const warning = checkAbBase({ ref: ab.base, baseCommit, mergeBase, allowOtherBase: ab.allowOtherBase });
		if (warning) console.warn(warning);
	} catch (error) {
		throw new ScriptError(error.message);
	}
	let others;
	try {
		others = otherBenchProcesses(
			execFileSync("ps", ["-A", "-o", "pid=,ppid=,command="], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }),
			process.pid,
		);
	} catch (error) {
		throw new ScriptError(`could not check for other scripts driving Obsidian: ${error.message}`);
	}
	if (others.length)
		throw new ScriptError(
			`another script is driving Obsidian, whose work would land in the screenshots; wait for it to finish: ${others.map((other) => `${other.pid} ${other.command}`).join("; ")}`,
		);
	if (ab.report) {
		const dir = path.dirname(path.resolve(ab.report));
		if (!existsSync(dir) || !statSync(dir).isDirectory())
			throw new ScriptError(`the folder of the report ${ab.report} does not exist.`);
	}
	const session = themes === "all" ? screenshotVault() : null;
	const pins = session ? checkedThemePins(session.vaultPath, themes) : {};

	const workDir = path.join(os.tmpdir(), "tcw-screenshots-ab");
	rmSync(workDir, { recursive: true, force: true });
	mkdirSync(workDir, { recursive: true });
	const buildDir = mkdtempSync(path.join(os.tmpdir(), "tcw-screenshots-ab-"));
	try {
		const builds = {
			base: buildAt(ab.base, path.join(buildDir, "base"), "screenshots"),
			candidate: ab.candidate
				? buildAt(ab.candidate, path.join(buildDir, "candidate"), "screenshots")
				: localBuild(path.join(buildDir, "candidate")),
		};
		const describe = (build) =>
			`${build.ref} (${build.commit.slice(0, 7)}${build.uncommittedChanges ? " with uncommitted changes" : ""})`;
		const identical =
			builds.base.mainJsSha256 === builds.candidate.mainJsSha256 &&
			builds.base.stylesCssSha256 === builds.candidate.stylesCssSha256;
		console.log(
			`screenshots: A/B in ${VAULT_NAME}: the base is ${describe(builds.base)}, the candidate ${describe(builds.candidate)}${identical ? "; the two builds are identical, so this shows the noise" : ""}.`,
		);
		const { cli, vaultPath } = session ?? screenshotVault();
		const plugin = installPlugin(vaultPath, quietSettings(), builds.base);
		const fixture = fixtureWindow(cli, VAULT_NAME, plugin);
		const { shots, env } = runAndUndo(() => {
			backupAppearance(vaultPath);
			const prepared = fixture.prepare();
			const env = environment(cli, prepared);
			const shots = {};
			for (const arm of ["base", "candidate"]) {
				plugin.copyBuild(builds[arm]);
				for (const [file, hash] of [
					["main.js", "mainJsSha256"],
					["styles.css", "stylesCssSha256"],
				]) {
					const installed = path.join(vaultPath, ".obsidian", "plugins", manifest.id, file);
					if (
						!existsSync(installed) ||
						createHash("sha256").update(readFileSync(installed)).digest("hex") !== builds[arm][hash]
					)
						throw new ScriptError(
							`${arm} ${describe(builds[arm])}: the installed ${file} does not match the build's sha256.`,
						);
				}
				shots[arm] = takeScreenshots(
					cli,
					plugin,
					path.join(workDir, arm),
					only,
					"ab",
					themes,
					pins,
					`${arm} ${describe(builds[arm])}`,
				);
			}
			return { shots, env: { ...env, ...appearances(cli, shots.candidate, pins) } };
		}, [
			["clear the page size", () => cli.cdp("Emulation.clearDeviceMetricsOverride")],
			["remove the style that hides the status bar", () => cli.evaluate(timeline, { action: "cleanup" })],
			...fixture.undoSteps,
			["restore appearance.json", () => restoreAppearance(cli, vaultPath)],
		]);
		const comparison = compareArms(
			armStates(path.join(workDir, "base"), shots.base),
			armStates(path.join(workDir, "candidate"), shots.candidate),
		);
		for (const { state, diff } of comparison.png.changed)
			if (diff) writeFileSync(path.join(workDir, "candidate", `${state}.diff.png`), diff);
		const report = abReport({ builds, env, workDir, comparison });
		console.log(report);
		if (ab.report) {
			writeFileSync(ab.report, report);
			console.log(`screenshots: wrote the report to ${ab.report}`);
		}
		return abExitCode(comparison);
	} finally {
		rmSync(buildDir, { recursive: true, force: true });
	}
}

/** What makes pixels comparable: the same machine, Obsidian and window size. */
function environment(cli, prepared) {
	return {
		obsidianVersion: cli.run("version"),
		electron: prepared.electron,
		chrome: prepared.chrome,
		machine: machineInfo(),
		viewportWidth: VIEWPORT_WIDTH,
		today: prepared.today,
	};
}

const mobileBaselineDir = path.join(baselineDir, "mobile");
const mobileManifestFile = path.join(mobileBaselineDir, "mobile.json");
const mobileReloadMessage =
	"the Obsidian window reloaded after app.emulateMobile(true); mobile screenshots stopped. Check golden-vault's layout, restricted mode and appearance in Obsidian, then rerun --profile=mobile once mobile emulation can keep the prepared window open.";

/** A reload loses the fixture's saved clock and layout; never take a state from that window. */
function mobileWindow(cli) {
	const check = () => {
		if (!window.__tcwFixtureSaved) throw new Error("the Obsidian window reloaded");
		if (!document.body.classList.contains("is-mobile"))
			throw new Error("app.emulateMobile(true) did not leave the window in mobile mode");
		return true;
	};
	const guarded = (run) => {
		try {
			cli.evaluate(check);
			return run();
		} catch (error) {
			if (/reload|disappeared/i.test(error.message)) throw new ScriptError(mobileReloadMessage);
			throw error;
		}
	};
	return {
		...cli,
		evaluate: (...args) => guarded(() => cli.evaluate(...args)),
		cdp: (...args) => guarded(() => cli.cdp(...args)),
	};
}

function enableMobile(cli) {
	try {
		cli.evaluate(async () => {
			await app.emulateMobile(true);
			await new Promise((resolve) => setTimeout(resolve, 300));
		});
	} catch (error) {
		if (/reload|disappeared/i.test(error.message)) throw new ScriptError(mobileReloadMessage);
		throw error;
	}
	const mobile = mobileWindow(cli);
	mobile.cdp("Emulation.setEmulatedMedia", {
		features: [
			{ name: "hover", value: "none" },
			{ name: "pointer", value: "coarse" },
		],
	});
	mobile.cdp("Emulation.setDeviceMetricsOverride", {
		width: MOBILE_WIDTH,
		height: MIN_HEIGHT,
		deviceScaleFactor: 1,
		mobile: true,
	});
	return mobile;
}

function disableMobile(cli) {
	try {
		cli.evaluate(async () => {
			await app.emulateMobile(false);
		});
	} catch (error) {
		// A reload while returning to desktop is safe after all fixture restoration has finished.
		if (!/reload|disappeared/i.test(error.message)) throw error;
	}
	if (!cli.evaluate(() => !document.body.classList.contains("is-mobile")))
		throw new ScriptError(
			"app.emulateMobile(false) did not restore desktop mode; turn mobile emulation off in Obsidian.",
		);
}

function setMobileViewport(cli, height) {
	cli.cdp("Emulation.setDeviceMetricsOverride", {
		width: MOBILE_WIDTH,
		height,
		deviceScaleFactor: 1,
		mobile: true,
	});
	return cli.evaluate(timeline, { action: "measure", viewType: TIMELINE_VIEW });
}

/** Reach the same position, focus and counter states as desktop, measuring after capture sizes the page. */
function takeMobileScreenshots(cli, plugin, outDir, only) {
	const shots = {};
	const problems = [];
	let state = { position: null, todayFocus: false, counter: "none" };
	for (const shot of mobilePlan(only)) {
		if (state.position !== shot.position) {
			plugin.writeSettings(quietSettings({ entryPosition: shot.position, counterBehavior: "Filter" }));
			cli.evaluate(selectCssTheme, { cssTheme: THEMES.light.cssTheme });
			cli.evaluate(timeline, {
				action: "open",
				viewType: TIMELINE_VIEW,
				pluginId: manifest.id,
				settleMs: SETTLE_AFTER_LOAD_MS,
			});
			cli.evaluate(timeline, { action: "theme", viewType: TIMELINE_VIEW, theme: THEMES.light.base });
			state = { position: shot.position, todayFocus: false, counter: "none" };
		}
		if (state.todayFocus !== shot.todayFocus) {
			cli.evaluate(timeline, { action: "click", viewType: TIMELINE_VIEW, label: TODAY_FOCUS });
			state.todayFocus = shot.todayFocus;
		}
		if (state.counter !== shot.counter) {
			const label = COUNTERS[shot.counter === "none" ? state.counter : shot.counter];
			cli.evaluate(timeline, { action: "click", viewType: TIMELINE_VIEW, label });
			state.counter = shot.counter;
		}
		unhover(cli);
		let measurements;
		const png = capture(cli, setMobileViewport, () => {
			measurements = cli.evaluate(collectTouchTargets, {
				container: `.workspace-leaf-content[data-type="${TIMELINE_VIEW}"] > .view-content`,
				targets: TOUCH_TARGETS,
			});
			problems.push(...touchTargetProblems(shot.name, measurements));
		});
		writeFileSync(path.join(outDir, `${shot.name}.png`), png);
		const { name, ...states } = shot;
		const { width, height } = decodePng(png);
		shots[name] = { ...states, png: { width, height }, touchTargets: measurements.length };
		console.log(`screenshots: ${name} (${width}×${height}, ${measurements.length} touch targets)`);
	}
	return { shots, problems };
}

function updateMobileBaselines(outDir, shots, previous, env, build, only) {
	mkdirSync(mobileBaselineDir, { recursive: true });
	const changed = [];
	for (const name of Object.keys(shots)) {
		if (comparePng(outDir, name, mobileBaselineDir) === null) continue;
		copyFileSync(path.join(outDir, `${name}.png`), path.join(mobileBaselineDir, `${name}.png`));
		changed.push(name);
	}
	const kept = Object.fromEntries(Object.entries(previous?.shots ?? {}).filter(([name]) => !name.includes(only)));
	for (const name of Object.keys(previous?.shots ?? {}))
		if (name.includes(only) && !Object.hasOwn(shots, name))
			rmSync(path.join(mobileBaselineDir, `${name}.png`), { force: true });
	const record = {
		note: "Taken by apps/obsidian-plugin/scripts/screenshots.mjs (`pnpm screenshots --profile=mobile --update`) after user approval. Do not edit by hand.",
		...env,
		takenAt: new Date().toISOString().slice(0, 10),
		plugin: build,
		shots: { ...kept, ...shots },
	};
	writeFileSync(mobileManifestFile, JSON.stringify(record, null, "\t") + "\n");
	console.log(
		`screenshots: recorded ${Object.keys(shots).length} mobile states; ${changed.length} PNG baselines changed in fixtures/screenshots/mobile.`,
	);
	return 0;
}

function finishMobile(outDir, shots, problems, env, build, only, update) {
	const report = formatTouchTargetReport(problems);
	for (const line of report.lines) console.log(line);
	console.log(`screenshots: mobile PNGs from this run are in ${outDir}.`);
	if (update && report.exitCode) {
		console.log("screenshots: refusing to record mobile baselines while touch target problems exist.");
		return 1;
	}
	const previous = existsSync(mobileManifestFile) ? JSON.parse(readFileSync(mobileManifestFile, "utf8")) : null;
	if (previous) warnAboutSetup(previous, env, "the mobile baselines");
	if (update) return updateMobileBaselines(outDir, shots, previous, env, build, only);
	if (!previous) {
		console.log(
			"screenshots: there are no mobile baselines in fixtures/screenshots/mobile/. Record them with `pnpm screenshots --profile=mobile --update` only after the user approves these PNGs.",
		);
		return report.exitCode;
	}
	const names = new Set([
		...Object.keys(shots),
		...Object.keys(previous.shots).filter((name) => name.includes(only)),
	]);
	const differences = [];
	for (const name of [...names].sort()) {
		const problem = shots[name] ? comparePng(outDir, name, mobileBaselineDir) : "is no longer taken";
		if (problem) differences.push(`${name}: ${problem}`);
	}
	for (const difference of differences) console.log(`screenshots: ${difference}`);
	console.log(
		differences.length
			? `screenshots: ${differences.length} mobile states differ; PNGs and *.diff.png files are in ${outDir}.`
			: `screenshots: all ${Object.keys(shots).length} mobile states match fixtures/screenshots/mobile.`,
	);
	return report.exitCode || (differences.length ? 1 : 0);
}

/** Validates both generated fixtures before changing either, and always keeps the measured rows and failures. */
function runWindowingParity(reportFile = null) {
	const others = otherBenchProcesses(
		execFileSync("ps", ["-A", "-o", "pid=,ppid=,command="], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }),
		process.pid,
	);
	if (others.length)
		throw new ScriptError(
			`another script is driving Obsidian: ${others.map(({ pid, command }) => `${pid} ${command}`).join("; ")}`,
		);
	if (
		reportFile &&
		(!existsSync(path.dirname(path.resolve(reportFile))) ||
			!statSync(path.dirname(path.resolve(reportFile))).isDirectory())
	)
		throw new ScriptError(`the folder of the report ${reportFile} does not exist.`);
	const sessions = [1, 10].map((scale) => {
		const name = benchVaultName(scale);
		const cli = fixtureCli(name);
		const notes = benchVaultNotes(scale);
		const howToOpen = `Generate and open the fixture ${name} before running --windowing-parity.`;
		return { scale, name, cli, notes, howToOpen, vaultPath: fixtureVaultPath(cli, name, notes, howToOpen) };
	});
	const outDir = mkdtempSync(path.join(os.tmpdir(), "tcw-windowing-parity-"));
	const buildDir = path.join(outDir, "build");
	const report = {
		note: "Current-build viewport parity; no baselines read or written.",
		measuredAt: new Date().toISOString(),
		viewport: WINDOWING_VIEWPORT,
		vaults: [],
		error: null,
	};
	const save = () => {
		const serialized = JSON.stringify(report, null, "\t") + "\n";
		writeFileSync(path.join(outDir, "report.json"), serialized);
		if (reportFile) writeFileSync(reportFile, serialized);
	};
	let failure;
	try {
		const build = localBuild(buildDir);
		const { mainJs, stylesCss, ...buildRecord } = build;
		report.build = buildRecord;
		save();
		for (const { scale, name, cli, notes, howToOpen, vaultPath } of sessions) {
			const record = { scale, name, openings: {}, arms: {}, comparisons: [] };
			report.vaults.push(record);
			const plugin = installPlugin(
				vaultPath,
				quietSettings({ entryPosition: "today", useBuiltinStyle: true }),
				build,
			);
			const fixture = fixtureWindow(cli, name, plugin);
			runAndUndo(() => {
				record.env = fixture.prepare();
				cli.cdp("Emulation.setDeviceMetricsOverride", WINDOWING_VIEWPORT);
				for (const arm of ["off", "default"]) {
					const baseArg = { pluginId: manifest.id, viewType: TIMELINE_VIEW, todayKey: "2026-01-15" };
					const opening = (record.openings[arm] = cli.evaluate(windowingPage, {
						...baseArg,
						action: "open",
						arm,
					}));
					const openingProblems = compareOpeningScroll(arm, opening);
					record.comparisons.push({ position: "opening", arm, problems: openingProblems });
					console.log(`screenshots: ${name} ${arm} opening: scrollTop=${opening.scrollTop}`);
					for (const problem of openingProblems)
						console.error(`screenshots: ${name} ${arm} opening: ${JSON.stringify(problem)}`);
					save();
					const positions = (record.arms[arm] = {});
					for (const position of WINDOWING_POSITIONS) {
						const alignment = cli.evaluate(windowingPage, { ...baseArg, action: "position", position });
						const measured = cli.evaluate(collectViewportRows, {
							container: `.workspace-leaf-content[data-type="${TIMELINE_VIEW}"] > .view-content`,
						});
						positions[position] = {
							...measured,
							rowCount: alignment.rowCount,
							logicalWindowed: alignment.logicalWindowed,
							alignment,
						};
						console.log(
							`screenshots: ${name} ${arm} ${position}: ${measured.rows.length} intersecting rows, ${measured.mountedRows} of ${alignment.rowCount} mounted`,
						);
						save();
					}
				}
				for (const position of WINDOWING_POSITIONS) {
					const problems = compareViewportRows(record.arms.off[position], record.arms.default[position]);
					record.comparisons.push({ position, problems });
					for (const problem of problems)
						console.error(`screenshots: ${name} ${position}: ${JSON.stringify(problem)}`);
				}
			}, [
				["clear the fixed viewport", () => cli.cdp("Emulation.clearDeviceMetricsOverride")],
				["remove the status bar fixture style", () => cli.evaluate(windowingPage, { action: "cleanup" })],
				...fixture.undoSteps,
				["verify unchanged generated notes", () => fixtureVaultPath(cli, name, notes, howToOpen)],
			]);
			save();
		}
	} catch (error) {
		report.error = String(error.stack ?? error);
		failure = error;
	} finally {
		save();
		rmSync(buildDir, { recursive: true, force: true });
		console.log(
			`screenshots: windowing measurements and differences are in ${path.join(outDir, "report.json")}${reportFile ? ` and ${reportFile}` : ""}.`,
		);
	}
	if (failure) throw failure;
	const differences = report.vaults.flatMap(({ comparisons }) => comparisons.flatMap(({ problems }) => problems));
	console.log(
		`screenshots: windowing viewport parity: ${differences.length} difference(s) over both scales, opening and all three positions.`,
	);
	return differences.length ? 1 : 0;
}

function runMobile(only, update) {
	if (mobilePlan(only).length === 0) throw new ScriptError(`no mobile screenshot name contains "${only}".`);
	const build = buildInfo();
	const { cli, vaultPath } = screenshotVault();
	if (!cli.evaluate(() => typeof app.emulateMobile === "function"))
		throw new ScriptError(
			"this Obsidian version has no app.emulateMobile; use a version with mobile emulation before running --profile=mobile.",
		);
	const outDir = mkdtempSync(path.join(os.tmpdir(), "tcw-screenshots-mobile-"));
	const plugin = installPlugin(vaultPath, quietSettings());
	const fixture = fixtureWindow(cli, VAULT_NAME, plugin);
	let mobileAttempted = false;
	const { shots, problems, env } = runAndUndo(() => {
		backupAppearance(vaultPath);
		const prepared = fixture.prepare();
		mobileAttempted = true;
		const mobile = enableMobile(cli);
		const env = { ...environment(cli, prepared), viewportWidth: MOBILE_WIDTH };
		const { shots, problems } = takeMobileScreenshots(mobile, plugin, outDir, only);
		return { shots, problems, env: { ...env, ...appearances(mobile, shots, {}) } };
	}, [
		["clear the page size", () => cli.cdp("Emulation.clearDeviceMetricsOverride")],
		["clear mobile hover and pointer emulation", () => cli.cdp("Emulation.setEmulatedMedia", { features: [] })],
		["remove the style that hides the status bar", () => cli.evaluate(timeline, { action: "cleanup" })],
		...fixture.undoSteps,
		["restore appearance.json", () => restoreAppearance(cli, vaultPath)],
		[
			"turn mobile emulation off",
			() => {
				if (mobileAttempted) disableMobile(cli);
			},
		],
	]);
	return finishMobile(outDir, shots, problems, env, build, only, update);
}

await runScript("screenshots", async () => {
	let args;
	try {
		args = parseScreenshotArgs(process.argv.slice(2));
	} catch (error) {
		throw new ScriptError(error.message);
	}
	if (args.mode === "expanded-filter")
		return runExpandedFilter(args, {
			repoRoot,
			fixture: () => ({
				buildInfo,
				releaseBuild,
				installPlugin,
				quietSettings,
				fixtureWindow,
				runAndUndo,
				TIMELINE_VIEW,
				manifest,
			}),
			screenshotVault,
			checkedThemePins,
			timeline,
			capture,
			unhover,
			backupAppearance,
			restoreAppearance,
			environment,
			appearances,
			settleMs: SETTLE_AFTER_LOAD_MS,
		});
	const { mode, update, only, ab, themes, profile, forceWindowing, windowingReport } = args;
	if (mode === "windowing-parity") return runWindowingParity(windowingReport);
	if (profile === "mobile") return runMobile(only, update);
	if (mode === "pin-theme") return pinThemes();
	const groups = plan(only, mode, themes);
	if (groups.length === 0)
		throw new ScriptError(
			`no screenshot name contains "${only}".${themes === "default" && plan(only, mode, "all").length ? " Add --themes=all to include Blue Topaz states." : ""}`,
		);
	if (forceWindowing && !groups.some(({ shots }) => shots.some(({ visible }) => visible)))
		throw new ScriptError("--force-windowing needs a light visible state; use --only=light- for all 42.");
	if (ab) return runAb(ab, only, themes);
	// A wrong theme is refused before anything else is said about this run's baselines.
	const session = themes === "all" ? screenshotVault() : null;
	const pins = session ? checkedThemePins(session.vaultPath, themes) : {};
	// Checked before the run, which takes minutes, rather than after it.
	if (mode === "screenshots" && !update && !existsSync(manifestFile))
		throw new ScriptError(
			`there are no baselines in ${path.relative(repoRoot, baselineDir)}. Take them with \`pnpm screenshots --update\`.`,
		);
	if (mode === "styles" && !update) {
		const missing = groups.flatMap(({ shots }) =>
			shots.filter(({ theme, name }) => !existsSync(path.join(repoRoot, stylesFile(theme, name)))),
		);
		if (missing.length)
			throw new ScriptError(
				`missing style baselines: ${JSON.stringify(missing.slice(0, 5).map(({ theme, name }) => stylesFile(theme, name)))}${missing.length > 5 ? ` and ${missing.length - 5} more` : ""}; run \`${styleUpdateCommand(missing.find(({ theme }) => THEMES[theme].cssTheme)?.theme ?? missing[0].theme)}\` to record them.`,
			);
	}
	const build = buildInfo();
	const { cli, vaultPath } = session ?? screenshotVault();

	// Taken into a folder of their own first, so a run that fails halfway leaves the baselines alone.
	const outDir = path.join(os.tmpdir(), "tcw-screenshots");
	rmSync(outDir, { recursive: true, force: true });
	mkdirSync(outDir, { recursive: true });

	const plugin = installPlugin(vaultPath, quietSettings());
	const fixture = fixtureWindow(cli, VAULT_NAME, plugin);
	const { shots, env } = runAndUndo(() => {
		backupAppearance(vaultPath);
		const prepared = fixture.prepare();
		const env = environment(cli, prepared);
		const shots = takeScreenshots(cli, plugin, outDir, only, mode, themes, pins, "this checkout", forceWindowing);
		return { env: { ...env, ...appearances(cli, shots, pins) }, shots };
	}, [
		["clear the page size", () => cli.cdp("Emulation.clearDeviceMetricsOverride")],
		["remove the style that hides the status bar", () => cli.evaluate(timeline, { action: "cleanup" })],
		...fixture.undoSteps,
		["restore appearance.json", () => restoreAppearance(cli, vaultPath)],
	]);

	if (mode === "styles") return finishStyles(outDir, shots, env, build, only, update, themes);
	if (forceWindowing) {
		const states = Object.entries(shots).filter(([, shot]) => shot.visibleLines !== null);
		const differences = states.flatMap(([name]) => {
			const problem = compareVisible(outDir, name);
			return problem ? [{ name, problem }] : [];
		});
		for (const { name, problem } of differences) console.log(`screenshots: forced V ${name}: ${problem}`);
		writeFileSync(
			path.join(outDir, "windowing-visible.json"),
			JSON.stringify({ build, env, states: Object.fromEntries(states), differences }, null, "\t") + "\n",
		);
		console.log(
			`screenshots: forced windowing V: ${states.length} states, ${differences.length} differences against the unwindowed visible baselines; P/S not judged. PNG diagnostics and windowing-visible.json are in ${outDir}.`,
		);
		return differences.length ? 1 : 0;
	}

	if (update) {
		const previous = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, "utf8")) : null;
		if (previous) warnAboutSetup(previous, env);
		// A baseline that still matches, rendering noise and colour drift included, is kept as it is, so re-recording adds to the git
		// history only what really changed.
		const visibleDir = path.join(baselineDir, VISIBLE);
		mkdirSync(visibleDir, { recursive: true });
		const changed = [];
		for (const [name, shot] of Object.entries(shots)) {
			if (shot.png && comparePng(outDir, name) !== null) {
				copyFileSync(path.join(outDir, `${name}.png`), path.join(baselineDir, `${name}.png`));
				changed.push(`${name}.png`);
			}
			if (shot.visibleLines !== null && compareVisible(outDir, name) !== null) {
				copyFileSync(path.join(outDir, VISIBLE, `${name}.txt`), path.join(visibleDir, `${name}.txt`));
				changed.push(`${VISIBLE}/${name}.txt`);
			}
		}
		const removed = [];
		const pngNames = readdirSync(baselineDir)
			.filter((file) => file.endsWith(".png"))
			.map((file) => file.slice(0, -".png".length));
		const takenPng = new Set(Object.keys(shots).filter((name) => shots[name].png));
		for (const name of statesToRemove(pngNames, takenPng, themes)) {
			rmSync(path.join(baselineDir, `${name}.png`));
			removed.push(`${name}.png`);
		}
		const visibleNames = readdirSync(visibleDir)
			.filter((file) => file.endsWith(".txt"))
			.map((file) => file.slice(0, -".txt".length));
		const takenVisible = new Set(Object.keys(shots).filter((name) => shots[name].visibleLines !== null));
		for (const name of statesToRemove(visibleNames, takenVisible, themes)) {
			rmSync(path.join(visibleDir, `${name}.txt`));
			removed.push(`${VISIBLE}/${name}.txt`);
		}
		const record = updatedManifest({
			previous,
			env,
			takenAt: new Date().toISOString().slice(0, 10),
			plugin: build,
			shots,
			themes,
		});
		writeFileSync(manifestFile, JSON.stringify(record, null, "\t") + "\n");
		for (const file of changed) console.log(`screenshots: changed ${file}`);
		for (const file of removed) console.log(`screenshots: removed ${file}, a state no longer taken`);
		console.log(
			`screenshots: took ${Object.keys(shots).length} states; ${changed.length} baseline files changed and ${removed.length} were removed in ${path.relative(repoRoot, baselineDir)}, the others still match and were kept.`,
		);
		return 0;
	}

	const { baseline, results } = compare(outDir, shots, only, themes);
	warnAboutSetup(baseline, env);
	if (results.length === 0) {
		console.log(
			`screenshots: all ${Object.keys(shots).length} states match ${path.relative(repoRoot, baselineDir)}.`,
		);
		return 0;
	}
	for (const { name, problem } of results) console.log(`screenshots: ${name}: ${problem}`);
	console.log(
		`screenshots: ${new Set(results.map((result) => result.name)).size} of ${Object.keys(shots).length} states differ. What this run took is in ${outDir}: visible/*.txt to diff with fixtures/screenshots/visible, and for each screenshot that differs a *.diff.png with the differing pixels in red.`,
	);
	return 1;
});
