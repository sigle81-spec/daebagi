insert into public.products (
  name,
  price,
  origin_price_usd,
  sale_price_krw,
  status,
  memo,
  created_at
)
select
  product_name,
  sale_price,
  origin_price,
  sale_price,
  product_status,
  product_memo,
  now() - (row_number() over () || ' days')::interval
from (
  values
    ('나이키 에어맥스 90', 148000, 72.50, 'active', '미국 공홈 구매대행'),
    ('아디다스 삼바 OG', 139000, 68.00, 'active', '인기 사이즈 우선 확보'),
    ('폴로 랄프로렌 셔츠', 119000, 54.20, 'active', '네이비 컬러'),
    ('코치 미니 백', 289000, 156.00, 'active', '선물 수요 높음'),
    ('마이클코어스 지갑', 99000, 42.00, 'active', '블랙 기본형'),
    ('룰루레몬 레깅스', 132000, 65.50, 'active', '여성 베스트'),
    ('스탠리 텀블러', 59000, 24.90, 'active', '색상 옵션 다양'),
    ('애플 맥세이프 케이스', 69000, 31.00, 'active', '정품 액세서리'),
    ('노스페이스 플리스', 159000, 82.00, 'active', '겨울 시즌 상품'),
    ('파타고니아 반팔 티', 79000, 36.50, 'active', '기본 로고'),
    ('어그 클래식 미니', 219000, 112.00, 'active', '겨울 인기'),
    ('크록스 클래식 클로그', 69000, 29.00, 'active', '사이즈 문의 많음'),
    ('라코스테 카라티', 109000, 48.00, 'active', '남성 기본형'),
    ('뉴발란스 530', 129000, 61.00, 'soldout', '재입고 대기'),
    ('갭 후드티', 79000, 35.00, 'active', '기획전 상품'),
    ('리바이스 501 데님', 118000, 57.00, 'active', '사이즈 체크 필요'),
    ('토리버치 카드지갑', 149000, 75.00, 'active', '여성 선물'),
    ('킨 재스퍼', 169000, 88.00, 'hidden', '테스트 숨김 상품'),
    ('바나나리퍼블릭 니트', 89000, 40.00, 'active', '가을 상품'),
    ('컬럼비아 패딩', 199000, 104.00, 'active', '부피 배송 주의')
) as products(product_name, sale_price, origin_price, product_status, product_memo);

insert into public.orders (
  customer_name,
  product_name,
  status,
  sale_price_krw,
  origin_price_usd,
  tracking_number,
  memo,
  created_at
)
select
  customer_name,
  product_name,
  order_status,
  sale_price,
  origin_price,
  tracking_number,
  order_memo,
  now() - (row_number() over () || ' hours')::interval
from (
  values
    ('김민수', '나이키 에어맥스 90', 'pending', 148000, 72.50, null, '입금 확인 필요'),
    ('이지은', '아디다스 삼바 OG', 'paid', 139000, 68.00, null, '240 사이즈'),
    ('박서준', '폴로 랄프로렌 셔츠', 'shipped_intl', 119000, 54.20, 'US123456001', '미국 출고'),
    ('최유리', '코치 미니 백', 'arrived_kr', 289000, 156.00, 'KR123456002', '국내 도착'),
    ('정하늘', '마이클코어스 지갑', 'delivered', 99000, 42.00, 'KR123456003', '배송 완료'),
    ('오지훈', '룰루레몬 레깅스', 'completed', 132000, 65.50, 'KR123456004', '정산 완료'),
    ('한소희', '스탠리 텀블러', 'pending', 59000, 24.90, null, '색상 확인'),
    ('윤재현', '애플 맥세이프 케이스', 'paid', 69000, 31.00, null, '빠른 배송 요청'),
    ('강다은', '노스페이스 플리스', 'shipped_intl', 159000, 82.00, 'US123456005', '합배송'),
    ('문태오', '파타고니아 반팔 티', 'arrived_kr', 79000, 36.50, 'KR123456006', null),
    ('서연우', '어그 클래식 미니', 'delivered', 219000, 112.00, 'KR123456007', '문앞 배송'),
    ('배수빈', '크록스 클래식 클로그', 'completed', 69000, 29.00, 'KR123456008', '리뷰 요청'),
    ('임도현', '라코스테 카라티', 'pending', 109000, 48.00, null, null),
    ('조가은', '뉴발란스 530', 'paid', 129000, 61.00, null, '재고 확보'),
    ('신우진', '갭 후드티', 'shipped_intl', 79000, 35.00, 'US123456009', null),
    ('노아린', '리바이스 501 데님', 'arrived_kr', 118000, 57.00, 'KR123456010', '사이즈 교차 확인'),
    ('권유진', '토리버치 카드지갑', 'delivered', 149000, 75.00, 'KR123456011', null),
    ('백시우', '킨 재스퍼', 'completed', 169000, 88.00, 'KR123456012', null),
    ('홍나래', '바나나리퍼블릭 니트', 'pending', 89000, 40.00, null, '컬러 문의'),
    ('유태민', '컬럼비아 패딩', 'paid', 199000, 104.00, null, '부피 배송 안내'),
    ('김서아', '나이키 에어맥스 90', 'shipped_intl', 148000, 72.50, 'US123456013', null),
    ('이도윤', '아디다스 삼바 OG', 'arrived_kr', 139000, 68.00, 'KR123456014', null),
    ('박채원', '폴로 랄프로렌 셔츠', 'delivered', 119000, 54.20, 'KR123456015', null),
    ('최민재', '코치 미니 백', 'completed', 289000, 156.00, 'KR123456016', null),
    ('정서윤', '마이클코어스 지갑', 'pending', 99000, 42.00, null, '선물 포장 문의'),
    ('오현우', '룰루레몬 레깅스', 'paid', 132000, 65.50, null, null),
    ('한지민', '스탠리 텀블러', 'shipped_intl', 59000, 24.90, 'US123456017', null),
    ('윤서준', '애플 맥세이프 케이스', 'arrived_kr', 69000, 31.00, 'KR123456018', null),
    ('강하린', '노스페이스 플리스', 'delivered', 159000, 82.00, 'KR123456019', null),
    ('문지호', '파타고니아 반팔 티', 'completed', 79000, 36.50, 'KR123456020', '완료')
) as orders(
  customer_name,
  product_name,
  order_status,
  sale_price,
  origin_price,
  tracking_number,
  order_memo
);
