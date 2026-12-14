import * as XLSX from 'xlsx';

// Required headers to validate
export const requiredCsvHeaders = [
  'Warehouse Code',
  'Ship To Name',
  'Ship To State',
  'Phone Number',
  'SKU',
  'Order Place Date',
  'Order ID',
];

// Map CSV column names to Prisma Model keys
export const csvToModelMap: Record<string, string> = {
  'Order ID': 'orderId',
  'Warehouse Code': 'warehouseCode',
  'Ship To Name': 'shipToName',
  'Ship To State': 'shipToState',
  'Phone Number': 'phoneNumber',
  'SKU': 'sku',
  'Order Place Date': 'orderPlaceDate',
};

export const normalizeDate = (dateValue: unknown): Date | null => {
  if (!dateValue) return null;

  if (dateValue instanceof Date) {
    return isNaN(dateValue.getTime()) ? null : dateValue;
  }

  if (typeof dateValue === 'number') {
    const parsed = XLSX.SSF.parse_date_code(dateValue);
    if (!parsed) return null;
    const date = new Date(
      parsed.y,
      parsed.m - 1,
      parsed.d,
      parsed.H || 0,
      parsed.M || 0,
      Math.floor(parsed.S || 0)
    );
    return isNaN(date.getTime()) ? null : date;
  }

  const dateStr = String(dateValue);
  // Amazon format usually comes as "14-Aug-2026, 1:04:12 pm IST"
  // JS Date cannot parse " IST" correctly, so we strip it out.
  const cleanedDateStr = dateStr.replace(' IST', '').trim();
  const date = new Date(cleanedDateStr);
  return isNaN(date.getTime()) ? null : date;
};
