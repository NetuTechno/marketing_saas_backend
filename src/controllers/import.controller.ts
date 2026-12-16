import { Request, Response, NextFunction } from 'express';
import {
  importOrdersFromSpreadsheet,
  importMatchedOrderRows,
} from '../services/import.service';
import { sendSuccess } from '../utils/api-response';

export const importMatchedOrders = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.user?.role !== 'USER') {
      const error: any = new Error(
        'Access denied. Only users can upload orders. Admin has view-only access.'
      );
      error.status = 403;
      throw error;
    }

    const rows = req.body?.rows;
    if (!Array.isArray(rows)) {
      const error: any = new Error('rows array is required');
      error.status = 400;
      throw error;
    }

    const batchId =
      typeof req.body?.batchId === 'string' && req.body.batchId.trim()
        ? req.body.batchId.trim()
        : undefined;

    const result = await importMatchedOrderRows(rows, req.user.userId, batchId);
    res
      .status(200)
      .json(sendSuccess('Matched orders imported successfully', result));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('Missing required CSV columns')
    ) {
      (error as any).status = 400;
    }
    next(error);
  }
};

export const importOrders = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.user?.role !== 'USER') {
      const error: any = new Error('Access denied. Only users can upload orders. Admin has view-only access.');
      error.status = 403;
      throw error;
    }

    const files = req.files as Express.Multer.File[];
    
    if (!files || files.length === 0) {
      const error: any = new Error('No CSV files uploaded');
      error.status = 400;
      throw error;
    }

    const overallResult = {
      total: 0,
      imported: 0,
      duplicates: 0,
      failed: 0,
    };

    const userId = req.user.userId;

    for (const file of files) {
      const result = await importOrdersFromSpreadsheet(file.buffer, file.originalname, userId);
      overallResult.total += result.total;
      overallResult.imported += result.imported;
      overallResult.duplicates += result.duplicates;
      overallResult.failed += result.failed;
    }

    res.status(200).json(sendSuccess('CSV files imported successfully', overallResult));
  } catch (error) {
    if (error instanceof Error && error.message.includes('Missing required CSV columns')) {
      (error as any).status = 400;
    }
    next(error);
  }
};
