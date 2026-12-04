import {
  HAZARD_SEVERITIES,
  HAZARD_TYPES,
  PLACE_CATEGORIES,
} from "@/lib/utils";

export interface CsvValidationError {
  row: number;
  field: string;
  message: string;
}

export interface ParsedPlaceRow {
  name: string;
  category: string;
  wardCode: string;
  lat: number;
  lng: number;
  rating: number;
  priceTier: number;
  address: string;
  description: string;
  openHours: string;
  tags: string;
}

export interface ParsedHazardRow {
  title: string;
  type: string;
  severity: string;
  lat: number;
  lng: number;
  address: string;
  description: string;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsvRecords(
  csvText: string
): { headers: string[]; rows: Record<string, string>[] } {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return { headers: [], rows: [] };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.trim());
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = splitCsvLine(lines[i]);
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = values[idx] ?? "";
    });
    rows.push(record);
  }

  return { headers, rows };
}

export function validatePlacesCsv(
  csvText: string,
  validWardCodes: Set<string>
): { validRows: ParsedPlaceRow[]; errors: CsvValidationError[] } {
  const { headers, rows } = parseCsvRecords(csvText);
  const errors: CsvValidationError[] = [];
  const validRows: ParsedPlaceRow[] = [];

  const requiredCols = ["name", "category", "wardCode", "lat", "lng", "address"];
  for (const col of requiredCols) {
    if (!headers.includes(col)) {
      errors.push({
        row: 1,
        field: col,
        message: `Missing required CSV header column '${col}'`,
      });
    }
  }
  if (errors.length > 0) return { validRows, errors };

  rows.forEach((raw, idx) => {
    const rowNum = idx + 2;
    const name = raw.name?.trim();
    const category = raw.category?.trim().toUpperCase();
    const wardCode = raw.wardCode?.trim().toUpperCase();
    const lat = Number(raw.lat);
    const lng = Number(raw.lng);
    const rating = raw.rating ? Number(raw.rating) : 4.2;
    const priceTier = raw.priceTier ? Number(raw.priceTier) : 2;
    const address = raw.address?.trim();

    let rowHasError = false;
    if (!name) {
      errors.push({ row: rowNum, field: "name", message: "Name is required" });
      rowHasError = true;
    }
    if (!PLACE_CATEGORIES.includes(category as (typeof PLACE_CATEGORIES)[number])) {
      errors.push({
        row: rowNum,
        field: "category",
        message: `Invalid category '${category}'. Expected one of: ${PLACE_CATEGORIES.join(", ")}`,
      });
      rowHasError = true;
    }
    if (!validWardCodes.has(wardCode)) {
      errors.push({
        row: rowNum,
        field: "wardCode",
        message: `Unknown wardCode '${wardCode}'`,
      });
      rowHasError = true;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      errors.push({ row: rowNum, field: "lat", message: "Invalid latitude" });
      rowHasError = true;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      errors.push({ row: rowNum, field: "lng", message: "Invalid longitude" });
      rowHasError = true;
    }
    if (!address) {
      errors.push({
        row: rowNum,
        field: "address",
        message: "Address is required",
      });
      rowHasError = true;
    }
    if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
      errors.push({
        row: rowNum,
        field: "rating",
        message: "Rating must be between 0 and 5",
      });
      rowHasError = true;
    }

    if (!rowHasError) {
      validRows.push({
        name,
        category,
        wardCode,
        lat,
        lng,
        rating,
        priceTier: Number.isFinite(priceTier) ? Math.max(0, Math.min(4, Math.round(priceTier))) : 2,
        address,
        description: raw.description?.trim() || `${name} in ${wardCode}.`,
        openHours: raw.openHours?.trim() || "09:00 - 21:00",
        tags: raw.tags?.trim() || category.toLowerCase(),
      });
    }
  });

  return { validRows, errors };
}

export function validateHazardsCsv(csvText: string): {
  validRows: ParsedHazardRow[];
  errors: CsvValidationError[];
} {
  const { headers, rows } = parseCsvRecords(csvText);
  const errors: CsvValidationError[] = [];
  const validRows: ParsedHazardRow[] = [];

  const requiredCols = ["title", "type", "severity", "lat", "lng", "address"];
  for (const col of requiredCols) {
    if (!headers.includes(col)) {
      errors.push({
        row: 1,
        field: col,
        message: `Missing required CSV header column '${col}'`,
      });
    }
  }
  if (errors.length > 0) return { validRows, errors };

  rows.forEach((raw, idx) => {
    const rowNum = idx + 2;
    const title = raw.title?.trim();
    const type = raw.type?.trim().toUpperCase();
    const severity = raw.severity?.trim().toUpperCase();
    const lat = Number(raw.lat);
    const lng = Number(raw.lng);
    const address = raw.address?.trim();

    let rowHasError = false;
    if (!title) {
      errors.push({ row: rowNum, field: "title", message: "Title is required" });
      rowHasError = true;
    }
    if (!HAZARD_TYPES.includes(type as (typeof HAZARD_TYPES)[number])) {
      errors.push({
        row: rowNum,
        field: "type",
        message: `Invalid type '${type}'`,
      });
      rowHasError = true;
    }
    if (!HAZARD_SEVERITIES.includes(severity as (typeof HAZARD_SEVERITIES)[number])) {
      errors.push({
        row: rowNum,
        field: "severity",
        message: `Invalid severity '${severity}'`,
      });
      rowHasError = true;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      errors.push({ row: rowNum, field: "lat", message: "Invalid latitude" });
      rowHasError = true;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      errors.push({ row: rowNum, field: "lng", message: "Invalid longitude" });
      rowHasError = true;
    }
    if (!address) {
      errors.push({
        row: rowNum,
        field: "address",
        message: "Address is required",
      });
      rowHasError = true;
    }

    if (!rowHasError) {
      validRows.push({
        title,
        type,
        severity,
        lat,
        lng,
        address,
        description:
          raw.description?.trim() || `${severity} ${type.toLowerCase()} reported via municipal CSV import.`,
      });
    }
  });

  return { validRows, errors };
}
