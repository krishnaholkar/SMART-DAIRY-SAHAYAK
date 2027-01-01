import { describe, it, expect } from "vitest";
import {
  animalCreateSchema,
  calculateCustomerBalancePaise,
  calculateDeliveryTotalPaise,
  deliveryCreateSchema,
  milkRecordCreateSchema,
  transactionCreateSchema
} from "@/lib/validation/dairy";

describe("Phase 2 Dairy Business Logic & Validation", () => {
  it("computes milk delivery total in exact integer paise (no float errors)", () => {
    expect(calculateDeliveryTotalPaise(1.5, 6000)).toBe(9000); // 1.5 L * ₹60 = ₹90
    expect(calculateDeliveryTotalPaise(0.75, 6500)).toBe(4875); // 0.75 L * ₹65 = ₹48.75
    expect(calculateDeliveryTotalPaise(2.333, 6000)).toBe(13998);
  });

  it("computes customer pending and advance balances accurately", () => {
    // Owes ₹300 + billed ₹1500 - paid ₹1000 = ₹800 pending
    expect(
      calculateCustomerBalancePaise({
        openingBalancePaise: 30000,
        totalBilledPaise: 150000,
        totalPaidPaise: 100000
      })
    ).toBe(80000);

    // Advance payment yields negative balance
    expect(
      calculateCustomerBalancePaise({
        openingBalancePaise: 0,
        totalBilledPaise: 50000,
        totalPaidPaise: 80000
      })
    ).toBe(-30000);
  });

  it("validates animal creation schema with rupee-to-paise conversion", () => {
    const res = animalCreateSchema.safeParse({
      animal_code: "G-01",
      name: "गौरी",
      animal_type: "cow",
      purchase_price_rupees: "55000.50",
      milk_capacity_litres: "12"
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.purchase_price_rupees).toBe(5500050);
    }
  });

  it("validates milk records and rejects invalid fat/snf percentages", () => {
    expect(
      milkRecordCreateSchema.safeParse({
        record_date: "2026-12-28",
        session: "morning",
        quantity_litres: 10.5,
        fat_percent: 4.2
      }).success
    ).toBe(true);

    expect(
      milkRecordCreateSchema.safeParse({
        record_date: "2026-12-28",
        session: "morning",
        quantity_litres: 10.5,
        fat_percent: 25
      }).success
    ).toBe(false);
  });

  it("validates delivery and income/expense transactions in integer paise", () => {
    const del = deliveryCreateSchema.safeParse({
      customer_id: "11111111-1111-4111-8111-111111111111",
      delivery_date: "2026-12-28",
      session: "evening",
      quantity_litres: 2.5,
      rate_rupees_per_litre: "64"
    });
    expect(del.success).toBe(true);
    if (del.success) expect(del.data.rate_rupees_per_litre).toBe(6400);

    const tx = transactionCreateSchema.safeParse({
      type: "expense",
      entry_date: "2026-12-28",
      category: "green_fodder",
      amount_rupees: "450.25",
      payment_mode: "cash"
    });
    expect(tx.success).toBe(true);
    if (tx.success) expect(tx.data.amount_rupees).toBe(45025);
  });
});
