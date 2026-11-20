# RecipeManager v2.7.0-Cloud (Cloudflare Pages 정적 오프라인 PWA)

## ✨ 주요 특징
- **서버 없는 100% 정적 PWA**: Python이나 백엔드 서버 없이 `index.html`, `styles.css`, `app.js`, `db_indexed.js`, `sw.js`, `manifest.json`, `icon.svg` 파일만으로 동작합니다.
- **최초 1회 온라인 후 완전 오프라인 사용**: Cloudflare Pages에 배포한 뒤 태블릿(아이패드 Safari / 갤럭시탭 Chrome)에서 온라인으로 한 번 접속해 `[홈 화면에 추가]`를 해두면, Service Worker(`sw.js`)가 앱 전체를 캐싱하고 모든 데이터는 기기 내부 `IndexedDB`에 저장되어 비행기 모드·오프라인 상태에서도 그대로 작동합니다.
- **v2.7.0 동일 기능 탑재**:
  - TaskFlow 1단계 (`👉 다음 행동` 1줄 강조, `🔔 다음 확인일` 리마인드, `📥 미배정 보관함`)
  - 엄격한 2단계 계층 무결성 (`🎯 큰 할 일` 아래에는 `⚡ 상세 할 일`만 허용, 큰 할 일 중첩 차단)
  - `Ctrl+V` 클립보드 붙여넣기 & 태블릿 사진/파일 첨부
  - 월간/주간 달력, 레시피 확인·등록, 횡전개, 브라우저 내장 SHA-256 폴더 Diff / XML Diff / Canvas 픽셀 Diff, 원클릭 JSON 백업·복원

## 🚀 Cloudflare Pages 배포 방법
1. **직접 업로드 방식 (가장 빠름)**:
   - Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Upload assets**
   - 압축을 푼 폴더 안의 파일(`index.html`, `styles.css`, `app.js`, `db_indexed.js`, `sw.js`, `manifest.json`, `icon.svg`, `_headers`)을 드래그해 배포합니다.
2. **GitHub 연동 모노레포 방식 (버전 병행 관리 추천)**:
   - 하나의 GitHub 저장소 안에 `local-python/`(`v2.7.0-Local`)과 `pages-static/`(`v2.7.0-Cloud`) 두 폴더를 두고, Cloudflare Pages 빌드 설정에서 **Build output directory**를 `pages-static`으로 지정합니다.
