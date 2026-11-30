import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { useAppSelector } from "../../../app/hooks";
import { MaterialIcon } from "../../../components/MaterialIcon";
import { getErrorMessage } from "../../../services/api";
import { fetchBrokerageAccounts } from "../../../services/accountsApi";
import { fetchAsset, updateAsset } from "../../../services/assetsApi";
import { transferFixedIncomeCustody } from "../../../services/fixedIncomePositionsApi";
import type { BrokerageAccount } from "../../../types/accounts";
import type { AssetType, AssetWrite } from "../../../types/assets";
import { assetTypeLabel } from "../../transactions/utils/assetDisplay";
import type { FixedIncomeRow } from "../utils/mapFixedIncomeView";

const FIXED_INCOME_ASSET_TYPES: AssetType[] = ["FIXED_INCOME", "TREASURY"];

type EditFixedIncomeDrawerProps = {
  row: FixedIncomeRow | null;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
};

function formatAccountOption(account: BrokerageAccount): string {
  return `${account.institution.name} · ${account.account_number}`;
}

export function EditFixedIncomeDrawer({
  row,
  open,
  onClose,
  onSaved,
}: EditFixedIncomeDrawerProps) {
  const currentUser = useAppSelector((state) => state.auth.currentUser);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [assetType, setAssetType] = useState<AssetType>("FIXED_INCOME");
  const [issuer, setIssuer] = useState("");
  const [indexer, setIndexer] = useState("");
  const [maturityDate, setMaturityDate] = useState("");
  const [accounts, setAccounts] = useState<BrokerageAccount[]>([]);
  const [brokerageAccountId, setBrokerageAccountId] = useState("");

  const canEditCustody = Boolean(
    row && currentUser && row.userId === currentUser.id,
  );

  useEffect(() => {
    if (!row || !open) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setBrokerageAccountId(row.brokerageAccountId);

    const accountOwnerId = row.userId;
    void Promise.all([
      fetchAsset(row.assetId),
      fetchBrokerageAccounts(accountOwnerId),
    ])
      .then(([asset, accountList]) => {
        if (cancelled) {
          return;
        }
        setName(asset.name);
        setAssetType(
          FIXED_INCOME_ASSET_TYPES.includes(asset.asset_type)
            ? asset.asset_type
            : "FIXED_INCOME",
        );
        setIssuer(asset.issuer ?? "");
        setIndexer(asset.indexer ?? "");
        setMaturityDate(asset.maturity_date ?? "");
        setAccounts(accountList);
        if (!accountList.some((account) => account.id === row.brokerageAccountId)) {
          setBrokerageAccountId(row.brokerageAccountId);
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(getErrorMessage(loadError));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, row]);

  const custodyChanged = useMemo(() => {
    if (!row) {
      return false;
    }
    return brokerageAccountId !== "" && brokerageAccountId !== row.brokerageAccountId;
  }, [brokerageAccountId, row]);

  async function handleSave() {
    if (!row) {
      return;
    }
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Informe o nome do título.");
      return;
    }
    if (custodyChanged && !canEditCustody) {
      setError("Só o titular da posição pode alterar a conta custodiante.");
      return;
    }
    if (custodyChanged && !brokerageAccountId) {
      setError("Selecione a conta custodiante de destino.");
      return;
    }

    const body: Partial<AssetWrite> = {
      name: trimmedName,
      asset_type: assetType,
      ticker: null,
      issuer: issuer.trim() || null,
      indexer: indexer.trim() || null,
      maturity_date: maturityDate.trim() || null,
    };

    setSubmitting(true);
    setError(null);
    try {
      if (custodyChanged) {
        await transferFixedIncomeCustody({
          asset_id: row.assetId,
          from_brokerage_account_id: row.brokerageAccountId,
          to_brokerage_account_id: brokerageAccountId,
        });
      }
      await updateAsset(row.assetId, body);
      onSaved();
      onClose();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col justify-between bg-surface-container-high shadow-2xl transition-transform duration-300 ease-in-out ${
        open && row ? "translate-x-0" : "translate-x-full"
      }`}
      aria-hidden={!open || !row}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <DrawerHeader rowTitle={row?.title ?? ""} onClose={onClose} />
        <div className="flex flex-col gap-space-md p-space-lg">
          {error ? (
            <p role="alert" className="text-xs text-error">
              {error}
            </p>
          ) : null}
          {loading ? (
            <p className="text-sm text-on-surface-variant">Carregando dados do título…</p>
          ) : (
            <>
              <Field label="Nome do título">
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={inputClass}
                  placeholder="Ex.: CDB Banco Inter 110% CDI"
                />
              </Field>
              <Field label="Tipo">
                <select
                  value={assetType}
                  onChange={(event) => setAssetType(event.target.value as AssetType)}
                  className={inputClass}
                >
                  {FIXED_INCOME_ASSET_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {assetTypeLabel(type)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Emissor / banco" hint="Instituição emissora do título.">
                <input
                  type="text"
                  value={issuer}
                  onChange={(event) => setIssuer(event.target.value)}
                  className={inputClass}
                  placeholder="Ex.: Banco Inter S.A."
                />
              </Field>
              <Field label="Indexador / taxa">
                <input
                  type="text"
                  value={indexer}
                  onChange={(event) => setIndexer(event.target.value)}
                  className={inputClass}
                  placeholder="Ex.: 110% CDI ou 12,5% a.a."
                />
              </Field>
              <Field label="Data de vencimento">
                <input
                  type="date"
                  value={maturityDate}
                  onChange={(event) => setMaturityDate(event.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field
                label="Conta custodiante"
                hint={
                  canEditCustody
                    ? "Transfere lançamentos, marcações e proventos vinculados a esta posição."
                    : "Disponível apenas para posições do seu usuário."
                }
              >
                {canEditCustody && accounts.length > 0 ? (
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
                ) : (
                  <div className="rounded bg-surface-container px-3 py-2.5 text-sm text-on-surface">
                    {row?.custodian ?? "—"}
                    {!canEditCustody ? (
                      <p className="mt-1 text-label-sm font-label-sm text-on-surface-variant">
                        Posição de outro titular do household; edite os metadados do ativo, mas
                        não a custódia.
                      </p>
                    ) : accounts.length === 0 ? (
                      <p className="mt-1 text-label-sm font-label-sm text-on-surface-variant">
                        Cadastre outra conta em{" "}
                        <Link
                          to="/accounts"
                          className="font-semibold text-on-surface underline-offset-2 hover:underline"
                        >
                          Contas &amp; Instituições
                        </Link>
                        .
                      </p>
                    ) : null}
                  </div>
                )}
              </Field>
            </>
          )}
        </div>
      </div>
      <DrawerFooter
        onCancel={onClose}
        onSave={() => void handleSave()}
        submitting={submitting}
        disabled={loading}
      />
    </div>
  );
}

const inputClass =
  "h-10 w-full rounded bg-surface-container px-3 text-sm text-on-surface focus:bg-surface-bright focus:outline-none";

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

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-label-sm font-label-sm uppercase tracking-wider text-on-surface-variant">
        {label}
      </label>
      {children}
      {hint ? <span className="text-label-sm font-label-sm text-on-surface-variant">{hint}</span> : null}
    </div>
  );
}