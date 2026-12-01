import {
  INCOME_TYPE_LABEL,
  TAX_EXEMPT_INCOME_TYPES,
  type IncomeType,
} from "../../../types/incomeEvents";
import { parseBrlInput } from "../../../utils/brlInput";
import { formatBrl } from "../../../utils/money";

export function suggestedIncomeType(assetType: string): IncomeType {
  if (assetType === "FII") {
    return "FII_YIELD";
  }
  if (assetType === "STOCK") {
    return "DIVIDEND";
  }
  return "COUPON";
}

export function computeIncomeNetPreview(
  incomeType: IncomeType,
  grossAmount: string,
  taxWithheld: string,
): { net: number | null; label: string } {
  const gross = parseBrlInput(grossAmount);
  if (gross === null) {
    return { net: null, label: "—" };
  }
  const tax = TAX_EXEMPT_INCOME_TYPES.has(incomeType) ? 0 : (parseBrlInput(taxWithheld) ?? 0);
  const net = gross - tax;
  return {
    net,
    label: `${formatBrl(net)} líquido · ${INCOME_TYPE_LABEL[incomeType]}`,
  };
}