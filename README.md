# 바이브코딩 전시관

고등학교 1학년 「AI의 발전과 바이브코딩」 수업에서 학생들이 말로 만든 HTML 웹앱을 모아 보여 주는 전시관이에요.

- 주소: https://hoonjoo8816.github.io/vibe-app-gallery/
- 학생이 올린 앱과 설명은 전시관 서버(Google Apps Script)에 저장돼요. 이 저장소에는 화면 파일만 있어요.
- 학생 앱은 이 사이트와 분리된 칸(sandbox iframe)에서만 실행돼요.
- 이 저장소에는 학생 정보와 비밀값이 없어요. `config.js`에는 공개해도 되는 서버 주소만 넣어요.

## 파일

| 파일 | 하는 일 |
|---|---|
| `index.html` | 전시관(관람차·새로 도착·탑승권 카드) |
| `app.html` | 앱 보기(탑승 안내·응원 스티커·알리기) |
| `upload.html` | 내 앱 올리기·고치기 |
| `gallery.js`, `gallery.css` | 공통 동작과 디자인 |
| `checks.js` | 올리기 전 자동 점검 규칙(서버와 같은 규칙) |
| `config.js` | 전시관 서버 주소 |
