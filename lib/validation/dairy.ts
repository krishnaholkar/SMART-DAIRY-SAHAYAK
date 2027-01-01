import { z } from "zod";
import { rupeesToPaise } from "@/lib/format";

export const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "कृपया सही तारीख चुनें (YYYY-MM-DD)");

export const moneyRupeesSchema = z
  .union([z.string(), z.number()])
  .transform((val) => {
    const raw = String(val).trim();
    if (!raw) throw new Error("राशि आवश्यक है");
    return rupeesToPaise(raw);
  })
  .refine((paise) => Number.isSafeInteger(paise) && paise > 0, {
    message: "कृपया 0 से बड़ी सही राशि दर्ज करें"
  });

export const optionalMoneyRupeesSchema = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined || String(val).trim() === "") return null;
    return rupeesToPaise(String(val).trim());
  })
  .refine((paise) => paise === null || (Number.isSafeInteger(paise) && paise >= 0), {
    message: "कृपया सही राशि दर्ज करें"
  });

export const signedMoneyRupeesSchema = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined || String(val).trim() === "") return 0;
    return rupeesToPaise(String(val).trim());
  })
  .refine((paise) => Number.isSafeInteger(paise), {
    message: "कृपया सही राशि दर्ज करें"
  });

// --- Animals ---
export const animalCreateSchema = z.object({
  animal_code: z.string().trim().min(1, "पशु ID आवश्यक है").max(40),
  name: z.string().trim().max(80).optional().nullable(),
  animal_type: z.enum(["cow", "buffalo", "calf", "other"]),
  breed: z.string().trim().max(80).optional().nullable(),
  date_of_birth: isoDateSchema.optional().nullable().or(z.literal("")),
  estimated_age_months: z.coerce.number().int().min(0).max(480).optional().nullable(),
  purchase_date: isoDateSchema.optional().nullable().or(z.literal("")),
  purchase_price_rupees: optionalMoneyRupeesSchema,
  milk_capacity_litres: z.coerce.number().min(0).max(100).optional().nullable(),
  pregnancy_status: z.enum(["unknown", "open", "bred", "pregnant", "dry"]).default("unknown"),
  status: z.enum(["active", "sold", "deceased", "archived"]).default("active"),
  notes: z.string().trim().max(500).optional().nullable()
});

export const animalUpdateSchema = animalCreateSchema.partial().extend({
  status: z.enum(["active", "sold", "deceased", "archived"]).optional()
});

// --- Milk Records ---
export const milkRecordCreateSchema = z.object({
  animal_id: z.string().uuid().optional().nullable().or(z.literal("")),
  record_date: isoDateSchema,
  session: z.enum(["morning", "evening"]),
  quantity_litres: z.coerce
    .number()
    .finite()
    .min(0, "दूध की मात्रा 0 या उससे अधिक होनी चाहिए")
    .max(5000, "मात्रा बहुत अधिक है"),
  fat_percent: z.coerce.number().min(0).max(15).optional().nullable(),
  snf_percent: z.coerce.number().min(0).max(15).optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
  idempotency_key: z.string().trim().max(100).optional().nullable()
});

// --- Customers ---
export const customerCreateSchema = z.object({
  name: z.string().trim().min(1, "ग्राहक का नाम आवश्यक है").max(120),
  phone: z.string().trim().max(25).optional().nullable(),
  address: z.string().trim().max(250).optional().nullable(),
  milk_price_rupees: optionalMoneyRupeesSchema,
  delivery_frequency: z.enum(["daily", "morning", "evening", "alternate", "custom"]).default("daily"),
  opening_balance_rupees: signedMoneyRupeesSchema,
  notes: z.string().trim().max(300).optional().nullable()
});

export const customerUpdateSchema = customerCreateSchema.partial().extend({
  is_active: z.boolean().optional()
});

// --- Milk Deliveries ---
export const deliveryCreateSchema = z.object({
  customer_id: z.string().uuid("कृपया ग्राहक चुनें"),
  delivery_date: isoDateSchema,
  session: z.enum(["morning", "evening"]),
  quantity_litres: z.coerce
    .number()
    .finite()
    .positive("दूध की मात्रा 0 से अधिक होनी चाहिए")
    .max(500),
  rate_rupees_per_litre: moneyRupeesSchema,
  notes: z.string().trim().max(250).optional().nullable(),
  idempotency_key: z.string().trim().max(100).optional().nullable()
});

// --- Customer Payments ---
export const customerPaymentCreateSchema = z.object({
  customer_id: z.string().uuid("कृपया ग्राहक चुनें"),
  payment_date: isoDateSchema,
  amount_rupees: moneyRupeesSchema,
  payment_type: z.enum(["full", "partial", "advance"]),
  payment_mode: z.enum(["cash", "upi", "bank", "other"]),
  reference_no: z.string().trim().max(80).optional().nullable(),
  notes: z.string().trim().max(250).optional().nullable(),
  idempotency_key: z.string().trim().max(100).optional().nullable()
});

// --- Income & Expenses ---
export const INCOME_CATEGORIES = [
  "milk_sale",
  "animal_sale",
  "calf_sale",
  "dung_sale",
  "manure_sale",
  "other"
] as const;

export const EXPENSE_CATEGORIES = [
  "green_fodder",
  "dry_fodder",
  "animal_feed",
  "medicines",
  "veterinary",
  "labour",
  "electricity",
  "water",
  "transportation",
  "animal_purchase",
  "equipment_maintenance",
  "owner_withdrawal",
  "other"
] as const;

export const transactionCreateSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("income"),
    entry_date: isoDateSchema,
    category: z.enum(INCOME_CATEGORIES),
    amount_rupees: moneyRupeesSchema,
    payment_mode: z.enum(["cash", "upi", "bank", "credit", "other"]).default("cash"),
    customer_id: z.string().uuid().optional().nullable().or(z.literal("")),
    animal_id: z.string().uuid().optional().nullable().or(z.literal("")),
    description: z.string().trim().max(300).optional().nullable(),
    idempotency_key: z.string().trim().max(100).optional().nullable()
  }),
  z.object({
    type: z.literal("expense"),
    entry_date: isoDateSchema,
    category: z.enum(EXPENSE_CATEGORIES),
    amount_rupees: moneyRupeesSchema,
    payment_mode: z.enum(["cash", "upi", "bank", "credit", "other"]).default("cash"),
    animal_id: z.string().uuid().optional().nullable().or(z.literal("")),
    description: z.string().trim().max(300).optional().nullable(),
    idempotency_key: z.string().trim().max(100).optional().nullable()
  })
]);

export function calculateDeliveryTotalPaise(quantityLitres: number, ratePaisePerLitre: number): number {
  // Use scaled integer arithmetic: convert litres to millilitres (max 3 decimal places)
  const milliLitres = Math.round(quantityLitres * 1000);
  return Math.round((milliLitres * ratePaisePerLitre) / 1000);
}

export function calculateCustomerBalancePaise(params: {
  openingBalancePaise: number;
  totalBilledPaise: number;
  totalPaidPaise: number;
}): number {
  return params.openingBalancePaise + params.totalBilledPaise - params.totalPaidPaise;
}
