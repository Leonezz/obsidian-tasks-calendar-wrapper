// This example only edits the four sample tasks in the page.
const preview = document.querySelector(".preview");
const groups = [...preview.querySelectorAll(".group")];
const tasks = [...preview.querySelectorAll(".task")];
const statusLine = preview.querySelector('[role="status"]');
const formatter = new Intl.DateTimeFormat(document.documentElement.lang, {
	weekday: "short",
	month: "short",
	day: "numeric",
});

function dateFor(offset) {
	const now = new Date();
	return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
}

function isoDay(date) {
	const pad = (n) => String(n).padStart(2, "0");
	return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
}

function updateTask(task) {
	const checkbox = task.querySelector("input");
	const select = task.querySelector("select");
	const day = Number(select.value);
	task.dataset.day = select.value;
	task.querySelector(".date-name").textContent = select.selectedOptions[0].text;
	const name = task.querySelector(".task-name").textContent;
	task.querySelector(".markdown").textContent =
		`- [${checkbox.checked ? "x" : " "}] ${name} 📅 ${isoDay(dateFor(day))}`;
}

function updateGroups() {
	for (const [offset, group] of groups.entries()) {
		const date = dateFor(offset);
		const time = group.querySelector("time");
		time.dateTime = isoDay(date);
		time.textContent = formatter.format(date);
		group.querySelector(".count").textContent = group.querySelectorAll("input:not(:checked)").length;
	}
	preview.querySelector(".empty").hidden = !!groups[0].querySelector(".task");
	groups[1].hidden = !groups[1].querySelector(".task");
}

// Move only when the date changes, so checking a task keeps focus in place.
function positionTask(task) {
	const list = groups[Math.max(0, Number(task.dataset.day))].querySelector("ul");
	const next = [...list.children].find((other) => Number(other.dataset.day) > Number(task.dataset.day));
	list.insertBefore(task, next ?? null);
}

function showNote(task, expanded) {
	task.querySelector(".source").setAttribute("aria-expanded", String(expanded));
	task.querySelector(".markdown").hidden = !expanded;
}

for (const task of tasks) {
	const select = task.querySelector("select");
	const checkbox = task.querySelector("input");
	const name = task.querySelector(".task-name").textContent;
	task.querySelector(".source").addEventListener("click", () => {
		const open = task.querySelector(".markdown").hidden;
		for (const item of tasks) showNote(item, item === task && open);
	});
	checkbox.addEventListener("change", () => {
		updateTask(task);
		updateGroups();
		statusLine.textContent = `${name} · ${checkbox.checked ? statusLine.dataset.done : statusLine.dataset.undone}`;
	});
	select.addEventListener("change", () => {
		updateTask(task);
		positionTask(task);
		updateGroups();
		select.focus({ preventScroll: true });
		statusLine.textContent = `${name} · ${statusLine.dataset.moved} · ${select.selectedOptions[0].text}`;
	});
}

function reset() {
	for (const task of tasks) {
		const select = task.querySelector("select");
		select.selectedIndex = [...select.options].findIndex((option) => option.defaultSelected);
		task.querySelector("input").checked = false;
		showNote(task, false);
		updateTask(task);
		positionTask(task);
	}
	updateGroups();
}

preview.querySelector(".reset").addEventListener("click", () => {
	reset();
	statusLine.textContent = statusLine.dataset.reset;
});
reset();
preview.hidden = false;
document.addEventListener("visibilitychange", () => {
	if (!document.hidden) {
		tasks.forEach(updateTask);
		updateGroups();
	}
});

const dialog = document.querySelector("dialog");
const video = dialog.querySelector("video");
if (typeof dialog.showModal === "function" && video.canPlayType("video/mp4")) {
	for (const link of document.querySelectorAll("[data-watch]")) {
		link.addEventListener("click", (event) => {
			if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			event.preventDefault();
			dialog.showModal();
			video.play().catch(() => {
				// The native controls remain available when autoplay is restricted.
			});
		});
	}
	dialog.querySelector("button").addEventListener("click", () => dialog.close());
	dialog.addEventListener("click", (event) => {
		if (event.target === dialog) dialog.close();
	});
	dialog.addEventListener("close", () => {
		video.pause();
		video.currentTime = 0;
	});
}
