# 협업 규약 템플릿

신규 저장소와 기존 저장소에 협업 규약을 적용하는 복사본이다.
원본 규약은 .shared/workflow-protocol.md 이다. 이 폴더에 따로 복사해 두지 않는다.

## 적용 순서

1. .shared/workflow-protocol.md 를 대상 저장소의 같은 경로로 복사한다.
2. 이 폴더의 MUSE.md 를 대상 저장소 루트로 복사한다. 프로젝트 이름과 확정 결정 파일 이름을 고친다.
3. 이 폴더의 drafts-README.md 를 대상 저장소의 .drafts/README.md 로 복사한다.
4. 이 폴더의 workflows 안 파일을 대상 저장소의 .github/workflows 로 복사한다.
5. 대상 저장소의 CLAUDE.md 와 AGENTS.md 에서 다음을 확인한다.
   - Muse가 지시서를 올린다는 문장이 없다.
   - 승인 전 초안은 .drafts 에 둔다는 문장이 있다.
   - Codex는 커밋과 푸시를 하지 않는다는 문장이 있다.
6. 대상 저장소의 .shared/updates.md 끝에 적용 날짜와 내용을 쌓는다.
7. 저장소 시크릿 CODEX_AUTH_JSON 과 PIXELLAB_API_TOKEN 을 확인한다.

## 확인할 것

- 워크플로의 workflow_run 이 가리키는 이름이 대상 저장소의 세션 실행 워크플로 이름과 같은지 본다. 이 템플릿은 Session Run 이다.
- 대상 저장소가 .task 같은 다른 폴더 이름을 쓰면 규약의 폴더 이름과 맞춘다.
- 대상 저장소에 변경하지 않은 작업이 있으면 먼저 커밋하거나 보관한다.
- main 에 푸시하기 전에 푸시되는 경로가 실행 폴더에 걸리는지 확인한다.

## 규약 변경 시

원본을 고친 뒤 모든 저장소에 같은 변경을 적용한다.
Claude Code 사용자 지침(~/.claude/CLAUDE.md)이 이 폴더 위치를 가리킨다.
