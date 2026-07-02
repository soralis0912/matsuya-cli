import chalk from 'chalk';
import type { LocalMenu, MenuItem, MenuResponse } from './api.js';
import { toMenuCategories } from './api.js';

export function formatPrice(price: string | number | null | undefined): string {
  if (price == null || price === '') return '-';
  return `¥${Number(price).toLocaleString()}`;
}

export function formatTax(taxRate: string | number | null | undefined): string {
  return taxRate ? `(税${taxRate}%)` : '';
}

export function formatDate(dt: string | null | undefined): string {
  if (!dt) return '-';
  return dt.replace('T', ' ').replace(/\.\d+$/, '').replace(/ 00:00:00$/, '');
}

export interface MenuPrintOptions {
  maxItems?: number;
  showImages?: boolean;
}

export function printMenuCategory(
  category: string,
  menuList: MenuItem[],
  opts: MenuPrintOptions = {},
): void {
  const { maxItems = Infinity, showImages = false } = opts;
  console.log(chalk.cyan.bold(`\n【${category}】`));
  console.log(chalk.dim('─'.repeat(60)));

  let count = 0;
  for (const item of menuList) {
    if (count >= maxItems) {
      console.log(chalk.dim(`  ... 他${menuList.length - maxItems}件`));
      break;
    }
    if (item.menu_flag !== '1') continue;

    const defaultSize = item.size?.find((s) => s.default_flag === '1') ?? item.size?.[0];
    const price = defaultSize ? formatPrice(defaultSize.size_price) : '-';
    const tax = defaultSize ? formatTax(defaultSize.tax_rate) : '';
    const sizeName = defaultSize?.size_name ? ` [${defaultSize.size_name}]` : '';

    console.log(
      `  ${chalk.white.bold(item.name || item.name_en || '(不明)')}` +
        `  ${chalk.green(price)}${chalk.dim(tax)}${chalk.dim(sizeName)}`,
    );

    // Show additional sizes if any
    if (item.size && item.size.length > 1) {
      const others = item.size.filter((s) => s.default_flag !== '1');
      for (const s of others) {
        if (s.size_name && s.size_price) {
          console.log(
            chalk.dim(`    └ ${s.size_name}: ${formatPrice(s.size_price)}${formatTax(s.tax_rate)}`),
          );
        }
      }
    }

    if (showImages && item.image) {
      const imgBase = 'https://cms.matsuyafoods.co.jp';
      console.log(chalk.dim(`    🖼  ${imgBase}${item.image}`));
    }

    count++;
  }
}

export function printMenuResponse(
  data: LocalMenu | MenuResponse,
  opts: MenuPrintOptions = {},
): void {
  const menu = toMenuCategories(data);
  if (menu.length === 0) {
    console.log(chalk.yellow('メニューが見つかりませんでした。'));
    return;
  }
  for (const section of menu) {
    printMenuCategory(section.category, section.menu_list ?? [], opts);
  }
}

export interface Shop {
  shop_code?: string;
  shopCode?: string;
  externalCode?: string;
  code?: string;
  shop_name?: string;
  shopName?: string;
  name?: string;
  address?: string;
  addressState?: string;
  shopPhone?: string;
  phone?: string;
  tel?: string;
}

export function printShopList(shops: Shop[]): void {
  if (!Array.isArray(shops) || shops.length === 0) {
    console.log(chalk.yellow('店舗が見つかりませんでした。'));
    return;
  }
  console.log(chalk.cyan.bold('\n店舗一覧:'));
  console.log(chalk.dim('─'.repeat(60)));
  for (const shop of shops) {
    const code = shop.shop_code ?? shop.shopCode ?? shop.externalCode ?? shop.code ?? '-';
    const name = shop.shop_name ?? shop.shopName ?? shop.name ?? '(不明)';
    const addr = shop.address ?? shop.addressState ?? '';
    const tel = shop.shopPhone ?? shop.phone ?? shop.tel ?? '';
    console.log(`  ${chalk.green.bold(name)}  ${chalk.dim('コード:')} ${chalk.white(code)}`);
    if (addr) console.log(chalk.dim(`    📍 ${addr}`));
    if (tel) console.log(chalk.dim(`    📞 ${tel}`));
  }
  console.log();
}

export interface UserInfo {
  memberId?: string;
  member_id?: string;
  lastName?: string;
  firstName?: string;
  emailAddress?: string;
  email?: string;
  point?: string | number;
  stageName?: string;
  stage_name?: string;
  registerDate?: string;
  register_datetime?: string;
}

export function printUserInfo(user: UserInfo | null | undefined): void {
  if (!user) {
    console.log(chalk.yellow('ユーザー情報が取得できませんでした。'));
    return;
  }
  const line = (label: string, value: string | number | null | undefined): void => {
    if (value == null || value === '') return;
    console.log(`  ${chalk.bold(label.padEnd(16))} ${value}`);
  };
  console.log(chalk.cyan.bold('\nユーザー情報:'));
  console.log(chalk.dim('─'.repeat(50)));
  line('会員ID', user.memberId ?? user.member_id);
  line('氏名', [user.lastName, user.firstName].filter(Boolean).join(' '));
  line('メール', user.emailAddress ?? user.email);
  line('ポイント', user.point != null ? `${Number(user.point).toLocaleString()} pt` : null);
  line('ステージ', user.stageName ?? user.stage_name);
  line('登録日', formatDate(user.registerDate ?? user.register_datetime));
  console.log();
}

export interface Order {
  datetime?: string;
  orderDate?: string;
  date?: string;
  totalPrice?: string | number;
  total_price?: string | number;
  shopName?: string;
  shop_name?: string;
  orderNumber?: string;
  order_number?: string;
}

export function printOrderHistory(orders: Order[]): void {
  if (!Array.isArray(orders) || orders.length === 0) {
    console.log(chalk.yellow('注文履歴が見つかりませんでした。'));
    return;
  }
  console.log(chalk.cyan.bold('\n注文履歴:'));
  console.log(chalk.dim('─'.repeat(60)));
  for (const order of orders) {
    const date = formatDate(order.datetime ?? order.orderDate ?? order.date);
    const total = order.totalPrice ?? order.total_price;
    const shop = order.shopName ?? order.shop_name ?? '-';
    console.log(
      `  ${chalk.white.bold(date)}  ${chalk.green(total ? formatPrice(total) : '-')}  ${chalk.dim(shop)}`,
    );
    if (order.orderNumber ?? order.order_number) {
      console.log(chalk.dim(`    注文番号: ${order.orderNumber ?? order.order_number}`));
    }
  }
  console.log();
}

export interface PointEntry {
  datetime?: string;
  date?: string;
  point?: string | number;
  incomePoint?: string | number;
  income_point?: string | number;
  description?: string;
  promotionName?: string;
  promotion_name?: string;
}

export function printPointHistory(points: PointEntry[]): void {
  if (!Array.isArray(points) || points.length === 0) {
    console.log(chalk.yellow('ポイント履歴が見つかりませんでした。'));
    return;
  }
  console.log(chalk.cyan.bold('\nポイント履歴:'));
  console.log(chalk.dim('─'.repeat(60)));
  for (const pt of points) {
    const date = formatDate(pt.datetime ?? pt.date);
    const pts = Number(pt.point ?? pt.incomePoint ?? pt.income_point ?? 0);
    const sign = pts >= 0 ? chalk.green(`+${pts}`) : chalk.red(String(pts));
    const desc = pt.description ?? pt.promotionName ?? pt.promotion_name ?? '-';
    console.log(`  ${chalk.dim(date)}  ${sign} pt  ${desc}`);
  }
  console.log();
}

export interface Coupon {
  coupon_name?: string;
  couponName?: string;
  name?: string;
  coupon_code?: string;
  couponCode?: string;
  code?: string;
  couponDisplayEndDatetime?: string;
  display_end_datetime?: string;
}

export function printCoupons(coupons: Coupon[]): void {
  if (!Array.isArray(coupons) || coupons.length === 0) {
    console.log(chalk.yellow('クーポンが見つかりませんでした。'));
    return;
  }
  console.log(chalk.cyan.bold('\nクーポン一覧:'));
  console.log(chalk.dim('─'.repeat(60)));
  for (const c of coupons) {
    const name = c.coupon_name ?? c.couponName ?? c.name ?? '(不明)';
    const code = c.coupon_code ?? c.couponCode ?? c.code;
    const end = formatDate(c.couponDisplayEndDatetime ?? c.display_end_datetime);
    console.log(`  ${chalk.white.bold(name)}`);
    if (code) console.log(chalk.dim(`    コード: ${code}`));
    if (end && end !== '-') console.log(chalk.dim(`    期限: ${end}`));
  }
  console.log();
}
