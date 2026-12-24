// App Store / Google Play through RevenueCat. The server asks RevenueCat itself what is paid (op store), so the app cannot claim a plan.
import { Platform } from 'react-native';
import RC, { INTRO_ELIGIBILITY_STATUS, type PurchasesPackage } from 'react-native-purchases';
import { confirmStore, onUser, track, userId } from './api';
import type { PRICE } from './Me';
import { get, set } from './store';

type Plan = keyof typeof PRICE; // = RevenueCat package ids
const apiKey = (Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY) ?? '';
const pkgs: Partial<Record<Plan, PurchasesPackage>> = {}, trials = new Set<string>();
const push = async () => confirmStore(await RC.getAppUserID());
/** Asks the store for its prices; returns why there are none. The plans screen asks again, so one bad moment at start does not switch payment off until a restart. */
export async function loadPrices(): Promise<string> {
  if (!apiKey || Object.keys(pkgs).length) return '';
  let why = 'empty';
  try {
    for (const p of (await RC.getOfferings()).current?.availablePackages ?? []) pkgs[p.identifier as Plan] = p;
    const free = Object.values(pkgs).filter((p) => p.product.introPrice?.price === 0).map((p) => p.product.identifier);
    const can = Platform.OS === 'ios' && free.length ? await RC.checkTrialOrIntroductoryPriceEligibility(free) : null; // Google lists only offers this person can still use
    for (const id of free) if (!can || can[id]?.status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE) trials.add(id);
  } catch (e) { const x = e as { code?: string; underlyingErrorMessage?: string }; why = `${x.code ?? ''}-${x.underlyingErrorMessage?.match(/[A-Z]+_[A-Z_]+/)?.[0] ?? ''}`; /* offline: the plans screen says payment is not available */ }
  set({}); return Object.keys(pkgs).length < 4 ? why : '';
}
export async function initStore() {
  if (!apiKey) return;
  RC.configure({ apiKey, appUserID: userId() });
  onUser(async (id) => { if (id) await RC.logIn(id); else await RC.logOut(); await push(); }); // purchases made before signing in move to the account
  RC.addCustomerInfoUpdateListener((c) => { if (Object.keys(c.entitlements.active).length || get().via === 'store') push().catch(() => {}); });
  const why = await loadPrices(); track('visit', why && '-noprice-' + why); // did the store give this phone its prices?
  if (Object.keys((await RC.getCustomerInfo()).entitlements.active).length) await push();
}
export const priceOf = (plan: Plan) => { const p = pkgs[plan]?.product; return p ? { total: p.priceString, month: p.pricePerMonthString ?? '', trial: trials.has(p.identifier) } : null; };
/** true = paid; false = the person closed the store window. */
export async function buy(plan: Plan) {
  const p = pkgs[plan]; if (!p) throw new Error('no package');
  const old = Platform.OS === 'android' ? (await RC.getCustomerInfo()).activeSubscriptions[0]?.split(':')[0] : undefined; // Google needs the plan being replaced, or it bills both
  try { await RC.purchasePackage(p, null, old ? { oldProductIdentifier: old } : null); } catch (e) { if ((e as { userCancelled?: boolean }).userCancelled) return false; throw e; }
  await push(); return true;
}
export const restore = async () => { await RC.restorePurchases(); await push(); };
