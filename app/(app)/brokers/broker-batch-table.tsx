"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import type { BrokerVerificationStatus, RequestType } from "@prisma/client";
import { StatusBadge } from "@/components/common/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MAX_BROKERS_PER_WORKFLOW } from "@/lib/requests/fairUse";

export interface BrokerDirectoryRow {
  id: string;
  legalName: string;
  tradingNames: string[];
  websiteUrl: string | null;
  category: string;
  verificationStatus: BrokerVerificationStatus;
  isDemoData: boolean;
  productionSendingEnabled: boolean;
  methodLabel: string;
  sourceReviewDue: boolean;
  selectable: boolean;
}

function formatHost(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function BrokerBatchTable({
  items,
  reviewing,
  requestType,
  workflowPath,
  maxSelection = MAX_BROKERS_PER_WORKFLOW,
}: {
  items: BrokerDirectoryRow[];
  reviewing: boolean;
  requestType: RequestType | null;
  workflowPath: string;
  maxSelection?: number;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const maxBatchSize = Number.isFinite(maxSelection)
    ? Math.max(1, Math.min(Math.floor(maxSelection), MAX_BROKERS_PER_WORKFLOW))
    : MAX_BROKERS_PER_WORKFLOW;
  const selectableItems =
    !reviewing && requestType ? items.filter((b) => b.selectable) : [];
  const selectableIdSet = new Set(selectableItems.map((item) => item.id));
  const selectedOnPage = selectedIds
    .filter((id) => selectableIdSet.has(id))
    .slice(0, maxBatchSize);
  const selectedOnPageSet = new Set(selectedOnPage);
  const allSelected =
    selectableItems.length > 0 &&
    selectedOnPage.length === Math.min(selectableItems.length, maxBatchSize);
  const partiallySelected = selectedOnPage.length > 0 && !allSelected;

  const toggleOne = (id: string) => {
    if (!selectableIdSet.has(id)) return;
    setSelectedIds((prev) => {
      const active = prev
        .filter((item) => selectableIdSet.has(item))
        .slice(0, maxBatchSize);
      if (active.includes(id)) return active.filter((item) => item !== id);
      if (active.length >= maxBatchSize) return active;
      return [...active, id];
    });
  };

  const toggleAll = () => {
    setSelectedIds((prev) => {
      const active = prev
        .filter((item) => selectableIdSet.has(item))
        .slice(0, maxBatchSize);
      if (
        selectableItems.length > 0 &&
        active.length === Math.min(selectableItems.length, maxBatchSize)
      ) {
        return [];
      }
      const activeSet = new Set(active);
      const remaining = maxBatchSize - active.length;
      return [
        ...active,
        ...selectableItems
          .filter((item) => !activeSet.has(item.id))
          .slice(0, remaining)
          .map((item) => item.id),
      ];
    });
  };

  const selectAllLabel =
    selectableItems.length > maxBatchSize
      ? `Select up to ${maxBatchSize} ${maxBatchSize === 1 ? "broker" : "brokers"} on this page`
      : "Select all brokers on this page";

  const batchHref =
    requestType && selectedOnPage.length > 0
      ? `/requests/new?type=${encodeURIComponent(requestType)}&brokers=${encodeURIComponent(
          selectedOnPage.join(",")
        )}`
      : null;

  return (
    <div className="space-y-3">
      {!reviewing && selectableItems.length > 0 ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm"
          role="region"
          aria-label="Multi-broker selection"
        >
          <p className="text-muted-foreground" aria-live="polite">
            {selectedOnPage.length === 0
              ? `Select up to ${maxBatchSize} ${maxBatchSize === 1 ? "broker" : "brokers"} to prepare requests together.`
              : `${selectedOnPage.length} ${selectedOnPage.length === 1 ? "broker" : "brokers"} selected (max ${maxBatchSize} per batch).`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {selectedOnPage.length > 0 ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedIds([])}
              >
                Clear selection
              </Button>
            ) : null}
            {batchHref ? (
              <Button size="sm" asChild>
                <Link href={batchHref}>
                  Prepare {selectedOnPage.length}{" "}
                  {selectedOnPage.length === 1 ? "request" : "requests"}
                  <ArrowRightIcon aria-hidden="true" className="size-3.5" />
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <Table scrollLabel="Broker directory" reflow>
        <TableHeader>
          <TableRow>
            {!reviewing && selectableItems.length > 0 ? (
              <TableHead className="w-10">
                <input
                  type="checkbox"
                  ref={(input) => {
                    if (input) input.indeterminate = partiallySelected;
                  }}
                  aria-label={selectAllLabel}
                  checked={allSelected}
                  onChange={toggleAll}
                  className="size-4 cursor-pointer"
                />
              </TableHead>
            ) : null}
            <TableHead>Broker and category</TableHead>
            <TableHead>Verification</TableHead>
            <TableHead>Submission method</TableHead>
            {!reviewing ? <TableHead>Next step</TableHead> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((broker) => {
            const host = formatHost(broker.websiteUrl);
            const aliases = broker.tradingNames.filter(
              (name) => name.toLowerCase() !== broker.legalName.toLowerCase()
            );
            const checked = selectedOnPageSet.has(broker.id);
            const atLimit = !checked && selectedOnPage.length >= maxBatchSize;

            return (
              <TableRow key={broker.id}>
                {!reviewing && selectableItems.length > 0 ? (
                  <TableCell>
                    {broker.selectable ? (
                      <input
                        type="checkbox"
                        aria-label={`Select ${broker.legalName}`}
                        checked={checked}
                        disabled={atLimit}
                        onChange={() => toggleOne(broker.id)}
                        className="size-4 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                      />
                    ) : null}
                  </TableCell>
                ) : null}
                <TableCell>
                  <div className="flex flex-col items-start gap-0.5">
                    <Link
                      className="font-medium text-foreground underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-current"
                      href={`/brokers/${broker.id}`}
                    >
                      {broker.legalName}
                    </Link>
                    {aliases.length > 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Also known as: {aliases.join(", ")}
                      </p>
                    ) : null}
                    <p className="text-[13px] text-muted-foreground">
                      {broker.category.replaceAll("_", " ").toLowerCase()}
                      {host ? ` · ${host}` : ""}
                    </p>
                  </div>
                </TableCell>
                <TableCell>
                  <StatusBadge
                    kind="brokerVerification"
                    status={broker.verificationStatus}
                  />
                </TableCell>
                <TableCell>
                  <div className="flex flex-col items-start gap-1.5">
                    <p className="text-[13px] font-medium text-foreground">
                      {broker.methodLabel}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {broker.isDemoData ? <Badge variant="outline">Demo</Badge> : null}
                      {broker.productionSendingEnabled ? (
                        <Badge>Email sending on for this broker</Badge>
                      ) : (
                        <Badge variant="secondary">
                          Email sending off for this broker
                        </Badge>
                      )}
                    </div>
                    {broker.sourceReviewDue ? (
                      <p className="text-xs font-medium text-warning">
                        Source needs a fresh check
                      </p>
                    ) : null}
                  </div>
                </TableCell>
                {!reviewing ? (
                  <TableCell>
                    {broker.selectable ? (
                      <Button variant="outline" size="sm" asChild>
                        <Link
                          href={`${workflowPath}&brokers=${encodeURIComponent(broker.id)}`}
                        >
                          Prepare a request
                          <span className="sr-only"> for {broker.legalName}</span>
                          <ArrowRightIcon aria-hidden="true" className="size-3.5" />
                        </Link>
                      </Button>
                    ) : null}
                  </TableCell>
                ) : null}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
