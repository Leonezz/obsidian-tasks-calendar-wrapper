import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import console from "node:console";
import { fileURLToPath, URL } from "node:url";
import { en, zh, guides } from "./content.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const output = here + "dist/";
const manifest = JSON.parse(readFileSync(here + "../manifest.json", "utf8"));
const origin = "https://obsidian-tasks.zhuwenq.cc";
const repo = "https://github.com/Leonezz/obsidian-tasks-calendar-wrapper";
const store = `https://community.obsidian.md/plugins/${manifest.id}`;
const guide = repo + "/tree/master/ExampleVault#readme";
const locales = [en, zh];

function icon(name) {
	return `<svg class="icon icon-${name}" width="20" height="20" aria-hidden="true" focusable="false"><use href="/assets/icons.svg#${name}"></use></svg>`;
}

function metadata(t, other, translations = locales) {
	const url = origin + t.path;
	const image = origin + "/assets/wrapper-sidebar.png";
	const structured = {
		"@context": "https://schema.org",
		"@type": "WebPage",
		"@id": url + "#page",
		url,
		name: t.title,
		inLanguage: t.lang,
		description: t.description,
		isPartOf: {
			"@type": "WebSite",
			"@id": origin + "/#website",
			name: manifest.name,
			url: origin + "/",
			inLanguage: locales.map((lang) => lang.lang),
		},
		about: {
			"@type": "SoftwareSourceCode",
			"@id": origin + "/#plugin",
			name: manifest.name,
			codeRepository: repo,
			url: store,
			author: { "@type": "Person", name: manifest.author, url: manifest.authorUrl },
			version: manifest.version,
			license: repo + "/blob/master/LICENSE",
			runtimePlatform: `Obsidian ${manifest.minAppVersion}+`,
			programmingLanguage: "TypeScript",
			image,
		},
	};
	return `<title>${t.title}</title>
		<meta name="description" content="${t.description}">
		<link rel="canonical" href="${url}">
		${translations.map((l) => `<link rel="alternate" hreflang="${l.lang}" href="${origin}${l.path}">`).join("\n")}
		<link rel="alternate" hreflang="x-default" href="${origin}${translations.find((l) => l.lang === "en").path}">
		<meta name="theme-color" content="#fff9ef">
		<meta property="og:title" content="${t.title}">
		<meta property="og:description" content="${t.description}">
		<meta property="og:site_name" content="${manifest.name}">
		<meta property="og:type" content="website">
		<meta property="og:url" content="${url}">
		<meta property="og:locale" content="${t.locale}">
		<meta property="og:locale:alternate" content="${other.locale}">
		<meta property="og:image" content="${image}">
		<meta property="og:image:width" content="1200">
		<meta property="og:image:height" content="800">
		<meta property="og:image:alt" content="${t.imageAlt}">
		<meta name="twitter:card" content="summary_large_image">
		<meta name="twitter:title" content="${t.title}">
		<meta name="twitter:description" content="${t.description}">
		<meta name="twitter:image" content="${image}">
		<meta name="twitter:image:alt" content="${t.imageAlt}">
		<script type="application/ld+json">${JSON.stringify(structured).replaceAll("<", "\\u003c")}</script>`;
}

function task(t, [name, note], index) {
	const day = [-1, 0, 0, 1][index];
	return `<li class="task" data-day="${day}">
		<label class="tick">
			<input type="checkbox" aria-label="${t.check} · ${name}">
			<span>${icon("check")}</span>
		</label>
		<button type="button" class="source" aria-expanded="false" aria-controls="note-${index}" title="${t.showSource}">
			<span class="task-name">${name}</span>
			<span class="source-name">${icon("note")}${note}</span>
		</button>
		<label class="due">
			<span aria-hidden="true">${icon("calendar")}<span class="date-name">${t.dayNames[day + 1]}</span></span>
			<select aria-label="${t.dateFor} · ${name}">
				${t.dayNames.map((d, i) => `<option value="${i - 1}"${i - 1 === day ? " selected" : ""}>${d}</option>`).join("")}
			</select>
		</label>
		<code id="note-${index}" class="markdown" hidden></code>
	</li>`;
}

function preview(t) {
	return `<div class="preview-box">
		<section class="preview" aria-label="${t.preview}" hidden>
			${[0, 1]
				.map(
					(day) => `<div class="group" data-group="${day}">
				<div class="group-heading">
					<h2>${t.dayNames[day + 1]}</h2><span class="count"></span>
					<time></time>
				</div>
				<ul>${t.tasks.map((row, i) => ((day === 0 ? i < 3 : i === 3) ? task(t, row, i) : "")).join("")}</ul>
				${day === 0 ? `<p class="empty" hidden>${t.blank}</p>` : ""}
			</div>`,
				)
				.join("")}
			<div class="preview-footer">
				<span>${icon("mouse")}${t.hint}</span>
				<button type="button" class="reset">${icon("reset")}${t.reset}</button>
			</div>
			<span class="sr-only" role="status" data-reset="${t.resetNotice}" data-done="${t.done}" data-undone="${t.undone}" data-moved="${t.updated}"></span>
		</section>
		<noscript><img width="1200" height="800" src="/assets/wrapper-sidebar.png" alt="${t.imageAlt}"></noscript>
	</div>`;
}

function guidePath(t, item) {
	return `${t.path}guides/${item.slug}/`;
}

function guideList(t, current) {
	return guides
		.filter((item) => item !== current)
		.map((item) => `<a class="guide-link" href="${guidePath(t, item)}">${item[t.lang].title}${icon("arrow")}</a>`)
		.join("\n");
}

function guidePage(t, item) {
	const translations = locales.map((l) => ({ ...l, ...item[l.lang], path: guidePath(l, item) }));
	const copy = translations.find((l) => l.lang === t.lang);
	const other = translations.find((l) => l.lang !== t.lang);
	return `<!DOCTYPE html>
<html lang="${t.lang}">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	${metadata(copy, other, translations)}
	<link rel="icon" href="/assets/calendar.svg" type="image/svg+xml">
	<link rel="stylesheet" href="/assets/style.css">
</head>
<body class="guide-page">
	<a class="skip" href="#main">${t.skip}</a>
	<header class="wrap top"><a class="brand" href="${t.path}"><img src="/assets/calendar.svg" alt="" width="37" height="37">${manifest.name}</a>
		<nav aria-label="${t.nav}"><a class="language" href="${other.path}" lang="${other.lang}" hreflang="${other.lang}">${icon("globe")}${t.other}</a></nav>
	</header>
	<main id="main" class="guide-body">
		<article>
			<a class="kicker" href="${t.path}#guides">← ${t.guides}</a>
			<h1>${copy.title}</h1>
			<p class="guide-lead">${copy.description}</p>
			${copy.sections.map(([heading, body, example], i) => `<section><h2><span>0${i + 1}</span>${heading}</h2><p>${body}</p>${example ? `<pre><code>${example}</code></pre>` : ""}</section>`).join("\n")}
		</article>
		<aside><p class="kicker">${t.also}</p>${guideList(t, item)}</aside>
		<a class="button primary" href="${store}">${icon("download")}${t.install}</a>
	</main>
</body>
</html>
`;
}

function page(t) {
	const other = t === en ? zh : en;
	const brand = `<a class="brand" href="${t.path}"><img src="/assets/calendar.svg" alt="" width="37" height="37">${manifest.name}</a>`;
	const install = `<a class="button primary" href="${store}">${icon("download")}${t.install}</a>`;
	const watch = `href="/assets/walkthrough.mp4" data-watch aria-label="${t.demoLabel}"`;
	return `<!DOCTYPE html>
<html lang="${t.lang}">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	${t.path === "/" ? '<meta name="google-site-verification" content="JestxvuHQvaaCAan17reXWjuHr2GiyZAx4kqCk-JRWo">' : ""}
	${metadata(t, other)}
	<link rel="icon" href="/assets/calendar.svg" type="image/svg+xml">
	<link rel="preload" href="/assets/alpine-lake.webp" as="image">
	<link rel="preload" href="/assets/fonts/dm-sans.woff2" as="font" type="font/woff2" crossorigin>
	${t === en ? '<link rel="preload" href="/assets/fonts/newsreader.woff2" as="font" type="font/woff2" crossorigin>' : ""}
	<link rel="stylesheet" href="/assets/style.css">
	<script src="/assets/preview.js" defer></script>
</head>
<body>
	<a class="skip" href="#main">${t.skip}</a>
	<header class="mast"><div class="wrap top">
		${brand}
		<nav aria-label="${t.nav}">
			<a class="nav-how" href="#how-it-works">${t.how}</a>
			<a class="nav-faq" href="#faq">${t.faq}</a>
			<a class="github" href="${repo}" aria-label="GitHub">${icon("github")}<span>GitHub</span>${icon("outside")}</a>
			<a class="language" href="${other.path}" lang="${other.lang}" hreflang="${other.lang}">${icon("globe")}${t.other}</a>
		</nav>
	</div></header>
	<main id="main">
		<section class="hero" aria-labelledby="headline">
			<div class="wrap hero-inner">
				<div class="intro">
					<p class="eyebrow">${icon("gem")}${t.eyebrow}</p>
					<h1 id="headline">${t.heading[0]}<br><em>${t.heading[1]}</em></h1>
					<p class="summary">${t.intro}</p>
					<div class="actions">
						${install}
						<a class="button secondary" ${watch}>${icon("play")}${t.watch}<span class="duration">0:21</span></a>
					</div>
				</div>
				${preview(t)}
			</div>
		</section>
		<section class="walk wrap" id="how-it-works" aria-labelledby="how-title">
			<div class="instructions">
				<p class="kicker">${t.how}</p>
				<h2 id="how-title">${t.stepsTitle}</h2>
				<ol>
					${t.steps.map(([title, description]) => `<li><h3>${title}</h3><p>${description}</p></li>`).join("")}
				</ol>
				<a class="arrow-link" href="${guide}">${t.example}${icon("arrow")}</a>
			</div>
			<a class="recording" ${watch}>
				<img src="/assets/wrapper-sidebar.png" width="1200" height="800" alt="${t.imageAlt}" loading="lazy">
				<span class="video-button">${icon("play")}${t.watch}<span>0:21</span></span>
			</a>
		</section>
		<section class="guide-list wrap" id="guides" aria-labelledby="guides-heading">
			<h2 id="guides-heading" class="kicker">${t.guides}</h2>
			${guideList(t)}
		</section>
		<section class="faq wrap" id="faq" aria-labelledby="faq-title">
			<div><h2 id="faq-title">${t.questions}</h2><a class="arrow-link" href="${repo}#readme">${t.guide}${icon("arrow")}</a></div>
			<div class="answers">
				${t.answers.map(([question, answer]) => `<details><summary>${question}${icon("plus")}</summary><p>${answer}</p></details>`).join("\n")}
			</div>
		</section>
		<section class="start" aria-labelledby="install-title">
			<h2 id="install-title">${t.ending}</h2>
			<p>${t.free} · ${t.platform} · Obsidian ${manifest.minAppVersion}+</p>
			${install}
		</section>
	</main>
	<footer class="wrap bottom">
		<div>${brand}<span>${t.credit} <a href="${manifest.authorUrl}">${manifest.author}</a></span></div>
		<div>
			<a href="${repo}/releases/latest">${t.release}</a>
			<a href="${repo}/discussions">${t.feedback}</a>
			<a href="${repo}">${t.source}${icon("outside")}</a>
		</div>
	</footer>
	<dialog aria-labelledby="video-title" aria-describedby="video-description">
		<div class="dialog-head">
			<h2 id="video-title">${t.demoTitle}</h2>
			<button type="button" aria-label="${t.close}" autofocus>${icon("close")}</button>
		</div>
		<video width="1920" height="1280" controls playsinline muted preload="none" aria-label="${t.demoLabel}">
			<source src="/assets/walkthrough.mp4" type="video/mp4">
		</video>
		<p id="video-description">${t.videoDescription} <a href="${guide}">${t.example}</a></p>
	</dialog>
</body>
</html>
`;
}

rmSync(output, { recursive: true, force: true });
mkdirSync(output + "assets/fonts", { recursive: true });
mkdirSync(output + "zh");
const assets = [
	"alpine-lake.webp",
	"calendar.svg",
	"icons.svg",
	"preview.js",
	"style.css",
	"walkthrough.mp4",
	"fonts/dm-sans.woff2",
	"fonts/dm-sans-LICENSE.txt",
	"fonts/newsreader.woff2",
	"fonts/newsreader-italic.woff2",
	"fonts/newsreader-LICENSE.txt",
];
for (const file of assets) copyFileSync(here + "assets/" + file, output + "assets/" + file);
copyFileSync(here + "../imgs/wrapper-sidebar.png", output + "assets/wrapper-sidebar.png");
copyFileSync(here + "assets/favicon.ico", output + "favicon.ico");
const paths = [];
for (const t of locales) {
	writeFileSync(output + t.path.slice(1) + "index.html", page(t));
	paths.push(t.path);
	for (const item of guides) {
		const path = guidePath(t, item);
		const folder = output + path.slice(1);
		mkdirSync(folder, { recursive: true });
		writeFileSync(folder + "index.html", guidePage(t, item));
		paths.push(path);
	}
}
writeFileSync(output + "robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`);
writeFileSync(
	output + "sitemap.xml",
	`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((path) => `\t<url><loc>${origin}${path}</loc></url>`).join("\n")}
</urlset>
`,
);
console.log("Built English and Chinese pages in site/dist/");
