export type Role = "superadmin" | "storeManager" | "associate";

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  storeId: string | null;
  mustChangePassword: boolean;
};

export type Store = {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  status: "active" | "inactive";
  gstEnabled: boolean;
  gstin: string;
  stateCode: string;
  priceIncludesGst?: boolean;
  maxDiscountPercent?: number;
  invoicePrefix?: string;
  createdAt?: string;
};

export type StaffUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  storeId: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt?: string;
};

export type StoreSummary = { id: string; name: string; code: string; status: string; gstEnabled: boolean };
