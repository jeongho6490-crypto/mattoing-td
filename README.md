# 마또잉 랜타디

## 여는 방법
1. 이 폴더를 `C:\dev\mattoing-td` 에 압축 풀기
2. VS Code → 파일 → 폴더 열기 → `C:\dev\mattoing-td`
3. 확장(Ctrl+Shift+X)에서 **Live Server** (Ritwick Dey) 설치
4. `index.html` 우클릭 → **Open with Live Server** → 브라우저가 `http://127.0.0.1:5500` 으로 열림
5. 처음 화면에 또잉이 퍼레이드가 보이면 정상 → [혼자 하기] 또는 [테스트 모드]

> index.html 더블클릭해도 혼자 하기·멀티 모두 됨(멀티는 인터넷 필요). 친구와 하려면 GitHub Pages에 올려서 같은 주소로 접속

## 멀티
방장이 [방 만들기] → 4자리 코드를 친구에게 → 친구는 코드 입력 후 [입장] (최대 10명). 각자 자기 판을 하고 순위·판 모습을 실시간 공유. 자리 번호 = 자리 미션 직업(9번→검사, 10번→궁수). 시작 후 들어온 사람은 순위·관전만

## 폴더
| 경로 | 내용 |
|---|---|
| index.html | 화면 뼈대 |
| css/style.css | 디자인 |
| js/map.js | 맵: 나선형 길 + 칸 93개 (원본 맵과 다른 새 맵) |
| js/core.js | 게임 규칙 (DOM 없음, `step(g, 1/30)`) |
| js/art.js | 또잉이 48종(8직업×6등급)·몬스터 60종(18종×3단계+보스 6)·숲속 정원 맵 (캔버스로 직접 그림) |
| js/ui.js | 화면·입력 |
| js/audio.js | 효과음·배경음 (Web Audio 합성) |
| js/net.js | 멀티 (PeerJS, 서버 없음). 주소 뒤 `?peerhost=호스트:포트`, `?turn=turn:주소:포트\|아이디\|비번` 으로 서버 교체 가능 |
| tests/smoke.js | `node tests/smoke.js` — 봇이 한 판을 끝까지 돌려 규칙 검사 |
| assets/ttoing/ | 또잉이 사진 (원작자 제공) |

## 배포 (나중에)
GitHub에 저장소 만들고 이 폴더 push → Settings → Pages → Branch `main` / root → 저장
