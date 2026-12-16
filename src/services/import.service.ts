import { parse } from 'csv-parse/sync';
import * as XLSX from 'xlsx';
import { prisma } from '../config/prisma';
import { requiredCsvHeaders, csvToModelMap, normalizeDate } from '../utils/csv.utils';
import { Prisma } from '@prisma/client';

const importParsedRecords = async (
  records: any[],
  userId?: string,
  batchId?: string
) => {
  if (records.length === 0) {
    throw new Error('Spreadsheet is empty');
  }

  // Validate headers from the first record
  const headers = Object.keys(records[0]);
  const missingHeaders = requiredCsvHeaders.filter((header) => !headers.includes(header));
  if (missingHeaders.length > 0) {
    throw new Error(`Missing required CSV columns: ${missingHeaders.join(', ')}`);
  }

  const validOrders = [];
  let failedRows = 0;

  // To handle duplicates within the file itself
  const seenUniqueKeys = new Set<string>();
  let duplicateRows = 0;

  for (const record of records) {
    try {
      const orderId = String(record['Order ID'] ?? '').trim();
      const sku = String(record['SKU'] ?? '').trim();

      if (!orderId || !sku) {
        if (failedRows === 0) console.log('❌ Failed: Missing Order ID or SKU.', { orderId, sku, record });
        failedRows++;
        continue; // Skip invalid rows missing core identifiers
      }

      const uniqueKey = `${orderId}_${sku}`;
      if (seenUniqueKeys.has(uniqueKey)) {
        duplicateRows++;
        continue;
      }

      const orderPlaceDateVal = record['Order Place Date'];
      const orderPlaceDate = normalizeDate(orderPlaceDateVal);

      if (!orderPlaceDate) {
        if (failedRows === 0) console.log('❌ Failed: Invalid Date.', { orderPlaceDateVal });
        failedRows++;
        continue;
      }

      seenUniqueKeys.add(uniqueKey);

      const rawAsin = record['ASIN'] ?? record['Asin'] ?? record['asin'] ?? '';
      const asin = String(rawAsin).trim() || null;

      validOrders.push({
        orderId,
        warehouseCode: String(record['Warehouse Code'] ?? '').trim(),
        shipToName: String(record['Ship To Name'] ?? '').trim(),
        shipToState: String(record['Ship To State'] ?? '').trim(),
        phoneNumber: String(record['Phone Number'] ?? '').trim(),
        sku,
        asin,
        orderPlaceDate,
        userId: userId || null,
        batchId: batchId || null,
      });
    } catch (err) {
      failedRows++;
    }
  }

  let importedRows = 0;

  if (validOrders.length > 0) {
    // Capture one upload instant immediately before inserting this batch.
    const uploadDate = new Date();
    // Insert into DB using createMany with skipDuplicates
    const result = await prisma.order.createMany({
      data: validOrders.map((order) => ({ ...order, uploadDate })),
      skipDuplicates: true,
    });

    importedRows = result.count;

    // The ones that were skipped by DB because they already exist are also duplicates
    duplicateRows += validOrders.length - importedRows;
  }

  return {
    total: records.length,
    imported: importedRows,
    duplicates: duplicateRows,
    failed: failedRows,
  };
};

export const importMatchedOrderRows = async (
  rows: any[],
  userId?: string,
  batchId?: string
) => {
  if (!Array.isArray(rows) || rows.length === 0) {
    return {
      total: 0,
      imported: 0,
      duplicates: 0,
      failed: 0,
    };
  }
  return importParsedRecords(rows, userId, batchId);
};

export const importOrdersFromCsv = async (csvBuffer: Buffer, userId?: string) => {
  const records: any[] = parse(csvBuffer, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true, // Handle UTF-8 BOM
    relax_column_count: true,
  });

  if (records.length === 0) {
    throw new Error('CSV is empty');
  }

  return importParsedRecords(records, userId);
};

export const importOrdersFromSpreadsheet = async (
  fileBuffer: Buffer,
  originalName: string,
  userId?: string
) => {
  const lower = originalName.toLowerCase();
  if (lower.endsWith('.csv')) {
    return importOrdersFromCsv(fileBuffer, userId);
  }

  const workbook = XLSX.read(fileBuffer, { type: 'buffer', cellDates: true });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('Excel file has no worksheets');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const records: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  if (records.length === 0) {
    throw new Error('Excel sheet is empty');
  }

  return importParsedRecords(records, userId);
};
