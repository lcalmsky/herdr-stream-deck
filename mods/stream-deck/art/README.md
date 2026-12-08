# Herdr 스트림덱 덱 그림 조각 (다크 글래스, 유리 두께 C)

2026-12-04 합류 회차: 덱 칸 바탕·빛 번짐·몸체·패널 조각과 사용량 조각을 지웠다. 몸체는 Herdr 상자, 패널 판은 ui.js 의 벡터 도형(SD-COLOR-10)으로 그린다. 아래 「겹치는 순서」·「지켜야 할 것」의 조각 설명은 1차 납품 기록이다.

모든 PNG 는 2배 밀도다. 크기와 위치는 `slots.json` 의 logical px 값을 쓴다.

| 폴더 | 내용 |
|---|---|
| `back/` | 창 바탕 두 장(2차 납품 `image-skills/out/2026-12-04-stream-deck-window-back`). `land.png` 1512×982 는 오른쪽 덱 칸, `port.png` 1000×1400 은 아래 덱 띠. 레이아웃 `deck` 옵션이 바꾼다 |
| `side/` | 오른쪽 덱 칸의 키 판 |
| `strip/` | 아래 덱 띠의 키 판 |
| `key/` | 키 레이어 13장. 136×136 칸(키 112 + 사방 12). 키 왼쪽 위에서 (-12,-12) 에 그린다 |
| `icons/` | Lucide(ISC) 선 아이콘 SVG 13개 + 작업 중 회전 호. `currentColor` 라서 mod 가 색을 입힌다 |
| `compositions/` | 원본 구성 그림 2장과 비교 그림(승인 시안 / 원본 / 조각으로 다시 만든 그림 / 차이) |

## 겹치는 순서

1. `slots.json` 의 `layers[]` 를 순서대로 그린다. 바탕 단색 → 빛 번짐 → 몸체 → 패널 → 키 판 → 이음선 순서다.
2. 사용량 키: `usage-key.png` → `bar-track.png` → `bar-fill.png` (값 비율 너비로 overflow_hidden 상자에 넣는다).
3. 키: 폴더 탭(폴더 키만) → `base` → `glow-<상태>` → 아이콘 → `pressed` → `cursor`.

## 지켜야 할 것

- 모든 조각을 칸 상자(440×H 또는 W×432) 안에서 자른다. 빛 번짐과 그림자 조각은 칸 밖으로 나가도록 크게 잘라 두었다.
- 반복 조각(`*-tile.png`)은 반복 방향으로 모든 줄이 같다. 마지막 타일은 overflow_hidden 상자로 자른다.
- 빛 번짐 조각은 투명 PNG 라서 서로 겹쳐도 된다(아래 띠가 좁을 때 좌·우가 겹친다).
- 쉬는 중 키는 `base` 만 투명도 0.82 로 그린다. 내 차례 맥동은 `glow-turn` 투명도 0.45↔1 이다.
- 눌림은 `pressed` 를 0→1 로 켜고 키 그림 전체를 2px 내린다. 커서는 `cursor` 를 120ms 로 페이드한다.
- 오른쪽 칸은 창 높이 876 미만이면 패널을 숨기고 몸체(728)를 가운데에 둔다. `slots.json` 의 800 예시가 그 경우다.
- 아래 띠는 왼쪽 열 너비(W-680)가 400 이상이면 패널+사용량, 191 이상이면 사용량 세로, 그 미만이면 키만 가운데다.

## 검증 (이 탭에서 함)

- 조각을 `slots.json` 대로 다시 겹친 그림과 원본 렌더의 차이: 8단계 넘게 다른 픽셀이 모든 크기(높이 800·945·1080·1400, 너비 700·900·1080·2000)에서 0.03% 이하
- 반복 조각 6장: 반복 방향 모든 줄이 같음. 키 레이어 13장: 가장자리 투명도 0
- 글자 자리 대비(가장 밝은 2% 픽셀 기준): 흰 글자 10.3:1 이상, 흐린 글자 #B8C0CC 7.0:1 이상
- 브라우저(Chrome)에서 겹친 결과다. Herdr 창의 실제 겹침은 확인하지 않았다

## 생성기

`../tools/deck.html`(그림), `../tools/slice.cjs`(조각), `../tools/gen_slots.py`(slots.json), `../tools/verify.cjs`(재조립 비교). 값을 바꾸면 `node tools/slice.cjs deliver && python3 tools/gen_slots.py deliver/slots.json && node tools/verify.cjs deliver review/verify` 로 다시 만든다.

## 2026-12-05 key art: image-skills/out/2026-12-05-stream-deck-key-art (sticker characters, tint-filled glass)

| 폴더 | 내용 |
|---|---|
| `chars/` | 상태 캐릭터 5장(80×80): `turn`·`done`·`stall`·`work`·`rest`. 작은 키용 `sm/` 5장, 톱니 `gear.png`(32×32)·`gear.svg`, `z.png`(80×80) |
| `minis/` | 백그라운드 작업 캐릭터 3종(32×32): `shell`·`agent`·`monitor` |
| `key/` | 키 레이어(272×272 = 136 논리 상자): `base`, `tint-<상태>` 4장, `stack-<상태>` 5장, `pressed`, `hole`, `cursor` |
| `icons/` | 종류 아이콘 7장(80×80): `custom-app`·`custom-folder`·`custom-link`·`custom-shortcut`, `back`, `page-prev`, `page-next` |
