#!/usr/bin/env node
import { Command } from 'commander';
import ora from 'ora';
import chalk from 'chalk';
import readline from 'readline';
import {
  login,
  getUserInfo,
  getOrderHistory,
  getPointHistory,
  getCouponData,
  getMenus,
  getShops,
  getPromotion,
  setLoginToken,
  loadLocalMenu,
  toMenuCategories,
  type OrderType,
  type ShopSearchParams,
} from './api.js';
import {
  printMenuResponse,
  printShopList,
  printUserInfo,
  printOrderHistory,
  printPointHistory,
  printCoupons,
  type Shop,
  type UserInfo,
  type Order,
  type PointEntry,
  type Coupon,
} from './format.js';

const program = new Command();

program
  .name('matsuya')
  .description('松屋フーズ公式アプリ CLI (jp.co.matsuyafoods.officialapp v11.9.2 解析結果)')
  .version('2.0.0');

// ── menu ──────────────────────────────────────────────────────────────────────
program
  .command('menu')
  .description('メニューを表示する (ローカルテストデータ / ライブAPI)')
  .option('-b, --brand <name>', 'ブランド: matsuya|matsunoya|mycurry|sushimatsu|matsuken_ch', 'matsuya')
  .option('-s, --shop <code>', '店舗コード (ライブAPIに必要)')
  .option('-t, --type <type>', '注文タイプ: tennai|bento|mobile|delivery', 'tennai')
  .option('--live', 'ライブAPIを使用 (要店舗コード、WAF制限あり)')
  .option('--images', '画像URLを表示')
  .action(async (opts) => {
    if (opts.live && opts.shop) {
      const spinner = ora('メニューを取得中...').start();
      try {
        const data = await getMenus(opts.shop, opts.type as OrderType);
        spinner.stop();
        printMenuResponse(data, { showImages: opts.images });
      } catch (err) {
        spinner.fail(chalk.red('API エラー: ' + (err as Error).message));
        console.log(chalk.dim('ローカルテストデータへフォールバックします...'));
        const local = loadLocalMenu(opts.brand);
        if (local) printMenuResponse(local, { showImages: opts.images });
      }
    } else {
      const spinner = ora(`ローカルメニューデータを読み込み中 [${opts.brand}]...`).start();
      const local = loadLocalMenu(opts.brand);
      spinner.stop();
      if (!local) {
        console.log(chalk.red(`ブランド "${opts.brand}" のデータが見つかりませんでした。`));
        console.log(chalk.dim('利用可能: matsuya, matsunoya, mycurry, sushimatsu, matsuken_ch'));
        process.exit(1);
      }
      printMenuResponse(local, { showImages: opts.images });
      if (!opts.live) {
        console.log(chalk.dim('ヒント: --live --shop <店舗コード> でライブAPIを使用できます。'));
      }
    }
  });

// ── shops ─────────────────────────────────────────────────────────────────────
program
  .command('shops')
  .description('店舗を検索する')
  .option('-q, --query <text>', 'フリーワード検索')
  .option('--lat <number>', '緯度')
  .option('--lon <number>', '経度')
  .action(async (opts) => {
    const spinner = ora('店舗情報を取得中...').start();
    try {
      const params: ShopSearchParams = {};
      if (opts.query) params.freeword = opts.query;
      if (opts.lat) params.lat = parseFloat(opts.lat);
      if (opts.lon) params.lon = parseFloat(opts.lon);
      const res = (await getShops(params)) as {
        Response?: { shopList?: Shop[] } | Shop[];
        shopList?: Shop[];
      };
      spinner.stop();
      const response = res?.Response;
      const shops =
        (response && !Array.isArray(response) ? response.shopList : undefined) ??
        res?.shopList ??
        (Array.isArray(response) ? response : []);
      printShopList(Array.isArray(shops) ? shops : []);
    } catch (err) {
      spinner.fail(chalk.red('エラー: ' + (err as Error).message));
      process.exit(1);
    }
  });

// ── login ─────────────────────────────────────────────────────────────────────
program
  .command('login')
  .description('松屋フーズアカウントにログイン')
  .option('-e, --email <email>', 'メールアドレス')
  .option('-p, --password <pass>', 'パスワード')
  .action(async (opts) => {
    let email: string = opts.email;
    let pass: string = opts.password;

    if (!email || !pass) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      const ask = (q: string): Promise<string> => new Promise((r) => rl.question(q, r));
      if (!email) email = await ask('メールアドレス: ');
      if (!pass) pass = await ask('パスワード: ');
      rl.close();
    }

    const spinner = ora('ログイン中...').start();
    try {
      const res = await login(email, pass);
      spinner.stop();
      const token = res?.Response?.loginToken;
      if (token) {
        console.log(chalk.green('ログイン成功！'));
        console.log(chalk.dim(`ログイントークン: ${token}`));
        console.log(chalk.dim(`次回のコマンドで --token ${token} を指定してください。`));
      } else {
        console.log(chalk.yellow('レスポンス:'), JSON.stringify(res, null, 2));
      }
    } catch (err) {
      spinner.fail(chalk.red('ログインエラー: ' + (err as Error).message));
      process.exit(1);
    }
  });

// ── info ──────────────────────────────────────────────────────────────────────
program
  .command('info')
  .description('ユーザー情報を表示する (要ログイン)')
  .option('-T, --token <token>', 'ログイントークン')
  .action(async (opts) => {
    if (opts.token) setLoginToken(opts.token);
    const spinner = ora('ユーザー情報を取得中...').start();
    try {
      const res = (await getUserInfo()) as { Response?: { userInfo?: UserInfo } & UserInfo };
      spinner.stop();
      const user = res?.Response?.userInfo ?? res?.Response ?? (res as UserInfo);
      printUserInfo(user);
    } catch (err) {
      spinner.fail(chalk.red('エラー: ' + (err as Error).message));
      process.exit(1);
    }
  });

// ── orders ────────────────────────────────────────────────────────────────────
program
  .command('orders')
  .description('注文履歴を表示する (要ログイン)')
  .option('-T, --token <token>', 'ログイントークン')
  .action(async (opts) => {
    if (opts.token) setLoginToken(opts.token);
    const spinner = ora('注文履歴を取得中...').start();
    try {
      const res = (await getOrderHistory()) as {
        Response?: { orderHistoryList?: Order[] } | Order[];
      };
      spinner.stop();
      const response = res?.Response;
      const orders =
        (response && !Array.isArray(response) ? response.orderHistoryList : undefined) ??
        (Array.isArray(response) ? response : []);
      printOrderHistory(Array.isArray(orders) ? orders : [orders]);
    } catch (err) {
      spinner.fail(chalk.red('エラー: ' + (err as Error).message));
      process.exit(1);
    }
  });

// ── points ────────────────────────────────────────────────────────────────────
program
  .command('points')
  .description('松弁ポイント履歴を表示する (要ログイン)')
  .option('-T, --token <token>', 'ログイントークン')
  .action(async (opts) => {
    if (opts.token) setLoginToken(opts.token);
    const spinner = ora('ポイント履歴を取得中...').start();
    try {
      const res = (await getPointHistory()) as {
        Response?: { pointHistoryList?: PointEntry[] } | PointEntry[];
      };
      spinner.stop();
      const response = res?.Response;
      const pts =
        (response && !Array.isArray(response) ? response.pointHistoryList : undefined) ??
        (Array.isArray(response) ? response : []);
      printPointHistory(Array.isArray(pts) ? pts : [pts]);
    } catch (err) {
      spinner.fail(chalk.red('エラー: ' + (err as Error).message));
      process.exit(1);
    }
  });

// ── coupons ───────────────────────────────────────────────────────────────────
program
  .command('coupons')
  .description('クーポン一覧を取得する (要ログイン)')
  .option('-T, --token <token>', 'ログイントークン')
  .option('-s, --shop <code>', '店舗コード')
  .action(async (opts) => {
    if (opts.token) setLoginToken(opts.token);
    const spinner = ora('クーポンを取得中...').start();
    try {
      const res = (await getCouponData(opts.shop ?? '')) as {
        Response?: { couponList?: Coupon[] } | Coupon[];
      };
      spinner.stop();
      const response = res?.Response;
      const coupons =
        (response && !Array.isArray(response) ? response.couponList : undefined) ??
        (Array.isArray(response) ? response : []);
      printCoupons(Array.isArray(coupons) ? coupons : [coupons]);
    } catch (err) {
      spinner.fail(chalk.red('エラー: ' + (err as Error).message));
      process.exit(1);
    }
  });

// ── promotion ─────────────────────────────────────────────────────────────────
program
  .command('promotion')
  .description('プロモーション情報を取得する')
  .option('-s, --shop <code>', '店舗コード', '')
  .action(async (opts) => {
    const spinner = ora('プロモーション情報を取得中...').start();
    try {
      const res = await getPromotion(opts.shop);
      spinner.stop();
      console.log(chalk.cyan.bold('\nプロモーション:'));
      console.log(JSON.stringify(res?.Response ?? res, null, 2));
    } catch (err) {
      spinner.fail(chalk.red('エラー: ' + (err as Error).message));
      process.exit(1);
    }
  });

// ── find ──────────────────────────────────────────────────────────────────────
interface FindResult {
  brand?: string;
  shopCode?: string;
  category: string;
  name: string;
  price?: string | number;
  taxRate?: string | number;
  menuNumber?: string;
  storeCode?: string | null;
}

program
  .command('find <keyword>')
  .description('特定の商品が提供されている店舗・ブランドを検索する')
  .option('-b, --brand <name>', '絞り込みブランド (省略時は全ブランド)')
  .option('--live', '店舗コードを指定してライブAPIで検索 (-s オプションと併用)')
  .option('-s, --shops <codes>', 'カンマ区切りの店舗コードリスト (例: 150,206,442)')
  .option('-t, --type <type>', '注文タイプ (live時): tennai|bento|mobile|delivery', 'tennai')
  .action(async (keyword: string, opts) => {
    const BRANDS = ['matsuya', 'matsunoya', 'mycurry', 'sushimatsu', 'matsuken_ch'];
    const brands = opts.brand ? [opts.brand] : BRANDS;

    if (opts.live && opts.shops) {
      // ── ライブAPI検索: 指定した店舗コードのメニューを取得して絞り込む ──
      const shopCodes = (opts.shops as string).split(',').map((s) => s.trim());
      const spinner = ora(`${shopCodes.length}店舗のメニューを取得中...`).start();

      const results: FindResult[] = [];
      for (const code of shopCodes) {
        try {
          const res = await getMenus(code, opts.type as OrderType);
          for (const cat of toMenuCategories(res)) {
            for (const item of cat.menu_list ?? []) {
              if (item.menu_flag !== '1') continue;
              const name = item.name ?? item.name_en ?? '';
              if (name.includes(keyword)) {
                const defaultSize =
                  item.size?.find((s) => s.default_flag === '1') ?? item.size?.[0];
                results.push({
                  shopCode: code,
                  category: cat.category,
                  name,
                  price: defaultSize?.size_price,
                  taxRate: defaultSize?.tax_rate,
                  menuNumber: defaultSize?.menu_number,
                });
              }
            }
          }
        } catch {
          // skip unreachable stores
        }
      }
      spinner.stop();

      if (results.length === 0) {
        console.log(chalk.yellow(`"${keyword}" を含む商品が指定した店舗で見つかりませんでした。`));
        return;
      }

      console.log(chalk.cyan.bold(`\n"${keyword}" を提供している店舗 (ライブAPI):`));
      console.log(chalk.dim('─'.repeat(60)));
      const byShop: Record<string, FindResult[]> = {};
      for (const r of results) {
        const key = r.shopCode ?? '-';
        (byShop[key] = byShop[key] ?? []).push(r);
      }
      for (const [code, items] of Object.entries(byShop)) {
        console.log(chalk.white.bold(`  店舗コード: ${code}`));
        for (const item of items) {
          const price = item.price
            ? `¥${Number(item.price).toLocaleString()}(税${item.taxRate}%)`
            : '-';
          console.log(
            `    • ${chalk.green(item.name)}  ${chalk.dim(price)}  [No.${item.menuNumber ?? '-'}]`,
          );
        }
      }
      console.log();
      return;
    }

    // ── ローカルデータ検索 ──
    const spinner = ora(`"${keyword}" をローカルメニューデータから検索中...`).start();
    const results: FindResult[] = [];

    for (const brand of brands) {
      const data = loadLocalMenu(brand);
      if (!data) continue;
      for (const cat of toMenuCategories(data)) {
        for (const item of cat.menu_list ?? []) {
          if (item.menu_flag !== '1') continue;
          const name = item.name ?? '';
          if (name.includes(keyword)) {
            const defaultSize = item.size?.find((s) => s.default_flag === '1') ?? item.size?.[0];
            results.push({
              brand,
              category: cat.category,
              name,
              price: defaultSize?.size_price,
              taxRate: defaultSize?.tax_rate,
              menuNumber: defaultSize?.menu_number,
              storeCode: item.store ?? null,
            });
          }
        }
      }
    }

    spinner.stop();

    if (results.length === 0) {
      console.log(chalk.yellow(`"${keyword}" を含む商品が見つかりませんでした。`));
      return;
    }

    console.log(chalk.cyan.bold(`\n"${keyword}" を含む商品:`));
    console.log(chalk.dim('─'.repeat(60)));

    const byBrand: Record<string, FindResult[]> = {};
    for (const r of results) {
      const key = r.brand ?? '-';
      (byBrand[key] = byBrand[key] ?? []).push(r);
    }

    for (const [brand, items] of Object.entries(byBrand)) {
      console.log(chalk.white.bold(`\n  [${brand}]`));
      for (const item of items) {
        const price = item.price
          ? `¥${Number(item.price).toLocaleString()}(税${item.taxRate}%)`
          : '-';
        const store = item.storeCode ? chalk.dim(` 店舗コード:${item.storeCode}`) : '';
        console.log(`    • ${chalk.green(item.name)}  ${chalk.dim(price)}${store}`);
        console.log(chalk.dim(`      カテゴリ: ${item.category}`));
      }
    }
    console.log();
    console.log(chalk.dim('ヒント: --live -s <店舗コード,…> で実際の店舗在庫を確認できます。'));
    console.log(chalk.dim('        店舗コードは `matsuya shops` コマンドで取得できます。'));
  });

// ── api-info ──────────────────────────────────────────────────────────────────
program
  .command('api-info')
  .description('松屋フーズAPIの全エンドポイントを表示する')
  .action(() => {
    const BASE = 'https://cms.matsuyafoods.co.jp';
    console.log(chalk.cyan.bold('\n松屋フーズ 公式アプリ API エンドポイント一覧'));
    console.log(chalk.dim(`Base URL: ${BASE}`));
    console.log(chalk.dim('─'.repeat(60)));

    const endpoints: [string, [string, string, string][]][] = [
      ['認証', [
        ['POST', '/matsuya-app/user/login', '{emailAddress, password, push_token?}'],
        ['POST', '/matsuya-app/user/logout', '{loginToken}'],
        ['POST', '/matsuya-app/user/renewLoginToken', '{loginToken}'],
      ]],
      ['ユーザー', [
        ['POST', '/matsuya-app/user/getUserInfo', '{}  [要認証]'],
        ['POST', '/matsuya-app/user/updateUserInfo', '{...userFields}  [要認証]'],
        ['POST', '/matsuya-app/user/updateUserPassword', '{currentPassword, newPassword}  [要認証]'],
        ['POST', '/matsuya-app/user/getOrderHistory', '{}  [要認証]'],
        ['POST', '/matsuya-app/user/getPointHistory', '{}  [要認証]'],
        ['POST', '/matsuya-app/user/getRewardStage', '{}  [要認証]'],
        ['POST', '/matsuya-app/user/getLotteryResult', '{}  [要認証]'],
        ['POST', '/matsuya-app/user/leaveUser', '{}  [要認証]'],
      ]],
      ['メニュー', [
        ['POST', '/matsuya-app/menu/getMenus', '{shopCode, orderType}'],
        ['POST', '/matsuya-app/menu/getCatalog', '{shopCode}'],
        ['POST', '/matsuya-app/menu/getCatalogCategory', '{}'],
        ['POST', '/matsuya-app/menu/getCouponData', '{shopCode}  [要認証]'],
        ['POST', '/matsuya-app/menu/getPromotion', '{shopCode}'],
        ['POST', '/matsuya-app/menu/updateUsedCoupon', '{couponId}  [要認証]'],
      ]],
      ['店舗', [
        ['POST', '/matsuya-app/shop/getShops', '{freeword?, latitude?, longitude?}'],
        ['POST', '/matsuya-app/shop/getOrderOption', '{shopCode}'],
        ['POST', '/matsuya-app/shop/confirmDeliveryArea', '{latitude, longitude}'],
      ]],
      ['受取/時間', [
        ['POST', '/matsuya-app/receipt/getOrderableDays', '{shopCode, orderType}'],
        ['POST', '/matsuya-app/receipt/getOrderableTimes', '{shopCode, orderType, date}'],
      ]],
      ['注文', [
        ['POST', '/matsuya-app/order/insertTempOrder', '{...orderData}  [要認証]'],
        ['POST', '/matsuya-app/order/getTempOrderResult', '{}  [要認証]'],
        ['POST', '/matsuya-app/order/confirmOrder', '{...}  [要認証]'],
        ['POST', '/matsuya-app/order/insertOrder', '{...}  [要認証]'],
      ]],
      ['支払', [
        ['POST', '/matsuya-app/payment/credit/loadCreditCards', '{}  [要認証]'],
        ['POST', '/matsuya-app/payment/credit/saveCreditCard', '{...cardData}  [要認証]'],
        ['POST', '/matsuya-app/payment/credit/deleteCreditCard', '{cardToken}  [要認証]'],
        ['POST', '/matsuya-app/payment/authPaygent3dSecure', '{...}  [要認証]'],
      ]],
      ['設定', [
        ['POST', '/matsuya-app/setting/getMsgList', '{}'],
        ['POST', '/matsuya-app/address/getDeliveryAddress', '{}  [要認証]'],
      ]],
    ];

    for (const [category, eps] of endpoints) {
      console.log(chalk.white.bold(`\n[${category}]`));
      for (const [method, endpointPath, params] of eps) {
        console.log(`  ${chalk.green(method.padEnd(4))} ${chalk.cyan(endpointPath)}`);
        if (params) console.log(chalk.dim(`          ${params}`));
      }
    }

    console.log(chalk.dim('\n\n認証フロー:'));
    console.log(chalk.dim('  1. POST /matsuya-app/user/login → Response.loginToken を取得'));
    console.log(chalk.dim('  2. 以降のリクエストヘッダに loginToken: <token> を付与'));
    console.log(chalk.dim(`\nUser-Agent: MatsuyaApp/11.9.2`));
    console.log(chalk.dim(`Content-Type: application/json`));
    console.log();
  });

program.parse();
