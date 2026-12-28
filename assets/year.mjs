import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const login = process.env.LOGIN ?? "ttherealdev";
const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{contributionCount}}}}}}`;
const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}` },
  body: JSON.stringify({ query, variables: { login } }),
});
const json = await res.json();
const calendar = json.data?.user?.contributionsCollection.contributionCalendar;
if (!calendar) throw new Error(JSON.stringify(json.errors ?? json));

const W = 960;
const H = 270;
const FLOOR = 222;
const TALL = 128;
const weeks = calendar.weeks.map((w) =>
  w.contributionDays.reduce((sum, d) => sum + d.contributionCount, 0),
);
const most = Math.max(...weeks, 1);
const hill = weeks.map((n) => Math.sqrt(n / most) * TALL);
const height = (x) => {
  const at = (x / W) * (hill.length - 1);
  let sum = 0;
  let all = 0;
  for (let i = 0; i < hill.length; i++) {
    const near = Math.exp(-((i - at) ** 2) / 1.5);
    sum += hill[i] * near;
    all += near;
  }
  return sum / all;
};
const curve = (sink, flat) => {
  let d = "";
  for (let x = 0; x <= W; x += 6)
    d += `${d ? "L" : "M"}${x} ${(FLOOR - height(x) * flat + sink).toFixed(1)}`;
  return d;
};
const layer = ([sink, flat, fill]) =>
  `<path d="${curve(sink, flat)}L${W} ${H}L0 ${H}Z" fill="${fill}"/>`;
const metal = [
  [0, 1, "#f4f5f8"],
  [2.5, 1, "#c9ccd6"],
  [6, 0.99, "#6d717d"],
  [9, 0.98, "#17181d"],
  [14, 0.95, "#2b4a78"],
  [16, 0.94, "#0d0e12"],
  [21, 0.88, "#8d919d"],
  [24, 0.86, "#e3e5ea"],
  [31, 0.77, "#a3a7b2"],
  [37, 0.67, "#3a3c45"],
  [41, 0.6, "#101116"],
  [47, 0.47, "#6f8f22"],
  [49, 0.44, "#c4ff2e"],
  [51.5, 0.41, "#50535e"],
  [56, 0.3, "#1a1b20"],
].map(layer);

const steps = 60;
const path = Array.from({ length: steps + 1 }, (_, i) => {
  const x = 34 + (i / steps) * (W - 68);
  const foot = Math.max(height(x - 9), height(x + 9)) * 0.5 + height(x) * 0.5;
  return `${((i / steps) * 100).toFixed(2)}%{transform:translate(${x.toFixed(1)}px,${(FLOOR - foot).toFixed(1)}px)}`;
}).join("");
const sheet = readFileSync(new URL("walk.webp", import.meta.url)).toString("base64");
const font = readFileSync(new URL("label.woff2", import.meta.url)).toString("base64");
const total = calendar.totalContributions;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${total} contributions in the last year, drawn as hills of liquid metal">
<style>
@font-face{font-family:B;src:url(data:font/woff2;base64,${font})}
.go{animation:go 54s linear infinite alternate}
.face{animation:face 108s steps(1) infinite}
.legs{animation:legs .85s steps(12) infinite}
text{font:500 24px B,ui-sans-serif,system-ui,sans-serif;fill:#848d97}
@keyframes go{${path}}
@keyframes face{0%{transform:scaleX(1)}50%{transform:scaleX(-1)}}
@keyframes legs{to{transform:translateX(-1536px)}}
@media (prefers-reduced-motion:reduce){.go,.face,.legs{animation-play-state:paused}}
</style>
<defs><linearGradient id="m" x2="0" y2="1"><stop offset=".84" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="f"><rect width="${W}" height="${H}" fill="url(#m)"/></mask></defs>
<text x="0" y="24">A year ago</text><text x="${W}" y="24" text-anchor="end">Today, ${total} contributions later</text>
<g mask="url(#f)">${metal.join("")}</g>
<g class="go"><g class="face"><svg x="-34" y="-59" width="68" height="68" viewBox="0 0 128 128"><image class="legs" width="1536" height="128" href="data:image/webp;base64,${sheet}"/></svg></g></g>
</svg>`;
mkdirSync("dist", { recursive: true });
writeFileSync("dist/year.svg", svg);
console.log(`${total} contributions, ${Math.round(svg.length / 1024)} KB`);
