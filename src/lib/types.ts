export type Customer = {
  id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  owner_id: string;
  created_at: string;
};

export type MeasurementSet = {
  id: string;
  customer_id: string;
  owner_id: string;
  values: Record<string, number>;
  taken_at: string;
  created_at: string;
};
