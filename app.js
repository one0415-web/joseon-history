import { kings, MNEMONIC } from './data.js';

const app = document.getElementById('app');
const tabs = Array.from(document.querySelectorAll('.tab'));
const STATS_KEY = 'joseon-quiz-stats-v1';
const FAVORITES_KEY = 'joseon-favorites-v1';
const NOTES_KEY = 'joseon-wrong-notes-v1';
const ACCENTS = ['#B4412B', '#2F6B5F', '#B98A2F', '#4A5A8A', '#8A4A6B', '#3F6B3F'];

function shuffle(items) {
  const copy = [...items];

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    const current = copy[index];
    copy[index] = copy[randomIndex];
    copy[randomIndex] = current;
  }

  return copy;
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장이 막힌 환경에서는 현재 상태만 유지한다.
  }
}

function readStats() {
  const parsed = readJson(STATS_KEY, null);

  if (parsed && typeof parsed.correct === 'number' && typeof parsed.total === 'number') {
    return {
      correct: parsed.correct,
      total: parsed.total,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
    };
  }

  return { correct: 0, total: 0, bestStreak: 0 };
}

function saveStats(stats) {
  writeJson(STATS_KEY, stats);
}

function readFavorites() {
  const parsed = readJson(FAVORITES_KEY, []);
  return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'number') : [];
}

function readNotes() {
  const parsed = readJson(NOTES_KEY, []);

  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed.filter(
    (note) =>
      note &&
      typeof note.key === 'string' &&
      typeof note.kingId === 'number' &&
      typeof note.title === 'string' &&
      typeof note.year === 'number',
  );
}

function makeQuiz() {
  const pool = [];

  for (const king of kings) {
    for (const event of king.events) {
      const text = `${event.title} ${event.detail}`;
      const mentionsKing = kings.some((other) => text.includes(other.name));

      if (!mentionsKing) {
        pool.push({ event, king });
      }
    }
  }

  const pick = pool[Math.floor(Math.random() * pool.length)];
  const others = shuffle(kings.filter((king) => king.id !== pick.king.id)).slice(0, 3);

  return {
    event: pick.event,
    answerId: pick.king.id,
    options: shuffle([pick.king, ...others]),
    selectedId: null,
    noteKey: null,
  };
}

function makeQuizFromNote(note) {
  const king = kings.find((item) => item.id === note.kingId);

  if (!king) {
    return makeQuiz();
  }

  const others = shuffle(kings.filter((item) => item.id !== king.id)).slice(0, 3);

  return {
    event: { year: note.year, title: note.title, detail: note.detail ?? '' },
    answerId: king.id,
    options: shuffle([king, ...others]),
    selectedId: null,
    noteKey: note.key,
  };
}

function dailyPick(offset) {
  const pool = kings.flatMap((king) => king.events.map((event) => ({ event, king })));
  const now = new Date();
  const seed = now.getFullYear() * 372 + (now.getMonth() + 1) * 31 + now.getDate() + offset;

  return pool[((seed % pool.length) + pool.length) % pool.length];
}

function reignLabel(king) {
  return `${king.reign[0]}–${king.reign[1]}`;
}

function escapeAttr(value) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function noteKeyFor(kingId, event) {
  return `${kingId}|${event.year}|${event.title}`;
}

function addWrongNote(kingId, event) {
  const key = noteKeyFor(kingId, event);
  const existing = state.wrongNotes.find((note) => note.key === key);

  if (existing) {
    existing.count += 1;
  } else {
    state.wrongNotes.unshift({
      key,
      kingId,
      year: event.year,
      title: event.title,
      detail: event.detail,
      count: 1,
    });
  }

  writeJson(NOTES_KEY, state.wrongNotes);
}

function removeWrongNote(key) {
  state.wrongNotes = state.wrongNotes.filter((note) => note.key !== key);
  writeJson(NOTES_KEY, state.wrongNotes);
}

function toggleFavorite(id) {
  if (state.favorites.has(id)) {
    state.favorites.delete(id);
  } else {
    state.favorites.add(id);
  }

  writeJson(FAVORITES_KEY, [...state.favorites]);
}

const state = {
  view: 'kings',
  query: '',
  expanded: new Set(),
  favorites: new Set(readFavorites()),
  favoritesOnly: false,
  filter: 'all',
  quiz: makeQuiz(),
  stats: readStats(),
  combo: 0,
  wrongNotes: readNotes(),
  dailyOffset: 0,
};

function kingIllustration(king) {
  if (king.image) {
    return `<img class="king-art king-photo" src="${king.image}" alt="${king.name} 초상" loading="lazy" />`;
  }

  const accent = ACCENTS[(king.id - 1) % ACCENTS.length];

  return `
    <svg class="king-art" viewBox="0 0 120 120" role="img" aria-label="${king.name} 삽화">
      <rect width="120" height="120" rx="26" fill="${accent}" fill-opacity="0.10" />
      <circle cx="60" cy="106" r="42" fill="${accent}" fill-opacity="0.14" />
      <path d="M28 120 Q34 86 60 86 Q86 86 92 120 Z" fill="${accent}" />
      <path d="M50 88 L60 104 L70 88 L66 84 L60 92 L54 84 Z" fill="#F8F2E5" />
      <circle cx="60" cy="66" r="17" fill="#F1D2B0" />
      <path d="M48 78 Q60 85 72 78" stroke="#D9A97F" stroke-width="2" fill="none" stroke-linecap="round" />
      <path d="M42 46 H78 V52 H42 Z" fill="#26313A" />
      <path d="M46 46 Q60 24 74 46 Z" fill="#26313A" />
      <rect x="26" y="47" width="14" height="4" rx="2" fill="#26313A" />
      <rect x="80" y="47" width="14" height="4" rx="2" fill="#26313A" />
      <rect x="54" y="49" width="12" height="8" rx="2" fill="#F1D2B0" />
    </svg>`;
}

function mnemonicChips() {
  return kings
    .map((king, index) => {
      const active = state.expanded.has(king.id) ? ' is-active' : '';
      const gap = (index + 1) % 7 === 0 && index < kings.length - 1 ? '<span class="chip-gap" aria-hidden="true"></span>' : '';

      return `<button class="chip${active}" data-chip="${king.id}" title="${king.name} · ${reignLabel(king)}">${king.syllable}</button>${gap}`;
    })
    .join('');
}

function todayCard() {
  const pick = dailyPick(state.dailyOffset);

  return `
    <section class="today-card">
      <div class="today-top">
        <span class="today-eyebrow">오늘의 역사</span>
        <span class="today-year">${pick.event.year}</span>
      </div>
      <h2 class="today-title">${pick.event.title}</h2>
      <p class="today-detail">${pick.event.detail}</p>
      <div class="today-foot">
        <span>${pick.king.name} · ${reignLabel(pick.king)}</span>
        <button class="today-next" data-daily-next>다른 장면 보기</button>
      </div>
    </section>`;
}

function filteredKings() {
  const query = state.query.trim().toLowerCase();

  return kings.filter((king) => {
    if (state.favoritesOnly && !state.favorites.has(king.id)) {
      return false;
    }

    if (!query) {
      return true;
    }

    const text = [
      king.name,
      king.summary,
      `${king.reign[0]} ${king.reign[1]}`,
      ...king.events.flatMap((event) => [event.title, event.detail, String(event.year)]),
      ...king.world.flatMap((event) => [event.title, event.detail, String(event.year)]),
    ]
      .join(' ')
      .toLowerCase();

    return text.includes(query);
  });
}

function eventRow(event, type) {
  return `
    <li class="event-row ${type}">
      <span class="event-year">${event.year}</span>
      <span class="event-text">
        <strong>${event.title}</strong>
        <span>${event.detail}</span>
      </span>
    </li>`;
}

function kingCard(king) {
  const expanded = state.expanded.has(king.id);
  const favorite = state.favorites.has(king.id);
  const koreaEvents = [...king.events].sort((a, b) => a.year - b.year);
  const worldEvents = [...king.world].sort((a, b) => a.year - b.year);

  return `
    <article class="king-card${expanded ? ' is-open' : ''}">
      <div class="king-head">
        <button class="king-toggle" data-king="${king.id}" aria-expanded="${expanded}">
          <span class="seal">${king.syllable}</span>
          <span class="king-head-main">
            <span class="king-name">${king.name}<span class="king-rank">${king.rank}</span><span class="king-realname">본명 ${king.realName}</span><span class="king-life">${king.life[0]}–${king.life[1]}</span></span>
            <span class="king-reign">${reignLabel(king)} · 재위 ${king.reign[1] - king.reign[0]}년</span>
          </span>
          <span class="chevron" aria-hidden="true">${expanded ? '▴' : '▾'}</span>
        </button>
        <button class="star${favorite ? ' is-fav' : ''}" data-fav="${king.id}" aria-pressed="${favorite}" aria-label="${king.name} 즐겨찾기">
          ${favorite ? '★' : '☆'}
        </button>
      </div>
      ${
        expanded
          ? `<div class="king-body">
              <div class="king-portrait">
                ${kingIllustration(king)}
                <div class="king-portrait-text">
                  <span class="king-portrait-label">${king.name} · ${king.rank}</span>
                  <span class="king-portrait-age">즉위 만 ${king.crownedAge}세</span>
                  <p>${king.summary}</p>
                </div>
              </div>
              <h3 class="event-heading">조선의 주요 사건</h3>
              <ul class="event-list">${koreaEvents.map((event) => eventRow(event, 'korea')).join('')}</ul>
              <h3 class="event-heading world">같은 시기 세계사</h3>
              <ul class="event-list">${worldEvents.map((event) => eventRow(event, 'world')).join('')}</ul>
            </div>`
          : ''
      }
    </article>`;
}

function kingListHtml() {
  const list = filteredKings();
  const tools = `
    <div class="list-tools">
      <span class="list-count">${list.length}명의 왕</span>
      <button class="fav-filter${state.favoritesOnly ? ' is-active' : ''}" data-fav-filter>
        ★ 즐겨찾기 ${state.favorites.size}
      </button>
    </div>`;

  if (list.length === 0) {
    return `${tools}<p class="empty">${
      state.favoritesOnly ? '즐겨찾기한 왕이 없어요. 왕 카드의 별을 눌러 추가해 보세요.' : '검색 결과가 없어요. 다른 단어나 연도로 찾아보세요.'
    }</p>`;
  }

  return tools + list.map(kingCard).join('');
}

function renderKings() {
  app.innerHTML = `
    <header class="hero">
      <p class="hero-eyebrow">1392–1910 · 조선 왕조</p>
      <h1>조선 왕조사</h1>
      <p class="mnemonic-line">${MNEMONIC}</p>
      <p class="hero-desc">27명의 왕과 그 시대의 조선·세계사를 한눈에.</p>
    </header>

    ${todayCard()}

    <section class="section">
      <div class="section-title">
        <h2>왕 계보</h2>
        <span>글자를 누르면 해당 왕으로 이동</span>
      </div>
      <div class="mnemonic-chips">${mnemonicChips()}</div>
    </section>

    <section class="section">
      <label class="search">
        <span aria-hidden="true">⌕</span>
        <input id="search-input" type="search" placeholder="왕 이름, 사건, 연도로 검색" value="${escapeAttr(state.query)}" />
      </label>
      <div id="king-list">${kingListHtml()}</div>
      <p class="footnote">대표 사건을 간추린 학습용 연표입니다.</p>
    </section>`;

  document.getElementById('search-input').addEventListener('input', (event) => {
    state.query = event.target.value;
    document.getElementById('king-list').innerHTML = kingListHtml();
  });
}

function timelineItems() {
  const items = [];

  for (const king of kings) {
    for (const event of king.events) {
      items.push({ ...event, king, type: 'korea' });
    }
    for (const event of king.world) {
      items.push({ ...event, king, type: 'world' });
    }
  }

  return items
    .filter((item) => state.filter === 'all' || item.type === state.filter)
    .sort((a, b) => a.year - b.year || (a.type === 'korea' ? -1 : 1));
}

function renderTimeline() {
  const items = timelineItems();
  const centuries = [...new Set(items.map((item) => Math.floor(item.year / 100) * 100))];
  const rows = [];
  let currentCentury = null;

  for (const item of items) {
    const centuryStart = Math.floor(item.year / 100) * 100;

    if (centuryStart !== currentCentury) {
      currentCentury = centuryStart;
      rows.push(`
        <li class="century-row" id="century-${centuryStart}">
          <span>${centuryStart}년대</span>
          <small>${Math.floor(centuryStart / 100) + 1}세기</small>
        </li>`);
    }

    rows.push(`
      <li class="timeline-item ${item.type}">
        <span class="timeline-year">${item.year}</span>
        <span class="timeline-dot" aria-hidden="true"></span>
        <div class="timeline-body">
          <span class="timeline-meta">${item.king.name} · ${item.type === 'korea' ? '조선' : '세계사'}</span>
          <strong>${item.title}</strong>
          <p>${item.detail}</p>
        </div>
      </li>`);
  }

  app.innerHTML = `
    <header class="page-head">
      <h1>연표</h1>
      <p>조선과 세계의 사건을 연도순으로 모았습니다. 시대를 골라 바로 이동해 보세요.</p>
    </header>

    <div class="segmented" role="tablist" aria-label="연표 필터">
      ${[
        ['all', '전체'],
        ['korea', '조선'],
        ['world', '세계사'],
      ]
        .map(([value, label]) => `<button class="${state.filter === value ? 'is-active' : ''}" data-filter="${value}">${label}</button>`)
        .join('')}
    </div>

    <div class="century-chips" aria-label="시대 바로가기">
      ${centuries.map((start) => `<button data-century="${start}">${Math.floor(start / 100) + 1}세기</button>`).join('')}
    </div>

    <ol class="timeline">${rows.join('')}</ol>`;

  window.scrollTo(0, 0);
}

function notesSection() {
  return `
    <section class="notes-card">
      <div class="notes-head">
        <h2>오답노트 <span class="notes-count">${state.wrongNotes.length}</span></h2>
        ${state.wrongNotes.length ? '<button class="notes-clear" data-clear-notes>비우기</button>' : ''}
      </div>
      ${
        state.wrongNotes.length === 0
          ? '<p class="empty small">틀린 문제가 여기에 쌓여요.</p>'
          : `<ul class="note-list">
              ${state.wrongNotes
                .map((note, index) => {
                  const king = kings.find((item) => item.id === note.kingId);

                  return `<li class="note-item">
                    <div class="note-main">
                      <strong>${note.title}</strong>
                      <span>${note.year} · ${king ? king.name : '?'}${note.count > 1 ? ` · ${note.count}번 틀림` : ''}</span>
                    </div>
                    <button class="note-retry" data-retry-note="${index}">다시 풀기</button>
                  </li>`;
                })
                .join('')}
            </ul>`
      }
    </section>`;
}

function renderQuiz() {
  const quiz = state.quiz;
  const answer = kings.find((king) => king.id === quiz.answerId);
  const answered = quiz.selectedId !== null;
  const correct = quiz.selectedId === quiz.answerId;
  const accuracy = state.stats.total === 0 ? 0 : Math.round((state.stats.correct / state.stats.total) * 100);

  app.innerHTML = `
    <header class="page-head">
      <h1>퀴즈</h1>
      <p>사건을 보고 그 시대의 왕을 맞혀보세요.</p>
    </header>

    <section class="quiz-card">
      <div class="quiz-top">
        <span class="quiz-score">정답 ${state.stats.correct} / ${state.stats.total} · 정답률 ${accuracy}%</span>
        <span class="quiz-streak">연속 ${state.combo} · 최고 ${state.stats.bestStreak}</span>
      </div>

      <p class="quiz-label">이 사건이 일어난 왕은?</p>
      <h2 class="quiz-title">${quiz.event.title}</h2>
      <p class="quiz-detail">${quiz.event.detail}</p>

      <div class="quiz-options">
        ${quiz.options
          .map((king) => {
            let className = '';

            if (answered) {
              if (king.id === quiz.answerId) {
                className = ' is-correct';
              } else if (king.id === quiz.selectedId) {
                className = ' is-wrong';
              }
            }

            return `<button class="quiz-option${className}" data-option="${king.id}" ${answered ? 'disabled' : ''}>
              ${king.name}
              <span>${reignLabel(king)}</span>
            </button>`;
          })
          .join('')}
      </div>

      ${
        answered
          ? `<div class="quiz-result ${correct ? 'ok' : 'no'}">
              ${correct ? '정답!' : '아쉬워요.'} 정답은 <strong>${answer.name}</strong> (${reignLabel(answer)}).
              ${quiz.noteKey && correct ? ' 오답노트에서 지웠어요.' : ''}
            </div>
            <button class="primary-btn" data-next>다음 문제</button>`
          : ''
      }
    </section>

    ${notesSection()}

    <button class="ghost-btn" data-reset-quiz>퀴즈 기록 초기화</button>`;
}

function render() {
  tabs.forEach((tab) => tab.classList.toggle('is-active', tab.dataset.view === state.view));

  if (state.view === 'kings') {
    renderKings();
  } else if (state.view === 'timeline') {
    renderTimeline();
  } else {
    renderQuiz();
  }
}

function rerenderKeepingScroll() {
  const scrollY = window.scrollY;
  render();
  window.scrollTo(0, scrollY);
}

document.addEventListener('click', (event) => {
  const target = event.target;
  const tab = target.closest('[data-view]');

  if (tab) {
    state.view = tab.dataset.view;
    render();
    window.scrollTo(0, 0);
    return;
  }

  const favorite = target.closest('[data-fav]');

  if (favorite) {
    toggleFavorite(Number(favorite.dataset.fav));
    rerenderKeepingScroll();
    return;
  }

  const favoriteFilter = target.closest('[data-fav-filter]');

  if (favoriteFilter) {
    state.favoritesOnly = !state.favoritesOnly;
    rerenderKeepingScroll();
    return;
  }

  const dailyNext = target.closest('[data-daily-next]');

  if (dailyNext) {
    state.dailyOffset += 1;
    rerenderKeepingScroll();
    return;
  }

  const chip = target.closest('[data-chip]');

  if (chip) {
    const id = Number(chip.dataset.chip);
    state.view = 'kings';
    state.query = '';

    if (state.expanded.has(id)) {
      state.expanded.delete(id);
    } else {
      state.expanded.add(id);
    }

    render();
    requestAnimationFrame(() => {
      document.querySelector(`[data-king="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return;
  }

  const kingHead = target.closest('[data-king]');

  if (kingHead) {
    const id = Number(kingHead.dataset.king);

    if (state.expanded.has(id)) {
      state.expanded.delete(id);
    } else {
      state.expanded.add(id);
    }

    rerenderKeepingScroll();
    return;
  }

  const filter = target.closest('[data-filter]');

  if (filter) {
    state.filter = filter.dataset.filter;
    rerenderKeepingScroll();
    return;
  }

  const century = target.closest('[data-century]');

  if (century) {
    document.getElementById(`century-${century.dataset.century}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  const option = target.closest('[data-option]');

  if (option && state.quiz.selectedId === null) {
    const id = Number(option.dataset.option);
    state.quiz.selectedId = id;

    if (id === state.quiz.answerId) {
      state.combo += 1;
      state.stats.bestStreak = Math.max(state.stats.bestStreak, state.combo);

      if (state.quiz.noteKey) {
        removeWrongNote(state.quiz.noteKey);
      }
    } else {
      state.combo = 0;
      addWrongNote(state.quiz.answerId, state.quiz.event);
    }

    state.stats.total += 1;
    if (id === state.quiz.answerId) {
      state.stats.correct += 1;
    }
    saveStats(state.stats);
    rerenderKeepingScroll();
    return;
  }

  if (target.closest('[data-next]')) {
    state.quiz = makeQuiz();
    rerenderKeepingScroll();
    return;
  }

  const retryNote = target.closest('[data-retry-note]');

  if (retryNote) {
    const note = state.wrongNotes[Number(retryNote.dataset.retryNote)];

    if (note) {
      state.quiz = makeQuizFromNote(note);
      rerenderKeepingScroll();
    }
    return;
  }

  if (target.closest('[data-clear-notes]')) {
    if (window.confirm('오답노트를 비울까요?')) {
      state.wrongNotes = [];
      writeJson(NOTES_KEY, state.wrongNotes);
      rerenderKeepingScroll();
    }
    return;
  }

  if (target.closest('[data-reset-quiz]')) {
    if (window.confirm('퀴즈 기록을 초기화할까요?')) {
      state.stats = { correct: 0, total: 0, bestStreak: 0 };
      state.combo = 0;
      saveStats(state.stats);
      state.quiz = makeQuiz();
      rerenderKeepingScroll();
    }
  }
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
