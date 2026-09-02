(function () {
  const materials = (window.SENCIR_MATERIALS || []).map((item, index) => {
    const dimensionTags = splitTags(item.dimensions);
    const issueTags = splitTags(item.issues);
    const searchTags = uniqueTags([
      item.category,
      item.classType,
      item.subject,
      item.learningStage,
      ...dimensionTags,
      ...issueTags,
    ]);

    return {
      ...item,
      order: index,
      dimensionTags,
      issueTags,
      searchTags,
      searchText: [
        item.title,
        item.category,
        item.classType,
        item.subject,
        item.learningStage,
        item.dimensions,
        item.issues,
        item.authors,
        item.publisher,
      ].join(" ").toLowerCase(),
    };
  });

  const sourceMeta = window.SENCIR_SOURCE_META || {};
  const sourceBase = "https://sencir.spc.ntnu.edu.tw/GoWeb/include/index.php";

  const stages = [
    {
      id: "junior",
      label: "國中",
      shortLabel: "國中",
      stageNeedle: "第四階段Ⅳ",
      hint: "對應原站「第四階段Ⅳ」。",
      originalStage: "第四階段Ⅳ",
    },
    {
      id: "senior1",
      label: "高一",
      shortLabel: "高一",
      stageNeedle: "第五階段Ⅴ",
      hint: "原站高中多以「第五階段Ⅴ」統整；本入口會優先排序明確含高一／十年級字樣的教材。",
      originalStage: "第五階段Ⅴ",
      gradePattern: /(高一|十年級|10\s*年級|高中一|高中職一|高級中等學校一)/,
    },
    {
      id: "senior2",
      label: "高二",
      shortLabel: "高二",
      stageNeedle: "第五階段Ⅴ",
      hint: "原站高中多以「第五階段Ⅴ」統整；本入口會優先排序明確含高二／十一年級字樣的教材。",
      originalStage: "第五階段Ⅴ",
      gradePattern: /(高二|十一年級|11\s*年級|高中二|高中職二|高級中等學校二)/,
    },
    {
      id: "senior3",
      label: "高三",
      shortLabel: "高三",
      stageNeedle: "第五階段Ⅴ",
      hint: "原站高中多以「第五階段Ⅴ」統整；本入口會優先排序明確含高三／十二年級字樣的教材。",
      originalStage: "第五階段Ⅴ",
      gradePattern: /(高三|十二年級|12\s*年級|高中三|高中職三|高級中等學校三)/,
    },
  ];

  const subjectOrder = [
    "學習策略",
    "社會技巧",
    "生活管理",
    "職業教育",
    "溝通訓練",
    "情意發展",
    "功能性動作訓練",
    "輔助科技運用",
    "領導才能",
    "創造力",
    "獨立研究",
    "點字",
    "定向行動",
  ];

  const state = {
    stage: "junior",
    subject: "學習策略",
    dimension: "all",
    tags: [],
    keyword: "",
    sort: "relevance",
  };

  const el = {
    updatedAt: document.querySelector("#updatedAt"),
    stageOptions: document.querySelector("#stageOptions"),
    subjectOptions: document.querySelector("#subjectOptions"),
    dimensionOptions: document.querySelector("#dimensionOptions"),
    tagForm: document.querySelector("#tagForm"),
    tagInput: document.querySelector("#tagInput"),
    tagSuggestions: document.querySelector("#tagSuggestions"),
    stageHint: document.querySelector("#stageHint"),
    keywordSearch: document.querySelector("#keywordSearch"),
    resetButton: document.querySelector("#resetButton"),
    sortSelect: document.querySelector("#sortSelect"),
    resultTitle: document.querySelector("#resultTitle"),
    resultMeta: document.querySelector("#resultMeta"),
    activeTrail: document.querySelector("#activeTrail"),
    statsGrid: document.querySelector("#statsGrid"),
    resultsList: document.querySelector("#resultsList"),
    sourceSearchLink: document.querySelector("#sourceSearchLink"),
  };

  init();

  function init() {
    el.updatedAt.textContent = sourceMeta.scrapedAt
      ? `索引更新：${sourceMeta.scrapedAt}`
      : `索引筆數：${materials.length}`;
    el.keywordSearch.addEventListener("input", (event) => {
      state.keyword = event.target.value.trim().toLowerCase();
      render();
    });
    el.tagForm.addEventListener("submit", (event) => {
      event.preventDefault();
      addTag(el.tagInput.value);
      el.tagInput.value = "";
    });
    el.resetButton.addEventListener("click", () => {
      state.stage = "junior";
      state.subject = "學習策略";
      state.dimension = "all";
      state.tags = [];
      state.keyword = "";
      state.sort = "relevance";
      el.keywordSearch.value = "";
      el.sortSelect.value = "relevance";
      render();
    });
    el.sortSelect.addEventListener("change", (event) => {
      state.sort = event.target.value;
      renderResults();
    });
    render();
  }

  function render() {
    renderStages();
    ensureSubjectHasResults();
    ensureDimensionHasResults();
    renderSubjects();
    renderDimensions();
    renderTagSuggestions();
    renderTrail();
    renderStats();
    renderResults();
    updateSourceSearchLink();
  }

  function renderStages() {
    const selected = getStage();
    el.stageHint.textContent = selected.hint;
    el.stageOptions.replaceChildren(
      ...stages.map((stage) => {
        const count = materials.filter((item) => matchesStage(item, stage)).length;
        return makeOptionButton({
          label: stage.label,
          count,
          active: stage.id === state.stage,
          help: stage.originalStage,
          onClick: () => {
            state.stage = stage.id;
            state.dimension = "all";
            render();
          },
        });
      })
    );
  }

  function renderSubjects() {
    const stage = getStage();
    const counts = new Map();
    materials
      .filter((item) => matchesStage(item, stage))
      .forEach((item) => counts.set(item.subject || "未標示", (counts.get(item.subject || "未標示") || 0) + 1));

    const subjects = Array.from(counts.keys()).sort((a, b) => {
      const ai = subjectOrder.indexOf(a);
      const bi = subjectOrder.indexOf(b);
      if (ai !== -1 || bi !== -1) return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
      return a.localeCompare(b, "zh-Hant-TW");
    });

    el.subjectOptions.replaceChildren(
      ...subjects.map((subject) =>
        makeOptionButton({
          label: subject,
          count: counts.get(subject),
          active: subject === state.subject,
          muted: counts.get(subject) === 0,
          onClick: () => {
            state.subject = subject;
            state.dimension = "all";
            render();
          },
        })
      )
    );
  }

  function ensureSubjectHasResults() {
    const stage = getStage();
    const currentHasResult = materials.some((item) => matchesStage(item, stage) && normalizeSubject(item) === state.subject);
    if (currentHasResult) return;
    const fallback = subjectOrder.find((subject) =>
      materials.some((item) => matchesStage(item, stage) && normalizeSubject(item) === subject)
    );
    state.subject = fallback || "學習策略";
  }

  function renderDimensions() {
    const base = getBaseFiltered();
    const counts = new Map();
    base.forEach((item) => {
      const tags = item.dimensionTags.length ? item.dimensionTags : ["未標示向度"];
      tags.forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1));
    });

    const entries = [["all", base.length], ...Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-Hant-TW"))];
    el.dimensionOptions.replaceChildren(
      ...entries.map(([dimension, count]) =>
        makeChipButton({
          label: dimension === "all" ? "全部向度" : dimension,
          count,
          active: dimension === state.dimension,
          onClick: () => {
            state.dimension = dimension;
            render();
          },
        })
      )
    );
  }

  function ensureDimensionHasResults() {
    if (state.dimension === "all") return;
    const hasResult = getBaseFiltered().some((item) => matchesDimension(item, state.dimension));
    if (!hasResult) state.dimension = "all";
  }

  function renderTagSuggestions() {
    const source = getTagSuggestionSource();
    const counts = new Map();
    source.forEach((item) => {
      item.searchTags.forEach((tag) => {
        if (isActiveTag(tag)) return;
        counts.set(tag, (counts.get(tag) || 0) + 1);
      });
    });

    const suggestions = Array.from(counts.entries())
      .filter(([, count]) => count > 1)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-Hant-TW"))
      .slice(0, 24);

    if (!suggestions.length) {
      el.tagSuggestions.replaceChildren(createElement("span", "muted-text", "沒有可套用的標籤"));
      return;
    }

    el.tagSuggestions.replaceChildren(
      ...suggestions.map(([tag, count]) =>
        makeSearchTagButton({
          label: tag,
          count,
          active: false,
          onClick: () => addTag(tag),
        })
      )
    );
  }

  function renderTrail() {
    const stage = getStage();
    const labels = [
      stage.shortLabel,
      state.subject,
      state.dimension === "all" ? "全部向度" : state.dimension,
    ];
    if (state.keyword) labels.push(`關鍵字：${state.keyword}`);
    const items = labels.map((text) => createElement("span", "trail-item", text));
    state.tags.forEach((tag) => {
      const button = createElement("button", "trail-item trail-button", `${tag} ×`);
      button.type = "button";
      button.setAttribute("aria-label", `移除搜尋標籤 ${tag}`);
      button.addEventListener("click", () => removeTag(tag));
      items.push(button);
    });
    el.activeTrail.replaceChildren(...items);
  }

  function renderStats() {
    const filtered = getFiltered();
    const fileCount = filtered.filter((item) => item.files && item.files.length).length;
    const dimensionCount = new Set(filtered.flatMap((item) => item.dimensionTags)).size;
    const classTypeCount = new Set(filtered.map((item) => item.classType).filter(Boolean)).size;
    el.statsGrid.replaceChildren(
      statCard(filtered.length, "符合教材"),
      statCard(fileCount, "可直接下載"),
      statCard(dimensionCount, "涵蓋向度"),
      statCard(classTypeCount, "適用班型")
    );
  }

  function renderResults() {
    const filtered = sortRecords(getFiltered());
    const stage = getStage();
    el.resultTitle.textContent = `${stage.shortLabel}｜${state.subject}`;
    el.resultMeta.textContent = stage.gradePattern
      ? `${filtered.length} 筆教材。原站高中資料以第五階段為主，會依標題年級字樣優先排序。`
      : `${filtered.length} 筆教材。`;

    if (!filtered.length) {
      el.resultsList.replaceChildren(
        createElement("div", "empty-state", "目前沒有符合條件的教材。可以換一個向度，或用較短的關鍵字重新搜尋。")
      );
      return;
    }

    el.resultsList.replaceChildren(...filtered.map((item) => resultCard(item, stage)));
  }

  function resultCard(item, stage) {
    const card = createElement("article", "result-card");
    const top = createElement("div", "card-top");
    const main = createElement("div");
    const title = document.createElement("h3");
    const titleLink = document.createElement("a");
    titleLink.href = item.url;
    titleLink.target = "_blank";
    titleLink.rel = "noopener noreferrer";
    titleLink.innerHTML = highlight(item.title);
    title.appendChild(titleLink);

    const badges = createElement("div", "badge-row");
    badges.append(
      badge(item.subject, "subject"),
      badge(item.learningStage || "未標示階段", "stage"),
      badge(item.classType || "未標示班型"),
      badge(item.category || "未標示類別")
    );
    const grade = gradeBadge(item, stage);
    if (grade) badges.appendChild(badge(grade, "grade"));

    main.append(title, badges);

    const actions = createElement("div", "card-actions");
    if (item.files && item.files.length) {
      actions.appendChild(linkButton(item.files[0].url, "預覽", "preview-button"));
    }
    actions.appendChild(linkButton(item.url, "開啟原頁", "detail-link"));
    if (item.files && item.files.length) {
      item.files.slice(0, 2).forEach((file, index) => {
        actions.appendChild(linkButton(file.url, index === 0 ? "下載檔案" : `下載檔案 ${index + 1}`, "file-link"));
      });
    }
    top.append(main, actions);

    const meta = createElement("div", "card-meta");
    if (item.teachingTime) meta.appendChild(metaLine(`教學時間：${item.teachingTime}`));
    if (item.authors) meta.appendChild(metaLine(`編製者：${item.authors}`));
    if (item.dimensionTags.length) meta.appendChild(tagRow(item.dimensionTags, ""));
    if (item.issueTags.length) meta.appendChild(tagRow(item.issueTags.slice(0, 8), "issue"));
    card.append(top, meta);
    return card;
  }

  function getFiltered() {
    return getBaseFiltered().filter((item) => {
      if (!matchesDimension(item, state.dimension)) return false;
      if (!state.tags.every((tag) => matchesSearchTag(item, tag))) return false;
      if (!state.keyword) return true;
      return item.searchText.includes(state.keyword);
    });
  }

  function getTagSuggestionSource() {
    return getBaseFiltered().filter((item) => {
      if (!matchesDimension(item, state.dimension)) return false;
      if (!state.keyword) return true;
      return item.searchText.includes(state.keyword);
    });
  }

  function getBaseFiltered() {
    const stage = getStage();
    return materials.filter((item) => matchesStage(item, stage) && normalizeSubject(item) === state.subject);
  }

  function sortRecords(records) {
    const stage = getStage();
    return [...records].sort((a, b) => {
      if (state.sort === "title") return a.title.localeCompare(b.title, "zh-Hant-TW");
      if (state.sort === "stage") return (a.learningStage || "").localeCompare(b.learningStage || "", "zh-Hant-TW") || a.order - b.order;
      if (state.sort === "newest") return a.order - b.order;
      return relevanceScore(b, stage) - relevanceScore(a, stage) || a.order - b.order;
    });
  }

  function relevanceScore(item, stage) {
    let score = 0;
    if (stage.gradePattern && stage.gradePattern.test(item.searchText)) score += 120;
    if (item.files && item.files.length) score += 12;
    if (item.title.includes("教材(全)") || item.title.includes("教材（全）")) score -= 8;
    if (state.keyword && item.title.toLowerCase().includes(state.keyword)) score += 25;
    state.tags.forEach((tag) => {
      if (item.title.toLowerCase().includes(normalizeTerm(tag))) score += 16;
    });
    return score;
  }

  function matchesStage(item, stage) {
    return (item.learningStage || "").includes(stage.stageNeedle) || (stage.gradePattern && stage.gradePattern.test(item.searchText));
  }

  function matchesDimension(item, dimension) {
    if (dimension === "all") return true;
    if (dimension === "未標示向度") return item.dimensionTags.length === 0;
    return item.dimensionTags.includes(dimension);
  }

  function matchesSearchTag(item, tag) {
    return item.searchText.includes(normalizeTerm(tag));
  }

  function normalizeSubject(item) {
    return item.subject || "未標示";
  }

  function getStage() {
    return stages.find((stage) => stage.id === state.stage) || stages[0];
  }

  function gradeBadge(item, stage) {
    if (!stage.gradePattern) return "";
    return stage.gradePattern.test(item.searchText) ? `明確${stage.shortLabel}` : "第五階段共用";
  }

  function addTag(value) {
    const tag = value.trim();
    if (!tag || isActiveTag(tag)) return;
    state.tags.push(tag);
    render();
  }

  function removeTag(value) {
    const normalized = normalizeTerm(value);
    state.tags = state.tags.filter((tag) => normalizeTerm(tag) !== normalized);
    render();
  }

  function toggleTag(value) {
    if (isActiveTag(value)) {
      removeTag(value);
      return;
    }
    addTag(value);
  }

  function isActiveTag(value) {
    const normalized = normalizeTerm(value);
    return state.tags.some((tag) => normalizeTerm(tag) === normalized);
  }

  function updateSourceSearchLink() {
    const stage = getStage();
    const url = new URL(sourceBase);
    url.searchParams.set("Page", "6-5-3-1");
    url.searchParams.set("Cate03", state.subject);
    url.searchParams.append("h11[]", stage.originalStage);
    if (state.dimension !== "all" && state.dimension !== "未標示向度") {
      url.searchParams.append("h12[]", state.dimension);
    }
    el.sourceSearchLink.href = url.toString();
  }

  function splitTags(value) {
    if (!value) return [];
    return value
      .split(/[-、，,]/)
      .map((tag) => tag.trim())
      .filter(Boolean);
  }

  function uniqueTags(tags) {
    const seen = new Set();
    return tags
      .map((tag) => String(tag || "").trim())
      .filter(Boolean)
      .filter((tag) => {
        const normalized = normalizeTerm(tag);
        if (seen.has(normalized)) return false;
        seen.add(normalized);
        return true;
      });
  }

  function normalizeTerm(value) {
    return String(value || "").trim().toLowerCase();
  }

  function makeOptionButton({ label, count, active, muted, help, onClick }) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = ["option-button", active ? "is-active" : "", muted ? "is-muted" : ""].filter(Boolean).join(" ");
    button.setAttribute("aria-pressed", active ? "true" : "false");
    button.addEventListener("click", onClick);
    const row = createElement("span", "option-label");
    row.append(createElement("span", "", label), createElement("span", "option-count", `${count} 筆`));
    button.appendChild(row);
    if (help) button.appendChild(createElement("span", "option-help", help));
    return button;
  }

  function makeChipButton({ label, count, active, onClick }) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = ["chip-button", active ? "is-active" : ""].filter(Boolean).join(" ");
    button.setAttribute("aria-pressed", active ? "true" : "false");
    button.addEventListener("click", onClick);
    const row = createElement("span", "option-label");
    row.append(createElement("span", "", label), createElement("span", "option-count", `${count}`));
    button.appendChild(row);
    return button;
  }

  function makeSearchTagButton({ label, count, active, onClick }) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = ["tag tag-button", active ? "is-active" : ""].filter(Boolean).join(" ");
    button.setAttribute("aria-pressed", active ? "true" : "false");
    button.addEventListener("click", onClick);
    button.textContent = count ? `${label} ${count}` : label;
    return button;
  }

  function statCard(number, label) {
    const card = createElement("div", "stat-card");
    card.append(createElement("strong", "", String(number)), createElement("span", "", label));
    return card;
  }

  function tagRow(tags, type) {
    const row = createElement("div", "tag-row");
    tags.forEach((tag) => {
      row.appendChild(
        makeSearchTagButton({
          label: tag,
          count: 0,
          active: isActiveTag(tag),
          onClick: () => toggleTag(tag),
        })
      );
      if (type) row.lastElementChild.classList.add(type);
    });
    return row;
  }

  function metaLine(text) {
    return createElement("p", "", text);
  }

  function badge(text, type) {
    return createElement("span", type ? `badge ${type}` : "badge", text);
  }

  function linkButton(url, text, className) {
    const link = document.createElement("a");
    link.className = className;
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = text;
    return link;
  }

  function highlight(text) {
    if (!state.keyword) return escapeHtml(text);
    const escapedKeyword = state.keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escapedKeyword})`, "ig");
    return escapeHtml(text).replace(regex, "<mark>$1</mark>");
  }

  function escapeHtml(text) {
    return String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }
})();
