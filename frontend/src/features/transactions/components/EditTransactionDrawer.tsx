import { useEffect, useMemo, useState, type ReactNode } from "react";

import { MaterialIcon } from "../../../components/MaterialIcon";
import { getErrorMessage } from "../../../services/api";
import * as transactionsApi from "../../../services/transactionsApi";
import type { BrokerageAccount } from "../../../types/accounts";
import type { Asset } from "../../../types/assets";
import type { TransactionListItem, TransactionType, TransactionWrite } from "../../../types/transactions";
import {
  createBrlInputHandler,
  formatBrlPayload,
  parseBrlInput,
  sanitizeBrlInput,
} from "../../../utils/brlInput";
import { formatAssetOptionLabel } from "../utils/assetDisplay";
import { computeTransactionTotal } from "../utils/transactionPreview";

type EditTransactionDrawerProps = {
  row: TransactionListItem | null;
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

export function EditTransactionDrawer({
  row,
  open,
  accounts,
  assets,
  onClose,
  onSaved,
}: EditTransactionDrawerProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [brokerageAccountId, setBrokerageAccountId] = useState("");
  const [assetId, setAssetId] = useState("");
  const [transactionType, setTransactionType] = useState<TransactionType>("BUY");
  const [quantity, setQuantity] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [fees, setFees] = useState("0");
  const [transactionDate, setTransactionDate] = useState("");

  useEffect(() => {
    if (!row || !open) {
      return;
    }
    setError(null);
    setBrokerageAccountId(row.brokerage_account_id);
    setAssetId(row.asset_id);
    setTransactionType(row.transaction_type as TransactionType);
    setQuantity(row.quantity);
    setUnitPrice(sanitizeBrlInput(row.unit_price));
    setFees(sanitizeBrlInput(row.fees));
    setTransactionDate(row.transaction_date);
  }, [open, row]);

  const totalPreview = useMemo(
    () => computeTransactionTotal(transactionType, quantity, unitPrice, fees),
    [fees, quantity, transactionType, unitPrice],
  );

  const sortedAssets = useMemo(
    () =>
      [...assets].toSorted((left, right) =>
        formatAssetOptionLabel(left).localeCompare(formatAssetOptionLabel(right), "pt-BR"),
      ),
    [assets],
  );

  async function handleSave() {
    if (!row) {
      return;
    }
    if (!brokerageAccountId || !assetId) {
      setError("Selecione conta e ativo.");
      return;
    }
    const qty = Number(quantity);
    const price = parseBrlInput(unitPrice);
    const fee = parseBrlInput(fees || "0");
    if (!Number.isFinite(qty) || qty <= 0) {
      setError("Informe uma quantidade válida.");
      return;
    }
    if (price === null || price < 0) {
      setError("Informe um preço válido.");
      return;
    }
    if (fee === null || fee < 0) {
      setError("Informe taxas válidas.");
      return;
    }
    if (!transactionDate.trim()) {
      setError("Informe a data do lançamento.");
      return;
    }

    const body: TransactionWrite = {
      brokerage_account_id: brokerageAccountId,
      asset_id: assetId,
      transaction_type: transactionType,
      quantity: quantity.trim(),
      unit_price: formatBrlPayload(unitPrice),
      fees: formatBrlPayload(fees || "0"),
      transaction_date: transactionDate.trim(),
    };

    setSubmitting(true);
    setError(null);
    try {
      await transactionsApi.updateTransaction(row.id, body);
      onSaved();
      onClose();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSubmitting(false);
    }
  }

  const rowTitle =
    row != null
      ? `${row.asset.ticker ?? row.asset.name} · ${row.transaction_date}`
      : "";

  return (
    <div
      className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col justify-between bg-surface-container-high shadow-2xl transition-transform duration-300 ease-in-out ${
        open && row ? "translate-x-0" : "translate-x-full"
      }`}
      aria-hidden={!open || !row}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <DrawerHeader rowTitle={rowTitle} onClose={onClose} />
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
              <Field label="Operação">
                <select
                  value={transactionType}
                  onChange={(event) =>
                    setTransactionType(event.target.value as TransactionType)
                  }
                  className={inputClass}
                >
                  <option value="BUY">Compra</option>
                  <option value="SELL">Venda</option>
                </select>
              </Field>
              <Field label="Data">
                <input
                  type="date"
                  value={transactionDate}
                  onChange={(event) => setTransactionDate(event.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Quantidade">
                <input
                  type="text"
                  inputMode="decimal"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Preço unitário (R$)">
                <input
                  type="text"
                  inputMode="decimal"
                  value={unitPrice}
                  onChange={createBrlInputHandler(setUnitPrice)}
                  className={inputClass}
                />
              </Field>
              <Field label="Taxas (R$)">
                <input
                  type="text"
                  inputMode="decimal"
                  value={fees}
                  onChange={createBrlInputHandler(setFees)}
                  className={inputClass}
                />
              </Field>
              {totalPreview ? (
                <p className="rounded-lg bg-surface-container px-3 py-2 text-sm text-on-surface">
                  Total: <span className="font-semibold tabular-nums">{totalPreview}</span>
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
            Editar lançamento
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