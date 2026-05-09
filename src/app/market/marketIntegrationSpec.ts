export type MarketIntegrationSpec = {
  authType: string;
  executionMode: string;
  keySteps: string[];
  notes: string[];
  fieldLabels: Record<string, string>;
  requiredFields: string[];
  slug: string;
  title: string;
};

export const marketIntegrationSpecs: Record<string, MarketIntegrationSpec> = {
  coupang: {
    authType: "HMAC 서명",
    executionMode: "서버가 access key + secret key로 서명해 직접 호출",
    keySteps: [
      "쿠팡 개발자 센터에서 access key / secret key 발급",
      "판매자 vendorId 저장",
      "반품지, 배송사, 노출 카테고리 기본값 저장",
      "서버에서 HMAC 서명 생성 후 주문/상품 API 호출",
    ],
    notes: [
      "키만 넣으면 끝나는 구조가 아니라 서버 서명 로직이 필요합니다.",
      "상품 업로드는 카테고리/반품지/배송 기본값이 없으면 실행하지 않습니다.",
    ],
    fieldLabels: {
      coupang_access_key: "access key",
      coupang_company_contact_number: "판매자 연락처",
      coupang_delivery_company_code: "배송사 코드",
      coupang_display_category_code: "노출 카테고리 코드",
      coupang_return_address: "반품 주소",
      coupang_return_address_detail: "반품 상세주소",
      coupang_return_center_code: "반품지 코드",
      coupang_return_charge_name: "반품지명",
      coupang_return_zip_code: "반품 우편번호",
      coupang_secret_key: "secret key",
      coupang_vendor_id: "vendorId",
    },
    requiredFields: [
      "coupang_access_key",
      "coupang_secret_key",
      "coupang_vendor_id",
      "coupang_display_category_code",
      "coupang_delivery_company_code",
      "coupang_return_center_code",
      "coupang_return_charge_name",
      "coupang_company_contact_number",
      "coupang_return_zip_code",
      "coupang_return_address",
      "coupang_return_address_detail",
    ],
    slug: "coupang",
    title: "쿠팡",
  },
  smartstore: {
    authType: "OAuth 토큰",
    executionMode: "client id / secret으로 토큰 발급 후 서버가 토큰으로 호출",
    keySteps: [
      "네이버 커머스 API 앱 등록",
      "client id / client secret 저장",
      "SELF 또는 SELLER 방식으로 access token 발급",
      "토큰 만료 전 갱신 로직 확인",
    ],
    notes: [
      "액세스 토큰이 없으면 업로드/동기화를 막습니다.",
      "SELLER 방식은 account_id가 필요합니다.",
    ],
    fieldLabels: {
      smartstore_access_token: "access token",
      smartstore_account_id: "account id",
      smartstore_as_guide: "A/S 안내",
      smartstore_as_phone: "A/S 전화번호",
      smartstore_client_id: "client id",
      smartstore_client_secret: "client secret",
      smartstore_delivery_company_code: "배송사 코드",
      smartstore_delivery_fee: "배송비",
      smartstore_exchange_delivery_fee: "교환 배송비",
      smartstore_leaf_category_id: "카테고리 ID",
      smartstore_origin_area_code: "원산지 코드",
      smartstore_return_delivery_fee: "반품 배송비",
      smartstore_store_id: "store id",
      smartstore_token_expires_at: "토큰 만료일",
    },
    requiredFields: [
      "smartstore_client_id",
      "smartstore_client_secret",
      "smartstore_store_id",
      "smartstore_account_id",
      "smartstore_access_token",
      "smartstore_token_expires_at",
      "smartstore_leaf_category_id",
      "smartstore_delivery_company_code",
      "smartstore_delivery_fee",
      "smartstore_return_delivery_fee",
      "smartstore_exchange_delivery_fee",
      "smartstore_origin_area_code",
      "smartstore_as_phone",
      "smartstore_as_guide",
    ],
    slug: "smartstore",
    title: "스마트스토어",
  },
  elevenst: {
    authType: "OPEN API KEY",
    executionMode: "승인된 Seller API 키로 직접 호출",
    keySteps: [
      "11번가 OPEN API CENTER에서 키 발급",
      "셀러 ID 저장",
      "카테고리 코드와 배송/반품 템플릿 저장",
      "A/S 정보와 원산지 코드 확인",
    ],
    notes: [
      "키만 있어도 바로 실행되는 구조는 아니고, 카테고리와 템플릿 값이 필요합니다.",
      "업로드 payload는 11번가 XML 규칙에 맞춰야 합니다.",
    ],
    fieldLabels: {
      elevenst_api_key: "OPEN API KEY",
      elevenst_as_guide: "A/S 안내",
      elevenst_as_phone: "A/S 전화번호",
      elevenst_category_code: "카테고리 코드",
      elevenst_origin_code: "원산지 코드",
      elevenst_return_template_no: "반품 템플릿 번호",
      elevenst_seller_id: "셀러 ID",
      elevenst_shipping_template_no: "배송 템플릿 번호",
    },
    requiredFields: [
      "elevenst_api_key",
      "elevenst_seller_id",
      "elevenst_category_code",
      "elevenst_shipping_template_no",
      "elevenst_return_template_no",
      "elevenst_origin_code",
      "elevenst_as_phone",
      "elevenst_as_guide",
    ],
    slug: "elevenst",
    title: "11번가",
  },
  lotteon: {
    authType: "API 인증키",
    executionMode: "OpenAPI 키 + 거래처 정보로 서버 호출",
    keySteps: [
      "롯데ON OpenAPI 키 발급",
      "vendorId / subVendorId 저장",
      "상품 등록 endpoint 저장",
      "카테고리와 배송/반품 템플릿 저장",
    ],
    notes: [
      "상품 등록 endpoint를 입력하지 않으면 업로드를 실행하지 않습니다.",
      "실제 호출은 endpoint와 템플릿 규칙에 맞춰 payload를 보정해야 합니다.",
    ],
    fieldLabels: {
      lotteon_api_key: "API 인증키",
      lotteon_as_guide: "A/S 안내",
      lotteon_as_phone: "A/S 전화번호",
      lotteon_category_code: "카테고리 코드",
      lotteon_delivery_template_no: "배송 템플릿 번호",
      lotteon_origin_code: "원산지 코드",
      lotteon_product_endpoint: "상품 등록 endpoint",
      lotteon_return_template_no: "반품 템플릿 번호",
      lotteon_sub_vendor_id: "하위거래처번호",
      lotteon_vendor_id: "거래처번호",
    },
    requiredFields: [
      "lotteon_api_key",
      "lotteon_vendor_id",
      "lotteon_sub_vendor_id",
      "lotteon_product_endpoint",
      "lotteon_category_code",
      "lotteon_delivery_template_no",
      "lotteon_return_template_no",
      "lotteon_origin_code",
      "lotteon_as_phone",
      "lotteon_as_guide",
    ],
    slug: "lotteon",
    title: "롯데ON",
  },
  gmarket: {
    authType: "API 키",
    executionMode: "ESM Plus 키와 판매자 ID로 서버 호출",
    keySteps: [
      "ESM Plus에서 API 키 발급",
      "판매자 ID 저장",
      "상품 등록 endpoint 저장",
      "카테고리와 배송/반품 템플릿 저장",
    ],
    notes: [
      "카테고리별 필수 정보와 상품고시 정보가 추가로 필요할 수 있습니다.",
      "필수 endpoint와 템플릿이 없으면 업로드를 시작하지 않습니다.",
    ],
    fieldLabels: {
      gmarket_api_key: "API 키",
      gmarket_as_guide: "A/S 안내",
      gmarket_as_phone: "A/S 전화번호",
      gmarket_category_code: "카테고리 코드",
      gmarket_delivery_template_no: "배송 템플릿 번호",
      gmarket_origin_code: "원산지 코드",
      gmarket_product_endpoint: "상품 등록 endpoint",
      gmarket_return_template_no: "반품 템플릿 번호",
      gmarket_seller_id: "판매자 ID",
    },
    requiredFields: [
      "gmarket_api_key",
      "gmarket_seller_id",
      "gmarket_product_endpoint",
      "gmarket_category_code",
      "gmarket_delivery_template_no",
      "gmarket_return_template_no",
      "gmarket_origin_code",
      "gmarket_as_phone",
      "gmarket_as_guide",
    ],
    slug: "gmarket",
    title: "G마켓",
  },
  auction: {
    authType: "API 키",
    executionMode: "ESM Plus 키와 판매자 ID로 서버 호출",
    keySteps: [
      "ESM Plus에서 API 키 발급",
      "판매자 ID 저장",
      "상품 등록 endpoint 저장",
      "카테고리와 배송/반품 템플릿 저장",
    ],
    notes: [
      "옥션도 G마켓과 같은 계열이지만 endpoint와 필수 필드는 별도 확인이 필요합니다.",
      "필수 endpoint와 템플릿이 없으면 업로드를 시작하지 않습니다.",
    ],
    fieldLabels: {
      auction_api_key: "API 키",
      auction_as_guide: "A/S 안내",
      auction_as_phone: "A/S 전화번호",
      auction_category_code: "카테고리 코드",
      auction_delivery_template_no: "배송 템플릿 번호",
      auction_origin_code: "원산지 코드",
      auction_product_endpoint: "상품 등록 endpoint",
      auction_return_template_no: "반품 템플릿 번호",
      auction_seller_id: "판매자 ID",
    },
    requiredFields: [
      "auction_api_key",
      "auction_seller_id",
      "auction_product_endpoint",
      "auction_category_code",
      "auction_delivery_template_no",
      "auction_return_template_no",
      "auction_origin_code",
      "auction_as_phone",
      "auction_as_guide",
    ],
    slug: "auction",
    title: "옥션",
  },
};

export function getConfiguredFieldCount(
  settings: Record<string, string | number | null | undefined> | null | undefined,
  requiredFields: string[],
) {
  return requiredFields.filter((field) => {
    const value = settings?.[field];

    return value !== null && value !== undefined && String(value).trim() !== "";
  }).length;
}

export function getMissingFieldLabels(
  settings: Record<string, string | number | null | undefined> | null | undefined,
  spec: MarketIntegrationSpec,
) {
  return spec.requiredFields
    .filter((field) => {
      const value = settings?.[field];

      return value === null || value === undefined || String(value).trim() === "";
    })
    .map((field) => spec.fieldLabels[field] ?? field);
}
