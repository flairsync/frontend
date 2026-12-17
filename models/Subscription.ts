import { SubscriptionPack } from "./SubscriptionPack";
import { formatDate } from "@/lib/formatDate";
import { getCustomerSinceLabel, getRenewsLabel } from "./subscriptionCardDates";

export enum SubscriptionStatus {
  PENDING = "pending",
  ACTIVE = "active",
  TRIALING = "trialing",
  ON_TRIAL = "on_trial",
  CANCELED = "canceled",
  EXPIRED = "expired",
  PAST_DUE = "past_due",
}

export class Subscription {
  id: string;
  pack: SubscriptionPack; // You can replace 'any' with a proper Pack class/interface if you have one
  lemonSubscriptionId: string | null;
  lemonCustomerId: string | null;
  lemonOrderId: string | null;
  status: SubscriptionStatus;
  startedAt: Date | null;
  trialEndsAt: Date | null;
  renewsAt: Date | null;
  endsAt: Date | null;
  isAutoRenew: boolean;
  price: number | null;
  currency: string;
  businessCount: number | null;
  createdAt: Date;
  updatedAt: Date;
  isDefault: boolean;

  constructor(
    id: string,
    pack: any,
    lemonSubscriptionId: string | null,
    lemonCustomerId: string | null,
    lemonOrderId: string | null,
    status: SubscriptionStatus,
    startedAt: Date | null,
    trialEndsAt: Date | null,
    renewsAt: Date | null,
    endsAt: Date | null,
    isAutoRenew: boolean,
    price: number | null,
    currency: string,
    businessCount: number | null,
    createdAt: Date,
    updatedAt: Date,
    isDefault: boolean = false
  ) {
    this.id = id;
    this.pack = pack;
    this.lemonSubscriptionId = lemonSubscriptionId;
    this.lemonCustomerId = lemonCustomerId;
    this.lemonOrderId = lemonOrderId;
    this.status = status;
    this.startedAt = startedAt;
    this.trialEndsAt = trialEndsAt;
    this.renewsAt = renewsAt;
    this.endsAt = endsAt;
    this.isAutoRenew = isAutoRenew;
    this.price = price;
    this.currency = currency;
    this.businessCount = businessCount;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
    this.isDefault = isDefault;
  }

  static parseApiResponse(data: any): Subscription | null {
    try {
      if (data == null) return null;
      return new Subscription(
        data.id,
        data.pack,
        data.lemonSubscriptionId ?? null,
        data.lemonCustomerId ?? null,
        data.lemonOrderId ?? null,
        data.status || SubscriptionStatus.PENDING,
        data.startedAt ? new Date(data.startedAt) : null,
        data.trialEndsAt ? new Date(data.trialEndsAt) : null,
        data.renewsAt ? new Date(data.renewsAt) : null,
        data.endsAt ? new Date(data.endsAt) : null,
        data.isAutoRenew ?? false,
        data.price ?? null,
        data.currency ?? "EUR",
        data.businessCount ?? null,
        new Date(data.createdAt),
        new Date(data.updatedAt),
        data.isDefault ?? false
      );
    } catch (error) {
      return null;
    }
  }

  static parseApiArrayResponse(data: any[]): Subscription[] {
    const arr: Subscription[] = [];
    data.forEach((val) => {
      const pack = this.parseApiResponse(val);
      if (pack) arr.push(pack);
    });
    return arr;
  }

  // Optional helper
  get isActive(): boolean {
    const now = new Date();
    return (
      [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING, SubscriptionStatus.ON_TRIAL].includes(
        this.status
      ) &&
      (!this.endsAt || this.endsAt > now)
    );
  }

  // KAN-111: these used to take a dayjs format string, and call sites each picked their own
  // ("DD/MM/YYYY" by default, "MMM DD, YYYY" on Overview, "MMMM D, YYYY" on Billing) — the
  // same renewal date rendered three different ways depending which screen you were on.
  // Route through the one shared, locale-aware formatter instead; pass `locale` as
  // `i18n.language` wherever it's available.
  getRenewalDate(locale?: string) {
    return getRenewsLabel(this.renewsAt, locale);
  }
  getStartDate(locale?: string) {
    return getCustomerSinceLabel(this.startedAt, locale);
  }

  getEndDate(locale?: string) {
    return this.endsAt ? formatDate(this.endsAt, locale) : null;
  }

}
