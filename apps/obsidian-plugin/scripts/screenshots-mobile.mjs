/** Mobile screenshot states, rendered touch targets and their measurement report. */
export const TOUCH_TARGETS = [
	{ name: "strip checkbox", selector: ".task .timeline label.icon", required: true },
	{ name: "row menu", selector: ".task a.menu", required: true },
	{ name: "modify", selector: ".task a.modify", required: false },
	{ name: "counter", selector: ".counter", required: true },
	{
		name: "badge",
		selector: ".task .info > :is(.tag, .relative, .repeat, .priority, .file)",
		required: false,
	},
	{ name: "quick entry select", selector: ".quickEntryPanel select", required: false },
	{ name: "quick entry input", selector: ".quickEntryPanel input", required: true },
	{ name: "quick entry button", selector: ".quickEntryPanel button", required: true },
	{ name: "date scope", selector: ".quickFilterBar select", required: true },
	{ name: "Focus on today", selector: ".todayHeader", required: true },
	{ name: "tag filter", selector: ".tagFilterBar input", required: true },
	{ name: "priority filter", selector: ".priorityFilter summary", required: true },
	{ name: "priority choice", selector: ".priorityOptions label", required: false },
	{ name: "custom date", selector: ".dateRange input", required: false },
	{ name: "apply date range", selector: ".applyDateRange", required: false },
	{ name: "clear filters", selector: ".clearFilters", required: false },
	{ name: "undated section", selector: "button.tcw-section", required: false },
	{ name: "recovery action", selector: "button.tcw-recover", required: false },
];

export const MOBILE_WIDTH = 390;
export const MOBILE_STATES = [
	"mobile-light-today-all-days-no-counter",
	"mobile-light-today-today-focus-no-counter",
	"mobile-light-today-all-days-todo-filter",
	"mobile-light-today-all-days-overdue-filter",
	"mobile-light-today-all-days-unplanned-filter",
	"mobile-light-top-all-days-no-counter",
	"mobile-light-bottom-all-days-no-counter",
];

export function mobilePlan(only = "") {
	return [
		["today", false, "none"],
		["today", true, "none"],
		["today", false, "todo"],
		["today", false, "overdue"],
		["today", false, "unplanned"],
		["top", false, "none"],
		["bottom", false, "none"],
	]
		.map(([position, todayFocus, counter], index) => ({
			name: MOBILE_STATES[index],
			theme: "light",
			position,
			todayFocus,
			counter,
			behavior: counter === "none" ? null : "Filter",
		}))
		.filter(({ name }) => name.includes(only));
}

export function collectTouchTargets({ container, targets }) {
	const root = document.querySelector(container)?.querySelector(".taskido");
	if (!root) return [];
	return targets.flatMap(({ name, selector }) =>
		[...root.querySelectorAll(selector)].flatMap((element, index) => {
			if (
				!element.checkVisibility({ checkVisibilityCSS: true }) ||
				element.closest('[hidden], [inert], [aria-hidden="true"]')
			)
				return [];
			let { left, top, right, bottom } = element.getBoundingClientRect();
			for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
				const style = document.defaultView.getComputedStyle(ancestor);
				if (style.overflowX === "visible" && style.overflowY === "visible") continue;
				const rect = ancestor.getBoundingClientRect();
				if (style.overflowX !== "visible") {
					const paddingLeft = rect.left + ancestor.clientLeft;
					left = Math.max(left, paddingLeft);
					right = Math.min(right, paddingLeft + ancestor.clientWidth);
				}
				if (style.overflowY !== "visible") {
					const paddingTop = rect.top + ancestor.clientTop;
					top = Math.max(top, paddingTop);
					bottom = Math.min(bottom, paddingTop + ancestor.clientHeight);
				}
			}
			const width = Math.max(0, right - left);
			const height = Math.max(0, bottom - top);
			const x = left + width / 2;
			const y = top + height / 2;
			const hit =
				width > 0 &&
				height > 0 &&
				[
					[x, y],
					[x, top + 1],
					[right - 1, y],
					[x, bottom - 1],
					[left + 1, y],
				].every(([x, y]) => element.contains(document.elementFromPoint(x, y)));
			return [{ target: name, index: index + 1, width, height, hit }];
		}),
	);
}

export function touchTargetProblems(stateName, measurements, minimum = 44) {
	const problems = [];
	const measured = new Set();
	for (const { target, index, width, height, hit } of measurements) {
		measured.add(target);
		const measurement = { state: stateName, target, index, width, height };
		if (width < minimum || height < minimum) problems.push({ ...measurement, reason: "size" });
		if (!hit) problems.push({ ...measurement, reason: "covered" });
	}
	for (const { name, required } of TOUCH_TARGETS)
		if (required && !measured.has(name)) problems.push({ state: stateName, target: name, reason: "missing" });
	return problems;
}

export function formatTouchTargetReport(problems, minimum = 44) {
	const lines = problems.map(({ state, target, index, width, height, reason }) => {
		if (reason === "missing") return `${state}: ${target} has no rendered element (required)`;
		const label = `${state}: ${target} #${index}`;
		return reason === "size"
			? `${label} is ${width}×${height} px, below ${minimum}`
			: `${label} is covered by another element at its centre or an edge`;
	});
	lines.push(`Mobile touch targets: ${problems.length} problem${problems.length === 1 ? "" : "s"}.`);
	return { lines, exitCode: problems.length ? 1 : 0 };
}
