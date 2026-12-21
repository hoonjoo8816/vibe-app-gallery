// 놀이공원 서버(Apps Script 웹 앱) 주소. 선생님이 배포한 뒤 받은 주소(…/exec)를 따옴표 안에 넣으세요.
// 이 주소는 비밀값이 아니에요. 누구나 볼 수 있는 페이지에 들어가도 괜찮아요.
window.GALLERY_API = 'https://script.google.com/macros/s/AKfycbw0i-f6qD3v460I3n6uGNk8PHMNXc4_dCdMwoMrAVeNOYOrvvvnUJF7XQEwwL2tZbCdAw/exec';
// 읽기 보관소 주소(Cloudflare). 목록·앱·그림을 구글보다 빠르게 대신 받아 줘요. 비우면 구글 서버에 바로 물어요.
window.GALLERY_READ = 'https://vibe-park.charlie-st.workers.dev/api';
// 함께 보기(실시간 방) 주소. Cloudflare에 realtime/을 올린 뒤 받은 주소를 wss://…/room 꼴로 넣으세요. 비우면 혼자 둘러봐요.
window.PARK_LIVE = 'wss://vibe-park.charlie-st.workers.dev/room';
