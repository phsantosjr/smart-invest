import api from "./api";

export type FixedIncomeCustodyTransfer = {
  asset_id: string;
  from_brokerage_account_id: string;
  to_brokerage_account_id: string;
};

export type FixedIncomeCustodyTransferResult = FixedIncomeCustodyTransfer & {
  transactions_updated: number;
  valuations_updated: number;
  income_events_updated: number;
};

export async function transferFixedIncomeCustody(
  body: FixedIncomeCustodyTransfer,
): Promise<FixedIncomeCustodyTransferResult> {
  const { data } = await api.post<FixedIncomeCustodyTransferResult>(
    "/fixed-income-positions/transfer-custody",
    body,
  );
  return data;
}