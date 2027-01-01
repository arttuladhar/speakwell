const { escapeHtml, icon } = window.ui;
let course,
  logs = [],
  session = null,
  timer = null,
  toastTimeout,
  authUser = null;
const main = document.querySelector("main");
const sessions = new Map();
let currentHash = location.hash;

async function api(url, body, method = "POST") {
  const response = await fetch(
    url,
    body === undefined
      ? undefined
      : {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

function curriculum() {
  return course.modules.flatMap((module) => module.lessons);
}

function findLesson(key) {
  if (course.legacyLesson?.key === key) return course.legacyLesson;
  return curriculum().find((lesson) => lesson.key === key) || null;
}

function lessonByLegacyDay(dayNumber) {
  if (dayNumber === 6) return course.legacyLesson;
  return curriculum().find((lesson) => lesson.legacyDay === dayNumber) || null;
}

function lessonLabel(lesson) {
  if (lesson.kind === "legacy") return lesson.displayTitle;
  if (lesson.kind === "checkpoint") return `Checkpoint · ${lesson.title}`;
  if (lesson.kind === "capstone") return `Capstone · ${lesson.title}`;
  return `${lesson.key} · ${lesson.title}`;
}

function lessonEyebrow(lesson) {
  if (lesson.kind === "legacy") return "INTEGRATION & RECAP (LEGACY)";
  const pillar = String(lesson.category || lesson.pillar || "").toUpperCase();
  if (lesson.kind === "checkpoint") return `CHECKPOINT · ${pillar}`;
  if (lesson.kind === "capstone") return `CAPSTONE · ${pillar}`;
  return `LESSON ${lesson.key} · ${pillar}`;
}

function journalDate(value) {
  const text = String(value ?? "");
  const iso = text.includes("T") ? text : `${text.replace(" ", "T")}Z`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function logLesson(log) {
  if (log.lesson_key === "legacy.6" || (log.lesson_key == null && log.day === 6))
    return course.legacyLesson;
  return (
    findLesson(log.lesson_key) ||
    curriculum().find((lesson) => lesson.legacyDay === log.day) ||
    null
  );
}

function renderAuth(mode = "login", message = "") {
  const registering = mode === "register";
  document.body.classList.add("auth-mode");
  main.innerHTML = `<section class="auth-screen" aria-labelledby="auth-title"><div class="auth-card"><div class="auth-mark">s<span>•</span></div><div class="eyebrow">YOUR PERSONAL SPEAKING COACH</div><h1 id="auth-title">${registering ? "Make room for your voice." : "Welcome back."}</h1><p class="auth-intro">${registering ? "Create your space and build a stronger speaking habit, one lesson at a time." : "Sign in to pick up your practice where you left off."}</p><div class="auth-tabs" role="tablist" aria-label="Account access"><button class="auth-tab ${!registering ? "active" : ""}" data-auth-mode="login" role="tab" aria-selected="${!registering}">Sign in</button><button class="auth-tab ${registering ? "active" : ""}" data-auth-mode="register" role="tab" aria-selected="${registering}">Create account</button></div><form id="auth-form"><div class="auth-fields">${registering ? '<label for="auth-name">Your name</label><input id="auth-name" name="name" autocomplete="name" required minlength="2" />' : ""}<label for="auth-email">Email address</label><input id="auth-email" name="email" type="email" autocomplete="email" required /><label for="auth-password">Password</label><input id="auth-password" name="password" type="password" autocomplete="${registering ? "new-password" : "current-password"}" minlength="8" required /></div><p class="form-error" id="auth-error" role="alert">${escapeHtml(message)}</p><button class="button auth-submit" type="submit">${registering ? "Create my account" : "Sign in"} ${icon("arrow")}</button></form></div></section>`;
  main.querySelector("#auth-form").addEventListener("submit", submitAuth);
  main.querySelectorAll("[data-auth-mode]").forEach((button) =>
    button.addEventListener("click", () => renderAuth(button.dataset.authMode)),
  );
  main.querySelector("input")?.focus();
}

async function submitAuth(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type=submit]");
  const error = form.querySelector("#auth-error");
  const registering = form.querySelector("#auth-name");
  button.disabled = true;
  error.textContent = "";
  try {
    authUser = await api(
      registering ? "/api/auth/register" : "/api/auth/login",
      Object.fromEntries(new FormData(form)),
    );
    document.body.classList.remove("auth-mode");
    await loadCourse();
  } catch (authError) {
    error.textContent = authError.message;
    button.disabled = false;
  }
}

async function loadCourse() {
  [course, logs] = await Promise.all([
    api("/api/course"),
    api("/api/logs"),
    recordings.configureFeedback(),
  ]);
  render();
}

function notify(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.style.display = "block";
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => (toast.style.display = "none"), 4500);
}

function recommended() {
  const lessons = curriculum();
  return (
    lessons.find((lesson) => lesson.progress.status === "in_progress") ||
    lessons.find((lesson) => lesson.progress.status !== "completed") ||
    lessons[0]
  );
}

const status = (lesson) => views.getStatus(lesson, recommended().key);
const stats = () => views.renderStats(course, logs, icon);

function canonicalizeHash() {
  const dayMatch = /^#day\/(\d+)$/.exec(location.hash);
  if (!dayMatch) return;
  const dayNumber = Number(dayMatch[1]);
  if (dayNumber === 6) return;
  const lesson = lessonByLegacyDay(dayNumber);
  if (!lesson || lesson.kind === "legacy") return;
  const next = `#lesson/${lesson.key}`;
  if (location.hash !== next) {
    history.replaceState(null, "", next);
    currentHash = next;
  }
}

function render() {
  recordings.dispose();
  document.querySelector("#topbar-username").textContent = authUser?.name || "";
  canonicalizeHash();
  const hash = location.hash;
  const dayMatch = /^#day\/(\d+)$/.exec(hash);
  const lessonMatch = /^#lesson\/([^/]+)$/.exec(hash);
  const moduleMatch = /^#module\/([^/]+)$/.exec(hash);
  const selected =
    (dayMatch && Number(dayMatch[1]) === 6 && course.legacyLesson) ||
    (lessonMatch && findLesson(decodeURIComponent(lessonMatch[1]))) ||
    null;
  const selectedModule = moduleMatch
    ? course.modules.find((module) => module.slug === moduleMatch[1])
    : null;
  const bare = hash.replace(/^#/, "");
  const view = bare === "progress" || bare === "journal" ? bare : "workshop";
  document.querySelectorAll("[data-nav]").forEach((link) => {
    link.classList.toggle("active", link.dataset.nav === view);
    if (link.dataset.nav === view) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  const labels = {
    workshop: "My workshop",
    progress: "My progress",
    journal: "Practice journal",
  };
  document.querySelector("#page-label").textContent = labels[view];
  if (dayMatch && !selected) {
    session = null;
    document.title = "Speakwell — Your speaking journey";
    document.querySelector("#page-label").textContent = "My workshop";
    main.innerHTML = `<section class="empty"><h1>That lesson isn’t in your workshop.</h1><p>Choose a module to keep practicing.</p><a class="button" href="#workshop">Back to workshop</a></section>`;
    return;
  }
  if (lessonMatch && !selected) {
    session = null;
    document.title = "Speakwell — Your speaking journey";
    main.innerHTML = `<section class="empty"><h1>That lesson isn’t in your workshop.</h1><p>Choose a module to keep practicing.</p><a class="button" href="#workshop">Back to workshop</a></section>`;
    return;
  }
  if (moduleMatch && !selectedModule) {
    session = null;
    document.title = "Speakwell — Your speaking journey";
    main.innerHTML = `<section class="empty"><h1>That module isn’t in your workshop.</h1><p>Choose one of the six modules to keep practicing.</p><a class="button" href="#workshop">Back to workshop</a></section>`;
    return;
  }
  if (selected) {
    document.querySelector("#page-label").textContent =
      `My workshop / ${lessonLabel(selected)}`;
    document.title = `${lessonLabel(selected)} — Speakwell`;
    openPractice(selected.key);
    return;
  }
  session = null;
  document.title = "Speakwell — Your speaking journey";
  if (selectedModule) {
    document.querySelector("#page-label").textContent =
      `My workshop / ${selectedModule.title}`;
    document.title = `${selectedModule.title} — Speakwell`;
    renderModule(selectedModule);
    return;
  }
  if (view === "workshop") renderWorkshop();
  if (view === "progress") renderProgress();
  if (view === "journal") renderJournal();
}

function moduleCards() {
  return `<div class="module-grid">${course.modules
    .map((module) => {
      const done = module.lessons.filter(
        (lesson) => lesson.progress.status === "completed",
      ).length;
      const state =
        done === module.lessons.length
          ? "completed"
          : done
            ? "in_progress"
            : "";
      return `<a class="module-card" href="#module/${escapeHtml(module.slug)}"><div class="card-top"><span class="day-number">MODULE ${module.number}</span><span class="status ${state}">${done} / ${module.lessons.length}</span></div><h3>${escapeHtml(module.title)}</h3><p>${escapeHtml(module.summary)}</p><div class="card-bottom"><span>${escapeHtml(module.pillar)}</span><span class="arrow">${icon("arrow")}</span></div></a>`;
    })
    .join("")}</div>`;
}

function renderWorkshop() {
  const lesson = recommended();
  const lessons = curriculum();
  const completed = lessons.filter(
    (item) => item.progress.status === "completed",
  ).length;
  const highlights = [
    {
      icon: "book",
      title: "Six speaking pillars",
      body: "Organization, precision, conciseness, eloquence, relevance, and confidence — one module at a time.",
    },
    {
      icon: "video",
      title: "Record yourself",
      body: "Capture video or audio right in your practice screen, or upload a take you already have.",
    },
    {
      icon: "eye",
      title: "Watch, then listen",
      body: "Review your recording muted, then again with sound, to notice different things each time.",
    },
    {
      icon: "chart",
      title: "Track your progress",
      body: "See every module, pillar, and self-rating whenever you like on My progress.",
      href: "#progress",
    },
    {
      icon: "headphones",
      title: "Reflect in your journal",
      body: "Save a few notes after each session and revisit them in your Practice journal.",
      href: "#journal",
    },
  ];
  const action =
    completed === lessons.length
      ? "Practice again"
      : lesson.progress.status === "in_progress"
        ? "Continue practice"
        : "Start practice";
  main.innerHTML = `<section class="intro"><div><div class="eyebrow">WELCOME TO SPEAKWELL</div><h1>Your voice. A little stronger.</h1><p>A calm, guided space to practice speaking — one small step at a time.</p></div><span class="pill">${icon("spark")} Your journey starts with you</span></section>
  <div class="hero-grid"><section class="hero"><div class="hero-content"><div class="eyebrow"><span class="online-dot"></span>${completed === lessons.length ? "KEEP YOUR MOMENTUM" : lesson.progress.status === "in_progress" ? "PICK UP WHERE YOU LEFT OFF" : "YOUR NEXT SMALL STEP"} · ${escapeHtml(lessonEyebrow(lesson))}</div><h2>${escapeHtml(lesson.title)}</h2><p>${escapeHtml(lesson.focus)}</p><div class="hero-meta"><span>${icon("clock")} ${escapeHtml(lesson.exerciseDuration)}</span><span>•</span><span>${escapeHtml(lesson.category)}</span></div><button class="button" data-lesson="${escapeHtml(lesson.key)}">${icon("play")} ${action} ${icon("arrow")}</button></div><div class="hero-art" aria-hidden="true"><div class="orbit"></div><div class="orbit two"></div><div class="orbit three"></div><div class="wave">${[23, 42, 72, 107, 139, 99, 66, 40, 21].map((height) => `<i style="--height:${height}px"></i>`).join("")}</div><span class="art-star">✧</span><span class="art-dot"></span></div></section><aside class="tip"><div class="tip-label">${icon("spark")} A MOMENT OF ENCOURAGEMENT</div><blockquote>“You don’t have to be perfect to be worth listening to.”</blockquote><p>Focus on showing up. The confidence will follow.</p><div class="tip-footer">PROGRESS OVER PERFECTION</div></aside></div>
  <section><div class="section-head"><div><h2>Six modules</h2><p>Each module is one pillar. Open any lesson whenever you like.</p></div></div>${moduleCards()}</section>
  <section><div class="section-head"><div><h2>How Speakwell works</h2><p>A simple loop to build a stronger voice, one lesson at a time.</p></div></div><div class="highlight-grid">${highlights.map((item) => `<${item.href ? `a href="${item.href}"` : "div"} class="highlight-card"><span class="highlight-icon">${icon(item.icon)}</span><h3>${item.title}</h3><p>${item.body}</p></${item.href ? "a" : "div"}>`).join("")}</div></section>`;
}

function lessonRows(lessons) {
  return lessons
    .map(
      (lesson) =>
        `<div class="progress-row"><div><strong>${escapeHtml(lessonLabel(lesson))}</strong><small>${status(lesson)}${lesson.progress.selfRating ? ` · Self-rating: ${lesson.progress.selfRating}/10` : ""}</small></div><button class="button secondary" data-lesson="${escapeHtml(lesson.key)}">${lesson.progress.status === "completed" ? "Revisit" : "Practice"} ${icon("arrow")}</button></div>`,
    )
    .join("");
}

function showLegacy() {
  const lesson = course.legacyLesson;
  if (!lesson) return false;
  if (lesson.progress?.status && lesson.progress.status !== "not_started")
    return true;
  return logs.some(
    (log) => log.lesson_key === "legacy.6" || (log.lesson_key == null && log.day === 6),
  );
}

function renderModule(module) {
  const done = module.lessons.filter(
    (lesson) => lesson.progress.status === "completed",
  ).length;
  main.innerHTML = `<section class="intro"><div><div class="eyebrow">MODULE ${module.number} · ${escapeHtml(module.pillar.toUpperCase())}</div><h1>${escapeHtml(module.title)}</h1><p>${escapeHtml(module.summary)}</p></div><span class="pill">${done} / ${module.lessons.length} lessons</span></section><div class="section-head"><div><h2>Lessons</h2><p>Open any lesson. Nothing is locked.</p></div></div>${lessonRows(module.lessons)}`;
}

function renderProgress() {
  const legacy = showLegacy()
    ? `<div class="section-head"><div><h2>Integration & Recap (legacy)</h2><p>Earlier practice kept with your journal.</p></div></div>${lessonRows([course.legacyLesson])}`
    : "";
  main.innerHTML = `<section class="intro"><div><div class="eyebrow">EVERY SESSION COUNTS</div><h1>Look how far you’re going.</h1><p>Your practice adds up across six pillars. Make space to notice it.</p></div></section>${stats()}<div class="section-head"><div><h2>Pillars</h2><p>One pillar for each module.</p></div></div>${moduleCards()}${course.modules
    .map(
      (module) =>
        `<div class="section-head"><div><h2>Module ${module.number} · ${escapeHtml(module.title)}</h2><p>${escapeHtml(module.summary)}</p></div></div>${lessonRows(module.lessons)}`,
    )
    .join("")}${legacy}`;
}

function renderJournal() {
  const next = recommended();
  main.innerHTML = `<section class="intro"><div><div class="eyebrow">YOUR WORDS. YOUR GROWTH.</div><h1>A record of showing up.</h1><p>Revisit your reflections and see what’s getting easier.</p></div><button class="button" data-lesson="${escapeHtml(next.key)}">New practice ${icon("arrow")}</button></section>${
    logs.length
      ? `<div class="journal-list">${logs
          .map((log) => {
            const lesson = logLesson(log);
            const legacy =
              log.lesson_key === "legacy.6" ||
              (log.lesson_key == null && log.day === 6);
            const title = legacy
              ? "Integration & Recap (legacy)"
              : lesson?.title || "Practice";
            const eyebrow = legacy
              ? `INTEGRATION & RECAP (LEGACY) · ${journalDate(log.created_at)}`
              : `${lesson?.key || log.lesson_key || "LESSON"} · ${journalDate(log.created_at)}`;
            return `<article class="journal-entry"><div class="eyebrow">${escapeHtml(eyebrow)}</div><h3>${escapeHtml(title)}</h3><div class="journal-meta"><span>${log.duration_minutes} min practiced</span><span>Confidence ${log.confidence_level ?? "—"}/10</span><span>Energy ${log.energy_level ?? "—"}/10</span></div><p>${escapeHtml(log.notes || "You made time to practice. That counts.")}</p></article>`;
          })
          .join("")}</div>`
      : `<section class="empty">${icon("book")}<h2>Your first entry is waiting.</h2><p>Complete a practice and save a reflection.<br>You’ll find your sessions and personal insights here.</p><button class="button" data-lesson="${escapeHtml(next.key)}">Start your first practice ${icon("arrow")}</button></section>`
  }`;
  main.insertAdjacentHTML("beforeend", '<div id="journal-recordings"></div>');
  recordings.mountJournal();
}

function openPractice(lessonKey) {
  const lesson = findLesson(lessonKey);
  session = sessions.get(lessonKey) || {
    lesson,
    step: 0,
    remaining: lesson.durationSeconds,
    elapsed: 0,
    running: false,
    reflection: null,
    logSaved: false,
  };
  sessions.set(lessonKey, session);
  renderSession();
}

function stopTimer() {
  if (session?.running) {
    const delta = Math.max(0, (Date.now() - session.startedAt) / 1000);
    session.elapsed += delta;
    session.remaining = Math.max(0, session.remaining - delta);
    session.running = false;
  }
  clearInterval(timer);
}

function timerText() {
  const seconds = Math.ceil(session.remaining);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function startTimer() {
  session.running = true;
  session.startedAt = Date.now();
  const initialRemaining = session.remaining;
  document.querySelector("#toggle-timer").textContent = "Pause";
  timer = setInterval(() => {
    const left = Math.max(
      0,
      initialRemaining - (Date.now() - session.startedAt) / 1000,
    );
    document.querySelector("#timer-time").textContent =
      `${String(Math.floor(Math.ceil(left) / 60)).padStart(2, "0")}:${String(Math.ceil(left) % 60).padStart(2, "0")}`;
    if (left === 0) {
      stopTimer();
      renderSession();
      notify("Practice time complete. Ready to reflect?");
    }
  }, 200);
}

function neighbor(lesson, offset) {
  if (lesson.kind === "legacy") return null;
  const lessons = curriculum();
  const index = lessons.findIndex((item) => item.key === lesson.key);
  return lessons[index + offset] || null;
}

function renderSession() {
  recordings.dispose();
  const { lesson, step } = session;
  const previous = neighbor(lesson, -1);
  const next = neighbor(lesson, 1);
  const position = curriculum().findIndex((item) => item.key === lesson.key);
  const place =
    lesson.kind === "legacy"
      ? "Kept with your earlier practice"
      : `Lesson ${position + 1} of ${curriculum().length}`;
  main.innerHTML = `<div class="day-navigation"><a href="#workshop" class="back-link" aria-label="Back to workshop">← Back to workshop</a><div class="day-pagination">${previous ? `<a href="#lesson/${escapeHtml(previous.key)}" aria-label="Previous lesson">← ${escapeHtml(previous.key)}</a>` : ""}<span>${escapeHtml(place)}</span>${next ? `<a href="#lesson/${escapeHtml(next.key)}" aria-label="Next lesson">${escapeHtml(next.key)} →</a>` : ""}</div></div><section class="day-heading"><div class="eyebrow">${escapeHtml(lessonEyebrow(lesson))}</div><h1 id="practice-title" tabindex="-1">${escapeHtml(lesson.kind === "legacy" ? lesson.displayTitle : lesson.title)}</h1><p>${escapeHtml(lesson.focus)}</p><span class="pill">${icon("clock")} ${escapeHtml(lesson.exerciseDuration)}</span></section><div class="day-layout"><section class="practice-panel" aria-label="Guided practice">${step < 3 ? `<div class="stepper" aria-label="Practice steps">${["Prepare", "Practice", "Reflect"].map((name, index) => `<span class="${index === step ? "active" : ""}" ${index === step ? 'aria-current="step"' : ""}>${index + 1}. ${name}</span>`).join("")}</div>` : ""}<div class="practice-body" id="session-body"></div><div id="recording-slot"></div></section><aside class="day-support" aria-label="Learning support">${views.renderResources(lesson, icon, escapeHtml)}<div class="coach-note"><h3>One step at a time</h3>Prepare your ideas, make room to practice, then reflect on one thing you want to improve. You can revisit any lesson whenever you like.</div></aside></div>`;
  const body = main.querySelector("#session-body");
  const resources = main.querySelector(".learning-resources");
  if (resources) resources.open = true;
  if (step === 0)
    body.innerHTML = `<p>${escapeHtml(lesson.presentation)}</p><h3>Here’s your exercise</h3><ol class="instructions">${lesson.exercise.map((stepText) => `<li>${escapeHtml(stepText)}</li>`).join("")}</ol><div class="coach-note">${icon("video")} Use the recording panel below to capture video or audio, or upload a take you already have. Review it before saving it to this lesson.</div><div class="practice-actions"><button class="button secondary" id="close-lesson">Back to workshop</button><button class="button" id="begin-practice">Let’s practice ${icon("arrow")}</button></div><p class="form-error" role="alert"></p>`;
  if (step === 1)
    body.innerHTML = `<div class="timer"><div class="eyebrow">${session.remaining === 0 ? "NICE WORK. TAKE A BREATH." : "GIVE YOURSELF ROOM TO SPEAK"}</div><div class="timer-time" id="timer-time" role="timer" aria-label="Time remaining">${timerText()}</div><div class="timer-controls"><button class="button" id="toggle-timer" ${session.remaining === 0 ? "disabled" : ""}>${session.running ? "Pause" : session.elapsed ? "Resume timer" : "Start timer"}</button><button class="button secondary" id="reset-timer">Reset</button></div><p>${escapeHtml(lesson.exercise[0])}</p></div><details open><summary>Your exercise reminders</summary><ul>${lesson.exercise
      .slice(1)
      .map((stepText) => `<li>${escapeHtml(stepText)}</li>`)
      .join(
        "",
      )}</ul></details><div class="practice-actions"><button class="button secondary" id="back-prepare">Review instructions</button><button class="button" id="finish-practice">Finish & reflect ${icon("arrow")}</button></div>`;
  if (step === 2) {
    const draft = session.reflection || {
      minutes: Math.max(1, Math.min(180, Math.ceil(session.elapsed / 60))),
      confidence: "",
      energy: "",
      rating: lesson.progress.selfRating || "",
      notes: "",
    };
    body.innerHTML = `<h3>What did you notice?</h3><p>If you recorded, watch once on mute for body language, then listen for pacing and filler words. Use these prompts to guide your self-review.</p><ul class="reflect-prompts">${lesson.reflection.map((prompt) => `<li>${escapeHtml(prompt)}</li>`).join("")}</ul><form id="reflection-form"><div class="form-grid"><div><label for="minutes">Minutes practiced</label><input id="minutes" name="minutes" type="number" min="1" max="180" required value="${draft.minutes}"></div><div><label for="confidence">Confidence (1–10)</label><input id="confidence" name="confidence" type="number" min="1" max="10" placeholder="Optional" value="${draft.confidence}"></div><div><label for="energy">Energy (1–10)</label><input id="energy" name="energy" type="number" min="1" max="10" placeholder="Optional" value="${draft.energy}"></div></div><label for="rating">Overall self-rating (1–10, optional)</label><input id="rating" name="rating" type="number" min="1" max="10" value="${draft.rating}" placeholder="How did this exercise feel?"><label for="notes">Your reflection <span style="font-weight:400">(optional)</span></label><textarea id="notes" name="notes" placeholder="One thing that went well. One thing to try next time…">${escapeHtml(draft.notes)}</textarea>${lesson.progress.notes ? `<details><summary>Your previous notes</summary><p>${escapeHtml(lesson.progress.notes)}</p></details>` : ""}<p class="form-error" role="alert"></p><div class="practice-actions"><button type="button" class="button secondary" id="back-practice">Keep practicing</button><button class="button" type="submit">Save & complete lesson ${icon("check")}</button></div></form>`;
    body.querySelector("form").addEventListener("submit", saveSession);
    if (session.logSaved)
      body.querySelectorAll("input,textarea").forEach((field) => {
        field.disabled = true;
      });
  }
  if (step === 3) {
    const lessons = curriculum();
    const upcoming =
      lessons.find(
        (item, index) =>
          index > lessons.findIndex((entry) => entry.key === lesson.key) &&
          item.progress.status !== "completed",
      ) || lessons.find((item) => item.progress.status !== "completed");
    const doneLabel =
      lesson.kind === "checkpoint"
        ? "CHECKPOINT COMPLETE"
        : lesson.kind === "capstone"
          ? "CAPSTONE COMPLETE"
          : lesson.kind === "legacy"
            ? "PRACTICE COMPLETE"
            : `${lesson.key} COMPLETE`;
    body.innerHTML = `<div class="success"><div class="success-mark">${icon("check")}</div><div class="eyebrow">${escapeHtml(doneLabel)}</div><h2>You showed up for your voice.</h2><p>Your session and reflection are saved.<br>${upcoming ? `Up next: ${escapeHtml(upcoming.title)}. Come back whenever you’re ready.` : "You’ve completed every lesson in the six modules. Revisit any lesson to keep growing."}</p><div class="practice-actions"><button class="button secondary" id="view-journal">View your journal</button><button class="button secondary" id="practice-again">Practice again</button><button class="button" id="close-lesson">Back to workshop ${icon("arrow")}</button></div></div>`;
  }
  recordings.mount(lesson.key, step < 2);
  main.querySelector("#practice-title").focus({ preventScroll: true });
}

async function saveSession(event) {
  event.preventDefault();
  const form = event.target;
  if (!session.logSaved)
    session.reflection = Object.fromEntries(new FormData(form));
  const draft = session.reflection;
  const lesson = session.lesson;
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  button.textContent = "Saving…";
  form.querySelector("#back-practice").disabled = true;
  session.saving = true;
  try {
    if (!session.logSaved) {
      const log = await api("/api/logs", {
        lessonKey: lesson.key,
        durationMinutes: Number(draft.minutes),
        energyLevel: draft.energy ? Number(draft.energy) : null,
        confidenceLevel: draft.confidence ? Number(draft.confidence) : null,
        notes: draft.notes,
      });
      logs.unshift(log);
      session.logSaved = true;
      form.querySelectorAll("input,textarea").forEach((field) => {
        field.disabled = true;
      });
    }
    await api(
      `/api/progress/${encodeURIComponent(lesson.key)}`,
      {
        status: "completed",
        notes: draft.notes || lesson.progress.notes,
        selfRating: draft.rating ? Number(draft.rating) : null,
      },
      "PUT",
    );
    lesson.progress = {
      ...lesson.progress,
      status: "completed",
      notes: draft.notes || lesson.progress.notes,
      selfRating: draft.rating ? Number(draft.rating) : null,
    };
    session.step = 3;
    renderSession();
  } catch (error) {
    form.querySelector(".form-error").textContent =
      (session.logSaved
        ? "Your session is saved. Retry to mark the lesson complete. "
        : "") + error.message;
    button.disabled = false;
    button.textContent = "Retry save";
    form.querySelector("#back-practice").disabled = session.logSaved;
  } finally {
    session.saving = false;
  }
}

function rememberPractice() {
  recordings.stop();
  const form = main.querySelector("#reflection-form");
  if (form && session && !session.logSaved)
    session.reflection = Object.fromEntries(new FormData(form));
  stopTimer();
}

main.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button || button.disabled) return;
  switch (button.id) {
    case "close-lesson":
      location.hash = "workshop";
      break;
    case "begin-practice":
      button.disabled = true;
      session.saving = true;
      try {
        if (session.lesson.progress.status === "not_started") {
          await api(
            `/api/progress/${encodeURIComponent(session.lesson.key)}`,
            { ...session.lesson.progress, status: "in_progress" },
            "PUT",
          );
          session.lesson.progress.status = "in_progress";
        }
        session.step = 1;
        renderSession();
      } catch (error) {
        main.querySelector(".form-error").textContent = error.message;
        button.disabled = false;
      } finally {
        session.saving = false;
      }
      break;
    case "toggle-timer":
      if (session.running) {
        stopTimer();
        renderSession();
      } else startTimer();
      break;
    case "reset-timer":
      stopTimer();
      session.remaining = session.lesson.durationSeconds;
      renderSession();
      break;
    case "back-prepare":
      recordings.stop();
      recordings.dispose();
      recordings.resetFeedback();
      stopTimer();
      session.step = 0;
      renderSession();
      break;
    case "finish-practice":
      recordings.stop();
      stopTimer();
      session.step = 2;
      renderSession();
      break;
    case "back-practice":
      session.reflection = Object.fromEntries(
        new FormData(main.querySelector("form")),
      );
      session.step = 1;
      renderSession();
      break;
    case "practice-again":
      sessions.delete(session.lesson.key);
      openPractice(session.lesson.key);
      break;
    case "view-journal":
      location.hash = "journal";
      break;
  }
});

main.addEventListener("click", (event) => {
  const button = event.target.closest("[data-lesson]");
  if (button) location.hash = `lesson/${button.dataset.lesson}`;
  if (event.target.closest("#retry-load")) load();
});

window.addEventListener("hashchange", () => {
  if (session?.saving) {
    history.replaceState(null, "", currentHash || "#workshop");
    notify("Your progress is saving. Please wait a moment.");
    return;
  }
  rememberPractice();
  currentHash = location.hash;
  if (course) {
    render();
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
});

document.querySelector(".skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus();
});

document.querySelector("#logout-button").addEventListener("click", async () => {
  try {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (!response.ok && response.status !== 401)
      throw new Error("Could not log out");
    recordings.stop();
    stopTimer();
    sessions.clear();
    session = null;
    course = undefined;
    logs = [];
    authUser = null;
    history.replaceState(null, "", "#workshop");
    renderAuth();
  } catch {
    notify("Could not log out. Please retry.");
  }
});

window.addEventListener("beforeunload", (event) => {
  if ([...sessions.values()].some((item) => item.step > 0 && item.step < 3)) {
    event.preventDefault();
    event.returnValue = "";
  }
});

document
  .querySelectorAll("[data-icon]")
  .forEach((element) => (element.innerHTML = icon(element.dataset.icon)));

async function load() {
  try {
    authUser = await api("/api/auth/me");
    await loadCourse();
  } catch (error) {
    if (error.message === "Please sign in to continue.") {
      renderAuth();
      return;
    }
    main.innerHTML = `<section class="empty"><h1>Let’s try that again.</h1><p>We couldn’t load your workshop. Your saved progress is still here.</p><p>${escapeHtml(error.message)}</p><button class="button" id="retry-load">Retry</button></section>`;
  }
}

load();
