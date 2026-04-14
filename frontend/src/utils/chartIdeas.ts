import { SchemaProfile } from "../types";
import { formatLabel } from "./format";

export type ChartIdea = {
  id: string;
  title: string;
  chartType: "Bar" | "Line" | "Histogram" | "Scatter" | "Area";
  columns: string[];
  description: string;
  value: string;
};

function pushIdea(target: ChartIdea[], seen: Set<string>, idea: ChartIdea) {
  const key = `${idea.chartType}:${idea.columns.join("|")}:${idea.title}`;
  if (seen.has(key)) {
    return;
  }

  seen.add(key);
  target.push(idea);
}

export function buildChartIdeas(schemaProfile?: SchemaProfile | null) {
  if (!schemaProfile) {
    return [];
  }

  const numericColumns = schemaProfile.numericColumns;
  const categoricalColumns = schemaProfile.categoricalColumns;
  const dateColumns = schemaProfile.dateColumns;
  const [primaryMetric, secondaryMetric] = numericColumns;
  const [primaryCategory, secondaryCategory] = categoricalColumns;
  const [primaryDate] = dateColumns;

  const ideas: ChartIdea[] = [];
  const seen = new Set<string>();

  if (primaryCategory && primaryMetric) {
    pushIdea(ideas, seen, {
      id: "bar_primary_category_metric",
      title: `${formatLabel(primaryMetric)} by ${formatLabel(primaryCategory)}`,
      chartType: "Bar",
      columns: [primaryCategory, primaryMetric],
      description: `Compare the total ${formatLabel(primaryMetric).toLowerCase()} across ${formatLabel(primaryCategory).toLowerCase()} values.`,
      value: "Best for ranking top and bottom performers."
    });
  }

  if (secondaryCategory && primaryMetric) {
    pushIdea(ideas, seen, {
      id: "bar_secondary_category_metric",
      title: `${formatLabel(primaryMetric)} by ${formatLabel(secondaryCategory)}`,
      chartType: "Bar",
      columns: [secondaryCategory, primaryMetric],
      description: `Break down ${formatLabel(primaryMetric).toLowerCase()} by ${formatLabel(secondaryCategory).toLowerCase()}.`,
      value: "Useful when you want a second business slice of the same metric."
    });
  }

  if (primaryCategory && secondaryMetric) {
    pushIdea(ideas, seen, {
      id: "bar_primary_category_secondary_metric",
      title: `${formatLabel(secondaryMetric)} by ${formatLabel(primaryCategory)}`,
      chartType: "Bar",
      columns: [primaryCategory, secondaryMetric],
      description: `Compare ${formatLabel(secondaryMetric).toLowerCase()} across ${formatLabel(primaryCategory).toLowerCase()} values.`,
      value: "Helpful for checking whether a second KPI behaves differently from the main one."
    });
  }

  if (primaryDate && primaryMetric) {
    pushIdea(ideas, seen, {
      id: "line_date_metric",
      title: `${formatLabel(primaryMetric)} over time`,
      chartType: "Line",
      columns: [primaryDate, primaryMetric],
      description: `Track how ${formatLabel(primaryMetric).toLowerCase()} changes across dates, weeks, or months.`,
      value: "Best for trends, seasonality, and momentum."
    });
  }

  if (primaryDate && secondaryMetric) {
    pushIdea(ideas, seen, {
      id: "area_date_secondary_metric",
      title: `${formatLabel(secondaryMetric)} over time`,
      chartType: "Area",
      columns: [primaryDate, secondaryMetric],
      description: `Watch the movement of ${formatLabel(secondaryMetric).toLowerCase()} across time periods.`,
      value: "Good when you want the trend and the magnitude together."
    });
  }

  if (primaryMetric) {
    pushIdea(ideas, seen, {
      id: "histogram_primary_metric",
      title: `${formatLabel(primaryMetric)} distribution`,
      chartType: "Histogram",
      columns: [primaryMetric],
      description: `Inspect how ${formatLabel(primaryMetric).toLowerCase()} values are spread across the dataset.`,
      value: "Great for spotting skew, clustering, and unusual ranges."
    });
  }

  if (primaryMetric && secondaryMetric) {
    pushIdea(ideas, seen, {
      id: "scatter_numeric_pair",
      title: `${formatLabel(secondaryMetric)} vs ${formatLabel(primaryMetric)}`,
      chartType: "Scatter",
      columns: [primaryMetric, secondaryMetric],
      description: `Plot ${formatLabel(primaryMetric).toLowerCase()} against ${formatLabel(secondaryMetric).toLowerCase()} to see whether they move together.`,
      value: "Useful for correlation checks and outlier hunting."
    });
  }

  if (primaryCategory) {
    pushIdea(ideas, seen, {
      id: "bar_category_count",
      title: `Record count by ${formatLabel(primaryCategory)}`,
      chartType: "Bar",
      columns: [primaryCategory],
      description: `Count how many rows fall into each ${formatLabel(primaryCategory).toLowerCase()} value.`,
      value: "Good for understanding composition and dataset balance."
    });
  }

  if (primaryDate) {
    pushIdea(ideas, seen, {
      id: "line_date_count",
      title: "Record volume over time",
      chartType: "Line",
      columns: [primaryDate],
      description: "Track how many records appear across time periods.",
      value: "Helpful for seeing spikes in activity or missing periods."
    });
  }

  return ideas.slice(0, 8);
}
