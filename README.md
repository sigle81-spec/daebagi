# daebagi - 1인 구매대행 관리 웹앱

Daebagi는 1인 구매대행 운영자가 상품, 주문, 고객, 정산, 통계를 한 곳에서 관리하기 위한 내부 웹앱입니다.

## 설치

1. 저장소를 복제합니다.

```bash
git clone <repository-url>
cd Daebagi
```

2. 패키지를 설치합니다.

```bash
npm i
```

3. Supabase 환경변수를 설정합니다.

```bash
cp .env.example .env.local
```

`.env.local`에 Supabase Project URL과 anon public key를 입력합니다.

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
OPENAI_API_KEY=sk-your-openai-api-key
OPENAI_TEXT_MODEL=gpt-5.2
OPENAI_IMAGE_MODEL=gpt-image-1.5
```

service_role 키는 브라우저에 노출되면 안 되므로 사용하지 않습니다.
`OPENAI_API_KEY`는 서버 라우트에서만 사용되며 `NEXT_PUBLIC_` 접두사를 붙이지 않습니다.

4. Supabase SQL Editor에서 스키마와 스토리지 정책을 실행합니다.

```sql
-- supabase/schema.sql 내용을 Supabase SQL Editor에서 실행
-- supabase/storage.sql 내용을 이어서 실행
```

5. 개발 서버를 실행합니다.

```bash
npm run dev
```

브라우저에서 `http://localhost:3000`으로 접속합니다.

## 사용법

- `/`: 대시보드 집계와 최근 주문 확인
- `/products`: 상품 등록, 원가 USD 입력, 판매가 자동 계산, 상품 검색/필터
- `/orders`: 주문 등록, 상태 워크플로우, 주문 검색/필터
- `/customers`: 고객 주소록 등록/편집, 태그 검색, 주문 연결
- `/settings`: 환율, 수수료율, 배송비, 통관번호 설정
- `/settlement`: 월별 정산, 예상 순수익, CSV 다운로드
- `/stats`: 베스트셀러, 상태 분포, 월별 매출, 고객 순위, CSV 다운로드
- `/shipments`: 배송대행지 신청, 주문 연결, 상태 관리
- `/calendar`: 셀러 캘린더와 월별 소싱 키워드 관리
- `/ledger`: 구매대행 장부와 예치금 흐름 확인
- `/analytics`: 상품/주문/업로드 상태 애널리틱스
- `/editor`: OpenAI 연결형 텍스트 에디터
- `/image-editor`: OpenAI 연결형 이미지 편집기
- `/products/manage`: 등록 상품 관리, 업로드 상태 변경
- `/products/upload`: 마켓별 업로드 큐 실행
- `/market/coupang`: 쿠팡 인증과 업로드 기본값 설정
- `/market/smartstore`: 스마트스토어 인증과 업로드 기본값 설정
- `/market/elevenst`: 11번가 인증과 업로드 기본값 설정
- `/market/lotteon`: 롯데ON 인증과 업로드 기본값 설정
- `/market/gmarket`: G마켓 인증과 업로드 기본값 설정
- `/market/auction`: 옥션 인증과 업로드 기본값 설정

## 테스트 데이터

개발용 샘플 데이터가 필요하면 Supabase SQL Editor에서 아래 파일을 실행합니다.

```sql
-- supabase/test-data.sql
```

주의: 테스트 데이터는 개발 환경에서만 사용하세요.

## 주요 명령어

```bash
npm run dev      # 개발 서버 실행
npm run lint     # ESLint 검사
npm run build    # 프로덕션 빌드
npm run start    # 빌드 결과 실행
npm run check    # lint와 build 순차 실행
```

## 배포

Vercel CLI를 사용하는 경우:

```bash
vercel --prod
```

Vercel 프로젝트 환경변수에 아래 값을 등록해야 합니다.

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `OPENAI_API_KEY`
- `OPENAI_TEXT_MODEL`
- `OPENAI_IMAGE_MODEL`
- `NEXT_PUBLIC_SUPABASE_URL`은 Supabase 프로젝트 URL이어야 합니다.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`는 브라우저용 anon public key만 사용합니다.
- `OPENAI_API_KEY`는 Vercel 서버 환경변수로만 등록합니다.

실제 Supabase 키는 저장소에 커밋하지 않습니다.

## Supabase 적용 파일

- `supabase/schema.sql`: 테이블과 컬럼 정의
- `supabase/storage.sql`: `product-attachments` 버킷과 정책 정의
- `supabase/test-data.sql`: 개발용 샘플 데이터
