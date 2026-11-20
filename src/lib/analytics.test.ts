import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";
import {
  funnelStages,
  hasSubmissionDates,
  personalMetrics,
  stateDistribution,
} from "@/lib/analytics";
import { STAGE_META } from "@/lib/constants";

describe("personalMetrics on the real initial dataset", () => {
  const data = createInitialData();
  const m = personalMetrics(data);

  it("matches the confirmed totals exactly", () => {
    expect(m.tracked).toBe(17);
    expect(m.submitted).toBe(17);
    expect(m.awaitingResponse).toBe(17);
    expect(m.interviewsScheduled).toBe(0);
    expect(m.interviewsCompleted).toBe(0);
    expect(m.offers).toBe(0);
    expect(m.rejections).toBe(0);
    expect(m.withdrawn).toBe(0);
    expect(m.noResponse).toBe(0);
  });
});

describe("analytics honesty guards", () => {
  const data = createInitialData();

  it("reports that no submission dates exist yet", () => {
    expect(hasSubmissionDates(data.applications)).toBe(false);
  });

  it("shows a funnel of 17 submitted and nothing beyond", () => {
    const funnel = funnelStages(data.applications);
    expect(funnel.map((s) => s.count)).toEqual([17, 0, 0, 0]);
  });

  it("has a single amber distribution slice for awaiting responses", () => {
    const dist = stateDistribution(data.applications);
    expect(dist).toHaveLength(1);
    expect(dist[0]!.key).toBe("awaiting_response");
    expect(dist[0]!.value).toBe(17);
    expect(dist[0]!.color).toBe(STAGE_META.awaiting_response.hex);
  });
});
