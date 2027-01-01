# 로컬 Markdown 편집기

저장소 루트에서 `bundle exec jekyll serve`를 실행한 뒤 [Posts](http://localhost:4000/posts/) 또는 [Tech](http://localhost:4000/tech/)의 **글쓰기**를 선택한다. 개발용 편집기는 로컬 초안만 다룬다. 공개 사이트에서 발행하려면 상단 **Sign In / 로그인**으로 관리자 서버에 접속한다.

- 일상, 근황, 대회 후기는 Posts에 작성한다. 기술 노트와 논문 리뷰는 Tech에서 **기술 노트 서식**을 사용할 수 있다.
- 태그는 Enter 또는 쉼표로 추가한다. 목록에서 선택한 태그를 모두 포함하며 한영 제목 중 하나가 검색어와 일치하는 글을 보여준다.
- 초안은 브라우저의 IndexedDB에 자동 저장된다. localhost와 127.0.0.1은 별도 저장 공간을 쓰므로 같은 주소로 접속한다.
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

공개 사이트 상단의 **Sign In / 로그인**을 누르면 GitHub 인증 후 원래 페이지로 돌아간다. 로그인 후 Posts, Tech, Hobby의 **글쓰기**를 선택하면 해당 분류의 편집기를 연다. 관리자 서버의 `/admin/`에서 직접 로그인하면 편집기를 연다.

글 목록이나 글 상세 페이지에서 **×**를 누르면 관리자 서버에서 제목과 파일명을 확인할 수 있다. **삭제**를 눌러야 GitHub에 변경이 반영된다. 확인 중에 원격 글이 수정되면 삭제가 취소된다. 목록에서 삭제하면 같은 목록으로, 상세 페이지에서 삭제하면 해당 분류 목록으로 돌아간다.

GitHub Pages에는 세션 만료 여부를 확인하는 참조값만 저장한다. Cloudflare Worker가 로그인 쿠키와 관리자 권한을 검사한다. 로그인 복귀 주소와 상태 조회 출처는 `worker/auth.mjs`에 명시된 공개 블로그와 로컬 미리보기로 한정한다.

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

## 비밀글

로그인한 관리자 편집기에서 **새 글 → 비밀글**을 선택한 뒤 작성한다. **비밀글 저장** 또는 Ctrl+S로 저장하고, **공개글 및 비밀글** 목록에서 🔒 표시가 붙은 글을 선택해 **편집**으로 읽거나 수정한다. 비밀글은 첨부 이미지와 함께 Cloudflare의 관리자 전용 저장소에 보관한다. 요청 한도는 이미지 인코딩을 포함해 6 MiB다. 공개 저장소에 커밋하거나 GitHub Pages에 게시하지 않는다.

비밀글 모드에서는 브라우저에 초안을 자동 저장하지 않는다. 일반 초안에서 전환하면 최초 비밀글 저장에 성공한 뒤 해당 브라우저 초안을 제거한다. 저장된 비밀글은 공개로 전환할 수 없다. 이미 발행한 글은 Git 기록에 남으므로 비밀글로 전환할 수 없다.

## 발행과 수정

- **발행**은 새 글을 만들고, **발행된 글 → 편집**은 현재 원격 버전을 연다. 파일명은 최초 발행 후 고정된다. 수정 중 다른 곳에서 같은 글을 갱신했다면 로컬 초안을 다운로드한 뒤 원격 글을 다시 불러온다.
- 공개 확인 후에만 글과 새 이미지를 `master`의 한 커밋으로 올린다. 이미지는 `assets/posts/<글 이름>/` 아래 저장한다. 글 삭제 시 공유 중일 수 있는 기존 이미지 파일은 남긴다. Git 기록에도 이전 버전이 남는다.
- 커밋 성공과 Pages 배포 성공은 별도로 표시한다. 배포가 실패했다면 커밋 링크로 변경 내용을 확인한다.
- 관리자 서버와 로컬 편집기는 브라우저 저장 공간을 공유하지 않는다. 초안은 Markdown 파일로 이동할 수 있다. 공용 PC에서는 로그아웃 외에 사이트 데이터도 지워야 저장된 초안이 삭제된다.

배포 없이 Worker를 확인할 때는 `_editor`에서 `npm run admin:dev`를 실행한다. 실제 인증을 테스트하려면 별도 테스트용 GitHub App의 콜백과 로컬 주소를 맞추고 `_editor/.dev.vars`에 두 인증 값을 정의한다. 유효한 앱으로 로그인하면 로컬 Worker도 실제 저장소에 쓸 수 있다. 외부 쓰기 없이 권한과 커밋 동작을 검증하려면 `npm test`를 사용한다.
