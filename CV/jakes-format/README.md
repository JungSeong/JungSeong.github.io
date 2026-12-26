# SEONGWON JANG's Jake's Format Resume

[작성 지침](../Resume_guidelines.md)에 따라 [영문 원고](../Resume.md)를 수정하고 [resume.tex](resume.tex)의 `\begin{document}` 아래에 같은 내용을 반영하세요. 빌드 입력은 LaTeX 파일입니다.

## Windows에서 빌드

`build.cmd`를 더블클릭하거나 저장소 루트에서 다음 명령을 실행하세요.

```powershell
.\CV\jakes-format\build.cmd
```

스크립트는 `%LOCALAPPDATA%\Programs\TinyTeX\bin\windows`에 있는 pdfLaTeX를 우선 사용하고, 없으면 PATH에서 찾습니다. 새 PC에서는 [TinyTeX Windows ZIP](https://github.com/rstudio/tinytex-releases/releases/download/v2026.12.04/TinyTeX-v2026.12.04.zip)의 `TinyTeX` 폴더를 `%LOCALAPPDATA%\Programs`에 풀면 됩니다.

## macOS와 Linux에서 빌드

pdfLaTeX가 포함된 TeX Live를 설치하고 저장소 루트에서 실행하세요.

```sh
sh CV/jakes-format/build.sh
```

## 빌드 결과

두 스크립트 모두 pdfLaTeX를 두 번 실행하고 성공하면 [CV/seongwon-resume.pdf](../seongwon-resume.pdf)를 교체합니다. 컴파일에 실패하면 이전 PDF가 유지됩니다. 중간 파일은 `build/`에 남습니다. 두 페이지에서 프로젝트가 중간에 나뉘지 않는지, 링크가 올바른지 확인하세요.

VS Code의 LaTeX Workshop에서 `resume.tex`를 열고 **Build LaTeX project**를 실행하면 기본으로 Windows 스크립트가 실행됩니다. macOS와 Linux에서는 **Build with recipe**에서 **Build resume (macOS and Linux)**를 선택하세요. `pdflatex resume.tex`만 직접 실행하면 최종 경로로 이동하는 단계가 생략됩니다.

템플릿은 Jake Gutierrez의 Jake’s Resume과 [sb2nov/resume](https://github.com/sb2nov/resume)을 바탕으로 하며 [MIT 라이선스](LICENSE)가 적용됩니다. 이력서 본문은 템플릿 라이선스의 적용 대상에서 제외됩니다.
