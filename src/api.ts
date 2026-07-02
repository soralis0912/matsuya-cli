import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Matsuya Foods app API (reverse-engineered from jp.co.matsuyafoods.officialapp.dis v11.9.2)
export const BASE_URL = 'https://bento.matsuyafoods.co.jp';
const APP_VERSION = '810';
const USER_AGENT = `MatsuyaApp/${APP_VERSION}`;

// Order types
export const ORDER_TYPE = {
  TENNAI: 'tennai', // 店内
  BENTO: 'bento', // 弁当テイクアウト
  MOBILE: 'mobile', // モバイルオーダー
  DELIVERY: 'delivery', // デリバリー
} as const;

export type OrderType = (typeof ORDER_TYPE)[keyof typeof ORDER_TYPE];

// Brand/store categories
export const BRAND = {
  MATSUYA: 'matsuya',
  MATSUNOYA: 'matsunoya',
  MYCURRY: 'mycurry',
  SUSHIMATSU: 'sushimatsu',
  MATSUKEN_CH: 'matsuken_ch',
  DELI_MATSUYA: 'deli_matsuya',
} as const;

export type Brand = (typeof BRAND)[keyof typeof BRAND];

// ── API data shapes ─────────────────────────────────────────────────────────
export interface MenuSize {
  size_name?: string;
  size_price?: string | number;
  tax_rate?: string | number;
  menu_number?: string;
  default_flag?: string;
}

export interface MenuItem {
  name?: string;
  name_en?: string;
  menu_flag?: string;
  image?: string;
  store?: string;
  size?: MenuSize[];
}

export interface MenuCategory {
  category: string;
  menu_list?: MenuItem[];
}

export interface MenuResponse {
  Response?: { main_menu?: MenuCategory[] };
  main_menu?: MenuCategory[];
}

export type LocalMenu = MenuResponse | MenuCategory[];

export interface ApiEnvelope<T = unknown> {
  Response?: T;
  [key: string]: unknown;
}

let _loginToken: string | null = null;

export function setLoginToken(token: string | null): void {
  _loginToken = token;
}

export function getLoginToken(): string | null {
  return _loginToken;
}

function buildHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': USER_AGENT,
    Accept: 'application/json',
  };
  if (_loginToken) {
    h['loginToken'] = _loginToken;
  }
  return { ...h, ...extra };
}

async function request<T = ApiEnvelope>(
  endpoint: string,
  body: unknown = null,
  method = 'POST',
): Promise<T> {
  const url = `${BASE_URL}${endpoint}`;
  const opts: RequestInit = {
    method,
    headers: buildHeaders(),
  };
  if (body) {
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(url, opts);
  const text = await res.text();
  let json: T;
  try {
    json = JSON.parse(text) as T;
  } catch {
    throw new Error(`API non-JSON (HTTP ${res.status}): ${text.slice(0, 200)}`);
  }
  if (res.status >= 400) {
    throw new Error(`API error ${res.status}: ${JSON.stringify(json).slice(0, 200)}`);
  }
  return json;
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export interface LoginResponse {
  Response?: { loginToken?: string };
}

export async function login(
  emailAddress: string,
  password: string,
  pushToken: string | null = null,
): Promise<LoginResponse> {
  const body: Record<string, string> = { emailAddress, password };
  if (pushToken) body.push_token = pushToken;
  const res = await request<LoginResponse>('/matsuya-app/user/login', body);
  if (res?.Response?.loginToken) {
    _loginToken = res.Response.loginToken;
  }
  return res;
}

export async function logout(): Promise<ApiEnvelope> {
  const res = await request('/matsuya-app/user/logout', { loginToken: _loginToken });
  _loginToken = null;
  return res;
}

export async function renewLoginToken(): Promise<ApiEnvelope> {
  return request('/matsuya-app/user/renewLoginToken', { loginToken: _loginToken });
}

// ── User ──────────────────────────────────────────────────────────────────────
export async function getUserInfo(): Promise<ApiEnvelope> {
  return request('/matsuya-app/user/getUserInfo', {});
}

export async function updateUserInfo(params: Record<string, unknown>): Promise<ApiEnvelope> {
  return request('/matsuya-app/user/updateUserInfo', params);
}

export async function updateUserPassword(
  currentPassword: string,
  newPassword: string,
): Promise<ApiEnvelope> {
  return request('/matsuya-app/user/updateUserPassword', { currentPassword, newPassword });
}

export async function getOrderHistory(): Promise<ApiEnvelope> {
  return request('/matsuya-app/user/getOrderHistory', {});
}

export async function getPointHistory(): Promise<ApiEnvelope> {
  return request('/matsuya-app/user/getPointHistory', {});
}

export async function getRewardStage(): Promise<ApiEnvelope> {
  return request('/matsuya-app/user/getRewardStage', {});
}

export async function getLotteryResult(): Promise<ApiEnvelope> {
  return request('/matsuya-app/user/getLotteryResult', {});
}

// ── Menu ──────────────────────────────────────────────────────────────────────
export async function getMenus(
  shopCode: string,
  orderType: OrderType = ORDER_TYPE.TENNAI,
): Promise<MenuResponse> {
  return request<MenuResponse>('/matsuya-app/menu/getMenus', { shopCode, orderType });
}

export async function getCatalog(shopCode: string): Promise<ApiEnvelope> {
  return request('/matsuya-app/menu/getCatalog', { shopCode });
}

export async function getCatalogCategory(): Promise<ApiEnvelope> {
  return request('/matsuya-app/menu/getCatalogCategory', {});
}

export async function getCouponData(shopCode: string): Promise<ApiEnvelope> {
  return request('/matsuya-app/menu/getCouponData', { shopCode });
}

export async function getPromotion(shopCode: string): Promise<ApiEnvelope> {
  return request('/matsuya-app/menu/getPromotion', { shopCode });
}

// ── Shop ──────────────────────────────────────────────────────────────────────
export interface ShopSearchParams {
  freeword?: string;
  // 実 API は緯度経度で店舗を返す (lat/lon 必須)。freeword 単独ではヒットしない。
  lat?: number;
  lon?: number;
}

export async function getShops(params: ShopSearchParams = {}): Promise<ApiEnvelope> {
  return request('/matsuya-app/shop/getShops', params);
}

export async function getOrderOption(shopCode: string): Promise<ApiEnvelope> {
  return request('/matsuya-app/shop/getOrderOption', { shopCode });
}

export async function confirmDeliveryArea(
  latitude: number,
  longitude: number,
): Promise<ApiEnvelope> {
  return request('/matsuya-app/shop/confirmDeliveryArea', { latitude, longitude });
}

// ── Receipt/Schedule ──────────────────────────────────────────────────────────
export async function getOrderableDays(
  shopCode: string,
  orderType: OrderType,
): Promise<ApiEnvelope> {
  return request('/matsuya-app/receipt/getOrderableDays', { shopCode, orderType });
}

export async function getOrderableTimes(
  shopCode: string,
  orderType: OrderType,
  date: string,
): Promise<ApiEnvelope> {
  return request('/matsuya-app/receipt/getOrderableTimes', { shopCode, orderType, date });
}

// ── Settings ──────────────────────────────────────────────────────────────────
export async function getMsgList(): Promise<ApiEnvelope> {
  return request('/matsuya-app/setting/getMsgList', {});
}

// ── Local test data fallback ──────────────────────────────────────────────────
export const TESTDATA_DIR = path.join(__dirname, '..', 'testdata');

export function loadLocalMenu(brand: Brand | string = 'matsuya'): LocalMenu | null {
  const testFile = path.join(TESTDATA_DIR, `${brand}.json`);
  if (fs.existsSync(testFile)) {
    return JSON.parse(fs.readFileSync(testFile, 'utf8')) as LocalMenu;
  }
  return null;
}

/** Normalize any local menu / API response shape into a flat category array. */
export function toMenuCategories(data: LocalMenu | MenuResponse | null | undefined): MenuCategory[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  return data.Response?.main_menu ?? data.main_menu ?? [];
}

export { ORDER_TYPE as ORDER_TYPES };
