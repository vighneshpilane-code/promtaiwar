import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPriceTier(tier: number): string {
  if (tier <= 0) return "Free";
  return "$".repeat(Math.min(tier, 4));
}

export const PLACE_CATEGORIES = [
  "ATTRACTION",
  "HISTORICAL",
  "DINING",
  "HOTEL",
  "HOSPITAL",
  "TRANSIT",
] as const;

export const HAZARD_TYPES = [
  "WATERLOGGING",
  "POTHOLE",
  "ROAD_CLOSURE",
  "STREETLIGHT",
  "TRAFFIC_SIGNAL",
  "OTHER",
] as const;

export const HAZARD_SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
