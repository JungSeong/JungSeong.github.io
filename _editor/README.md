# 로컬 Markdown 편집기

저장소 루트에서 `bundle exec jekyll serve`를 실행한 뒤 [Posts](http://localhost:4000/posts/) 또는 [Tech](http://localhost:4000/tech/)의 **글쓰기**를 선택한다. 개발용 편집기는 로컬 초안만 다룬다. 공개 사이트에서 발행하려면 상단 **Sign In / 로그인**으로 관리자 서버에 접속한다.

- 일상, 근황, 대회 후기는 Posts에 작성한다. 기술 노트와 논문 리뷰는 Tech에서 **기술 노트 서식**을 사용할 수 있다.
- Hobby의 Game 카드는 `_data/games.yml`, SubCulture 카드는 `_data/subculture.yml`에 작성한 순서대로 표시한다. 각 항목에 `title`, `genre`, `image`(파일명), `url`을 적고 그림은 각각 `assets/games/`, `assets/subculture/`에 넣는다.
- Hobby의 섹션 순서, 한영 소개 문구, Workout 카드는 `hobby/index.html`에서 수정한다. 운동 사진은 `assets/workout/`에 넣는다. 기존 Hobby 글과 초안은 편집기에서 열 수 있다.
- 태그는 Enter 또는 쉼표로 추가한다. 목록에서 선택한 태그를 모두 포함하며 한영 제목 중 하나가 검색어와 일치하는 글을 보여준다.
- **체크리스트**를 누르면 현재 줄이나 선택한 여러 줄이 할 일 목록으로 바뀐다. 미리보기의 체크박스를 누르면 원문의 `- [ ] 할 일`과 `- [x] 완료` 상태가 바뀐다. 공개 글에서는 읽기 전용으로 표시된다.
- **임시 저장** 또는 Ctrl+S(macOS에서는 ⌘S)로 저장하고 **임시 저장 목록**에서 다시 연다. 일반 초안은 입력을 멈춘 뒤 0.5초 후에 브라우저의 IndexedDB에 자동 저장된다. localhost와 127.0.0.1은 별도 저장 공간을 쓰므로 같은 주소로 접속한다.
- **.md 열기**로 기존 파일을 복사해 편집할 수 있다. **.md 다운로드**는 이미지 데이터를 포함한 원고를 저장한다. 원본 파일을 자동으로 덮어쓰거나 발행하지 않는다.
- 내보낸 파일을 `_posts/`에 두면 Jekyll이 `section: posts` 또는 `section: tech`에 맞춰 분류한다. 기존 `study` 태그와 `/study/` 주소도 Tech에 연결된다.

## 편집기 코드 변경 후 빌드

저장소 루트에서 다음 명령을 실행한다.

```sh
npm ci --prefix _editor
npm run build --prefix _editor
```

`_editor/`가 소스이며 `assets/editor/`는 생성된 스크립트, 수식 스타일 및 라이선스다. 글쓰기와 미리보기에는 외부 CDN이 필요하지 않다.

## 관리자 서버 연결

공개 사이트 상단의 **Sign In / 로그인**을 누르면 GitHub 인증 후 원래 페이지로 돌아간다. 로그인 후 Posts나 Tech의 **글쓰기**를 선택하면 해당 분류의 편집기를 연다. 관리자 서버의 `/admin/`에서 직접 로그인하면 편집기를 연다.

글 목록이나 글 상세 페이지에서 **연필**을 누르면 해당 글의 최신 GitHub 원본이 편집기에 열린다. 변경한 뒤 **수정 발행**을 누르면 기존 파일과 주소를 유지한다.

**×**를 누르면 관리자 서버에서 제목과 파일명을 확인할 수 있다. **삭제**를 눌러야 GitHub에 변경이 반영된다. 확인 중에 원격 글이 수정되면 삭제가 취소된다. 목록에서 삭제하면 같은 목록으로, 상세 페이지에서 삭제하면 해당 분류 목록으로 돌아간다.

블로그는 세션 만료를 확인하는 참조값과 비밀글 목록 조회용 키를 구분한다. 목록을 처음 열 때 Cloudflare Worker가 로그인 쿠키를 확인하고 해당 출처에서만 쓸 수 있는 키를 발급한다. 키는 탭의 sessionStorage에 보관하고 로그아웃 또는 세션 만료 시 무효화한다. 목록 요청은 해당 분류의 카드 정보만 반환한다. 본문 열람, 수정, 삭제는 관리자 서버에서 로그인 쿠키를 다시 검사한다.

1. 저장소 루트에서 `npm ci --prefix _editor`로 의존성을 설치한다. 아래 명령으로 관리자 전용 파일을 빌드하고 Worker를 배포한다. 처음 배포할 때는 인증 설정이 없어 발행할 수 없다.

   ```sh
   cd _editor
   npx wrangler login
   npm test
   npm run admin:deploy
   ```

2. [GitHub App 등록](https://github.com/settings/apps/new)에서 개인 계정용 앱을 만든다. 홈페이지는 블로그 주소, 콜백은 배포한 Worker의 `https://<worker-host>/auth/callback`으로 지정한다. 웹훅은 사용하지 않는다. 저장소 권한은 **Contents → Read and write**, **Pages → Read-only**, 기본 Metadata 읽기 권한만 부여한다. 설치할 때 **Only select repositories**에서 `JungSeong/JungSeong.github.io`만 선택한다.
3. GitHub App 설정에서 Client ID와 Client Secret을 확인하고, `_editor`에서 아래 명령을 각각 실행한 뒤 프롬프트에 입력한다. 이 값은 Git, Jekyll 설정, 브라우저 코드에 넣지 않는다. 개인 액세스 토큰이나 앱 개인 키는 사용하지 않는다.

   ```sh
   npx wrangler secret put GITHUB_CLIENT_ID
   npx wrangler secret put GITHUB_CLIENT_SECRET
   ```

4. Worker의 `/admin/`에서 로그인하고 발행된 글 목록이 뜨는지 확인한다. 허용 계정은 `worker/auth.mjs`의 GitHub 사용자 ID 59960293이다. 세션은 최대 한 시간이며 로그아웃 시 서버에서 삭제한다.
5. 루트 `_config.yml`의 `admin_url`에 Worker의 HTTPS 주소를 끝 슬래시 없이 넣고 블로그를 배포한다. 관리자 UI를 수정한 경우에는 `npm run admin:deploy`로 Worker도 다시 배포한다.

## Algorithm 통계

- Worker가 매일 한국 시간 오전 6시(UTC 21시)에 두 소스를 조회한다. 각 소스의 마지막 성공 결과는 별도 Durable Object인 `AlgorithmStats`에 보관한다. `GET /api/algorithm`은 공개 통계만 반환한다.
- LeetCode는 `JungSeong/Algorithm`의 루트와 `LeetCode/TOP100/`에 있는 풀이 파일을 문제 번호별로 한 번씩 센다. 난이도는 `stats.json`과 문제 README에서 읽는다. 히트맵은 재제출을 포함하는 LeetHub 커밋 수다. `_data/leetcode.json`은 첫 집계 및 오프라인 표시용이다.
- BaekJoon 카드에는 [solved.ac API v4](https://backstage.solved.ac/developer/docs)의 프로필 전체 통계와 날짜별 풀이 수를 쓴다. [앱 등록](https://backstage.solved.ac/developer/apps) 후 `_editor`에서 `npx wrangler secret put SOLVED_CLIENT_ID`와 `npx wrangler secret put SOLVED_CLIENT_SECRET`으로 키를 등록한다. 키는 Jekyll 파일과 Git 저장소에 넣지 않는다.
- 로컬 Jekyll 페이지도 운영 통계 API를 읽는다. Worker만 따로 검증할 때는 `_editor`에서 `npx wrangler dev --local --test-scheduled --env-file <저장소 밖의 키 파일>`을 실행한다. `http://127.0.0.1:8787/cdn-cgi/handler/scheduled`로 갱신한 뒤 `http://127.0.0.1:8787/api/algorithm`에서 결과를 확인한다.

## 비밀글

로그인한 관리자 편집기에서 **새 글 → 비밀글**을 선택한 뒤 작성한다. **임시 저장**이나 Ctrl+S를 누르면 제목 또는 본문만 있어도 저장된다. 편집기를 열어 둔 동안 2분마다 변경 사항을 자동으로 임시 저장한다. **임시 저장 목록**에서 🔒 표시가 붙은 초안을 다시 연다. **비밀글 저장**을 눌러야 완성본에 반영된다.

관리자로 로그인하면 Posts와 Tech의 공개글 사이에 회색 테두리와 노란 자물쇠가 있는 비밀글이 표시된다. 비밀글은 마지막 완성본 저장 시각을 기준으로 정렬하고, 제목 검색과 태그 필터에도 포함한다. 제목을 누르면 읽기 화면이 열리고, 연필과 ×로 수정과 삭제를 할 수 있다. 임시 저장본은 편집기에서만 보인다.

비밀글과 초안은 첨부 이미지와 함께 Cloudflare의 관리자 전용 저장소에 따로 보관한다. 요청 한도는 이미지 인코딩을 포함해 6 MiB다. 일반 초안에서 전환한 경우 최초 서버 저장에 성공하면 브라우저 초안을 제거한다.

Posts에서 연필을 누르면 글 설정이 열린다. `SELECTED`를 켜고 저장하면 목록에 주황색 별표가 붙는다. 일반 태그와 별도로 제목 검색과 함께 필터링할 수 있다. 비밀글에 별표를 붙여도 관리자만 볼 수 있다.

공개 글을 비밀글로 옮기려면 **비밀글(Private)**을 체크한 뒤 **비밀글 전환… → 비밀글로 전환**을 누른다. 관리자 저장소에 현재 편집본을 먼저 저장하고, 공개 Markdown과 이 글 전용 폴더에서 가져온 첨부 이미지를 한 커밋으로 내린다. GitHub Pages 배포가 끝나기 전까지는 기존 글이 보일 수 있다. Git 기록과 캐시, 외부 이미지나 다른 경로의 파일은 지워지지 않는다. 전용 이미지 주소를 다른 곳에서 재사용했다면 해당 링크도 영향을 받는다.

원본이 변경됐거나 이미지 포함 용량이 6 MiB를 넘으면 전환을 중단한다. 비밀 사본을 만든 뒤 GitHub 업데이트에 실패한 경우에는 공개 글과 비밀 사본을 모두 확인한다.

저장한 비밀글이나 비밀글 초안을 공개하려면 **비밀글(Private)**을 해제한 뒤 **공개 전환… → 공개 발행**을 누른다. 확인 전까지는 임시 저장본도 비공개다. 이전에 공개했던 글은 기존 파일명을 사용한다. GitHub에 본문과 사용한 이미지가 커밋되면 해당 비밀글과 함께 불러온 초안을 정리한다.

## 발행과 수정

- **발행**은 새 글을 만들고, **발행된 글 → 편집**은 현재 원격 버전을 연다. 파일명은 최초 발행 후 고정된다. 수정 중 다른 곳에서 같은 글을 갱신했다면 로컬 초안을 다운로드한 뒤 원격 글을 다시 불러온다.
- 공개 확인 후에만 글과 새 이미지를 `master`의 한 커밋으로 올린다. 이미지는 `assets/posts/<글 이름>/` 아래 저장한다. 글 삭제 시 공유 중일 수 있는 기존 이미지 파일은 남긴다. Git 기록에도 이전 버전이 남는다.
- 커밋 성공과 Pages 배포 성공은 별도로 표시한다. 배포가 실패했다면 커밋 링크로 변경 내용을 확인한다.
- 관리자 서버와 로컬 편집기는 브라우저 저장 공간을 공유하지 않는다. 초안은 Markdown 파일로 이동할 수 있다. 공용 PC에서는 로그아웃 외에 사이트 데이터도 지워야 저장된 초안이 삭제된다.

배포 없이 Worker를 확인할 때는 `_editor`에서 `npm run admin:dev`를 실행한다. 실제 인증을 테스트하려면 별도 테스트용 GitHub App의 콜백과 로컬 주소를 맞추고 `_editor/.dev.vars`에 두 인증 값을 정의한다. 유효한 앱으로 로그인하면 로컬 Worker도 실제 저장소에 쓸 수 있다. 외부 쓰기 없이 권한과 커밋 동작을 검증하려면 `npm test`를 사용한다.
