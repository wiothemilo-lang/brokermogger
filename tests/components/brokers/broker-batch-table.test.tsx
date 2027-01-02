// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  BrokerBatchTable,
  type BrokerDirectoryRow,
} from "@/app/(app)/brokers/broker-batch-table";
import { MAX_BROKERS_PER_WORKFLOW } from "@/lib/requests/fairUse";

function makeBroker(index: number, prefix = "page1"): BrokerDirectoryRow {
  return {
    id: `${prefix}-broker-${index}`,
    legalName: `${prefix} Broker ${index}`,
    tradingNames: [],
    websiteUrl: `https://${prefix}-${index}.example.org`,
    category: "DATA_ENRICHMENT",
    verificationStatus: "REQUEST_METHOD_VERIFIED",
    isDemoData: false,
    productionSendingEnabled: false,
    methodLabel: "Web form (manual)",
    sourceReviewDue: false,
    selectable: true,
  };
}

describe("BrokerBatchTable", () => {
  it("reconciles hidden selections when filters or pagination change so stale IDs never consume batch capacity", () => {
    const batchCap = 2;
    const page1 = Array.from({ length: batchCap + 1 }, (_, i) =>
      makeBroker(i + 1, "page1")
    );
    const page2 = Array.from({ length: batchCap + 1 }, (_, i) =>
      makeBroker(i + 1, "page2")
    );

    const { rerender } = render(
      <BrokerBatchTable
        items={page1}
        reviewing={false}
        requestType="ACCESS"
        workflowPath="/requests/new?type=ACCESS"
        maxSelection={batchCap}
      />
    );

    // Fill the batch limit on page 1
    fireEvent.click(
      screen.getByLabelText(`Select up to ${batchCap} brokers on this page`)
    );
    expect(
      screen.getByText(`${batchCap} brokers selected (max ${batchCap} per batch).`)
    ).toBeTruthy();
    expect(
      (screen.getByLabelText("Select page1 Broker 3") as HTMLInputElement).disabled
    ).toBe(true);

    // Filter or paginate to a disjoint set of rows without unmounting
    rerender(
      <BrokerBatchTable
        items={page2}
        reviewing={false}
        requestType="ACCESS"
        workflowPath="/requests/new?type=ACCESS"
        maxSelection={batchCap}
      />
    );

    expect(
      screen.getByText(`Select up to ${batchCap} brokers to prepare requests together.`)
    ).toBeTruthy();

    // Selecting a broker on page 2 must succeed (not blocked by hidden page 1 IDs)
    const firstPage2Checkbox = screen.getByLabelText(
      "Select page2 Broker 1"
    ) as HTMLInputElement;
    expect(firstPage2Checkbox.disabled).toBe(false);
    fireEvent.click(firstPage2Checkbox);
    expect(firstPage2Checkbox.checked).toBe(true);
    expect(
      screen.getByText(`1 broker selected (max ${batchCap} per batch).`)
    ).toBeTruthy();

    // Selecting a second broker on page 2 reaches the batch cap and disables the rest
    const secondPage2Checkbox = screen.getByLabelText(
      "Select page2 Broker 2"
    ) as HTMLInputElement;
    fireEvent.click(secondPage2Checkbox);
    expect(secondPage2Checkbox.checked).toBe(true);
    expect(
      screen.getByText(`${batchCap} brokers selected (max ${batchCap} per batch).`)
    ).toBeTruthy();
    expect(
      (screen.getByLabelText("Select page2 Broker 3") as HTMLInputElement).disabled
    ).toBe(true);
  });

  it("defaults to MAX_BROKERS_PER_WORKFLOW and clamps out-of-range limits", () => {
    const items = [makeBroker(1, "default"), makeBroker(2, "default")];

    const { rerender } = render(
      <BrokerBatchTable
        items={items}
        reviewing={false}
        requestType="ACCESS"
        workflowPath="/requests/new?type=ACCESS"
      />
    );

    expect(
      screen.getByText(
        `Select up to ${MAX_BROKERS_PER_WORKFLOW} brokers to prepare requests together.`
      )
    ).toBeTruthy();

    fireEvent.click(screen.getByLabelText("Select default Broker 1"));
    expect(
      screen.getByText(`1 broker selected (max ${MAX_BROKERS_PER_WORKFLOW} per batch).`)
    ).toBeTruthy();

    rerender(
      <BrokerBatchTable
        items={items}
        reviewing={false}
        requestType="ACCESS"
        workflowPath="/requests/new?type=ACCESS"
        maxSelection={MAX_BROKERS_PER_WORKFLOW + 500}
      />
    );

    expect(
      screen.getByText(`1 broker selected (max ${MAX_BROKERS_PER_WORKFLOW} per batch).`)
    ).toBeTruthy();

    rerender(
      <BrokerBatchTable
        items={items}
        reviewing={false}
        requestType="ACCESS"
        workflowPath="/requests/new?type=ACCESS"
        maxSelection={1.9}
      />
    );

    expect(screen.getByText("1 broker selected (max 1 per batch).")).toBeTruthy();

    rerender(
      <BrokerBatchTable
        items={items}
        reviewing={false}
        requestType="ACCESS"
        workflowPath="/requests/new?type=ACCESS"
        maxSelection={Number.NaN}
      />
    );

    expect(
      screen.getByText(`1 broker selected (max ${MAX_BROKERS_PER_WORKFLOW} per batch).`)
    ).toBeTruthy();

    rerender(
      <BrokerBatchTable
        items={items}
        reviewing={false}
        requestType="ACCESS"
        workflowPath="/requests/new?type=ACCESS"
        maxSelection={0}
      />
    );

    expect(screen.getByText("1 broker selected (max 1 per batch).")).toBeTruthy();
    expect(
      (screen.getByLabelText("Select default Broker 2") as HTMLInputElement).disabled
    ).toBe(true);
    expect(screen.getByLabelText("Select up to 1 broker on this page")).toBeTruthy();
  });

  it("preserves existing selections when filling up to a capped header select-all", () => {
    const items = [makeBroker(1, "cap"), makeBroker(2, "cap"), makeBroker(3, "cap")];

    render(
      <BrokerBatchTable
        items={items}
        reviewing={false}
        requestType="ACCESS"
        workflowPath="/requests/new?type=ACCESS"
        maxSelection={2}
      />
    );

    const thirdCheckbox = screen.getByLabelText(
      "Select cap Broker 3"
    ) as HTMLInputElement;
    fireEvent.click(thirdCheckbox);
    expect(thirdCheckbox.checked).toBe(true);

    const headerCheckbox = screen.getByLabelText(
      "Select up to 2 brokers on this page"
    ) as HTMLInputElement;
    expect(headerCheckbox.indeterminate).toBe(true);
    expect(headerCheckbox.checked).toBe(false);
    fireEvent.click(headerCheckbox);

    expect(headerCheckbox.indeterminate).toBe(false);
    expect(headerCheckbox.checked).toBe(true);
    expect(thirdCheckbox.checked).toBe(true);
    expect(
      (screen.getByLabelText("Select cap Broker 1") as HTMLInputElement).checked
    ).toBe(true);
    expect(
      (screen.getByLabelText("Select cap Broker 2") as HTMLInputElement).disabled
    ).toBe(true);

    const prepareLink = screen.getByRole("link", {
      name: "Prepare 2 requests",
    }) as HTMLAnchorElement;
    expect(prepareLink.getAttribute("href")).toBe(
      `/requests/new?type=ACCESS&brokers=${encodeURIComponent("cap-broker-3,cap-broker-1")}`
    );

    // Clicking the header checkbox again clears the selection
    fireEvent.click(headerCheckbox);
    expect(headerCheckbox.checked).toBe(false);
    expect(thirdCheckbox.checked).toBe(false);
  });
});
