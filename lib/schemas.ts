import { z } from "zod";

export const ReserveBodySchema = z.object({
  productId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  quantity: z.number().int().min(1),
});
export type ReserveBody = z.infer<typeof ReserveBodySchema>;

export interface StockEntry {
  warehouseId: string;
  warehouseName: string;
  location: string;
  total: number;
  reserved: number;
  available: number;
}

export interface ProductDTO {
  id: string;
  name: string;
  description: string | null;
  sku: string;
  stock: StockEntry[];
}

export interface WarehouseDTO {
  id: string;
  name: string;
  location: string;
}

export interface ReservationDTO {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  warehouseId: string;
  warehouseName: string;
  quantity: number;
  status: "PENDING" | "CONFIRMED" | "RELEASED";
  expiresAt: string;
  createdAt: string;
}
