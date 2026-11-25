// 테스트용 가짜 필라테스 예약 사이트
import http from "node:http";

const page = (title, body) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${title}</title></head><body>${body}</body></html>`;

export function startBookingSite(port = 4100) {
  const bookings = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    if (url.pathname === "/") {
      return res.end(page("필라테스 스튜디오", `<h1>필라테스 스튜디오</h1><nav><a href="/classes">수업 예약</a> <a href="/about">소개</a></nav>`));
    }
    if (url.pathname === "/classes") {
      return res.end(
        page(
          "수업 예약",
          `<h1>수업 예약</h1>
          <form action="/book" method="get">
            <label for="cls">수업</label>
            <select id="cls" name="cls">
              <option value="">선택</option>
              <option value="reformer-7">리포머 07:00</option>
              <option value="mat-19">매트 19:00</option>
            </select>
            <label>날짜 <input name="date" type="text" placeholder="YYYY-MM-DD"></label>
            <label>이름 <input name="who" type="text" placeholder="예약자 이름"></label>
            <div id="agree-wrap"><label><input type="checkbox" name="agree" value="1"> 환불 규정 동의</label></div>
            <div class="actions"><span class="btn" id="dynamic-${Date.now()}" role="button" tabindex="0">예약하기</span></div>
          </form>
          <script>
            // 버튼이 늦게 활성화되는 사이트 흉내
            document.querySelector('[role=button]').addEventListener('click', () => document.forms[0].requestSubmit());
          </script>`,
        ),
      );
    }
    if (url.pathname === "/book") {
      const b = Object.fromEntries(url.searchParams);
      if (!b.cls || !b.agree) return res.end(page("오류", `<p id="result">입력이 부족해요</p>`));
      bookings.push(b);
      return res.end(page("예약 완료", `<p id="result">예약 완료: ${b.cls} / ${b.date} / ${b.who}</p>`));
    }
    res.statusCode = 404;
    res.end("not found");
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, bookings, url: `http://localhost:${port}` })));
}
