# 개발 안내

게임만 할 때는 필요 없습니다.

## 내 컴퓨터에서 열기

`index.html`을 두 번 눌러 열거나, `npm start` 뒤 http://localhost:8080 으로 들어갑니다. 빌드 과정은 없습니다.

`index.html`의 파일 이름 뒤 `?v=숫자`는 새로 올렸을 때 브라우저가 옛 파일을 쓰지 않게 하는 표시입니다. 파일을 고쳐 올릴 때 숫자를 하나 올립니다. main 브랜치에 올리면 GitHub Pages가 그대로 보여 줍니다.

## 파일

| 파일 | 하는 일 |
|---|---|
| `src/sim.js` | 규칙, 벽, 시야, 소리, 상자, 도구, 점수 |
| `src/net.js` | 신경망과 PPO |
| `src/kernel.c`, `src/kernel.js` | 무거운 계산의 C 원본과, 그것을 WebAssembly로 바꿔 담은 파일 |
| `src/worker.js`, `src/gym.js` | 화면 뒤에서 도는 연습과 시험 |
| `src/part.js` | 위의 코드를 페이지, 워커, Node에서 똑같이 쓰게 하는 이음매 |
| `src/render.js`, `src/flat.js` | 3D 마당(three.js), WebGL이 없을 때의 평면 그림 |
| `src/play.js` | 사람 조작과 기록 |
| `src/sound.js` | 밤 모드의 심장 소리와 발소리 |
| `src/mind.js` | 머릿속 보기. 신경망 값을 사람 말로 옮김 |
| `src/habit.js`, `src/daily.js` | 내 버릇을 외우는 도깨비, 오늘의 마당 |
| `src/app.js` | 단추, 그래프, 저장, 전체 흐름 |
| `data/*.js` | 미리 훈련한 AI. 술래잡기(`brains`), 요새(`fort`), 소리(`sound`), 속임수(`trick`) |
| `tools/train.cjs`, `tools/pack-brains.cjs` | 훈련하기, 성적을 재서 `data/`에 담기 |
| `tools/build-kernel.sh` | `kernel.c`를 WebAssembly로 바꾸기 (clang, lld 필요) |

## 시험

```sh
npm install
npm test             # 규칙과 신경망
npm run test:page    # 페이지 전체. 리눅스와 xvfb가 필요하고, 진짜 브라우저 대신 jsdom과 headless-gl을 씀
```

## 다시 훈련하기

```sh
# 술래잡기, 3천만 걸음 (4코어 리눅스 컴퓨터에서 약 7분)
npm run train
node tools/pack-brains.cjs out m0,m0.35,m1,m3,m6,m13,last m13 m1

# 요새 놀이, 4천만 걸음
node tools/train.cjs out-fort 40 0 - - 1 '{"spec":"fort","head":0.5,"gamma":0.994}'
node tools/pack-brains.cjs out-fort m0,m3,m8,m13,m20,m30,m40 m30 m8 fort

# 소리 놀이, 3천만 걸음
node tools/train.cjs out-sound 30 0 - - 1 '{"spec":"sound","gamma":0.99,"ent":0.015}'
node tools/pack-brains.cjs out-sound m0,m1,m4,m8,m13,m20,m30 m20 m4 sound

# 속임수 놀이, 2천5백만 걸음
node tools/train.cjs out-trick 25 0 - - 1 '{"spec":"trick","gamma":0.99,"ent":0.015}'
node tools/pack-brains.cjs out-trick m0,m1,m3,m6,m10,m16,m25 m16 m1 trick
```

학습에는 무작위가 섞여 있어 다시 훈련하면 숫자가 조금씩 달라집니다. 저장소에 담긴 AI와 표의 숫자는 [측정 기록](results.md)에 있습니다.
