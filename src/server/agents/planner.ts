import { UrgencyLevel } from "@/lib/validators/triage";

export interface PlannedSuggestion {
  priorityRank: number;
  teamType: string;
  resourceItems: string[];
  rationale: string;
  advisoryOnly: true;
}

const RESOURCE_TEAM_MAP: Record<
  string,
  { teamType: string; items: string[]; rationale: string }
> = {
  medical_unit: {
    teamType: "Medical Triage Unit",
    items: ["ALS Ambulance", "Oxygen Cylinder", "Pediatric/Trauma Kit"],
    rationale: "Advised for reported injuries or acute medical distress.",
  },
  ambulance: {
    teamType: "Emergency Ambulance Relay",
    items: ["Ambulance", "Stretcher Team"],
    rationale: "Advised for urgent patient evacuation to nearest hospital.",
  },
  rescue_boat: {
    teamType: "SDRF / NDRF Boat Rescue",
    items: ["Inflatable Motor Boat", "Life Jackets", "Throw Bags"],
    rationale: "Advised for stranded citizens in rising floodwater.",
  },
  power_crew: {
    teamType: "Utility Power Isolation Crew",
    items: ["Insulated Cutters", "Voltage Detector", "Barricade Tape"],
    rationale: "Advised to isolate downed live electrical hazards before rescue.",
  },
  fire_unit: {
    teamType: "Fire & Hazard Response Unit",
    items: ["Fire Tender", "Breathing Apparatus"],
    rationale: "Advised for active fire or smoke hazard.",
  },
  road_clearance: {
    teamType: "Municipal Road Clearance Team",
    items: ["Chainsaw", "Hydraulic Cutter", "Warning Cones"],
    rationale: "Advised to clear fallen trees or blocked evacuation routes.",
  },
  police_cordon: {
    teamType: "Local Police Traffic Cordon",
    items: ["Perimeter Tape", "PA Megaphone"],
    rationale: "Advised to keep bystanders clear of unsafe zones.",
  },
};

/**
 * Generates priority-ordered team & resource recommendations.
 * HARD INVARIANT: Every suggestion has advisoryOnly: true and never auto-dispatches.
 */
export function runPlannerAgent(
  resourcesNeeded: string[],
  urgency: UrgencyLevel
): PlannedSuggestion[] {
  if (urgency === "Low" && resourcesNeeded.length === 0) {
    return [];
  }

  const seenTeams = new Set<string>();
  const suggestions: PlannedSuggestion[] = [];

  for (const tag of resourcesNeeded) {
    const mapped = RESOURCE_TEAM_MAP[tag.toLowerCase()];
    if (mapped && !seenTeams.has(mapped.teamType)) {
      seenTeams.add(mapped.teamType);
      suggestions.push({
        priorityRank: suggestions.length + 1,
        teamType: mapped.teamType,
        resourceItems: mapped.items,
        rationale: `${mapped.rationale} (Advisory only — requires human confirmation.)`,
        advisoryOnly: true,
      });
    }
  }

  if (suggestions.length === 0 && (urgency === "Critical" || urgency === "High")) {
    suggestions.push({
      priorityRank: 1,
      teamType: "Rapid Assessment Scout Team",
      resourceItems: ["VHF Radio", "First-Aid Kit"],
      rationale: "High-urgency report with unspecified resources; verify location before dispatch.",
      advisoryOnly: true,
    });
  }

  return suggestions;
}
