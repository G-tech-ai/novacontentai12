import { Router, type Request, type Response } from "express";
import { discoverAuthenticLeads } from "../services/leadDiscoveryService";

export interface LeadDiscoveryRouterDeps {
  ensureFirebaseInit: () => Promise<unknown>;
  getEffectiveUserId: (req: Request) => string;
  isCreditAlreadyHandled: (req: Request) => boolean;
  getEffectiveAvailableCredits: (userId: string) => Promise<number>;
  performCreditDeduction: (
    userId: string,
    costOrType: number | string,
    reqInfo?: { endpoint?: string; action?: string }
  ) => Promise<{ cost: number; remaining: number }>;
  getLeadCost: () => number;
  getLeadBatchesMemory: () => Map<string, any[]>;
  autoSaveProjectStage: (
    projectId: string,
    userId: string,
    stageKey: string,
    stagePayload: any,
    metadata?: any
  ) => Promise<unknown>;
}

export function createLeadDiscoveryRouter(deps: LeadDiscoveryRouterDeps) {
  const router = Router();

  router.post("/scrape", async (req: Request, res: Response) => {
    await deps.ensureFirebaseInit();

    const {
      projectId = "proj_active",
      businessName = "NovaContent AI",
      niche = "B2B SaaS & Growth Services",
      targetAudience = "Founders, CEOs, and Decision Makers",
      uniqueValueProposition = "",
      location = "United States",
      platformFilter = "all",
      limit = 20,
      page = 1,
      excludeKeys = [],
    } = req.body || {};

    const userId = deps.getEffectiveUserId(req);
    const creditHandled = deps.isCreditAlreadyHandled(req);
    const leadCost = deps.getLeadCost();

    try {
      if (!creditHandled) {
        const available = await deps.getEffectiveAvailableCredits(userId);
        if (available < leadCost) {
          res.setHeader("X-User-Remaining-Credits", available.toString());
          res.setHeader("Access-Control-Expose-Headers", "X-User-Remaining-Credits");
          return res.status(402).json({
            success: false,
            error: "INSUFFICIENT_CREDITS",
            required: leadCost,
            available,
            message: `Out of Credits! Live lead discovery requires ${leadCost} credits, but you currently have ${available} remaining.`,
          });
        }
      }

      const batchRecord = await discoverAuthenticLeads({
        businessName,
        niche,
        targetAudience,
        uniqueValueProposition,
        location,
        platformFilter,
        limit,
        page,
        excludeKeys: Array.isArray(excludeKeys) ? excludeKeys : [],
      });

      if (!batchRecord.leads || batchRecord.leads.length === 0) {
        return res.status(404).json({
          success: false,
          error: "NO_AUTHENTIC_LEADS_FOUND",
          message: `No verified real-world people or organizations matched "${niche}" in "${location}". Try broadening your niche or city.`,
        });
      }

      let remaining = await deps.getEffectiveAvailableCredits(userId);
      if (!creditHandled) {
        const deduction = await deps.performCreditDeduction(userId, "stage6_leads", {
          endpoint: "/api/v1/leads/scrape",
          action: "authentic_lead_discovery",
        });
        remaining = deduction.remaining;
      }

      res.setHeader("X-User-Remaining-Credits", remaining.toString());
      res.setHeader("Access-Control-Expose-Headers", "X-User-Remaining-Credits");

      const memory = deps.getLeadBatchesMemory();
      const existingBatches = memory.get(projectId) || [];
      existingBatches.push(batchRecord);
      memory.set(projectId, existingBatches);

      const totalAccumulated = existingBatches.reduce((acc, b) => acc + (b.leads?.length || 0), 0);

      await deps.autoSaveProjectStage(
        projectId,
        userId,
        "leads",
        {
          lastBatch: batchRecord,
          totalAccumulated,
          queryUsed: batchRecord.queryUsed,
          platformFilter,
          location,
          niche,
        },
        {
          businessName,
          industry: niche,
          completedStageNumber: 6,
          currentStage: 6,
        }
      );

      return res.json({
        success: true,
        batch: batchRecord,
        totalAccumulated,
        remainingCredits: remaining,
      });
    } catch (error: any) {
      if (error?.name === "InsufficientCreditsError" || error?.isInsufficientCredits) {
        res.setHeader("X-User-Remaining-Credits", (error.available ?? 0).toString());
        res.setHeader("Access-Control-Expose-Headers", "X-User-Remaining-Credits");
        return res.status(402).json({
          success: false,
          error: "INSUFFICIENT_CREDITS",
          required: error.required,
          available: error.available,
          message: `Out of Credits! This action requires ${error.required} credits, but you currently have ${error.available} remaining.`,
        });
      }

      console.error("[LEAD DISCOVERY] Route error:", error?.message || error);
      return res.status(502).json({
        success: false,
        error: "LEAD_DISCOVERY_UNAVAILABLE",
        message: error?.message || "Live lead discovery could not complete right now. No credits were deducted.",
      });
    }
  });

  return router;
}
