import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createHmac } from "node:crypto";
import { supabase } from "@/lib/supabaseClient";
import ProductQueryBar from "../ProductQueryBar";
import ProductWorkspaceTabs from "../ProductWorkspaceTabs";
import ProductSummaryCards from "../ProductSummaryCards";
import {
  buildImageEditorHref,
  buildTextEditorHref,
  isLikelyImageUrl,
} from "../workspaceLinks";

const SETTINGS_ID = "00000000-0000-0000-0000-000000000001";
const COUPANG_PRODUCTS_ENDPOINT =
  "https://api-gateway.coupang.com/v2/providers/seller_api/apis/api/v1/marketplace/seller-products";
const SMARTSTORE_PRODUCTS_ENDPOINT =
  "https://api.commerce.naver.com/external/v2/products";
const ELEVENST_PRODUCTS_ENDPOINT =
  "http://api.11st.co.kr/rest/prodservices/product";

type ProductsUploadPageProps = {
  searchParams: Promise<{
    candidateStatus?: string;
    error?: string;
    jobStatus?: string;
    market?: string;
    success?: string;
  }>;
};

type UploadCandidate = {
  brand: string | null;
  category: string | null;
  id: string;
  image_url: string | null;
  name: string;
  sale_price_krw: number | null;
  source_market: string | null;
  source_url: string | null;
  upload_status: string;
};

type CoupangSettings = {
  coupang_access_key: string | null;
  coupang_company_contact_number: string | null;
  coupang_delivery_company_code: string | null;
  coupang_display_category_code: number | null;
  coupang_extra_payload_json: string | null;
  coupang_outbound_shipping_time_day: number | null;
  coupang_return_address: string | null;
  coupang_return_address_detail: string | null;
  coupang_return_center_code: string | null;
  coupang_return_charge: number | null;
  coupang_return_charge_name: string | null;
  coupang_return_zip_code: string | null;
  coupang_secret_key: string | null;
  coupang_vendor_id: string | null;
};

type SmartstoreSettings = {
  smartstore_access_token: string | null;
  smartstore_as_guide: string | null;
  smartstore_as_phone: string | null;
  smartstore_delivery_company_code: string | null;
  smartstore_delivery_fee: number | null;
  smartstore_exchange_delivery_fee: number | null;
  smartstore_extra_payload_json: string | null;
  smartstore_leaf_category_id: string | null;
  smartstore_origin_area_code: string | null;
  smartstore_return_delivery_fee: number | null;
  smartstore_token_expires_at: string | null;
  smartstore_token_type: string | null;
};

type ElevenstSettings = {
  elevenst_api_key: string | null;
  elevenst_as_guide: string | null;
  elevenst_as_phone: string | null;
  elevenst_category_code: string | null;
  elevenst_extra_payload_json: string | null;
  elevenst_origin_code: string | null;
  elevenst_return_template_no: string | null;
  elevenst_seller_id: string | null;
  elevenst_shipping_template_no: string | null;
};

type LotteonSettings = {
  lotteon_api_key: string | null;
  lotteon_as_guide: string | null;
  lotteon_as_phone: string | null;
  lotteon_category_code: string | null;
  lotteon_delivery_template_no: string | null;
  lotteon_extra_payload_json: string | null;
  lotteon_origin_code: string | null;
  lotteon_product_endpoint: string | null;
  lotteon_return_template_no: string | null;
  lotteon_sub_vendor_id: string | null;
  lotteon_vendor_id: string | null;
};

type GmarketSettings = {
  gmarket_api_key: string | null;
  gmarket_as_guide: string | null;
  gmarket_as_phone: string | null;
  gmarket_category_code: string | null;
  gmarket_delivery_template_no: string | null;
  gmarket_extra_payload_json: string | null;
  gmarket_origin_code: string | null;
  gmarket_product_endpoint: string | null;
  gmarket_return_template_no: string | null;
  gmarket_seller_id: string | null;
};

type AuctionSettings = {
  auction_api_key: string | null;
  auction_as_guide: string | null;
  auction_as_phone: string | null;
  auction_category_code: string | null;
  auction_delivery_template_no: string | null;
  auction_extra_payload_json: string | null;
  auction_origin_code: string | null;
  auction_product_endpoint: string | null;
  auction_return_template_no: string | null;
  auction_seller_id: string | null;
};

type UploadJob = {
  created_at: string;
  error_message: string | null;
  id: string;
  product_id: string | null;
  products:
    | {
    name: string;
    sale_price_krw: number | null;
  }
    | {
        name: string;
        sale_price_krw: number | null;
      }[]
    | null;
  status: string;
  target_market: string;
  updated_at: string;
};

type UploadJobRow = {
  id: string;
  product_id: string | null;
};

type UploadProductRow = {
  brand: string | null;
  category: string | null;
  id: string;
  image_url: string | null;
  name: string;
  sale_price_krw: number | null;
  source_url: string | null;
};

const targetMarkets = [
  { label: "쿠팡", value: "coupang" },
  { label: "스마트스토어", value: "smartstore" },
  { label: "11번가", value: "elevenst" },
  { label: "롯데ON", value: "lotteon" },
  { label: "G마켓", value: "gmarket" },
  { label: "옥션", value: "auction" },
];

const jobStatuses = [
  { label: "대기", value: "queued" },
  { label: "업로드중", value: "uploading" },
  { label: "완료", value: "uploaded" },
  { label: "실패", value: "failed" },
  { label: "건너뜀", value: "skipped" },
];

export const dynamic = "force-dynamic";

function buildMarketHref(market: string) {
  const params = new URLSearchParams();

  if (market) {
    params.set("market", market);
  }

  const query = params.toString();

  return query ? `/products/upload?${query}` : "/products/upload";
}

function getRedirectUrl(message: string, type: "error" | "success", market?: string) {
  const params = new URLSearchParams({ [type]: message });

  if (market) {
    params.set("market", market);
  }

  return `/products/upload?${params.toString()}`;
}

function getStatusLabel(value: string) {
  return jobStatuses.find((status) => status.value === value)?.label ?? value;
}

function getStatusClass(value: string) {
  if (value === "uploaded") {
    return "bg-emerald-50 text-emerald-700";
  }

  if (value === "failed") {
    return "bg-red-50 text-red-700";
  }

  if (value === "uploading") {
    return "bg-blue-50 text-blue-700";
  }

  return "bg-zinc-100 text-zinc-700";
}

function getMarketExecuteLabel(market: string) {
  if (market === "coupang") return "쿠팡 업로드 실행";
  if (market === "smartstore") return "스마트스토어 업로드 실행";
  if (market === "elevenst") return "11번가 업로드 실행";
  if (market === "lotteon") return "롯데ON 업로드 실행";
  if (market === "gmarket") return "G마켓 업로드 실행";
  if (market === "auction") return "옥션 업로드 실행";

  return "";
}

function getJobProduct(job: UploadJob) {
  return Array.isArray(job.products) ? job.products[0] : job.products;
}

function createSignedDate() {
  const now = new Date();
  const year = String(now.getUTCFullYear()).slice(2);
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const date = String(now.getUTCDate()).padStart(2, "0");
  const hour = String(now.getUTCHours()).padStart(2, "0");
  const minute = String(now.getUTCMinutes()).padStart(2, "0");
  const second = String(now.getUTCSeconds()).padStart(2, "0");

  return `${year}${month}${date}T${hour}${minute}${second}Z`;
}

function createCoupangAuthorization({
  accessKey,
  method,
  pathWithQuery,
  secretKey,
  signedDate,
}: {
  accessKey: string;
  method: string;
  pathWithQuery: string;
  secretKey: string;
  signedDate: string;
}) {
  const signature = createHmac("sha256", secretKey)
    .update(`${signedDate}${method}${pathWithQuery}`)
    .digest("hex");

  return `CEA algorithm=HmacSHA256, access-key=${accessKey}, signed-date=${signedDate}, signature=${signature}`;
}

function getPathWithQuery(endpoint: string) {
  const url = new URL(endpoint);

  return `${url.pathname}${url.search}`;
}

function asRecord(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function parseJsonObject(value: string | null | undefined) {
  if (!value) {
    return {};
  }

  try {
    const parsed = JSON.parse(value);

    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function getInvalidJsonObjectMessage(
  value: string | null | undefined,
  marketLabel: string,
) {
  const text = String(value ?? "").trim();

  if (!text) {
    return "";
  }

  try {
    const parsed = JSON.parse(text);

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return `${marketLabel} 추가 속성 JSON은 객체 형태여야 합니다.`;
    }

    return "";
  } catch {
    return `${marketLabel} 추가 속성 JSON 형식이 올바르지 않습니다.`;
  }
}

function getResponseProductId(payload: unknown) {
  const root = asRecord(payload);
  const data = asRecord(root.data);
  const sellerProductId =
    data.sellerProductId ??
    data.sellerProductID ??
    data.productId ??
    root.sellerProductId ??
    root.productId;

  return sellerProductId ? String(sellerProductId) : "";
}

function createCoupangProductPayload({
  product,
  settings,
  vendorId,
}: {
  product: UploadProductRow;
  settings: Required<CoupangSettings>;
  vendorId: string;
}) {
  const salePrice = Math.max(1000, Math.round(product.sale_price_krw ?? 0));
  const productName = product.name.slice(0, 100);
  const brand = product.brand?.trim() || "기타";
  const categoryName = product.category?.trim() || "일반상품";
  const now = new Date();
  const saleStartedAt = now.toISOString().slice(0, 19);

  return {
    brand,
    companyContactNumber: settings.coupang_company_contact_number,
    deliveryCharge: 0,
    deliveryChargeOnReturn: settings.coupang_return_charge,
    deliveryChargeType: "FREE",
    deliveryCompanyCode: settings.coupang_delivery_company_code,
    deliveryMethod: "SEQUENCIAL",
    displayCategoryCode: settings.coupang_display_category_code,
    displayProductName: productName,
    freeShipOverAmount: 0,
    generalProductName: productName,
    items: [
      {
        adultOnly: "EVERYONE",
        contents: [
          {
            contentDetails: [
              {
                content: product.source_url || productName,
                detailType: "TEXT",
              },
            ],
            contentsType: "TEXT",
          },
        ],
        itemName: productName,
        maximumBuyCount: 999,
        maximumBuyForPerson: 0,
        maximumBuyForPersonPeriod: 1,
        notices: [],
        originalPrice: salePrice,
        outboundShippingTimeDay: settings.coupang_outbound_shipping_time_day,
        overseasPurchased: "NOT_OVERSEAS_PURCHASED",
        parallelImported: "NOT_PARALLEL_IMPORTED",
        pccNeeded: false,
        salePrice,
        taxType: "TAX",
        unitCount: 1,
      },
    ],
    productGroup: categoryName,
    remoteAreaDeliverable: "N",
    returnAddress: settings.coupang_return_address,
    returnAddressDetail: settings.coupang_return_address_detail,
    returnCenterCode: settings.coupang_return_center_code,
    returnCharge: settings.coupang_return_charge,
    returnChargeName: settings.coupang_return_charge_name,
    returnZipCode: settings.coupang_return_zip_code,
    saleEndedAt: "2099-01-01T23:59:59",
    saleStartedAt,
    sellerProductName: productName,
    unionDeliveryType: "UNION_DELIVERY",
    vendorId,
    ...parseJsonObject(settings.coupang_extra_payload_json),
  };
}

function createSmartstoreProductPayload({
  product,
  settings,
}: {
  product: UploadProductRow;
  settings: Required<SmartstoreSettings>;
}) {
  const salePrice = Math.max(1000, Math.round(product.sale_price_krw ?? 0));
  const productName = product.name.slice(0, 100);
  const deliveryFee = settings.smartstore_delivery_fee ?? 0;
  const returnDeliveryFee = settings.smartstore_return_delivery_fee ?? 3000;
  const exchangeDeliveryFee = settings.smartstore_exchange_delivery_fee ?? 6000;

  return {
    originProduct: {
      detailAttribute: {
        afterServiceInfo: {
          afterServiceGuideContent: settings.smartstore_as_guide,
          afterServiceTelephoneNumber: settings.smartstore_as_phone,
        },
        originAreaInfo: {
          originAreaCode: settings.smartstore_origin_area_code,
          plural: false,
        },
        taxType: "TAX",
      },
      images: product.image_url
        ? {
            representativeImage: {
              url: product.image_url,
            },
          }
        : undefined,
      leafCategoryId: settings.smartstore_leaf_category_id,
      name: productName,
      salePrice,
      saleType: "NEW",
      statusType: "SALE",
      stockQuantity: 999,
    },
    smartstoreChannelProduct: {
      channelProductDisplayStatusType: "ON",
      deliveryInfo: {
        claimDeliveryInfo: {
          exchangeDeliveryFee,
          returnDeliveryFee,
        },
        deliveryAttributeType: "NORMAL",
        deliveryCompany: settings.smartstore_delivery_company_code,
        deliveryFee: {
          baseFee: deliveryFee,
          deliveryFeeType: deliveryFee > 0 ? "PAID" : "FREE",
        },
        deliveryType: "DELIVERY",
      },
    },
    ...parseJsonObject(settings.smartstore_extra_payload_json),
  };
}

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function normalizeXmlTagName(value: string) {
  return value.replace(/[^A-Za-z0-9_:-]/g, "_");
}

function serializeExtraXmlFields(value: string | null | undefined) {
  const extra = parseJsonObject(value);

  return Object.entries(extra)
    .map(([key, raw]) => {
      if (raw === null || raw === undefined) {
        return "";
      }

      if (typeof raw === "object") {
        return "";
      }

      const safeKey = normalizeXmlTagName(key);

      return `<${safeKey}>${escapeXml(String(raw))}</${safeKey}>`;
    })
    .filter(Boolean)
    .join("");
}

function createElevenstProductXml({
  product,
  settings,
}: {
  product: UploadProductRow;
  settings: Required<ElevenstSettings>;
}) {
  const salePrice = Math.max(1000, Math.round(product.sale_price_krw ?? 0));
  const productName = escapeXml(product.name.slice(0, 100));
  const detail = escapeXml(product.source_url || product.name);
  const sellerId = String(settings.elevenst_seller_id ?? "");
  const categoryCode = String(settings.elevenst_category_code ?? "");
  const originCode = String(settings.elevenst_origin_code ?? "02");
  const shippingTemplateNo = String(settings.elevenst_shipping_template_no ?? "");
  const returnTemplateNo = String(settings.elevenst_return_template_no ?? "");
  const asPhone = String(settings.elevenst_as_phone ?? "");
  const asGuide = String(settings.elevenst_as_guide ?? "");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<Product>",
    `<selMnbdNo>${escapeXml(sellerId)}</selMnbdNo>`,
    `<dispCtgrNo>${escapeXml(categoryCode)}</dispCtgrNo>`,
    `<prdNm>${productName}</prdNm>`,
    `<selPrc>${salePrice}</selPrc>`,
    "<prdStatCd>01</prdStatCd>",
    "<minorSelCnYn>N</minorSelCnYn>",
    `<orgnTypCd>${escapeXml(originCode)}</orgnTypCd>`,
    "<prdImage01></prdImage01>",
    `<htmlDetail>${detail}</htmlDetail>`,
    `<dlvTmpltNo>${escapeXml(shippingTemplateNo)}</dlvTmpltNo>`,
    `<rtngdDlvTmpltNo>${escapeXml(returnTemplateNo)}</rtngdDlvTmpltNo>`,
    `<asTelNo>${escapeXml(asPhone)}</asTelNo>`,
    `<asDetail>${escapeXml(asGuide)}</asDetail>`,
    serializeExtraXmlFields(settings.elevenst_extra_payload_json),
    "<stockQty>999</stockQty>",
    "</Product>",
  ].join("");
}

function createLotteonProductPayload({
  product,
  settings,
}: {
  product: UploadProductRow;
  settings: Required<LotteonSettings>;
}) {
  const salePrice = Math.max(1000, Math.round(product.sale_price_krw ?? 0));
  const productName = product.name.slice(0, 100);

  return {
    asGuide: settings.lotteon_as_guide,
    asPhone: settings.lotteon_as_phone,
    brandName: product.brand || "기타",
    categoryCode: settings.lotteon_category_code,
    deliveryTemplateNo: settings.lotteon_delivery_template_no,
    detailContent: product.source_url || productName,
    imageUrl: product.image_url,
    originCode: settings.lotteon_origin_code,
    productName,
    returnTemplateNo: settings.lotteon_return_template_no,
    salePrice,
    sellerManagementCode: product.id,
    stockQuantity: 999,
    subVendorId: settings.lotteon_sub_vendor_id || undefined,
    vendorId: settings.lotteon_vendor_id,
    ...parseJsonObject(settings.lotteon_extra_payload_json),
  };
}

function createGmarketProductPayload({
  product,
  settings,
}: {
  product: UploadProductRow;
  settings: Required<GmarketSettings>;
}) {
  const salePrice = Math.max(1000, Math.round(product.sale_price_krw ?? 0));
  const productName = product.name.slice(0, 100);

  return {
    asGuide: settings.gmarket_as_guide,
    asPhone: settings.gmarket_as_phone,
    categoryCode: settings.gmarket_category_code,
    deliveryTemplateNo: settings.gmarket_delivery_template_no,
    detailContent: product.source_url || productName,
    imageUrl: product.image_url,
    originCode: settings.gmarket_origin_code,
    productName,
    returnTemplateNo: settings.gmarket_return_template_no,
    salePrice,
    sellerId: settings.gmarket_seller_id,
    stockQuantity: 999,
    ...parseJsonObject(settings.gmarket_extra_payload_json),
  };
}

function createAuctionProductPayload({
  product,
  settings,
}: {
  product: UploadProductRow;
  settings: Required<AuctionSettings>;
}) {
  const salePrice = Math.max(1000, Math.round(product.sale_price_krw ?? 0));
  const productName = product.name.slice(0, 100);

  return {
    asGuide: settings.auction_as_guide,
    asPhone: settings.auction_as_phone,
    categoryCode: settings.auction_category_code,
    deliveryTemplateNo: settings.auction_delivery_template_no,
    detailContent: product.source_url || productName,
    imageUrl: product.image_url,
    originCode: settings.auction_origin_code,
    productName,
    returnTemplateNo: settings.auction_return_template_no,
    salePrice,
    sellerId: settings.auction_seller_id,
    stockQuantity: 999,
    ...parseJsonObject(settings.auction_extra_payload_json),
  };
}

async function getCoupangSettings() {
  const { data, error } = await supabase
    .from("settings")
    .select(
      [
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
        "coupang_return_charge",
        "coupang_outbound_shipping_time_day",
        "coupang_extra_payload_json",
      ].join(", "),
    )
    .eq("id", SETTINGS_ID)
    .maybeSingle();

  if (error) {
    return {
      accessKey: "",
      error: error.message,
      secretKey: "",
      settings: null,
      vendorId: "",
    };
  }

  const settings = data as CoupangSettings | null;

  return {
    accessKey: String(settings?.coupang_access_key ?? ""),
    error: "",
    secretKey: String(settings?.coupang_secret_key ?? ""),
    settings,
    vendorId: String(settings?.coupang_vendor_id ?? ""),
  };
}

async function getSmartstoreSettings() {
  const { data, error } = await supabase
    .from("settings")
    .select(
      [
        "smartstore_access_token",
        "smartstore_token_type",
        "smartstore_token_expires_at",
        "smartstore_leaf_category_id",
        "smartstore_delivery_company_code",
        "smartstore_delivery_fee",
        "smartstore_return_delivery_fee",
        "smartstore_exchange_delivery_fee",
        "smartstore_origin_area_code",
        "smartstore_as_phone",
        "smartstore_as_guide",
        "smartstore_extra_payload_json",
      ].join(", "),
    )
    .eq("id", SETTINGS_ID)
    .maybeSingle();

  if (error) {
    return {
      error: error.message,
      settings: null,
    };
  }

  return {
    error: "",
    settings: data as SmartstoreSettings | null,
  };
}

async function getElevenstSettings() {
  const { data, error } = await supabase
    .from("settings")
    .select(
      [
        "elevenst_api_key",
        "elevenst_seller_id",
        "elevenst_category_code",
        "elevenst_shipping_template_no",
        "elevenst_return_template_no",
        "elevenst_origin_code",
        "elevenst_as_phone",
        "elevenst_as_guide",
        "elevenst_extra_payload_json",
      ].join(", "),
    )
    .eq("id", SETTINGS_ID)
    .maybeSingle();

  if (error) {
    return {
      error: error.message,
      settings: null,
    };
  }

  return {
    error: "",
    settings: data as ElevenstSettings | null,
  };
}

async function getLotteonSettings() {
  const { data, error } = await supabase
    .from("settings")
    .select(
      [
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
      ].join(", "),
    )
    .eq("id", SETTINGS_ID)
    .maybeSingle();

  if (error) {
    return {
      error: error.message,
      settings: null,
    };
  }

  return {
    error: "",
    settings: data as LotteonSettings | null,
  };
}

async function getGmarketSettings() {
  const { data, error } = await supabase
    .from("settings")
    .select(
      [
        "gmarket_api_key",
        "gmarket_seller_id",
        "gmarket_product_endpoint",
        "gmarket_category_code",
        "gmarket_delivery_template_no",
        "gmarket_return_template_no",
        "gmarket_origin_code",
        "gmarket_as_phone",
        "gmarket_as_guide",
      ].join(", "),
    )
    .eq("id", SETTINGS_ID)
    .maybeSingle();

  if (error) {
    return {
      error: error.message,
      settings: null,
    };
  }

  return {
    error: "",
    settings: data as GmarketSettings | null,
  };
}

async function getAuctionSettings() {
  const { data, error } = await supabase
    .from("settings")
    .select(
      [
        "auction_api_key",
        "auction_seller_id",
        "auction_product_endpoint",
        "auction_category_code",
        "auction_delivery_template_no",
        "auction_return_template_no",
        "auction_origin_code",
        "auction_as_phone",
        "auction_as_guide",
      ].join(", "),
    )
    .eq("id", SETTINGS_ID)
    .maybeSingle();

  if (error) {
    return {
      error: error.message,
      settings: null,
    };
  }

  return {
    error: "",
    settings: data as AuctionSettings | null,
  };
}

function getMissingCoupangUploadSettings(settings: CoupangSettings | null) {
  const requiredFields: Array<[keyof CoupangSettings, string]> = [
    ["coupang_display_category_code", "노출 카테고리 코드"],
    ["coupang_delivery_company_code", "배송사 코드"],
    ["coupang_return_center_code", "반품지 코드"],
    ["coupang_return_charge_name", "반품지명"],
    ["coupang_company_contact_number", "판매자 연락처"],
    ["coupang_return_zip_code", "반품 우편번호"],
    ["coupang_return_address", "반품 주소"],
    ["coupang_return_address_detail", "반품 상세주소"],
    ["coupang_return_charge", "반품 배송비"],
    ["coupang_outbound_shipping_time_day", "출고 소요일"],
  ];

  return requiredFields
    .filter(([field]) => {
      const value = settings?.[field];

      if (typeof value === "number") {
        return value <= 0;
      }

      return !String(value ?? "").trim();
    })
    .map(([, label]) => label);
}

function getMissingSmartstoreUploadSettings(settings: SmartstoreSettings | null) {
  const requiredFields: Array<[keyof SmartstoreSettings, string]> = [
    ["smartstore_access_token", "인증 토큰"],
    ["smartstore_leaf_category_id", "카테고리 ID"],
    ["smartstore_delivery_company_code", "배송사 코드"],
    ["smartstore_delivery_fee", "기본 배송비"],
    ["smartstore_return_delivery_fee", "반품 배송비"],
    ["smartstore_exchange_delivery_fee", "교환 배송비"],
    ["smartstore_origin_area_code", "원산지 코드"],
    ["smartstore_as_phone", "A/S 전화번호"],
    ["smartstore_as_guide", "A/S 안내"],
  ];

  return requiredFields
    .filter(([field]) => {
      const value = settings?.[field];

      if (typeof value === "number") {
        return value < 0;
      }

      return !String(value ?? "").trim();
    })
    .map(([, label]) => label);
}

function isSmartstoreTokenExpired(settings: SmartstoreSettings) {
  if (!settings.smartstore_token_expires_at) {
    return false;
  }

  return new Date(settings.smartstore_token_expires_at).getTime() <= Date.now();
}

function getMissingElevenstUploadSettings(settings: ElevenstSettings | null) {
  const requiredFields: Array<[keyof ElevenstSettings, string]> = [
    ["elevenst_api_key", "OPEN API KEY"],
    ["elevenst_seller_id", "셀러 ID"],
    ["elevenst_category_code", "카테고리 코드"],
    ["elevenst_shipping_template_no", "배송 템플릿 번호"],
    ["elevenst_return_template_no", "반품 템플릿 번호"],
    ["elevenst_origin_code", "원산지 코드"],
    ["elevenst_as_phone", "A/S 전화번호"],
    ["elevenst_as_guide", "A/S 안내"],
  ];

  return requiredFields
    .filter(([field]) => !String(settings?.[field] ?? "").trim())
    .map(([, label]) => label);
}

function getElevenstProductNo(responseText: string) {
  const match =
    responseText.match(/<productNo>([^<]+)<\/productNo>/i) ??
    responseText.match(/<prdNo>([^<]+)<\/prdNo>/i);

  return match?.[1]?.trim() ?? "";
}

function getMissingLotteonUploadSettings(settings: LotteonSettings | null) {
  const requiredFields: Array<[keyof LotteonSettings, string]> = [
    ["lotteon_api_key", "API 인증키"],
    ["lotteon_vendor_id", "거래처번호"],
    ["lotteon_product_endpoint", "상품 등록 endpoint"],
    ["lotteon_category_code", "카테고리 코드"],
    ["lotteon_delivery_template_no", "배송 템플릿 번호"],
    ["lotteon_return_template_no", "반품 템플릿 번호"],
    ["lotteon_origin_code", "원산지 코드"],
    ["lotteon_as_phone", "A/S 전화번호"],
    ["lotteon_as_guide", "A/S 안내"],
  ];

  return requiredFields
    .filter(([field]) => !String(settings?.[field] ?? "").trim())
    .map(([, label]) => label);
}

function getMissingGmarketUploadSettings(settings: GmarketSettings | null) {
  const requiredFields: Array<[keyof GmarketSettings, string]> = [
    ["gmarket_api_key", "API 키"],
    ["gmarket_seller_id", "판매자 ID"],
    ["gmarket_product_endpoint", "상품 등록 endpoint"],
    ["gmarket_category_code", "카테고리 코드"],
    ["gmarket_delivery_template_no", "배송 템플릿 번호"],
    ["gmarket_return_template_no", "반품 템플릿 번호"],
    ["gmarket_origin_code", "원산지 코드"],
    ["gmarket_as_phone", "A/S 전화번호"],
    ["gmarket_as_guide", "A/S 안내"],
  ];

  return requiredFields
    .filter(([field]) => !String(settings?.[field] ?? "").trim())
    .map(([, label]) => label);
}

function getMissingAuctionUploadSettings(settings: AuctionSettings | null) {
  const requiredFields: Array<[keyof AuctionSettings, string]> = [
    ["auction_api_key", "API 키"],
    ["auction_seller_id", "판매자 ID"],
    ["auction_product_endpoint", "상품 등록 endpoint"],
    ["auction_category_code", "카테고리 코드"],
    ["auction_delivery_template_no", "배송 템플릿 번호"],
    ["auction_return_template_no", "반품 템플릿 번호"],
    ["auction_origin_code", "원산지 코드"],
    ["auction_as_phone", "A/S 전화번호"],
    ["auction_as_guide", "A/S 안내"],
  ];

  return requiredFields
    .filter(([field]) => !String(settings?.[field] ?? "").trim())
    .map(([, label]) => label);
}

function getLotteonProductId(payload: unknown) {
  const root = asRecord(payload);
  const data = asRecord(root.data);
  const result = asRecord(root.result);
  const productId =
    root.productId ??
    root.productNo ??
    root.goodsNo ??
    data.productId ??
    data.productNo ??
    data.goodsNo ??
    result.productId ??
    result.productNo ??
    result.goodsNo;

  return productId ? String(productId) : "";
}

async function createUploadJobs(formData: FormData) {
  "use server";

  const targetMarket = String(formData.get("target_market") ?? "").trim();
  const productIds = Array.from(
    new Set(
      formData
        .getAll("product_id")
        .map((id) => String(id).trim())
        .filter(Boolean),
    ),
  );

  if (!targetMarket) {
    redirect(getRedirectUrl("업로드할 마켓을 선택해 주세요.", "error"));
  }

  if (productIds.length === 0) {
    redirect(getRedirectUrl("업로드할 상품을 선택해 주세요.", "error", targetMarket));
  }

  const jobs = productIds.map((productId) => ({
    product_id: productId,
    request_payload: { mode: "manual_queue" },
    status: "queued",
    target_market: targetMarket,
  }));

  const { error } = await supabase.from("product_upload_jobs").insert(jobs);

  if (error) {
    redirect(getRedirectUrl(error.message, "error", targetMarket));
  }

  const { error: updateError } = await supabase
    .from("products")
    .update({ upload_status: "ready", upload_error: null })
    .in("id", productIds);

  if (updateError) {
    redirect(getRedirectUrl(updateError.message, "error", targetMarket));
  }

  revalidatePath("/products/manage");
  revalidatePath("/products/upload");
  redirect(
    getRedirectUrl(
      `${productIds.length.toLocaleString()}개 상품을 업로드 큐에 추가했습니다.`,
      "success",
      targetMarket,
    ),
  );
}

async function updateJobStatus(formData: FormData) {
  "use server";

  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  const targetMarket = String(formData.get("target_market") ?? "").trim();

  if (!id || !status) {
    redirect(getRedirectUrl("업로드 작업 정보가 올바르지 않습니다.", "error", targetMarket));
  }

  const { error } = await supabase
    .from("product_upload_jobs")
    .update({
      error_message: status === "failed" ? "수동 실패 처리됨" : null,
      status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    redirect(getRedirectUrl(error.message, "error", targetMarket));
  }

  revalidatePath("/products/upload");
  redirect(getRedirectUrl("업로드 작업 상태를 변경했습니다.", "success", targetMarket));
}

async function executeCoupangUploads() {
  "use server";

  const { accessKey, error: keyError, secretKey, settings, vendorId } =
    await getCoupangSettings();

  if (keyError) {
    redirect(getRedirectUrl(keyError, "error", "coupang"));
  }

  if (!accessKey || !secretKey || !vendorId) {
    redirect(
      getRedirectUrl(
        "쿠팡 access key, secret key, vendorId를 먼저 저장해 주세요.",
        "error",
        "coupang",
      ),
    );
  }

  const missingSettings = getMissingCoupangUploadSettings(settings);

  if (missingSettings.length > 0 || !settings) {
    redirect(
      getRedirectUrl(
        `쿠팡 업로드 설정을 먼저 저장해 주세요: ${missingSettings.join(", ")}`,
        "error",
        "coupang",
      ),
    );
  }

  const extraJsonError = getInvalidJsonObjectMessage(
    settings.coupang_extra_payload_json,
    "쿠팡",
  );

  if (extraJsonError) {
    redirect(getRedirectUrl(extraJsonError, "error", "coupang"));
  }

  const { data: jobs, error: jobsError } = await supabase
    .from("product_upload_jobs")
    .select("id, product_id")
    .eq("target_market", "coupang")
    .eq("status", "queued")
    .order("created_at", { ascending: true })
    .limit(5);

  if (jobsError) {
    redirect(getRedirectUrl(jobsError.message, "error", "coupang"));
  }

  const queuedJobs = (jobs ?? []) as UploadJobRow[];
  const productIds = queuedJobs
    .map((job) => job.product_id)
    .filter((id): id is string => Boolean(id));

  if (queuedJobs.length === 0 || productIds.length === 0) {
    redirect(getRedirectUrl("실행할 쿠팡 업로드 대기 작업이 없습니다.", "success", "coupang"));
  }

  const { data: products, error: productsError } = await supabase
    .from("products")
    .select("id, name, brand, category, sale_price_krw, source_url, image_url")
    .in("id", productIds);

  if (productsError) {
    redirect(getRedirectUrl(productsError.message, "error", "coupang"));
  }

  const productMap = new Map(
    ((products ?? []) as UploadProductRow[]).map((product) => [product.id, product]),
  );
  let successCount = 0;
  let failCount = 0;

  for (const job of queuedJobs) {
    const product = job.product_id ? productMap.get(job.product_id) : null;

    if (!product) {
      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: "연결된 상품을 찾을 수 없습니다.",
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    await supabase
      .from("product_upload_jobs")
      .update({
        error_message: null,
        request_payload: createCoupangProductPayload({
          product,
          settings,
          vendorId,
        }),
        status: "uploading",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    const method = "POST";
    const pathWithQuery = getPathWithQuery(COUPANG_PRODUCTS_ENDPOINT);
    const signedDate = createSignedDate();
    const payload = createCoupangProductPayload({ product, settings, vendorId });
    const authorization = createCoupangAuthorization({
      accessKey,
      method,
      pathWithQuery,
      secretKey,
      signedDate,
    });

    let response: Response;

    try {
      response = await fetch(COUPANG_PRODUCTS_ENDPOINT, {
        body: JSON.stringify(payload),
        cache: "no-store",
        headers: {
          Authorization: authorization,
          "Content-Type": "application/json;charset=UTF-8",
        },
        method,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "알 수 없는 쿠팡 업로드 오류";

      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: message,
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    const responseText = await response.text();
    let responsePayload: unknown = {};

    try {
      responsePayload = responseText ? JSON.parse(responseText) : {};
    } catch {
      responsePayload = { raw: responseText.slice(0, 1000) };
    }

    if (!response.ok) {
      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: `쿠팡 응답 ${response.status}: ${
            responseText.slice(0, 500) || response.statusText
          }`,
          response_payload: responsePayload,
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    const externalId = getResponseProductId(responsePayload);

    successCount += 1;
    await supabase
      .from("product_upload_jobs")
      .update({
        error_message: null,
        response_payload: responsePayload,
        status: "uploaded",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    await supabase
      .from("products")
      .update({
        external_id: externalId || product.id,
        source_market: "coupang",
        upload_error: null,
        upload_status: "uploaded",
        uploaded_at: new Date().toISOString(),
      })
      .eq("id", product.id);
  }

  revalidatePath("/products/manage");
  revalidatePath("/products/upload");
  redirect(
    getRedirectUrl(
      `쿠팡 업로드 실행 완료: 성공 ${successCount}건, 실패 ${failCount}건`,
      successCount > 0 ? "success" : "error",
      "coupang",
    ),
  );
}

async function executeSmartstoreUploads() {
  "use server";

  const { error: settingsError, settings } = await getSmartstoreSettings();

  if (settingsError) {
    redirect(getRedirectUrl(settingsError, "error", "smartstore"));
  }

  const missingSettings = getMissingSmartstoreUploadSettings(settings);

  if (missingSettings.length > 0 || !settings) {
    redirect(
      getRedirectUrl(
        `스마트스토어 업로드 설정을 먼저 저장해 주세요: ${missingSettings.join(", ")}`,
        "error",
        "smartstore",
      ),
    );
  }

  const extraJsonError = getInvalidJsonObjectMessage(
    settings.smartstore_extra_payload_json,
    "스마트스토어",
  );

  if (extraJsonError) {
    redirect(getRedirectUrl(extraJsonError, "error", "smartstore"));
  }

  if (isSmartstoreTokenExpired(settings)) {
    redirect(
      getRedirectUrl(
        "스마트스토어 토큰이 만료되었습니다. 스마트스토어 연동 화면에서 인증 확인을 다시 실행해 주세요.",
        "error",
        "smartstore",
      ),
    );
  }

  const { data: jobs, error: jobsError } = await supabase
    .from("product_upload_jobs")
    .select("id, product_id")
    .eq("target_market", "smartstore")
    .eq("status", "queued")
    .order("created_at", { ascending: true })
    .limit(5);

  if (jobsError) {
    redirect(getRedirectUrl(jobsError.message, "error", "smartstore"));
  }

  const queuedJobs = (jobs ?? []) as UploadJobRow[];
  const productIds = queuedJobs
    .map((job) => job.product_id)
    .filter((id): id is string => Boolean(id));

  if (queuedJobs.length === 0 || productIds.length === 0) {
    redirect(
      getRedirectUrl(
        "실행할 스마트스토어 업로드 대기 작업이 없습니다.",
        "success",
        "smartstore",
      ),
    );
  }

  const { data: products, error: productsError } = await supabase
    .from("products")
    .select("id, name, brand, category, sale_price_krw, source_url, image_url")
    .in("id", productIds);

  if (productsError) {
    redirect(getRedirectUrl(productsError.message, "error", "smartstore"));
  }

  const productMap = new Map(
    ((products ?? []) as UploadProductRow[]).map((product) => [product.id, product]),
  );
  let successCount = 0;
  let failCount = 0;

  for (const job of queuedJobs) {
    const product = job.product_id ? productMap.get(job.product_id) : null;

    if (!product) {
      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: "연결된 상품을 찾을 수 없습니다.",
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    const payload = createSmartstoreProductPayload({ product, settings });

    await supabase
      .from("product_upload_jobs")
      .update({
        error_message: null,
        request_payload: payload,
        status: "uploading",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    let response: Response;

    try {
      response = await fetch(SMARTSTORE_PRODUCTS_ENDPOINT, {
        body: JSON.stringify(payload),
        cache: "no-store",
        headers: {
          Authorization: `${settings.smartstore_token_type || "Bearer"} ${
            settings.smartstore_access_token
          }`,
          "Content-Type": "application/json;charset=UTF-8",
        },
        method: "POST",
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "알 수 없는 스마트스토어 업로드 오류";

      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: message,
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    const responseText = await response.text();
    let responsePayload: unknown = {};

    try {
      responsePayload = responseText ? JSON.parse(responseText) : {};
    } catch {
      responsePayload = { raw: responseText.slice(0, 1000) };
    }

    if (!response.ok) {
      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: `스마트스토어 응답 ${response.status}: ${
            responseText.slice(0, 500) || response.statusText
          }`,
          response_payload: responsePayload,
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    const responseRecord = asRecord(responsePayload);
    const externalId =
      responseRecord.originProductNo ??
      responseRecord.channelProductNo ??
      asRecord(responseRecord.data).originProductNo ??
      asRecord(responseRecord.data).channelProductNo;

    successCount += 1;
    await supabase
      .from("product_upload_jobs")
      .update({
        error_message: null,
        response_payload: responsePayload,
        status: "uploaded",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    await supabase
      .from("products")
      .update({
        external_id: externalId ? String(externalId) : product.id,
        source_market: "smartstore",
        upload_error: null,
        upload_status: "uploaded",
        uploaded_at: new Date().toISOString(),
      })
      .eq("id", product.id);
  }

  revalidatePath("/products/manage");
  revalidatePath("/products/upload");
  redirect(
    getRedirectUrl(
      `스마트스토어 업로드 실행 완료: 성공 ${successCount}건, 실패 ${failCount}건`,
      successCount > 0 ? "success" : "error",
      "smartstore",
    ),
  );
}

async function executeElevenstUploads() {
  "use server";

  const { error: settingsError, settings } = await getElevenstSettings();

  if (settingsError) {
    redirect(getRedirectUrl(settingsError, "error", "elevenst"));
  }

  const missingSettings = getMissingElevenstUploadSettings(settings);

  if (missingSettings.length > 0 || !settings) {
    redirect(
      getRedirectUrl(
        `11번가 업로드 설정을 먼저 저장해 주세요: ${missingSettings.join(", ")}`,
        "error",
        "elevenst",
      ),
    );
  }

  const extraJsonError = getInvalidJsonObjectMessage(
    settings.elevenst_extra_payload_json,
    "11번가",
  );

  if (extraJsonError) {
    redirect(getRedirectUrl(extraJsonError, "error", "elevenst"));
  }

  const { data: jobs, error: jobsError } = await supabase
    .from("product_upload_jobs")
    .select("id, product_id")
    .eq("target_market", "elevenst")
    .eq("status", "queued")
    .order("created_at", { ascending: true })
    .limit(5);

  if (jobsError) {
    redirect(getRedirectUrl(jobsError.message, "error", "elevenst"));
  }

  const queuedJobs = (jobs ?? []) as UploadJobRow[];
  const productIds = queuedJobs
    .map((job) => job.product_id)
    .filter((id): id is string => Boolean(id));

  if (queuedJobs.length === 0 || productIds.length === 0) {
    redirect(
      getRedirectUrl(
        "실행할 11번가 업로드 대기 작업이 없습니다.",
        "success",
        "elevenst",
      ),
    );
  }

  const { data: products, error: productsError } = await supabase
    .from("products")
    .select("id, name, brand, category, sale_price_krw, source_url, image_url")
    .in("id", productIds);

  if (productsError) {
    redirect(getRedirectUrl(productsError.message, "error", "elevenst"));
  }

  const productMap = new Map(
    ((products ?? []) as UploadProductRow[]).map((product) => [product.id, product]),
  );
  let successCount = 0;
  let failCount = 0;

  for (const job of queuedJobs) {
    const product = job.product_id ? productMap.get(job.product_id) : null;

    if (!product) {
      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: "연결된 상품을 찾을 수 없습니다.",
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    const xml = createElevenstProductXml({ product, settings });
    const apiKey = String(settings.elevenst_api_key ?? "");

    await supabase
      .from("product_upload_jobs")
      .update({
        error_message: null,
        request_payload: { endpoint: ELEVENST_PRODUCTS_ENDPOINT, xml },
        status: "uploading",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    let response: Response;

    try {
      response = await fetch(ELEVENST_PRODUCTS_ENDPOINT, {
        body: xml,
        cache: "no-store",
        headers: {
          "Content-Type": "text/xml;charset=UTF-8",
          openapikey: apiKey,
        },
        method: "POST",
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "알 수 없는 11번가 업로드 오류";

      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: message,
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    const responseText = await response.text();
    const productNo = getElevenstProductNo(responseText);

    if (!response.ok || !productNo) {
      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: `11번가 응답 ${response.status}: ${
            responseText.slice(0, 500) || response.statusText
          }`,
          response_payload: { raw: responseText.slice(0, 2000) },
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    successCount += 1;
    await supabase
      .from("product_upload_jobs")
      .update({
        error_message: null,
        response_payload: { productNo, raw: responseText.slice(0, 2000) },
        status: "uploaded",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    await supabase
      .from("products")
      .update({
        external_id: productNo,
        source_market: "elevenst",
        upload_error: null,
        upload_status: "uploaded",
        uploaded_at: new Date().toISOString(),
      })
      .eq("id", product.id);
  }

  revalidatePath("/products/manage");
  revalidatePath("/products/upload");
  redirect(
    getRedirectUrl(
      `11번가 업로드 실행 완료: 성공 ${successCount}건, 실패 ${failCount}건`,
      successCount > 0 ? "success" : "error",
      "elevenst",
    ),
  );
}

async function executeLotteonUploads() {
  "use server";

  const { error: settingsError, settings } = await getLotteonSettings();

  if (settingsError) {
    redirect(getRedirectUrl(settingsError, "error", "lotteon"));
  }

  const missingSettings = getMissingLotteonUploadSettings(settings);

  if (missingSettings.length > 0 || !settings) {
    redirect(
      getRedirectUrl(
        `롯데ON 업로드 설정을 먼저 저장해 주세요: ${missingSettings.join(", ")}`,
        "error",
        "lotteon",
      ),
    );
  }

  const extraJsonError = getInvalidJsonObjectMessage(
    settings.lotteon_extra_payload_json,
    "롯데ON",
  );

  if (extraJsonError) {
    redirect(getRedirectUrl(extraJsonError, "error", "lotteon"));
  }

  const { data: jobs, error: jobsError } = await supabase
    .from("product_upload_jobs")
    .select("id, product_id")
    .eq("target_market", "lotteon")
    .eq("status", "queued")
    .order("created_at", { ascending: true })
    .limit(5);

  if (jobsError) {
    redirect(getRedirectUrl(jobsError.message, "error", "lotteon"));
  }

  const queuedJobs = (jobs ?? []) as UploadJobRow[];
  const productIds = queuedJobs
    .map((job) => job.product_id)
    .filter((id): id is string => Boolean(id));

  if (queuedJobs.length === 0 || productIds.length === 0) {
    redirect(
      getRedirectUrl(
        "실행할 롯데ON 업로드 대기 작업이 없습니다.",
        "success",
        "lotteon",
      ),
    );
  }

  const { data: products, error: productsError } = await supabase
    .from("products")
    .select("id, name, brand, category, sale_price_krw, source_url, image_url")
    .in("id", productIds);

  if (productsError) {
    redirect(getRedirectUrl(productsError.message, "error", "lotteon"));
  }

  const productMap = new Map(
    ((products ?? []) as UploadProductRow[]).map((product) => [product.id, product]),
  );
  let successCount = 0;
  let failCount = 0;

  for (const job of queuedJobs) {
    const product = job.product_id ? productMap.get(job.product_id) : null;

    if (!product) {
      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: "연결된 상품을 찾을 수 없습니다.",
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    const payload = createLotteonProductPayload({ product, settings });
    const apiKey = String(settings.lotteon_api_key ?? "");
    const endpoint = String(settings.lotteon_product_endpoint ?? "");

    await supabase
      .from("product_upload_jobs")
      .update({
        error_message: null,
        request_payload: payload,
        status: "uploading",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    let response: Response;

    try {
      response = await fetch(endpoint, {
        body: JSON.stringify(payload),
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json;charset=UTF-8",
          "x-api-key": apiKey,
        },
        method: "POST",
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "알 수 없는 롯데ON 업로드 오류";

      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: message,
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    const responseText = await response.text();
    let responsePayload: unknown = {};

    try {
      responsePayload = responseText ? JSON.parse(responseText) : {};
    } catch {
      responsePayload = { raw: responseText.slice(0, 1000) };
    }

    const productId = getLotteonProductId(responsePayload);

    if (!response.ok || !productId) {
      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: `롯데ON 응답 ${response.status}: ${
            responseText.slice(0, 500) || response.statusText
          }`,
          response_payload: responsePayload,
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    successCount += 1;
    await supabase
      .from("product_upload_jobs")
      .update({
        error_message: null,
        response_payload: responsePayload,
        status: "uploaded",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    await supabase
      .from("products")
      .update({
        external_id: productId,
        source_market: "lotteon",
        upload_error: null,
        upload_status: "uploaded",
        uploaded_at: new Date().toISOString(),
      })
      .eq("id", product.id);
  }

  revalidatePath("/products/manage");
  revalidatePath("/products/upload");
  redirect(
    getRedirectUrl(
      `롯데ON 업로드 실행 완료: 성공 ${successCount}건, 실패 ${failCount}건`,
      successCount > 0 ? "success" : "error",
      "lotteon",
    ),
  );
}

async function executeGmarketUploads() {
  "use server";

  const { error: settingsError, settings } = await getGmarketSettings();

  if (settingsError) {
    redirect(getRedirectUrl(settingsError, "error", "gmarket"));
  }

  const missingSettings = getMissingGmarketUploadSettings(settings);

  if (missingSettings.length > 0 || !settings) {
    redirect(
      getRedirectUrl(
        `G마켓 업로드 설정을 먼저 저장해 주세요: ${missingSettings.join(", ")}`,
        "error",
        "gmarket",
      ),
    );
  }

  const extraJsonError = getInvalidJsonObjectMessage(
    settings.gmarket_extra_payload_json,
    "G마켓",
  );

  if (extraJsonError) {
    redirect(getRedirectUrl(extraJsonError, "error", "gmarket"));
  }

  const { data: jobs, error: jobsError } = await supabase
    .from("product_upload_jobs")
    .select("id, product_id")
    .eq("target_market", "gmarket")
    .eq("status", "queued")
    .order("created_at", { ascending: true })
    .limit(5);

  if (jobsError) {
    redirect(getRedirectUrl(jobsError.message, "error", "gmarket"));
  }

  const queuedJobs = (jobs ?? []) as UploadJobRow[];
  const productIds = queuedJobs
    .map((job) => job.product_id)
    .filter((id): id is string => Boolean(id));

  if (queuedJobs.length === 0 || productIds.length === 0) {
    redirect(getRedirectUrl("실행할 G마켓 업로드 대기 작업이 없습니다.", "success", "gmarket"));
  }

  const { data: products, error: productsError } = await supabase
    .from("products")
    .select("id, name, brand, category, sale_price_krw, source_url, image_url")
    .in("id", productIds);

  if (productsError) {
    redirect(getRedirectUrl(productsError.message, "error", "gmarket"));
  }

  const productMap = new Map(
    ((products ?? []) as UploadProductRow[]).map((product) => [product.id, product]),
  );
  let successCount = 0;
  let failCount = 0;

  for (const job of queuedJobs) {
    const product = job.product_id ? productMap.get(job.product_id) : null;

    if (!product) {
      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: "연결된 상품을 찾을 수 없습니다.",
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    const payload = createGmarketProductPayload({ product, settings });
    const apiKey = String(settings.gmarket_api_key ?? "");
    const endpoint = String(settings.gmarket_product_endpoint ?? "");

    await supabase
      .from("product_upload_jobs")
      .update({
        error_message: null,
        request_payload: payload,
        status: "uploading",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    let response: Response;

    try {
      response = await fetch(endpoint, {
        body: JSON.stringify(payload),
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json;charset=UTF-8",
          "x-api-key": apiKey,
        },
        method: "POST",
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "알 수 없는 G마켓 업로드 오류";

      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: message,
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    const responseText = await response.text();
    let responsePayload: unknown = {};

    try {
      responsePayload = responseText ? JSON.parse(responseText) : {};
    } catch {
      responsePayload = { raw: responseText.slice(0, 1000) };
    }

    const responseRecord = asRecord(responsePayload);
    const productId =
      responseRecord.productId ??
      responseRecord.goodsNo ??
      asRecord(responseRecord.data).productId ??
      asRecord(responseRecord.data).goodsNo;

    if (!response.ok || !productId) {
      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: `G마켓 응답 ${response.status}: ${
            responseText.slice(0, 500) || response.statusText
          }`,
          response_payload: responsePayload,
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    successCount += 1;
    await supabase
      .from("product_upload_jobs")
      .update({
        error_message: null,
        response_payload: responsePayload,
        status: "uploaded",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    await supabase
      .from("products")
      .update({
        external_id: String(productId),
        source_market: "gmarket",
        upload_error: null,
        upload_status: "uploaded",
        uploaded_at: new Date().toISOString(),
      })
      .eq("id", product.id);
  }

  revalidatePath("/products/manage");
  revalidatePath("/products/upload");
  redirect(
    getRedirectUrl(
      `G마켓 업로드 실행 완료: 성공 ${successCount}건, 실패 ${failCount}건`,
      successCount > 0 ? "success" : "error",
      "gmarket",
    ),
  );
}

async function executeAuctionUploads() {
  "use server";

  const { error: settingsError, settings } = await getAuctionSettings();

  if (settingsError) {
    redirect(getRedirectUrl(settingsError, "error", "auction"));
  }

  const missingSettings = getMissingAuctionUploadSettings(settings);

  if (missingSettings.length > 0 || !settings) {
    redirect(
      getRedirectUrl(
        `옥션 업로드 설정을 먼저 저장해 주세요: ${missingSettings.join(", ")}`,
        "error",
        "auction",
      ),
    );
  }

  const extraJsonError = getInvalidJsonObjectMessage(
    settings.auction_extra_payload_json,
    "옥션",
  );

  if (extraJsonError) {
    redirect(getRedirectUrl(extraJsonError, "error", "auction"));
  }

  const { data: jobs, error: jobsError } = await supabase
    .from("product_upload_jobs")
    .select("id, product_id")
    .eq("target_market", "auction")
    .eq("status", "queued")
    .order("created_at", { ascending: true })
    .limit(5);

  if (jobsError) {
    redirect(getRedirectUrl(jobsError.message, "error", "auction"));
  }

  const queuedJobs = (jobs ?? []) as UploadJobRow[];
  const productIds = queuedJobs
    .map((job) => job.product_id)
    .filter((id): id is string => Boolean(id));

  if (queuedJobs.length === 0 || productIds.length === 0) {
    redirect(getRedirectUrl("실행할 옥션 업로드 대기 작업이 없습니다.", "success", "auction"));
  }

  const { data: products, error: productsError } = await supabase
    .from("products")
    .select("id, name, brand, category, sale_price_krw, source_url, image_url")
    .in("id", productIds);

  if (productsError) {
    redirect(getRedirectUrl(productsError.message, "error", "auction"));
  }

  const productMap = new Map(
    ((products ?? []) as UploadProductRow[]).map((product) => [product.id, product]),
  );
  let successCount = 0;
  let failCount = 0;

  for (const job of queuedJobs) {
    const product = job.product_id ? productMap.get(job.product_id) : null;

    if (!product) {
      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: "연결된 상품을 찾을 수 없습니다.",
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    const payload = createAuctionProductPayload({ product, settings });
    const apiKey = String(settings.auction_api_key ?? "");
    const endpoint = String(settings.auction_product_endpoint ?? "");

    await supabase
      .from("product_upload_jobs")
      .update({
        error_message: null,
        request_payload: payload,
        status: "uploading",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    let response: Response;

    try {
      response = await fetch(endpoint, {
        body: JSON.stringify(payload),
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json;charset=UTF-8",
          "x-api-key": apiKey,
        },
        method: "POST",
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "알 수 없는 옥션 업로드 오류";

      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: message,
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    const responseText = await response.text();
    let responsePayload: unknown = {};

    try {
      responsePayload = responseText ? JSON.parse(responseText) : {};
    } catch {
      responsePayload = { raw: responseText.slice(0, 1000) };
    }

    const responseRecord = asRecord(responsePayload);
    const productId =
      responseRecord.productId ??
      responseRecord.goodsNo ??
      asRecord(responseRecord.data).productId ??
      asRecord(responseRecord.data).goodsNo;

    if (!response.ok || !productId) {
      failCount += 1;
      await supabase
        .from("product_upload_jobs")
        .update({
          error_message: `옥션 응답 ${response.status}: ${
            responseText.slice(0, 500) || response.statusText
          }`,
          response_payload: responsePayload,
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      continue;
    }

    successCount += 1;
    await supabase
      .from("product_upload_jobs")
      .update({
        error_message: null,
        response_payload: responsePayload,
        status: "uploaded",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    await supabase
      .from("products")
      .update({
        external_id: String(productId),
        source_market: "auction",
        upload_error: null,
        upload_status: "uploaded",
        uploaded_at: new Date().toISOString(),
      })
      .eq("id", product.id);
  }

  revalidatePath("/products/manage");
  revalidatePath("/products/upload");
  redirect(
    getRedirectUrl(
      `옥션 업로드 실행 완료: 성공 ${successCount}건, 실패 ${failCount}건`,
      successCount > 0 ? "success" : "error",
      "auction",
    ),
  );
}

export default async function ProductsUploadPage({
  searchParams,
}: ProductsUploadPageProps) {
  const params = await searchParams;
  const selectedMarket = String(params.market ?? "coupang").trim();
  const selectedJobStatus = String(params.jobStatus ?? "").trim();
  const selectedCandidateStatus = String(params.candidateStatus ?? "").trim();

  const [{ data: candidates, error: candidatesError }, { data: jobs, error: jobsError }] =
    await Promise.all([
      (() => {
        let query = supabase
          .from("products")
          .select(
            "id, name, brand, category, image_url, sale_price_krw, source_market, source_url, upload_status",
          )
          .in("upload_status", ["collected", "editing", "ready", "failed", "rejected"])
          .order("created_at", { ascending: false })
          .limit(50);

        if (selectedCandidateStatus) {
          query = query.eq("upload_status", selectedCandidateStatus);
        }

        return query;
      })(),
      (() => {
        let query = supabase
          .from("product_upload_jobs")
          .select(
            "id, product_id, target_market, status, error_message, created_at, updated_at, products(name, sale_price_krw)",
          )
          .eq("target_market", selectedMarket)
          .order("created_at", { ascending: false })
          .limit(30);

        if (selectedJobStatus) {
          query = query.eq("status", selectedJobStatus);
        }

        return query;
      })(),
    ]);

  const uploadCandidates = (candidates ?? []) as UploadCandidate[];
  const uploadJobs = (jobs ?? []) as UploadJob[];
  const selectedMarketLabel =
    targetMarkets.find((market) => market.value === selectedMarket)?.label ??
    selectedMarket;
  const queueSummary = uploadJobs.reduce(
    (accumulator, job) => {
      accumulator.total += 1;
      accumulator.queued += job.status === "queued" ? 1 : 0;
      accumulator.uploading += job.status === "uploading" ? 1 : 0;
      accumulator.uploaded += job.status === "uploaded" ? 1 : 0;
      accumulator.failed += job.status === "failed" ? 1 : 0;
      accumulator.skipped += job.status === "skipped" ? 1 : 0;

      return accumulator;
    },
    {
      failed: 0,
      queued: 0,
      skipped: 0,
      total: 0,
      uploaded: 0,
      uploading: 0,
    },
  );
  const candidateSummary = uploadCandidates.reduce(
    (accumulator, product) => {
      accumulator.total += 1;
      accumulator.collected += product.upload_status === "collected" ? 1 : 0;
      accumulator.editing += product.upload_status === "editing" ? 1 : 0;
      accumulator.ready += product.upload_status === "ready" ? 1 : 0;
      accumulator.failed += product.upload_status === "failed" ? 1 : 0;
      accumulator.rejected += product.upload_status === "rejected" ? 1 : 0;

      return accumulator;
    },
    {
      collected: 0,
      editing: 0,
      failed: 0,
      ready: 0,
      rejected: 0,
      total: 0,
    },
  );

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">상품 업로드</p>
          <h1 className="mt-2 text-3xl font-semibold">상품 업로드 큐</h1>
          <p className="mt-2 text-zinc-600">
            실제 마켓 API 업로드 전에 상품을 마켓별 대기열로 정리합니다.
          </p>
        </div>

        <ProductWorkspaceTabs active="upload" />

        {params.success ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-700">
            {params.success}
          </p>
        ) : null}

        {params.error || candidatesError || jobsError ? (
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            에러: {params.error || candidatesError?.message || jobsError?.message}
          </p>
        ) : null}

        <ProductSummaryCards
          items={[
            {
              label: "후보 상품",
              value: `${candidateSummary.total.toLocaleString()}개`,
            },
            {
              label: "대기 작업",
              tone: "amber",
              value: `${queueSummary.queued.toLocaleString()}개`,
            },
            {
              label: "실행 중",
              tone: "blue",
              value: `${queueSummary.uploading.toLocaleString()}개`,
            },
            {
              label: "실패 작업",
              tone: "red",
              value: `${queueSummary.failed.toLocaleString()}개`,
            },
          ]}
        />

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">상태 범례</h2>
              <p className="mt-1 text-sm text-zinc-500">
                큐 상태는 대기부터 완료까지 순서대로 관리하고, 후보 상태는 수집 후
                업로드 준비 단계만 표시합니다.
              </p>
            </div>
            <div className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {jobStatuses.map((status) => (
                <span
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-2 ${getStatusClass(
                    status.value,
                  )}`}
                  key={status.value}
                >
                  <span className="font-medium">{status.label}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        <ProductQueryBar
          fields={[
            {
              defaultValue: selectedMarket,
              name: "market",
              options: targetMarkets,
              type: "select",
            },
            {
              defaultValue: selectedCandidateStatus,
              name: "candidateStatus",
              options: [
                { label: "후보 상태 전체", value: "" },
                { label: "수집됨", value: "collected" },
                { label: "편집중", value: "editing" },
                { label: "업로드 대기", value: "ready" },
                { label: "실패", value: "failed" },
                { label: "반려", value: "rejected" },
              ],
              type: "select",
            },
            {
              defaultValue: selectedJobStatus,
              name: "jobStatus",
              options: [
                { label: "작업 상태 전체", value: "" },
                ...jobStatuses,
              ],
              type: "select",
            },
          ]}
          gridClassName="md:grid-cols-[220px_180px_180px_auto]"
          quickGroups={[
            {
              label: "빠른 마켓 필터",
              links: targetMarkets.map((market) => ({
                active: selectedMarket === market.value,
                href: buildMarketHref(market.value),
                label: market.label,
              })),
            },
          ]}
          helpText="마켓, 후보 상태, 작업 상태를 함께 걸러서 업로드 대기열을 정리합니다."
          resetHref="/products/upload"
          submitLabel="필터 적용"
        />

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">실행 작업</h2>
              <p className="mt-1 text-sm text-zinc-500">
                후보를 큐에 넣고, 현재 선택한 마켓의 업로드를 바로 실행합니다.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="inline-flex h-10 items-center rounded-full bg-zinc-100 px-3 font-medium text-zinc-700">
                현재 마켓: {selectedMarketLabel}
              </span>
              <span className="inline-flex h-10 items-center rounded-full bg-emerald-50 px-3 font-medium text-emerald-700">
                대기 작업은 최대 5개씩 실행
              </span>
            </div>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
              <p className="text-sm font-medium text-zinc-700">후보 큐 등록</p>
              <p className="mt-1 text-sm text-zinc-500">
                선택한 후보만 작업 대기열에 넣습니다.
              </p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
              <p className="text-sm font-medium text-zinc-700">후보 전체 큐 등록</p>
              <p className="mt-1 text-sm text-zinc-500">
                현재 보이는 후보를 한 번에 대기열에 넣습니다.
              </p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
              <p className="text-sm font-medium text-zinc-700">마켓 업로드 실행</p>
              <p className="mt-1 text-sm text-zinc-500">
                선택된 마켓의 queued 작업을 실제 API로 보냅니다.
              </p>
            </div>
          </div>
        </section>

        <form
          action={createUploadJobs}
          className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
        >
          <input name="target_market" type="hidden" value={selectedMarket} />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold">업로드 후보 상품</h2>
              <p className="mt-1 text-sm text-zinc-500">
                최근 상품 50개 중 업로드 준비가 필요한 상품입니다.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                className="h-12 min-h-[48px] rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800"
                type="submit"
              >
                선택 상품 큐 추가
              </button>
            </div>
          </div>

          {uploadCandidates.length === 0 ? (
            <p className="mt-4 rounded-md bg-zinc-50 p-4 text-zinc-600">
              업로드 후보 상품이 없습니다.
            </p>
          ) : (
            <ul className="mt-4 grid gap-3">
              {uploadCandidates.map((product) => (
                <li
                  className="grid gap-3 rounded-md border border-zinc-200 p-4 md:grid-cols-[auto_1fr_auto_auto]"
                  key={product.id}
                >
                  <input
                    className="h-5 w-5"
                    name="product_id"
                    type="checkbox"
                    value={product.id}
                  />
                  <div>
                    <p className="font-medium">{product.name}</p>
                    <p className="mt-1 text-sm text-zinc-500">
                      {product.brand || "브랜드 없음"} ·{" "}
                      {product.category || "카테고리 없음"} ·{" "}
                      {product.source_market || "수동 등록"}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Link
                        className="inline-flex h-10 min-h-[40px] items-center rounded-full border border-emerald-300 px-3 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                        href={buildTextEditorHref({
                          mode: "product",
                          text: [
                            product.name,
                            product.brand ? `브랜드: ${product.brand}` : "",
                            product.category ? `카테고리: ${product.category}` : "",
                            product.source_market
                              ? `수집처: ${product.source_market}`
                              : "",
                            product.source_url ? `원본 URL: ${product.source_url}` : "",
                          ]
                            .filter(Boolean)
                            .join("\n"),
                          title: `${product.name} 설명 편집`,
                        })}
                      >
                        설명 편집
                      </Link>
                      {isLikelyImageUrl(product.image_url) ? (
                        <Link
                          className="inline-flex h-10 min-h-[40px] items-center rounded-full border border-blue-300 px-3 text-xs font-medium text-blue-700 hover:bg-blue-50"
                          href={buildImageEditorHref({
                            imageUrl: product.image_url,
                            instruction: [
                              `${product.name} 이미지를 정리합니다.`,
                              product.brand ? `브랜드: ${product.brand}` : "",
                              product.category ? `카테고리: ${product.category}` : "",
                            ]
                              .filter(Boolean)
                              .join("\n"),
                            preset: "상품 이미지 정리",
                            title: `${product.name} 이미지 편집`,
                          })}
                        >
                          이미지 편집
                        </Link>
                      ) : null}
                    </div>
                  </div>
                  <div className="text-left text-sm md:text-right">
                    <p className="font-medium">
                      {(product.sale_price_krw ?? 0).toLocaleString()}원
                    </p>
                    <p className="mt-1 text-zinc-500">{product.upload_status}</p>
                  </div>
                  <button
                    className="h-12 min-h-[48px] rounded-md border border-emerald-300 px-4 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
                    name="product_id"
                    type="submit"
                    value={product.id}
                  >
                    큐 추가
                  </button>
                </li>
              ))}
            </ul>
          )}
        </form>

        {uploadCandidates.length > 0 ? (
          <form action={createUploadJobs} className="flex justify-end">
            <input name="target_market" type="hidden" value={selectedMarket} />
            {uploadCandidates.map((product) => (
              <input
                key={product.id}
                name="product_id"
                type="hidden"
                value={product.id}
              />
            ))}
            <button
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
              type="submit"
            >
              후보 전체 큐 추가
            </button>
          </form>
        ) : null}

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold">
                {selectedMarketLabel} 업로드 작업
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                쿠팡, 스마트스토어, 11번가, 롯데ON, G마켓, 옥션은 대기 작업을 실제 상품 등록 API로 전송할 수 있습니다.
              </p>
            </div>
            {selectedMarket === "coupang" ? (
              <form action={executeCoupangUploads}>
                <button
                  className="h-12 min-h-[48px] w-full rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700 sm:w-auto"
                  type="submit"
                >
                  쿠팡 업로드 실행
                </button>
              </form>
            ) : null}
            {selectedMarket === "smartstore" ? (
              <form action={executeSmartstoreUploads}>
                <button
                  className="h-12 min-h-[48px] w-full rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700 sm:w-auto"
                  type="submit"
                >
                  스마트스토어 업로드 실행
                </button>
              </form>
            ) : null}
            {selectedMarket === "elevenst" ? (
              <form action={executeElevenstUploads}>
                <button
                  className="h-12 min-h-[48px] w-full rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700 sm:w-auto"
                  type="submit"
                >
                  11번가 업로드 실행
                </button>
              </form>
            ) : null}
            {selectedMarket === "lotteon" ? (
              <form action={executeLotteonUploads}>
                <button
                  className="h-12 min-h-[48px] w-full rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700 sm:w-auto"
                  type="submit"
                >
                  롯데ON 업로드 실행
                </button>
              </form>
            ) : null}
            {selectedMarket === "gmarket" ? (
              <form action={executeGmarketUploads}>
                <button
                  className="h-12 min-h-[48px] w-full rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700 sm:w-auto"
                  type="submit"
                >
                  G마켓 업로드 실행
                </button>
              </form>
            ) : null}
            {selectedMarket === "auction" ? (
              <form action={executeAuctionUploads}>
                <button
                  className="h-12 min-h-[48px] w-full rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700 sm:w-auto"
                  type="submit"
                >
                  옥션 업로드 실행
                </button>
              </form>
            ) : null}
          </div>

          {uploadJobs.length === 0 ? (
            <p className="mt-4 rounded-md bg-zinc-50 p-4 text-zinc-600">
              조건에 맞는 업로드 작업이 없습니다.
            </p>
          ) : (
            <ul className="mt-4 grid gap-3">
              {uploadJobs.map((job) => (
                (() => {
                  const product = getJobProduct(job);

                  return (
                    <li
                      className="grid gap-4 rounded-md border border-zinc-200 p-4 md:grid-cols-[1fr_auto]"
                      key={job.id}
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">
                            {product?.name ?? "삭제된 상품"}
                          </p>
                          <span
                            className={`rounded-full px-2 py-1 text-xs ${getStatusClass(
                              job.status,
                            )}`}
                          >
                            {getStatusLabel(job.status)}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-zinc-500">
                          판매가 {(product?.sale_price_krw ?? 0).toLocaleString()}원
                          · 생성 {new Date(job.created_at).toLocaleString("ko-KR")}
                        </p>
                        {job.error_message ? (
                          <p className="mt-2 text-sm text-red-700">
                            {job.error_message}
                          </p>
                        ) : null}
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                        {jobStatuses.map((status) => (
                          <form action={updateJobStatus} key={status.value}>
                            <input name="id" type="hidden" value={job.id} />
                            <input
                              name="target_market"
                              type="hidden"
                              value={selectedMarket}
                            />
                            <input name="status" type="hidden" value={status.value} />
                            <button
                              className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-3 text-sm font-medium hover:bg-zinc-100"
                              type="submit"
                            >
                              {status.label}
                            </button>
                          </form>
                        ))}
                      </div>
                    </li>
                  );
                })()
              ))}
            </ul>
          )}
        </section>

        {selectedMarket && getMarketExecuteLabel(selectedMarket) ? (
          <section className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 shadow-sm sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-emerald-900">
                  {selectedMarketLabel} 실행
                </h2>
                <p className="mt-1 text-sm text-emerald-800">
                  현재 선택한 마켓의 queued 작업을 실제 등록 API로 전송합니다.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedMarket === "coupang" ? (
                  <form action={executeCoupangUploads}>
                    <button
                      className="h-12 min-h-[48px] rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700"
                      type="submit"
                    >
                      {getMarketExecuteLabel(selectedMarket)}
                    </button>
                  </form>
                ) : null}
                {selectedMarket === "smartstore" ? (
                  <form action={executeSmartstoreUploads}>
                    <button
                      className="h-12 min-h-[48px] rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700"
                      type="submit"
                    >
                      {getMarketExecuteLabel(selectedMarket)}
                    </button>
                  </form>
                ) : null}
                {selectedMarket === "elevenst" ? (
                  <form action={executeElevenstUploads}>
                    <button
                      className="h-12 min-h-[48px] rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700"
                      type="submit"
                    >
                      {getMarketExecuteLabel(selectedMarket)}
                    </button>
                  </form>
                ) : null}
                {selectedMarket === "lotteon" ? (
                  <form action={executeLotteonUploads}>
                    <button
                      className="h-12 min-h-[48px] rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700"
                      type="submit"
                    >
                      {getMarketExecuteLabel(selectedMarket)}
                    </button>
                  </form>
                ) : null}
                {selectedMarket === "gmarket" ? (
                  <form action={executeGmarketUploads}>
                    <button
                      className="h-12 min-h-[48px] rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700"
                      type="submit"
                    >
                      {getMarketExecuteLabel(selectedMarket)}
                    </button>
                  </form>
                ) : null}
                {selectedMarket === "auction" ? (
                  <form action={executeAuctionUploads}>
                    <button
                      className="h-12 min-h-[48px] rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700"
                      type="submit"
                    >
                      {getMarketExecuteLabel(selectedMarket)}
                    </button>
                  </form>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}
      </section>
    </main>
  );
}
