from uuid import UUID

from pydantic import BaseModel, model_validator


class FixedIncomeCustodyTransfer(BaseModel):
    asset_id: UUID
    from_brokerage_account_id: UUID
    to_brokerage_account_id: UUID

    @model_validator(mode="after")
    def accounts_must_differ(self) -> "FixedIncomeCustodyTransfer":
        if self.from_brokerage_account_id == self.to_brokerage_account_id:
            raise ValueError(
                "A conta de destino deve ser diferente da conta atual.",
            )
        return self


class FixedIncomeCustodyTransferResult(BaseModel):
    asset_id: UUID
    from_brokerage_account_id: UUID
    to_brokerage_account_id: UUID
    transactions_updated: int
    valuations_updated: int
    income_events_updated: int