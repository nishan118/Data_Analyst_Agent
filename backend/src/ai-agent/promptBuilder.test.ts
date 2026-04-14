import test from "node:test";
import assert from "node:assert/strict";
import { basicFallbackPlan } from "./promptBuilder";
import { SchemaProfile } from "../types";

const schemaProfile: SchemaProfile = {
  columns: [
    {
      name: "order_date",
      normalizedName: "order_date",
      inferredType: "datetime",
      nullCount: 0,
      uniqueCount: 20,
      sampleValues: ["2025-01-05"]
    },
    {
      name: "customer_name",
      normalizedName: "customer_name",
      inferredType: "categorical",
      nullCount: 0,
      uniqueCount: 6,
      sampleValues: ["Acme Corp"]
    },
    {
      name: "product_category",
      normalizedName: "product_category",
      inferredType: "categorical",
      nullCount: 0,
      uniqueCount: 4,
      sampleValues: ["Electronics"]
    },
    {
      name: "product_name",
      normalizedName: "product_name",
      inferredType: "categorical",
      nullCount: 0,
      uniqueCount: 20,
      sampleValues: ["Laptop"]
    },
    {
      name: "region",
      normalizedName: "region",
      inferredType: "categorical",
      nullCount: 0,
      uniqueCount: 4,
      sampleValues: ["West"]
    },
    {
      name: "sales",
      normalizedName: "sales",
      inferredType: "numeric",
      nullCount: 0,
      uniqueCount: 20,
      sampleValues: [12000]
    },
    {
      name: "profit",
      normalizedName: "profit",
      inferredType: "numeric",
      nullCount: 0,
      uniqueCount: 20,
      sampleValues: [2500]
    },
    {
      name: "quantity",
      normalizedName: "quantity",
      inferredType: "numeric",
      nullCount: 0,
      uniqueCount: 12,
      sampleValues: [4]
    }
  ],
  numericColumns: ["sales", "profit", "quantity"],
  categoricalColumns: ["customer_name", "product_category", "product_name", "region"],
  dateColumns: ["order_date"],
  booleanColumns: []
};

const sampleRows = [
  {
    order_date: "2025-01-05",
    customer_name: "Acme Corp",
    product_category: "Electronics",
    product_name: "Laptop",
    region: "West",
    sales: 12000,
    profit: 2500,
    quantity: 4
  }
];

function buildPlan(question: string) {
  return basicFallbackPlan({
    datasetId: "ds_test",
    sheet: "Orders",
    question,
    schema: schemaProfile,
    sampleRows
  });
}

test("maps explicit product category ranking questions to the right columns", () => {
  const plan = buildPlan("Which product category contributes the most sales?");

  assert.ok(plan);
  assert.equal(plan.intent, "ranking");
  assert.deepEqual(plan.group_by, ["product_category"]);
  assert.equal(plan.metrics?.[0]?.column, "sales");
});

test("builds trend plans when the question asks about change over time", () => {
  const plan = buildPlan("How has sales changed over time?");

  assert.ok(plan);
  assert.equal(plan.intent, "trend");
  assert.deepEqual(plan.group_by, ["order_date"]);
  assert.equal(plan.metrics?.[0]?.column, "sales");
});

test("builds grouped comparison plans from explicit compare questions", () => {
  const plan = buildPlan("Compare sales across customer name");

  assert.ok(plan);
  assert.equal(plan.intent, "aggregation");
  assert.deepEqual(plan.group_by, ["customer_name"]);
  assert.equal(plan.metrics?.[0]?.column, "sales");
});

test("supports short grouped phrasing like region by sales", () => {
  const plan = buildPlan("Region by sales");

  assert.ok(plan);
  assert.equal(plan.intent, "aggregation");
  assert.deepEqual(plan.group_by, ["region"]);
  assert.equal(plan.metrics?.[0]?.column, "sales");
});

test("supports multiple summary operations for the same metric", () => {
  const plan = buildPlan("What is the total and average profit?");

  assert.ok(plan);
  assert.equal(plan.intent, "summary");
  assert.deepEqual(
    plan.metrics?.map((metric) => metric.alias),
    ["total_profit", "average_profit"]
  );
});

test("builds filter-only table plans from matching sample values", () => {
  const plan = buildPlan("Show records for Acme Corp");

  assert.ok(plan);
  assert.equal(plan.intent, "filter");
  assert.deepEqual(plan.filters, [
    {
      column: "customer_name",
      operator: "equals",
      value: "Acme Corp"
    }
  ]);
});

test("supports natural ranking phrasing with maximum profit", () => {
  const plan = buildPlan("Which customer get maximum profit?");

  assert.ok(plan);
  assert.equal(plan.intent, "ranking");
  assert.deepEqual(plan.group_by, ["customer_name"]);
  assert.equal(plan.metrics?.[0]?.column, "profit");
});

test("returns null when the requested column is not present", () => {
  const plan = buildPlan("Which customer id performed best?");

  assert.equal(plan, null);
});

test("returns null for unsupported outlier questions instead of guessing", () => {
  const plan = buildPlan("Are there outliers in sales?");

  assert.equal(plan, null);
});
