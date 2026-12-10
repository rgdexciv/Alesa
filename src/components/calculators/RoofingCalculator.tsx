"use client";

import {
  CORRUGATED_SHEET_LENGTHS,
  RIDGE_ROLL_LAP,
  RIDGE_ROLL_LENGTH,
  roofingEstimate,
  type RoofForm,
  type RoofSheetType,
} from "@/lib/calc/estimate";
import { fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { SelectField } from "../ui/SelectField";
import { FieldRow, ToolShell } from "../ui/ToolShell";

const KEY = "estimate-roofing";
const DEFAULTS = {
  form: "gable" as RoofForm,
  eave: "8",
  rafter: "4",
  sheetType: "corrugated" as RoofSheetType,
  corrugatedWidth: "0.70",
  sheetLength: "2.4",
  endLap: "0.30",
  longspanWidth: "1.00",
  purlinSpacing: "0.60",
  purlinStock: "6",
};

const FORMS: { value: RoofForm; label: string; detail: string }[] = [
  { value: "gable", label: "Gable", detail: "2 sides" },
  { value: "shed", label: "Shed", detail: "1 side" },
];
const SHEETS: { value: RoofSheetType; label: string }[] = [
  { value: "corrugated", label: "Corrugated GI" },
  { value: "longspan", label: "Long-span rib type" },
];
const SHEET_NAME: Record<RoofSheetType, string> = {
  corrugated: "corrugated GI",
  longspan: "long-span",
};
const LENGTHS = CORRUGATED_SHEET_LENGTHS.map((m) => ({
  value: String(m),
  label: `${fmt(m)} m (${Math.round(m / 0.3)} ft)`,
}));

export function RoofingCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);
  const corrugated = s.sheetType === "corrugated";

  const r = roofingEstimate({
    form: s.form,
    eaveLength: parseNum(s.eave),
    rafterLength: parseNum(s.rafter),
    sheetType: s.sheetType,
    effectiveWidth: parseNum(corrugated ? s.corrugatedWidth : s.longspanWidth),
    sheetLength: parseNum(s.sheetLength),
    endLap: parseNum(s.endLap),
    purlinSpacing: parseNum(s.purlinSpacing),
    purlinStockLength: parseNum(s.purlinStock),
  });

  const lapTooLong = corrugated && parseNum(s.endLap) >= parseNum(s.sheetLength);

  return (
    <ToolShell
      title="Roofing sheets"
      path="/estimate/roofing/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${fmt(r.roofArea)} m² ${s.form} roof: ${fmt(r.sheets, 0)} ${SHEET_NAME[s.sheetType]} sheets ${fmt(r.sheetLength)} m long, ${fmt(r.purlinPieces, 0)} purlins (${s.purlinStock} m)`
      }
      hero={
        <ResultHero
          values={[
            { label: "Sheets", value: fmt(r?.sheets, 0), unit: "pcs" },
            { label: "Purlins", value: fmt(r?.purlinPieces, 0), unit: "pcs" },
            { label: "Roof area", value: fmt(r?.roofArea), unit: "m²" },
          ]}
          note={r ? null : "Enter the eave and rafter lengths, the sheet sizes and the purlins."}
        />
      }
    >
      <Segmented
        legend="Roof form"
        value={s.form}
        options={FORMS}
        onChange={(form) => patch({ form })}
      />
      <FieldRow>
        <NumberField
          label="Eave length"
          unit="m"
          hint="Along the ridge."
          value={s.eave}
          onChange={(eave) => patch({ eave })}
        />
        <NumberField
          label="Rafter length"
          unit="m"
          hint="Along the slope, one side."
          value={s.rafter}
          onChange={(rafter) => patch({ rafter })}
        />
      </FieldRow>

      <Segmented
        legend="Sheet type"
        value={s.sheetType}
        options={SHEETS}
        onChange={(sheetType) => patch({ sheetType })}
      />
      {corrugated ? (
        <>
          <SelectField
            label="Sheet length"
            value={s.sheetLength}
            options={LENGTHS}
            onChange={(sheetLength) => patch({ sheetLength })}
          />
          <FieldRow>
            <NumberField
              label="Effective width"
              unit="m"
              value={s.corrugatedWidth}
              onChange={(corrugatedWidth) => patch({ corrugatedWidth })}
            />
            <NumberField
              label="End lap"
              unit="m"
              value={s.endLap}
              onChange={(endLap) => patch({ endLap })}
              error={lapTooLong ? "As long as the sheet." : null}
            />
          </FieldRow>
        </>
      ) : (
        <NumberField
          label="Effective width"
          unit="m"
          hint="Sheets are cut to the rafter length, with no end lap."
          value={s.longspanWidth}
          onChange={(longspanWidth) => patch({ longspanWidth })}
        />
      )}

      <FieldRow>
        <NumberField
          label="Purlin spacing"
          unit="m"
          value={s.purlinSpacing}
          onChange={(purlinSpacing) => patch({ purlinSpacing })}
        />
        <NumberField
          label="Purlin stock length"
          unit="m"
          value={s.purlinStock}
          onChange={(purlinStock) => patch({ purlinStock })}
        />
      </FieldRow>

      <Rows
        title="Breakdown"
        rows={[
          { label: "Sheets per row", value: fmt(r?.sheetsPerRow, 0), unit: "pcs" },
          { label: "Rows per side", value: fmt(r?.rowsPerSide, 0) },
          { label: "Sheet length", value: fmt(r?.sheetLength), unit: "m" },
          { label: "Purlin lines per side", value: fmt(r?.purlinLinesPerSide, 0) },
          { label: "Purlin length", value: fmt(r?.purlinLength, 1), unit: "m" },
          ...(s.form === "gable"
            ? [
                {
                  label: `Ridge roll, ${fmt(RIDGE_ROLL_LENGTH)} m pieces`,
                  value: fmt(r?.ridgeRollPieces, 0),
                  unit: "pcs",
                },
              ]
            : []),
        ]}
      />

      <Basis>
        <p>
          Sheets per row = <code>eave length ÷ effective width</code>, rounded up. Total ={" "}
          <code>sheets per row × rows per side × sides</code>. Roof area ={" "}
          <code>eave length × rafter length × sides</code>.
        </p>
        <p>
          Corrugated GI (Fajardo, Simplified Construction Estimate): a 0.80 m wide sheet covers{" "}
          <code>0.70</code> m with a side lap of 1½ corrugations and <code>0.60</code> m with 2½.
          Rows per side = <code>(rafter − end lap) ÷ (sheet length − end lap)</code>, rounded up,
          with an end lap of <code>0.25</code> to <code>0.30</code> m.
        </p>
        <p>
          Long-span sheets are cut to the rafter length, so each side is one row with no end lap.
          The effective width depends on the profile, about <code>1.00</code> m for common rib
          types: use the supplier&apos;s figure.
        </p>
        <p>
          Purlin lines per side = <code>rafter ÷ spacing</code>, rounded down, plus one. Pieces ={" "}
          <code>lines × eave length × sides ÷ stock length</code>, rounded up, with no allowance
          for splices. Ridge roll for a gable: the eave length in{" "}
          <code>{fmt(RIDGE_ROLL_LENGTH)}</code> m pieces lapped <code>{fmt(RIDGE_ROLL_LAP)}</code>{" "}
          m.
        </p>
        <p>
          Enter lengths that already include the overhangs. Fasteners, flashing, gutters, hips,
          valleys and wastage are not included.
        </p>
      </Basis>
    </ToolShell>
  );
}
