# 미항 사운드 제작 및 자동화 조사

작업일은 지시서의 한국 날짜 기준 2026-12-18. 추가 커밋 ea74171의 .codex_task/sound-research-2026-12-18.md를 따랐다. 로컬 HEAD와 저장된 origin/main은 동일했다. Git 쓰기 제한과 권한 요청 거절, DNS 오류로 원격 최신 여부는 확인하지 못했다. 문서 조사만 수행했다. 계정 연결, 유료 생성, 청취, Actions 실행, 게임 변경 및 빌드·린트는 하지 않았다. 사용자 요청에 따라 커밋과 푸시는 생략했다.

## 추천 순위

|순위 및 용도|효과음 / 배경음악|MCP 및 API|GitHub Actions 및 비밀값|
|---|---|---|---|
|1 ElevenLabs 항구 환경음과 가이드 데스크 테마|둘 다 AI 생성|[공식 MCP](https://github.com/elevenlabs/elevenlabs-mcp), [음악 MCP 예제](https://github.com/elevenlabs/elevenlabs-mcp-player), 두 REST API|가능. 작업 md를 읽는 실행기에서 ELEVENLABS_API_KEY를 xi-api-key 헤더로 전달|
|2 Kenney 일정 확정음과 결과 징글|둘 다 기존 파일. 긴 배경곡은 별도 필요|공식 MCP·API 미확인|검수한 파일을 저장소에 두면 복사·변환 가능. 별도 키 없음|
|3 Web Audio API 카드 선택음|오실레이터와 게인으로 클릭음, 음표 예약으로 짧은 배경곡 합성 가능|브라우저 JS API. 전용 MCP 미확인|헤드리스 브라우저로 렌더링 가능. 키 없음|
|4 Vocuno 음악 시안과 편집|AI 곡 생성 가능. 독립 효과음 생성 미확인|[공식 원격 MCP](https://github.com/vocuno/claude-plugin). 별도 REST API 미확인|첫 연결은 브라우저 OAuth 2.1 로그인. 토큰 필요. 무인 갱신과 CI 지원 미확인|

1위는 한 키로 두 종류를 처리하고 길이를 지정할 수 있다. 유료 권리 확인 전에는 2위로 UI를 검증한다. 3위는 터치에 맞춰 음높이를 바꾸기 좋지만 합성 구현이 필요하다. 4위는 자르기와 페이드에 유용하나 자동 로그인 문제가 남는다. Actions 가능 판정은 구현 가능성 기준이며 전용 Action 제공 여부는 미확인이다.

## 비용과 게임 배포 조건

- ElevenLabs [API 표시 단가](https://elevenlabs.io/pricing/api)는 음악 분당 USD 0.15, 효과음 분당 USD 0.12다. 최소 청구량과 API 무료 할당량은 미확인이다. [Creative 요금](https://elevenlabs.io/pricing)은 무료 월 1만 크레딧, Starter 월 정가 6달러에 3만 크레딧이다. API와 합산해 예산을 계산하지 않는다.
- [음악 약관 Exhibit A](https://elevenlabs.io/music-terms)상 Free는 월 11분 생성, 다운로드 불가다. 개인용 Starter는 월 17분 생성, 30분 다운로드, 인디 게임 상업 이용 가능, 음악 스트리밍 유통 금지다. 조직이면 해당 플랜의 직원 수 제한도 확인한다. 인디 기준은 모든 판본과 DLC 포함 누적 게임 매출 50만 달러 미만이면서 개발·배급 주체의 직전 회계연도 전체 게임 매출 100만 달러 미만이다. 관계사 포함 및 공제 기준은 약관 4조를 따른다. 기준 초과 시 60일 안에 Studio Game 허용 계약을 확보해야 계속 신규 배포할 수 있다. API 계정의 적용 플랜은 별도 확인한다.
- 효과음은 API 가격표에 로열티 프리로 안내된다. [일반 약관](https://elevenlabs.io/terms-of-use)과 계정별 상업 이용권을 대조하고 유료 상업 권한으로 생성한 파일만 출시 후보로 둔다. 무료분의 상업 게임 배포 허용은 확인하지 못했다.
- Kenney [Interface Sounds](https://kenney.nl/assets/interface-sounds)와 [Music Jingles](https://kenney.nl/assets/music-jingles)는 무료 [CC0](https://creativecommons.org/publicdomain/zero/1.0/)로 수정·상업 게임 내 배포가 가능하며 표시 의무가 없다.
- [Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext)는 호출료나 월 한도가 없다. 직접 설계한 파형과 자작 멜로디만 쓰면 외부 음원 사용료 없이 상업 게임에 포함할 수 있다.
- [Vocuno 요금](https://vocuno.com/pricing)은 무료 체험과 무료 FFmpeg 편집 도구, 연 결제 시 월 15달러부터의 상업 이용 플랜을 안내한다. 무료 생성량, 게임 내 파일 재배포 및 해지 후 권리는 미확인이다. 권리 확인 전 시안에 한정한다.

## 출력과 루프

|후보|형식과 용량|반복 처리|
|---|---|---|
|ElevenLabs [효과음](https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert)|기본 MP3 44.1kHz 128kbps, 10초 약 160kB|loop=true 지원. 파도에 적용|
|ElevenLabs [음악](https://elevenlabs.io/docs/api-reference/music/compose)|3~600초. MP3 128kbps 선택 시 30초 약 480kB|무봉제 옵션 미확인. 기악곡을 마디 경계에서 자르고 양끝 교차 페이드|
|Kenney 두 팩|원본 확장자·개별 크기 미확인. 1초 모노 PCM16 WAV 변환 시 약 88kB|징글은 단발 권장. 반복 적합성 미확인|
|Web Audio|AudioBuffer를 직접 WAV로 인코딩하면 44.1kHz 모노 16비트 0.2초 약 18kB|[AudioBufferSourceNode.loop](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/loop) 지원. 경계 진폭을 맞춘다|
|Vocuno|포맷 변환 지원. 출력 확장자와 크기 제한 미확인. 30초 스테레오 PCM16 44.1kHz 변환 시 약 5.29MB|자르기·페이드 가능. 자동 무봉제 반복 미확인|

용량은 비트율 × 초 ÷ 8로 계산한 추정치다. 실제 파일과 헤더는 측정하지 않았다. 한국어 프롬프트는 두 AI 서비스 모두 음악·효과음별 공식 보장 여부를 확인하지 못했다. Kenney와 Web Audio에는 자연어 입력이 없다.

## 다음 작업 지시 문안

> 게임 코드는 유지한다. 작업 md에 종류, 길이, 반복 여부, 한영 프롬프트, 출력명을 명시한다. [수동 실행 워크플로](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)에서 기본은 예상 비용만 출력한다. 승인된 유료 플랜과 [저장소 비밀값](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets)이 있을 때만 항구 파도 10초와 가이드 데스크 무보컬 테마 30초를 한영 각 한 번씩 생성한다. 키가 없으면 Kenney 두 팩의 단발음만 비교한다. 결과는 임시 아티팩트로 올리고 형식, 바이트 수, 실제 차감량, 출처와 권리 근거를 기록한다. 반복음은 모바일에서 세 번 이어 듣고 끊김과 클릭음, 언어별 지시 반영도를 보고한다. 출시 파일에는 자동 반영하지 않는다.
