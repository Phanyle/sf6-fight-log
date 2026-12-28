"use strict";

const MIN_GAMES = 5; // これより少ない相手は勝率がぶれるので、グラフから外して表にだけ載せる
const MAX_MONTHS = 12;

const state = { stats: null, character: null, sort: "games" };
const $ = (id) => document.getElementById(id);
const percent = (t) => (t.games ? (t.wins / t.games) * 100 : 0);
const rate = (t) => `${percent(t).toFixed(1)}%`;
const record = (t) => `${t.wins}勝${t.games - t.wins}敗`;
const jpDate = (d) => d.split("-").map(Number).join("/");
const color = (character) => {
  const i = state.stats.characters.indexOf(character);
  return i < 8 ? `var(--s${i + 1})` : "var(--ink-2)";
};

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
}
function svg(tag, attrs = {}, text) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

function showTip(x, y, value, ...lines) {
  const tip = $("tip");
  tip.replaceChildren(el("strong", {}, value), ...lines.map((l) => el("span", {}, l)));
  tip.hidden = false;
  const box = tip.getBoundingClientRect();
  const left = Math.min(Math.max(8, x - box.width / 2), document.documentElement.clientWidth - box.width - 8);
  tip.style.left = `${left}px`;
  tip.style.top = `${y - box.height - 12 < 8 ? y + 16 : y - box.height - 12}px`;
}
const hideTip = () => { $("tip").hidden = true; };

function table(headers, rows) {
  const line = (cells, tag) => el("tr", {}, ...cells.map((c) => el(tag, {}, String(c))));
  return el("details", {}, el("summary", {}, "表で見る"),
    el("div", { class: "scroll" }, el("table", {},
      el("thead", {}, line(headers, "th")),
      el("tbody", {}, ...rows.map((r) => line(r, "td"))))));
}

function summary(data) {
  const item = (label, value, cls = "") =>
    el("div", { class: cls }, el("dt", {}, label), el("dd", {}, String(value)));
  return el("dl", { class: "summary" },
    item("勝率", rate(data), "hero"),
    item("試合数", data.games),
    item("勝敗", record(data)),
    item("最新のMR", data.latest_mr ?? "なし"),
    item("最高のMR", data.best_mr ?? "なし"));
}

function mrChart(width) {
  const days = state.stats.mr_days.filter((d) => !state.character || d.character === state.character);
  const section = el("section", {}, el("h2", {}, "MRの推移"),
    el("p", { class: "sub" }, "遊んだ日ごとの、最後の試合のMR。遊んでいない日は詰めています。"));
  if (!days.length) {
    section.append(el("p", { class: "sub" }, "MRの記録がありません。"));
    return section;
  }
  const characters = state.stats.characters.filter((c) => days.some((d) => d.character === c));
  if (characters.length > 1) {
    section.append(el("ul", { class: "legend" }, ...characters.map((c) =>
      el("li", {}, el("i", { style: `background:${color(c)}` }), c))));
  }

  const dates = [...new Set(days.map((d) => d.date))];
  const height = 240, left = 40, right = 40, top = 16, bottom = 40;
  const values = days.map((d) => d.mr);
  const step = Math.max(...values) - Math.min(...values) > 500 ? 200 : 50;
  const low = Math.floor(Math.min(...values) / step) * step;
  const high = Math.max(low + step, Math.ceil(Math.max(...values) / step) * step);
  const x = (date) => dates.length === 1 ? (left + width - right) / 2
    : left + (dates.indexOf(date) / (dates.length - 1)) * (width - left - right);
  const y = (mr) => top + ((high - mr) / (high - low)) * (height - top - bottom);

  const chart = svg("svg", { viewBox: `0 0 ${width} ${height}`, height, tabindex: 0, role: "img",
    "aria-label": `MRの推移。最新は${values.at(-1)}。左右キーで日ごとの値を読めます。` });
  for (let mr = low; mr <= high; mr += step) {
    chart.append(svg("line", { class: "grid", x1: left, x2: width - right, y1: y(mr), y2: y(mr) }),
      svg("text", { x: left - 8, y: y(mr) + 4, "text-anchor": "end" }, mr));
  }
  // 目盛りは月が変わる日に置き、近すぎるものは省く。年は変わったときだけ書く
  let lastX = -Infinity, lastMonth = "", lastYear = "";
  for (const date of dates) {
    const [year, month] = date.split("-");
    if (year + month === lastMonth) continue;
    lastMonth = year + month;
    if (x(date) - lastX < 36 && year === lastYear) continue;
    lastX = x(date);
    chart.append(svg("line", { class: "axis", x1: lastX, x2: lastX, y1: height - bottom, y2: height - bottom + 4 }),
      svg("text", { x: lastX, y: height - bottom + 18, "text-anchor": "middle" }, `${Number(month)}月`));
    if (year !== lastYear) {
      chart.append(svg("text", { x: lastX, y: height - bottom + 34, "text-anchor": "middle" }, year));
      lastYear = year;
    }
  }
  const cross = svg("line", { class: "axis", y1: top, y2: height - bottom, visibility: "hidden" });
  chart.append(cross);
  for (const c of characters) {
    const own = days.filter((d) => d.character === c);
    chart.append(svg("polyline", { class: "line", stroke: color(c),
      points: own.map((d) => `${x(d.date)},${y(d.mr)}`).join(" ") }));
    const last = own.at(-1);
    chart.append(svg("circle", { class: "dot", cx: x(last.date), cy: y(last.mr), r: 5, fill: color(c) }),
      svg("text", { class: "value", x: x(last.date) + 8, y: y(last.mr) + 4 }, last.mr));
  }

  let index = dates.length - 1;
  const select = (i) => {
    index = Math.min(Math.max(i, 0), dates.length - 1);
    const px = x(dates[index]);
    cross.setAttribute("x1", px);
    cross.setAttribute("x2", px);
    cross.setAttribute("visibility", "visible");
    const box = chart.getBoundingClientRect();
    const found = days.filter((d) => d.date === dates[index]);
    showTip(box.left + px, box.top + Math.min(...found.map((d) => y(d.mr))),
      found.map((d) => `MR ${d.mr}`).join(" / "),
      jpDate(dates[index]), ...found.map((d) => `${d.character} ${record(d)}`));
  };
  const leave = () => { cross.setAttribute("visibility", "hidden"); hideTip(); };
  const point = (e) => {
    const px = e.clientX - chart.getBoundingClientRect().left;
    select(Math.round(((px - left) / (width - left - right)) * (dates.length - 1)));
  };
  chart.addEventListener("pointermove", point);
  chart.addEventListener("pointerdown", point);
  chart.addEventListener("pointerleave", leave);
  chart.addEventListener("blur", leave);
  chart.addEventListener("keydown", (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!move) return;
    e.preventDefault();
    select(cross.getAttribute("visibility") === "visible" ? index + move : index);
  });
  section.append(chart, table(["日付", "自キャラ", "MR", "勝敗"],
    [...days].reverse().map((d) => [jpDate(d.date), d.character, d.mr, record(d)])));
  return section;
}

function opponentChart(data) {
  const shown = data.opponents.filter((o) => o.games >= MIN_GAMES);
  const few = data.opponents.length - shown.length;
  if (state.sort === "low") shown.sort((a, b) => percent(a) - percent(b) || b.games - a.games);
  if (state.sort === "high") shown.sort((a, b) => percent(b) - percent(a) || b.games - a.games);
  const section = el("section", {}, el("h2", {}, "相手キャラ別の勝率"),
    el("p", { class: "sub" }, few ? `${MIN_GAMES}戦以上した相手だけ。残りの${few}キャラは表にあります。` : "対戦したすべての相手。"));
  if (shown.length) {
    const sorts = [["games", "対戦が多い順"], ["low", "苦手な順"], ["high", "得意な順"]];
    section.append(el("div", { class: "sort", role: "group", "aria-label": "並べ替え" }, ...sorts.map(([key, label]) => {
      const button = el("button", { type: "button", "aria-pressed": state.sort === key, id: `sort-${key}` }, label);
      button.addEventListener("click", () => { state.sort = key; render(); $(`sort-${key}`).focus(); });
      return button;
    })));
    section.append(el("ul", { class: "bars" },
      el("li", { class: "head", "aria-hidden": "true" }, el("span", {}, "50%")),
      ...shown.map((o) => {
        const row = el("li", { tabindex: 0, "aria-label": `${o.name} 勝率${rate(o)} ${record(o)}` },
          el("span", { class: "name" }, o.name, el("span", { class: "count" }, `${o.games}戦`)),
          el("span", { class: "track" }, el("span", { class: "fill", style: `width:${percent(o)}%` })),
          el("span", { class: "rate" }, `${Math.round(percent(o))}%`));
        const show = () => {
          const box = row.children[1].getBoundingClientRect();
          showTip(box.left + box.width / 2, box.top, rate(o), o.name, record(o));
        };
        row.addEventListener("pointerenter", show);
        row.addEventListener("focus", show);
        row.addEventListener("pointerleave", hideTip);
        row.addEventListener("blur", hideTip);
        return row;
      })));
  }
  section.append(table(["相手", "試合", "勝敗", "勝率"],
    data.opponents.map((o) => [o.name, o.games, record(o), rate(o)])));
  return section;
}

function monthChart(data, width) {
  const months = data.months.slice(-MAX_MONTHS);
  const height = 220, left = 40, top = 20, bottom = 40;
  const band = (width - left) / months.length;
  const size = Math.min(24, band - 8);
  const y = (p) => top + ((100 - p) / 100) * (height - top - bottom);
  const base = y(0);
  const chart = svg("svg", { viewBox: `0 0 ${width} ${height}`, height, role: "group", "aria-label": "月別の勝率" });
  for (const p of [0, 50, 100]) {
    if (p !== 50) chart.append(svg("line", { class: p ? "grid" : "axis", x1: left, x2: width, y1: y(p), y2: y(p) }));
    chart.append(svg("text", { x: left - 6, y: y(p) + 4, "text-anchor": "end" }, `${p}%`));
  }
  let lastYear = "";
  const labels = [];
  months.forEach((m, i) => {
    const center = left + band * (i + 0.5);
    const value = percent(m);
    const [year, month] = m.month.split("-");
    const x0 = center - size / 2, x1 = center + size / 2, yTop = y(value), r = Math.min(4, base - yTop);
    const hit = svg("rect", { class: "hit", x: left + band * i, y: top, width: band, height: height - top, tabindex: 0,
      role: "img", "aria-label": `${year}年${Number(month)}月 勝率${rate(m)} ${record(m)}` });
    const show = () => {
      const box = chart.getBoundingClientRect();
      showTip(box.left + center, box.top + yTop - 12, rate(m), `${year}年${Number(month)}月`, record(m));
    };
    hit.addEventListener("pointerenter", show);
    hit.addEventListener("focus", show);
    hit.addEventListener("pointerleave", hideTip);
    hit.addEventListener("blur", hideTip);
    const column = svg("path", { class: "column", "pointer-events": "none",
      d: `M${x0},${base}V${yTop + r}Q${x0},${yTop} ${x0 + r},${yTop}H${x1 - r}Q${x1},${yTop} ${x1},${yTop + r}V${base}Z` });
    chart.append(hit, column);
    labels.push(svg("text", { class: "value", x: center, y: yTop - 6, "text-anchor": "middle", "pointer-events": "none" }, `${Math.round(value)}%`),
      svg("text", { x: center, y: base + 18, "text-anchor": "middle", "pointer-events": "none" }, `${Number(month)}月`));
    if (year !== lastYear) {
      labels.push(svg("text", { x: center, y: base + 34, "text-anchor": "middle", "pointer-events": "none" }, year));
      lastYear = year;
    }
  });
  chart.append(svg("line", { class: "ref", x1: left, x2: width, y1: y(50), y2: y(50), "pointer-events": "none" }), ...labels);
  return el("section", {}, el("h2", {}, "月別の勝率"),
    el("p", { class: "sub" }, data.months.length > MAX_MONTHS ? `遊んだ月のうち、新しい${MAX_MONTHS}か月。` : "遊んだ月だけを並べています。"),
    chart, table(["月", "試合", "勝敗", "勝率"],
      [...data.months].reverse().map((m) => [m.month.replace("-", "/"), m.games, record(m), rate(m)])));
}

function render() {
  hideTip();
  const { stats, character } = state;
  const data = character ? stats.by_character[character] : stats.all;
  const content = $("content");
  const width = Math.max(240, content.clientWidth - 34); // sectionの余白と枠線を引いた幅
  $("filter").replaceChildren(...[null, ...stats.characters].map((c, i) => {
    const button = el("button", { type: "button", "aria-pressed": c === character, id: `character-${i}` }, c ?? "全キャラ");
    button.addEventListener("click", () => { state.character = c; render(); $(`character-${i}`).focus(); });
    return button;
  }));
  content.replaceChildren(summary(data), mrChart(width), opponentChart(data), monthChart(data, width));
}

fetch("stats.json", { cache: "no-cache" })
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then((stats) => {
    state.stats = stats;
    $("period").textContent = `${jpDate(stats.first_date)} から ${jpDate(stats.last_date)} まで`;
    render();
    let width = $("content").clientWidth;
    addEventListener("resize", () => {
      if ($("content").clientWidth === width) return; // スマホのスクロールで起きる高さだけの変化は無視
      width = $("content").clientWidth;
      render();
    });
    addEventListener("scroll", hideTip, { passive: true });
  })
  .catch(() => {
    $("content").replaceChildren(el("p", {}, "戦績を読み込めませんでした。時間をおいて開き直してください。"));
  });
