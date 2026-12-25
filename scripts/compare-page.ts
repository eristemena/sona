export interface Question {
  kind: string;
  title: string;
  about: string[];
}

export interface Answer {
  model: string;
  lines: Array<[string, string]>;
  failure: string | null;
  seconds: number;
  dollars: number;
}

/** One file without anything from outside. The names come only after every choice is made. */
export function comparisonPage(
  questions: Array<Question & { answers: Answer[] }>,
  models: Array<{ id: string; name: string }>,
): string {
  // `<` would let a text of a model end the script.
  const data = JSON.stringify({
    questions,
    models: models.map(({ id, name }) => ({ id, name })),
  }).replaceAll("<", "\\u003c");

  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Which answer is better?</title>
<style>
  :root { color-scheme: light dark; --line: light-dark(#d9d9d9, #444); --pick: light-dark(#0b6e4f, #5fd3a8); }
  body { font: 16px/1.55 system-ui, "Apple SD Gothic Neo", sans-serif; max-width: 1100px; margin: 0 auto; padding: 24px 20px 120px; }
  h1 { font-size: 26px; margin: 0 0 4px; }
  h2 { font-size: 18px; margin: 0 0 6px; }
  article { border-top: 1px solid var(--line); padding: 28px 0; }
  .kind { font-size: 13px; opacity: .7; }
  .about { margin: 0 0 14px; font-size: 18px; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  section { border: 1px solid var(--line); border-radius: 8px; padding: 14px 16px; min-width: 0; overflow-wrap: anywhere; }
  section.picked { border-color: var(--pick); box-shadow: 0 0 0 1px var(--pick); }
  h3 { margin: 0 0 8px; font-size: 15px; }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 12px; margin: 0; }
  dt { opacity: .65; font-size: 14px; }
  dd { margin: 0; }
  .choose { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
  button { font: inherit; padding: 6px 16px; border: 1px solid var(--line); border-radius: 6px; background: none; color: inherit; cursor: pointer; }
  button[aria-pressed=true] { border-color: var(--pick); color: var(--pick); font-weight: 600; }
  button:disabled { opacity: .45; cursor: default; }
  footer { position: fixed; inset: auto 0 0; padding: 12px 20px; background: Canvas; border-top: 1px solid var(--line); display: flex; gap: 16px; align-items: center; justify-content: center; }
  table { border-collapse: collapse; margin: 16px 0; }
  th, td { text-align: left; padding: 6px 18px 6px 0; border-bottom: 1px solid var(--line); }
  @media (max-width: 700px) { .pair { grid-template-columns: 1fr; } }
</style>
<h1>Which answer is better?</h1>
<p>A and B change places for each question, so A is not always the same model. Read both and choose.</p>
<div id="result" role="status"></div>
<main></main>
<footer><span id="count"></span><button id="show" disabled>Show the names</button></footer>
<script>
const { questions, models } = ${data};
const SAME = 2;
const place = "sona " + location.pathname;
let choices = {};
try { choices = JSON.parse(localStorage.getItem(place)) || {}; } catch {}

const make = (tag, text, name) => {
  const one = document.createElement(tag);
  if (text !== undefined) one.textContent = text;
  if (name) one.className = name;
  return one;
};

questions.forEach((question, index) => {
  const article = make("article");
  article.append(
    make("div", (index + 1) + " of " + questions.length + " · " + question.kind, "kind"),
    make("h2", question.title),
  );
  const about = make("p", undefined, "about");
  question.about.forEach((line, at) => about.append(...(at ? [make("br")] : []), line));

  const pair = make("div", undefined, "pair");
  question.answers.forEach((answer, at) => {
    const section = make("section");
    const list = make("dl");
    answer.lines.forEach(([name, text]) => list.append(make("dt", name), make("dd", text)));
    section.append(make("h3", "AB"[at]), answer.failure ? make("p", "No answer: " + answer.failure) : list);
    pair.append(section);
  });

  const choose = make("div", undefined, "choose");
  [["A is better", 0], ["The same", SAME], ["B is better", 1]].forEach(([text, value]) => {
    const button = make("button", text);
    button.dataset.value = value;
    button.onclick = () => {
      choices[index] = value;
      try { localStorage.setItem(place, JSON.stringify(choices)); } catch {}
      draw();
    };
    choose.append(button);
  });
  article.append(about, pair, choose);
  document.querySelector("main").append(article);
});

function draw() {
  document.querySelectorAll("article").forEach((article, index) => {
    article.querySelectorAll("button").forEach((button) =>
      button.setAttribute("aria-pressed", String(Number(button.dataset.value) === choices[index])));
    article.querySelectorAll("section").forEach((section, at) =>
      section.classList.toggle("picked", choices[index] === at));
  });
  const done = Object.keys(choices).length;
  document.getElementById("count").textContent = done + " of " + questions.length + " chosen";
  document.getElementById("show").disabled = done < questions.length;
  if (!document.getElementById("show").disabled && document.querySelector("table")) showNames();
}

function showNames() {
  const kinds = [...new Set(questions.map(({ kind }) => kind))];
  const all = questions.map((question, index) => ({ ...question, choice: choices[index] }));
  const of = (kind) => all.filter((question) => !kind || question.kind === kind);
  const better = (id, kind) => of(kind).filter(({ answers, choice }) => answers[choice]?.model === id).length;
  const same = (kind) => of(kind).filter(({ choice }) => choice === SAME).length;
  const answers = (id, kind) => of(kind).map((question) => question.answers.find(({ model }) => model === id));
  const middle = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];

  const table = make("table");
  const row = (cells, tag = "td") => {
    const line = make("tr");
    cells.forEach((cell) => line.append(make(tag, cell)));
    table.append(line);
  };
  const each = (value) => models.map(({ id }) => value(id));
  row(["", ...models.map(({ name }) => name), "The same"], "th");
  kinds.forEach((kind) => row([kind + ": better", ...each((id) => better(id, kind)), same(kind)]));
  row(["All: better", ...each((id) => better(id)), same()]);
  kinds.forEach((kind) =>
    row([kind + ": time", ...each((id) => middle(answers(id, kind).map(({ seconds }) => seconds)).toFixed(1) + " s"), ""]));
  row(["No answer", ...each((id) => answers(id).filter(({ failure }) => failure).length), ""]);
  row(["Price of all questions", ...each((id) => "$" + answers(id).reduce((sum, { dollars }) => sum + dollars, 0).toFixed(4)), ""]);
  document.getElementById("result").replaceChildren(make("h2", "The result"), table);

  document.querySelectorAll("article").forEach((article, index) =>
    article.querySelectorAll("h3").forEach((title, at) => {
      const { model } = questions[index].answers[at];
      title.textContent = "AB"[at] + ": " + models.find(({ id }) => id === model).name;
    }));
}

document.getElementById("show").onclick = () => {
  showNames();
  scrollTo({ top: 0 });
};
draw();
</script>
</html>
`;
}
