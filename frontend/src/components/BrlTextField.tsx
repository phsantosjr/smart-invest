import type { InputHTMLAttributes } from "react";

import { sanitizeBrlInput } from "../utils/brlInput";
import { TextField } from "./TextField";

type BrlTextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "inputMode"> & {
  label: string;
  id: string;
  onBrlChange: (value: string) => void;
};

export function BrlTextField({ onBrlChange, ...rest }: BrlTextFieldProps) {
  return (
    <TextField
      {...rest}
      inputMode="decimal"
      onChange={(event) => {
        onBrlChange(sanitizeBrlInput(event.target.value));
      }}
    />
  );
}