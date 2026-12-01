"use client";

import { useState } from "react";

export function PasswordInput({
  label,
  value,
  onChange,
  name,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  name: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <div className="password-row">
        <input id={name} name={name} type={visible ? "text" : "password"} value={value} onChange={(event) => onChange(event.target.value)} required />
        <button type="button" onClick={() => setVisible((current) => !current)} aria-label={visible ? "Hide password" : "Show password"}>
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </div>
  );
}
