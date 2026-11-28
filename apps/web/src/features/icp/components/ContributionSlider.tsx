import type { QualificationWeightFeature } from "@ithaca/shared";
import {
  defaultQualificationWeight,
  maxQualificationWeight,
  minQualificationWeight,
  qualificationWeightShares,
  type QualificationWeights,
} from "@ithaca/shared";
import Box from "@mui/material/Box";
import Slider from "@mui/material/Slider";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ReactElement } from "react";

type ContributionSliderProps = {
  feature: QualificationWeightFeature;
  value: number;
  weights: QualificationWeights;
  onChange: (value: number) => void;
};

export function ContributionSlider({
  feature,
  value,
  weights,
  onChange,
}: ContributionSliderProps): ReactElement {
  const shares = qualificationWeightShares(weights);
  const share = shares[feature];
  const caption =
    share === undefined
      ? "About 0% of the score."
      : `About ${share}% of the score.`;

  return (
    <Stack spacing={1} sx={{ gridColumn: "1 / -1" }}>
      <Typography variant="body2" color="text.secondary">
        Contribution
      </Typography>
      <Box sx={{ px: 1 }}>
        <Slider
          value={value}
          min={minQualificationWeight}
          max={maxQualificationWeight}
          step={1}
          marks
          valueLabelDisplay="auto"
          aria-label="Contribution"
          onChange={(_event, next) => {
            if (typeof next === "number") {
              onChange(next);
            }
          }}
        />
      </Box>
      <Typography variant="caption" color="text.secondary">
        {caption} 1 is least and 5 is most.
      </Typography>
    </Stack>
  );
}

export function defaultContribution(): number {
  return defaultQualificationWeight;
}
