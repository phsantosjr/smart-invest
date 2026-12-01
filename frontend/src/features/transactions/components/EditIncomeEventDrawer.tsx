import { useEffect, useMemo, useState, type ReactNode } from "react";

import { MaterialIcon } from "../../../components/MaterialIcon";
import { getErrorMessage } from "../../../services/api";
import * as incomeEventsApi from "../../../services/incomeEventsApi";
import type { BrokerageAccount } from "../../../types/accounts";
import type { Asset } from "../../../types/assets";
import {
  INCOME_TYPE_LABEL,
  TAX_EXEMPT_INCOME_TYPES,
  type IncomeEvent,
  type IncomeEventWrite,
  type IncomeType,
} from "../../../types/incomeEvents";
import {
  createBrlInputHandler,
  formatBrlPayload,
  parseBrlInput,
  sanitizeBrlInput,
} from "../../../utils/brlInput";
import { formatAssetOptionLabel } from "../utils/assetDisplay";
import { computeIncomeNetPreview, suggestedIncomeType } from "../utils/incomePreview";
import { allowedIncomeTypes } from "../utils/incomeTypesByAsset";

type EditIncomeEventDrawerProps = {
  row: IncomeEvent | null;
  open: boolean;
  accounts: BrokerageAccount[];
  assets: Asset[];
  onClose: () => void;
  onSaved: () => void;
};

const inputClass =
  "h-10 w-full rounded bg-surface-container px-3 text-sm text-on-surface focus:bg-surface-bright focus:outline-none";

function formatAccountOption(account: BrokerageAccount): string {
  return `${account.institution.name} · ${account.account_number}`;
}

export function EditIncomeEventDrawer({
  row,
  open,
  accounts,
  assets,
  onClose,
  onSaved,
}: EditIncomeEventDrawerProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [brokerageAccountId, setBrokerageAccountId] = useState("");
  const [assetId, setAssetId] = useState("");
  const [incomeType, setIncomeType] = useState<IncomeType>("DIVIDEND");
  const [paymentDate, setPaymentDate] = useState("");
  const [exDate, setExDate] = useState("");
  const [grossAmount, setGrossAmount] = useState("");
  const [taxWithheld, setTaxWithheld] = useState("0");

  useEffect(() => {
    if (!row || !open) {
      return;
    }
    setError(null);
    setBrokerageAccountId(row.brokerage_account_id);
    setAssetId(row.asset_id);
    setIncomeType(row.income_type as IncomeType);
    setPaymentDate(row.payment_date);
    setExDate(row.ex_date ?? "");
    setGrossAmount(sanitizeBrlInput(row.gross_amount));
    setTaxWithheld(sanitizeBrlInput(row.tax_withheld));
  }, [open, row]);

  const selectedAsset = useMemo(
    () => assets.find((asset) => asset.id === assetId) ?? null,
    [assetId, assets],
  );

  const typeOptions = useMemo(() => {
    if (!selectedAsset) {
      return [incomeType];
    }
    const allowed = allowedIncomeTypes(selectedAsset.asset_type);
    return allowed.length > 0 ? allowed : [incomeType];
  }, [incomeType, selectedAsset]);

  useEffect(() => {
    if (!selectedAsset || typeOptions.includes(incomeType)) {
      return;
    }
    setIncomeType(suggestedIncomeType(selectedAsset.asset_type));
  }, [incomeType, selectedAsset, typeOptions]);

  const netPreview = computeIncomeNetPreview(incomeType, grossAmount, taxWithheld);

  const sortedAssets = useMemo(
    () =>
      [...assets].toSorted((left, right) =>
        formatAssetOptionLabel(left).localeCompare(formatAssetOptionLabel(right), "pt-BR"),
      ),
    [assets],
  );

  const taxExempt = TAX_EXEMPT_INCOME_TYPES.has(incomeType);

  async function handleSave() {
    if (!row) {
      return;
    }
    if (!brokerageAccountId || !assetId) {
      setError("Selecione conta e ativo.");
      return;
    }
    const gross = parseBrlInput(grossAmount);
    const tax = taxExempt ? 0 : (parseBrlInput(taxWithheld || "0") ?? NaN);
    if (gross === null || gross < 0 || !Number.isFinite(tax) || tax < 0) {
      setError("Valores financeiros inválidos.");
      return;
    }
    const net = gross - tax;
    if (net < 0) {
      setError("O valor líquido não pode ser negativo.");
      return;
    }
    if (!paymentDate.trim()) {
      setError("Informe a data de pagamento.");
      return;
    }

    const body: IncomeEventWrite = {
      brokerage_account_id: brokerageAccountId,
      asset_id: assetId,
      income_type: incomeType,
      gross_amount: formatBrlPayload(grossAmount),
      tax_withheld: formatBrlPayload(String(tax)),
      net_amount: formatBrlPayload(String(net)),
      payment_date: paymentDate.trim(),
      ex_date: exDate.trim() ? exDate.trim() : null,
    };

    setSubmitting(true);
    setError(null);
    try {
      await incomeEventsApi.updateIncomeEvent(row.id, body);
      onSaved();
      onClose();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSubmitting(false);
    }
  }

  const assetLabel =
    selectedAsset?.ticker ?? selectedAsset?.name ?? row?.asset_id.slice(0, 8) ?? "";

  return (
    <div
      className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col justify-between bg-surface-container-high shadow-2xl transition-transform duration-300 ease-in-out ${
        open && row ? "translate-x-0" : "translate-x-full"
      }`}
      aria-hidden={!open || !row}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <DrawerHeader
          rowTitle={row ? `${assetLabel} · ${row.payment_date}` : ""}
          onClose={onClose}
        />
        <div className="flex flex-col gap-space-md p-space-lg">
          {error ? (
            <p role="alert" className="text-xs text-error">
              {error}
            </p>
          ) : null}
          {!row ? null : (
            <>
              <Field label="Conta">
                <select
                  value={brokerageAccountId}
                  onChange={(event) => setBrokerageAccountId(event.target.value)}
                  className={inputClass}
                >
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {formatAccountOption(account)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Ativo">
                <select
                  value={assetId}
                  onChange={(event) => setAssetId(event.target.value)}
                  className={inputClass}
                >
                  {sortedAssets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {formatAssetOptionLabel(asset)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Tipo de provento">
                <select
                  value={incomeType}
                  onChange={(event) => setIncomeType(event.target.value as IncomeType)}
                  className={inputClass}
                >
                  {typeOptions.map((type) => (
                    <option key={type} value={type}>
                      {INCOME_TYPE_LABEL[type]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Data de pagamento">
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(event) => setPaymentDate(event.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Data com / ex (opcional)">
                <input
                  type="date"
                  value={exDate}
                  onChange={(event) => setExDate(event.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Valor bruto (R$)">
                <input
                  type="text"
                  inputMode="decimal"
                  value={grossAmount}
                  onChange={createBrlInputHandler(setGrossAmount)}
                  className={inputClass}
                />
              </Field>
              <Field label="IR retido (R$)">
                <input
                  type="text"
                  inputMode="decimal"
                  value={taxExempt ? "0" : taxWithheld}
                  onChange={createBrlInputHandler(setTaxWithheld)}
                  disabled={taxExempt}
                  className={inputClass}
                />
              </Field>
              {netPreview.net !== null ? (
                <p className="rounded-lg bg-surface-container px-3 py-2 text-sm text-on-surface">
                  {netPreview.label}
                </p>
              ) : null}
            </>
          )}
        </div>
      </div>
      <DrawerFooter
        onCancel={onClose}
        onSave={() => void handleSave()}
        submitting={submitting}
        disabled={!row}
      />
    </div>
  );
}

function DrawerHeader({ rowTitle, onClose }: { rowTitle: string; onClose: () => void }) {
  return (
    <div className="flex h-16 shrink-0 items-center justify-between bg-surface-container px-space-lg">
      <div className="flex items-center gap-space-sm">
        <div className="flex h-8 w-8 items-center justify-center rounded bg-primary-container text-primary">
          <MaterialIcon name="edit_note" size={18} />
        </div>
        <div>
          <h3 className="font-headline text-headline-sm leading-none text-on-surface">
            Editar provento
          </h3>
          <span className="text-label-sm font-label-sm text-on-surface-variant">{rowTitle}</span>
        </div>
      </div>
      <button
        type="button"
        aria-label="Fechar"
        onClick={onClose}
        className="rounded p-1 text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
      >
        <MaterialIcon name="close" size={20} />
      </button>
    </div>
  );
}

function DrawerFooter({
  onCancel,
  onSave,
  submitting,
  disabled,
}: {
  onCancel: () => void;
  onSave: () => void;
  submitting: boolean;
  disabled: boolean;
}) {
  return (
    <div className="flex shrink-0 items-center justify-end gap-space-sm bg-surface-container p-space-lg">
      <button
        type="button"
        onClick={onCancel}
        className="rounded bg-surface-container-high px-space-md py-2 text-label-md font-label-md text-on-surface transition-colors hover:bg-surface-bright"
      >
        Cancelar
      </button>
      <button
        type="button"
        disabled={submitting || disabled}
        onClick={onSave}
        className="rounded bg-primary-container px-space-md py-2 text-label-md font-label-md text-on-primary-container transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {submitting ? "Salvando…" : "Salvar alterações"}
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-label-sm font-label-sm uppercase tracking-wider text-on-surface-variant">
        {label}
      </label>
      {children}
    </div>
  );
}