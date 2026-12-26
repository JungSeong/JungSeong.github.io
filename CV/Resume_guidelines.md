# Robotics Perception 이력서 작성 지침

[산업계 이력서 작성 가이드](https://limhyungtae.github.io/2026/03/23/korean-phd-to-us-job-03-cv-content/)를 따라 [Resume.md](Resume.md)를 영문 원고로 관리한다. [Jake’s Format](https://github.com/LimHyungTae/Awesome-PhD-CV/tree/01c4a6773b6e6b96c5029bf533a52a79326d1888/jakes-format)을 적용한 [resume.tex](jakes-format/resume.tex)와 원고의 내용, 순서, 수치, 링크를 일치시킨다. 두 파일은 자동 동기화되지 않는다.

## 구성과 우선순위

목표 직무는 **Robotics Perception**이다. 현재 이력서는 2페이지로 구성한다. 첫 페이지에 현 직장과 주요 프로젝트를 배치하고, 한 프로젝트가 페이지 사이에서 나뉘지 않도록 한다. 기업과 학교에는 도시와 국가를 함께 표기한다.

1. **Header and Summary** — 이름, 전문 분야를 설명하는 한 문장, 연락처와 검증 가능한 프로필 링크를 둔다. 사진과 생년월일은 생략한다.
2. **Experience** — Tommoro Robotics(서울)의 공식 직책, 팀, 입사일을 밝히고 다중 카메라 영상 처리, CONE-DA 기반 자동 수집, 시뮬레이션 구현을 설명한다. CONE-DA 기반 자동 수집기 구현, 카메라 동기화, 실물 시연 1,200회 수집 성과를 한 항목에 함께 쓴다. KTR·NIPA 양팔 휴머노이드 VLA 프로젝트의 실험 결과와 시연은 Tommoro Robotics 경력의 하위 항목으로만 기재한다. UNIST(울산) 인턴십에서는 MoE 파라미터 효율 미세조정 연구를 설명한다.
3. **Selected Projects** — 1페이지에는 AI for Industry Challenge 바로 아래에 Mobin을 배치한다. 2페이지에는 RoboDine, Structural Stability Prediction을 유지한다. 개인 기여와 프로젝트의 실험 결과를 구분한다. 공개 저장소만 연결하고 사내 저장소와 내부 문서 링크는 포함하지 않는다.
4. **Technical Skills** — 프로젝트에서 사용한 언어, 도구, 인식 알고리즘과 로봇 플랫폼을 중심으로 작성한다.
5. **Education** — 세종대학교(서울), 학위, 전공, 졸업 시점, 전체 및 전공 GPA와 만점을 명시한다.
6. **Awards and Credentials** — 직무 관련 수상, 자격증, 어학 성적과 취득 시점을 간결하게 정리한다.

논문이 직무 관련 성과를 뒷받침하면 해당 프로젝트에 선별해 연결한다. 논문 목록 전체를 나열하지 않는다.

## 성과 작성법

- 문제와 직접 구현한 시스템, 측정 결과가 드러나도록 쓴다. XYZ 방식으로 달성한 성과(X), 평가 지표와 규모(Y), 구현 방법(Z)을 연결한다.
- Built, Reduced, Achieved, Developed처럼 구체적인 동사로 시작한다. 수치가 없으면 확인된 구현 범위와 검증 방법을 적는다. 개선율, 순위, 배포 여부는 추정하지 않는다.
- 예시 — “Reduced mean object localization error from 8.99 mm to 7.76 mm across 10 trials against an ArUco reference by tuning YOLO pose estimation and applying solvePnP with calibrated camera intrinsics.”
- 실물 실험, 시뮬레이션, 저장 데이터 재평가를 구분한다. 평균, 중앙값, 95백분위수, 상대 개선율, 퍼센트포인트를 구별한다.
- 추론 속도는 모델명과 하드웨어를 밝히고 전체 모델과 개별 모듈을 구분한다. 영상 녹화 속도와 추론 속도는 별도로 표기한다. 정확도에는 실험 횟수를 함께 적는다.
- 채용 공고의 기술 용어는 경험과 일치할 때 문장에 포함한다. ATS에서 읽을 수 있도록 단일 열, 표준 섹션명, 선택 가능한 텍스트와 명시적인 링크를 사용한다.

## 근거와 확인 사항

사용자가 확인한 내용을 우선하고 포트폴리오 `Robotics AI Engineer.pdf`의 아래 페이지를 대조한다. 포트폴리오에 없는 연락처, 학위명, 프로젝트 링크는 기존 이력서에서 유지한다.

| 항목 | 근거 | 표기 기준 |
| --- | --- | --- |
| 목표 직무와 자격 | 사용자 정정 및 2~3쪽 | Robotics Perception, 정보처리기사 2025년 12월, 2종 보통 2020년 10월 |
| Tommoro Robotics | 사용자 확인 | Physical AI & Robotics SW Engineer, Agent Team. 2026년 10월 19일 입사, 서울 근무 |
| KTR·NIPA 데이터 수집 | Sprint 4 실험 기록 | 실물 로봇에서 제품 3종, 하위 작업 2개에 대해 각 작업 600회씩 성공 시연 1,200회 수집. 30 FPS로 녹화한 479,738프레임. 전체 작업의 성공률과 구분 |
| KTR·NIPA 추론 및 평가 | 사용자 확인 | NVIDIA Jetson Orin과 MOBILINT NPU에서 HABILIS BRAIN LIGHT ZERO 전체 3 FPS, Action Head 29.997 FPS. 실물 실험 30회에서 피킹 정확도와 지시 이행 정확도 각각 100%. 서울 [ST Center](https://www.stcenter.or.kr/)에서 VLA 시연 완료 |
| AI for Industry Challenge | 5~9쪽 | 삼각측량 성공 167건에서 3D 오차 중앙값 0.302 mm, 95백분위수 0.726 mm. 케이블 정렬은 최악 조건 대비 위치와 회전 MAE가 각각 21.3%, 16.5% 감소 |
| Mobin | 13~16쪽 | 동일 추적기와 997프레임, 정답 관측 635건, 0.75 m 매칭 기준. 미검출 570→3건, F1 15.51→91.07%, IDF1 5.49→42.22% |
| RoboDine | 10~12쪽 | ArUco 기준 10건의 평균 위치 오차 8.9886→7.7622 mm. 동적 장애물 30 cm 이내 정지, 정적 장애물 20 cm 이내 회피 |
| Structural Stability | 17~19쪽 | 특징 융합 대비 로그 손실 48.2% 감소와 대회 기준 모델 대비 86.3% 감소를 구분 |

## 변경 및 검증

1. `Resume.md`를 먼저 수정하고 `jakes-format/resume.tex`에 반영한다. LaTeX의 특수 문자와 단위 표기를 확인한다.
2. [빌드 안내](jakes-format/README.md)에 따라 실행한다. 두 차례의 컴파일이 성공하면 [seongwon-resume.pdf](seongwon-resume.pdf)가 갱신된다.
3. 두 페이지를 모두 렌더링해 잘림과 겹침을 검사하고 로그의 박스 넘침 경고를 확인한다.
4. PDF에서 텍스트를 추출해 원고의 이름, 직무, 날짜, 수치, 읽기 순서를 대조한다. 연락처와 프로젝트 링크의 실제 대상도 확인한다.
5. 원고와 소스, 최종 PDF를 함께 관리한다. 중간 산출물은 버전 관리에서 제외한다.
