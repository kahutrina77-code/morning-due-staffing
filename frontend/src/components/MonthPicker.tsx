import { joinMonth, MONTH_NAMES, splitMonth, yearOptions } from "../lib/months";
import { Select } from "./ui";

interface Props {
  value: string;
  onChange: (month: string) => void;
}

export function MonthPicker({ value, onChange }: Props) {
  const { year, month } = splitMonth(value);
  const years = yearOptions();
  if (!years.includes(year)) years.push(year);
  years.sort((a, b) => a - b);

  return (
    <div className="grid grid-cols-2 gap-3">
      <Select
        id="report-month"
        label="Month"
        hideLabel
        value={String(month)}
        onChange={(event) => onChange(joinMonth(year, Number(event.target.value)))}
      >
        {MONTH_NAMES.map((name, index) => (
          <option key={name} value={index + 1}>
            {name}
          </option>
        ))}
      </Select>
      <Select
        id="report-year"
        label="Year"
        hideLabel
        value={String(year)}
        onChange={(event) => onChange(joinMonth(Number(event.target.value), month))}
      >
        {years.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </Select>
    </div>
  );
}