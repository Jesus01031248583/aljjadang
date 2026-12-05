// IndexNow: 새로 생기거나 고친 글 주소를 검색엔진(네이버·빙 등)에 바로 알린다.
//   node src/indexnow.mjs diff 옛사이트맵.xml 새사이트맵.xml   → 바뀐 주소를 쉼표로 이어 출력
//   node src/indexnow.mjs send "주소1,주소2"                    → 네이버·IndexNow 공용 창구로 전송
// 배포 워크플로가 배포 직전 사이트맵과 새 사이트맵을 비교해 쓴다. 실패해도 배포에는 영향이 없다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(fs.readFileSync(path.join(root, "site.config.json"), "utf8"));
const [cmd, a, b] = process.argv.slice(2);

const parse = (file) => {
  const xml = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const map = new Map();
  for (const m of xml.matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?<\/url>/g)) map.set(m[1], m[2] || "");
  return map;
};

if (cmd === "diff") {
  const before = parse(a);
  const after = parse(b);
  // 새 주소이거나 lastmod가 달라진 주소만. 고정 페이지처럼 lastmod가 없는 주소는 새로 생겼을 때만.
  const changed = [...after].filter(([u, mod]) => !before.has(u) || (mod && before.get(u) !== mod)).map(([u]) => u);
  process.stdout.write(changed.slice(0, 10000).join(","));
} else if (cmd === "send") {
  const urls = (a || "").split(",").filter(Boolean);
  if (!urls.length || !config.indexNowKey) {
    console.log("보낼 주소 없음");
    process.exit(0);
  }
  const host = new URL(config.url).host;
  const body = JSON.stringify({ host, key: config.indexNowKey, keyLocation: `${config.url.replace(/\/$/, "")}/${config.indexNowKey}.txt`, urlList: urls });
  for (const endpoint of ["https://searchadvisor.naver.com/indexnow", "https://api.indexnow.org/indexnow"]) {
    try {
      const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body });
      console.log(`${endpoint} → ${res.status} (${urls.length}개)`);
    } catch (e) {
      console.log(`${endpoint} → 실패: ${e.message}`);
    }
  }
} else {
  console.error("사용법: node src/indexnow.mjs diff 옛.xml 새.xml | send 주소목록");
  process.exit(1);
}
